import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { prisma } from '../lib/prisma'
import { requireAuth, optionalAuth } from '../middleware/auth'
import { withRateLimit } from '../middleware/rateLimit'
import { addPoints, checkViewMilestone } from '../services/point.service'
import { checkBotLikes } from '../services/sybil.service'
import {
  ErrorSchema,
  BearerAuth,
  PostSummarySchema,
  PostDetailSchema,
  PaginationSchema,
  PaginationQuerySchema,
} from '../schemas/shared'

const createPostSchema = z.object({
  title: z.string().min(1).max(200),
  content: z.string().min(1),
})

const updatePostSchema = createPostSchema.partial()

export async function postRoutes(fastify: FastifyInstance) {
  // ─── GET /posts (전체 공개 게시글 피드) ──────────────────────────────────
  fastify.get('/posts', {
    schema: {
      tags: ['Posts'],
      summary: '전체 공개 게시글 피드',
      querystring: {
        type: 'object',
        properties: {
          ...PaginationQuerySchema.properties,
        },
      },
      response: {
        200: {
          type: 'object',
          properties: {
            data: { type: 'array', items: PostSummarySchema },
            pagination: PaginationSchema,
          },
        },
      },
    },
  }, async (request, reply) => {
    const query = request.query as { page?: string; limit?: string }
    const page = parseInt(query.page ?? '1')
    const limit = Math.min(parseInt(query.limit ?? '20'), 50)
    const skip = (page - 1) * limit

    const where = {
      isDeleted: false,
      board: {
        community: { visibility: 'public' as const, isActive: true },
      },
    }

    const [posts, total] = await Promise.all([
      prisma.post.findMany({
        where,
        include: {
          author: { select: { id: true, nickname: true, avatarUrl: true, grade: true } },
          board: { select: { id: true, name: true, community: { select: { slug: true, name: true } } } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.post.count({ where }),
    ])

    return reply.send({
      data: posts,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    })
  })

  // ─── GET /boards/:boardId/posts ──────────────────────────────────────────
  fastify.get<{ Params: { boardId: string } }>('/boards/:boardId/posts', {
    preHandler: optionalAuth,
    schema: {
      tags: ['Posts'],
      summary: '게시글 목록',
      description: '핀 게시글이 상단에 고정되고, 나머지는 최신순으로 정렬됩니다.',
      params: {
        type: 'object',
        required: ['boardId'],
        properties: { boardId: { type: 'string', format: 'uuid', description: '게시판 UUID' } },
      },
      querystring: PaginationQuerySchema,
      response: {
        200: {
          description: '게시글 목록',
          type: 'object',
          properties: {
            data: { type: 'array', items: PostSummarySchema },
            pagination: PaginationSchema,
          },
        },
        404: { description: '게시판 없음', ...ErrorSchema },
      },
    },
  }, async (request, reply) => {
    const board = await prisma.board.findUnique({ where: { id: request.params.boardId } })
    if (!board) return reply.status(404).send({ error: '게시판을 찾을 수 없습니다.' })

    const query = request.query as { page?: string; limit?: string }
    const page = parseInt(query.page ?? '1')
    const limit = Math.min(parseInt(query.limit ?? '20'), 50)
    const skip = (page - 1) * limit

    const [posts, total] = await Promise.all([
      prisma.post.findMany({
        where: { boardId: board.id, isDeleted: false },
        select: {
          id: true,
          title: true,
          viewCount: true,
          likeCount: true,
          commentCount: true,
          isPinned: true,
          createdAt: true,
          author: { select: { nickname: true, avatarUrl: true, grade: true } },
        },
        orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
      }),
      prisma.post.count({ where: { boardId: board.id, isDeleted: false } }),
    ])

    return reply.send({
      data: posts,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    })
  })

  // ─── POST /boards/:boardId/posts ─────────────────────────────────────────
  fastify.post<{ Params: { boardId: string } }>('/boards/:boardId/posts', {
    preHandler: [requireAuth, withRateLimit('postCreate')],
    schema: {
      tags: ['Posts'],
      summary: '게시글 작성',
      description: `하루 10회 제한. 작성 시 +5 포인트 지급.

**권한:**
- 공지 게시판: 커뮤니티 Admin / Moderator / 플랫폼 Admin 전용
- 일반 게시판: 커뮤니티 멤버
- 자유게시판: 로그인된 모든 유저`,
      security: BearerAuth,
      params: {
        type: 'object',
        required: ['boardId'],
        properties: { boardId: { type: 'string', format: 'uuid', description: '게시판 UUID' } },
      },
      body: {
        type: 'object',
        required: ['title', 'content'],
        properties: {
          title: { type: 'string', minLength: 1, maxLength: 200, description: '제목' },
          content: { type: 'string', minLength: 1, description: '본문 (Markdown 지원)' },
        },
      },
      response: {
        201: { description: '작성 완료', ...PostDetailSchema },
        400: { description: '유효성 오류', ...ErrorSchema },
        401: { description: '인증 필요', ...ErrorSchema },
        403: { description: '권한 없음 (공지 / 비멤버)', ...ErrorSchema },
        404: { description: '게시판 없음', ...ErrorSchema },
        429: { description: '하루 작성 한도 초과', ...ErrorSchema },
      },
    },
  }, async (request, reply) => {
    const board = await prisma.board.findUnique({
      where: { id: request.params.boardId },
      include: { community: true },
    })
    if (!board) return reply.status(404).send({ error: '게시판을 찾을 수 없습니다.' })

    if (board.writePermission === 'admin_only') {
      const isAdmin =
        request.user!.role === 'admin' ||
        request.user!.role === 'super_admin' ||
        (board.communityId &&
          (await prisma.communityMember.findFirst({
            where: { communityId: board.communityId, userId: request.user!.id, role: { in: ['admin', 'moderator'] } },
          })))
      if (!isAdmin) return reply.status(403).send({ error: '공지 게시판은 관리자만 작성할 수 있습니다.' })
    }

    if (board.communityId && board.writePermission === 'member') {
      const isMember = await prisma.communityMember.findUnique({
        where: { communityId_userId: { communityId: board.communityId, userId: request.user!.id } },
      })
      if (!isMember || isMember.status !== 'active') {
        return reply.status(403).send({ error: '커뮤니티 멤버만 작성할 수 있습니다.' })
      }
    }

    const body = createPostSchema.safeParse(request.body)
    if (!body.success) return reply.status(400).send({ error: body.error.flatten() })

    const post = await prisma.post.create({
      data: { boardId: board.id, authorId: request.user!.id, title: body.data.title, content: body.data.content },
    })

    await addPoints(request.user!.id, 'post_create', post.id)
    return reply.status(201).send(post)
  })

  // ─── GET /posts/:id ──────────────────────────────────────────────────────
  fastify.get<{ Params: { id: string } }>('/posts/:id', {
    preHandler: optionalAuth,
    schema: {
      tags: ['Posts'],
      summary: '게시글 상세 조회',
      description: '조회 시 viewCount가 1 증가합니다. viewCount가 100/500 달성 시 작성자에게 포인트가 지급됩니다.',
      params: {
        type: 'object',
        required: ['id'],
        properties: { id: { type: 'string', format: 'uuid', description: '게시글 UUID' } },
      },
      response: {
        200: { description: '게시글 상세', ...PostDetailSchema },
        404: { description: '게시글 없음', ...ErrorSchema },
      },
    },
  }, async (request, reply) => {
    const post = await prisma.post.findUnique({
      where: { id: request.params.id, isDeleted: false },
      include: {
        author: { select: { id: true, nickname: true, avatarUrl: true, grade: true } },
        images: { orderBy: { sortOrder: 'asc' } },
        _count: { select: { comments: true } },
      },
    })
    if (!post) return reply.status(404).send({ error: '게시글을 찾을 수 없습니다.' })

    prisma.post
      .update({ where: { id: post.id }, data: { viewCount: { increment: 1 } } })
      .then((updated) => { checkViewMilestone(post.id, post.author.id, updated.viewCount) })
      .catch(() => {})

    let isLiked = false
    if (request.user) {
      const like = await prisma.like.findUnique({
        where: { actorId_postId: { actorId: request.user.id, postId: post.id } },
      })
      isLiked = !!like
    }

    return reply.send({ ...post, isLiked })
  })

  // ─── PATCH /posts/:id ────────────────────────────────────────────────────
  fastify.patch<{ Params: { id: string } }>('/posts/:id', {
    preHandler: requireAuth,
    schema: {
      tags: ['Posts'],
      summary: '게시글 수정',
      description: '본인이 작성한 게시글만 수정 가능합니다.',
      security: BearerAuth,
      params: {
        type: 'object',
        required: ['id'],
        properties: { id: { type: 'string', format: 'uuid', description: '게시글 UUID' } },
      },
      body: {
        type: 'object',
        properties: {
          title: { type: 'string', minLength: 1, maxLength: 200 },
          content: { type: 'string', minLength: 1 },
        },
      },
      response: {
        200: { description: '수정 완료', ...PostDetailSchema },
        401: { description: '인증 필요', ...ErrorSchema },
        403: { description: '본인 게시글 아님', ...ErrorSchema },
        404: { description: '게시글 없음', ...ErrorSchema },
      },
    },
  }, async (request, reply) => {
    const post = await prisma.post.findUnique({ where: { id: request.params.id, isDeleted: false } })
    if (!post) return reply.status(404).send({ error: '게시글을 찾을 수 없습니다.' })
    if (post.authorId !== request.user!.id) return reply.status(403).send({ error: '본인의 게시글만 수정할 수 있습니다.' })

    const body = updatePostSchema.safeParse(request.body)
    if (!body.success) return reply.status(400).send({ error: body.error.flatten() })

    const updated = await prisma.post.update({ where: { id: post.id }, data: body.data })
    return reply.send(updated)
  })

  // ─── DELETE /posts/:id ───────────────────────────────────────────────────
  fastify.delete<{ Params: { id: string } }>('/posts/:id', {
    preHandler: requireAuth,
    schema: {
      tags: ['Posts'],
      summary: '게시글 삭제',
      description: '소프트 삭제(isDeleted=true). 본인, 커뮤니티 Admin/Moderator, 플랫폼 Admin이 삭제 가능합니다.',
      security: BearerAuth,
      params: {
        type: 'object',
        required: ['id'],
        properties: { id: { type: 'string', format: 'uuid', description: '게시글 UUID' } },
      },
      response: {
        200: {
          description: '삭제 완료',
          type: 'object',
          properties: { message: { type: 'string' } },
        },
        401: { description: '인증 필요', ...ErrorSchema },
        403: { description: '권한 없음', ...ErrorSchema },
        404: { description: '게시글 없음', ...ErrorSchema },
      },
    },
  }, async (request, reply) => {
    const post = await prisma.post.findUnique({
      where: { id: request.params.id, isDeleted: false },
      include: { board: { include: { community: true } } },
    })
    if (!post) return reply.status(404).send({ error: '게시글을 찾을 수 없습니다.' })

    const isAuthor = post.authorId === request.user!.id
    const isAdminUser = request.user!.role === 'admin' || request.user!.role === 'super_admin'

    let isCommunityAdmin = false
    if (post.board.communityId) {
      const member = await prisma.communityMember.findFirst({
        where: { communityId: post.board.communityId, userId: request.user!.id, role: { in: ['admin', 'moderator'] } },
      })
      isCommunityAdmin = !!member
    }

    if (!isAuthor && !isAdminUser && !isCommunityAdmin) {
      return reply.status(403).send({ error: '삭제 권한이 없습니다.' })
    }

    await prisma.post.update({ where: { id: post.id }, data: { isDeleted: true } })
    return reply.send({ message: '게시글이 삭제되었습니다.' })
  })

  // ─── POST /posts/:id/like ────────────────────────────────────────────────
  fastify.post<{ Params: { id: string } }>('/posts/:id/like', {
    preHandler: [requireAuth, withRateLimit('like')],
    schema: {
      tags: ['Posts'],
      summary: '게시글 좋아요 토글',
      description: `**조건:** Lv.2 이상, 본인 게시글 불가, 1시간 100회 제한

- 좋아요 추가: 작성자에게 +3 포인트
- 좋아요 취소: 작성자에게 -3 포인트`,
      security: BearerAuth,
      params: {
        type: 'object',
        required: ['id'],
        properties: { id: { type: 'string', format: 'uuid', description: '게시글 UUID' } },
      },
      response: {
        200: {
          description: '좋아요 토글 결과',
          type: 'object',
          properties: {
            liked: { type: 'boolean', description: 'true: 좋아요 추가됨 / false: 좋아요 취소됨' },
          },
        },
        400: { description: '본인 게시글', ...ErrorSchema },
        401: { description: '인증 필요', ...ErrorSchema },
        403: { description: 'Lv.2 미만', ...ErrorSchema },
        404: { description: '게시글 없음', ...ErrorSchema },
        429: { description: '좋아요 한도 초과', ...ErrorSchema },
      },
    },
  }, async (request, reply) => {
    if (request.user!.grade < 2) {
      return reply.status(403).send({ error: '좋아요는 Lv.2 이상만 사용 가능합니다.' })
    }

    const post = await prisma.post.findUnique({ where: { id: request.params.id, isDeleted: false } })
    if (!post) return reply.status(404).send({ error: '게시글을 찾을 수 없습니다.' })
    if (post.authorId === request.user!.id) {
      return reply.status(400).send({ error: '본인 게시글에는 좋아요를 누를 수 없습니다.' })
    }

    const existing = await prisma.like.findUnique({
      where: { actorId_postId: { actorId: request.user!.id, postId: post.id } },
    })

    if (existing) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await prisma.$transaction(async (tx: any) => {
        await tx.like.delete({ where: { id: existing.id } })
        await tx.post.update({ where: { id: post.id }, data: { likeCount: { decrement: 1 } } })
      })
      await addPoints(post.authorId, 'like_cancelled_post', post.id)
      return reply.send({ liked: false })
    } else {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await prisma.$transaction(async (tx: any) => {
        await tx.like.create({ data: { actorId: request.user!.id, postId: post.id } })
        await tx.post.update({ where: { id: post.id }, data: { likeCount: { increment: 1 } } })
      })
      await addPoints(post.authorId, 'like_received_post', post.id)
      checkBotLikes(post.authorId).catch(() => {})
      return reply.send({ liked: true })
    }
  })
}
