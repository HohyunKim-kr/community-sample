import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { prisma } from '../lib/prisma'
import { requireAuth, optionalAuth } from '../middleware/auth'
import { withRateLimit } from '../middleware/rateLimit'
import { addPoints } from '../services/point.service'
import {
  ErrorSchema,
  BearerAuth,
  CommentSchema,
  PaginationSchema,
  PaginationQuerySchema,
} from '../schemas/shared'

const createCommentSchema = z.object({
  content: z.string().min(1).max(1000),
  parentId: z.string().uuid().optional(),
})

const updateCommentSchema = z.object({
  content: z.string().min(1).max(1000),
})

export async function commentRoutes(fastify: FastifyInstance) {
  // ─── GET /posts/:postId/comments ─────────────────────────────────────────
  fastify.get<{ Params: { postId: string } }>('/posts/:postId/comments', {
    preHandler: optionalAuth,
    schema: {
      tags: ['Comments'],
      summary: '댓글 목록',
      description: '최상위 댓글만 조회하며, 각 댓글에 대댓글(replies)이 포함됩니다.',
      params: {
        type: 'object',
        required: ['postId'],
        properties: { postId: { type: 'string', format: 'uuid', description: '게시글 UUID' } },
      },
      querystring: PaginationQuerySchema,
      response: {
        200: {
          description: '댓글 목록',
          type: 'object',
          properties: {
            data: { type: 'array', items: CommentSchema },
            pagination: PaginationSchema,
          },
        },
      },
    },
  }, async (request, reply) => {
    const query = request.query as { page?: string; limit?: string }
    const page = parseInt(query.page ?? '1')
    const limit = Math.min(parseInt(query.limit ?? '30'), 100)
    const skip = (page - 1) * limit

    const [comments, total] = await Promise.all([
      prisma.comment.findMany({
        where: { postId: request.params.postId, isDeleted: false, parentId: null },
        include: {
          author: { select: { id: true, nickname: true, avatarUrl: true, grade: true } },
          replies: {
            where: { isDeleted: false },
            include: { author: { select: { id: true, nickname: true, avatarUrl: true, grade: true } } },
            orderBy: { createdAt: 'asc' },
          },
        },
        orderBy: { createdAt: 'asc' },
        skip,
        take: limit,
      }),
      prisma.comment.count({ where: { postId: request.params.postId, isDeleted: false, parentId: null } }),
    ])

    return reply.send({
      data: comments,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    })
  })

  // ─── POST /posts/:postId/comments ────────────────────────────────────────
  fastify.post<{ Params: { postId: string } }>('/posts/:postId/comments', {
    preHandler: [requireAuth, withRateLimit('commentCreate')],
    schema: {
      tags: ['Comments'],
      summary: '댓글 / 대댓글 작성',
      description: `1시간 20회 제한. 작성 시 +2 포인트 지급.

**대댓글:** \`parentId\`에 상위 댓글 UUID를 전달합니다. 대댓글에는 다시 대댓글을 달 수 없습니다.`,
      security: BearerAuth,
      params: {
        type: 'object',
        required: ['postId'],
        properties: { postId: { type: 'string', format: 'uuid', description: '게시글 UUID' } },
      },
      body: {
        type: 'object',
        required: ['content'],
        properties: {
          content: { type: 'string', minLength: 1, maxLength: 1000, description: '댓글 내용' },
          parentId: {
            type: 'string',
            format: 'uuid',
            description: '대댓글인 경우 부모 댓글 UUID',
          },
        },
      },
      response: {
        201: { description: '댓글 작성 완료', ...CommentSchema },
        400: { description: '유효성 오류 / 잘못된 parentId', ...ErrorSchema },
        401: { description: '인증 필요', ...ErrorSchema },
        404: { description: '게시글 없음', ...ErrorSchema },
        429: { description: '작성 한도 초과', ...ErrorSchema },
      },
    },
  }, async (request, reply) => {
    const post = await prisma.post.findUnique({ where: { id: request.params.postId, isDeleted: false } })
    if (!post) return reply.status(404).send({ error: '게시글을 찾을 수 없습니다.' })

    const body = createCommentSchema.safeParse(request.body)
    if (!body.success) return reply.status(400).send({ error: body.error.flatten() })

    if (body.data.parentId) {
      const parent = await prisma.comment.findUnique({
        where: { id: body.data.parentId, postId: request.params.postId },
      })
      if (!parent) return reply.status(400).send({ error: '존재하지 않는 댓글입니다.' })
      if (parent.parentId) return reply.status(400).send({ error: '대댓글에는 답글을 달 수 없습니다.' })
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const comment = await prisma.$transaction(async (tx: any) => {
      const newComment = await tx.comment.create({
        data: { postId: request.params.postId, authorId: request.user!.id, content: body.data.content, parentId: body.data.parentId },
      })
      await tx.post.update({ where: { id: request.params.postId }, data: { commentCount: { increment: 1 } } })
      return newComment
    })

    await addPoints(request.user!.id, 'comment_create', comment.id)
    return reply.status(201).send(comment)
  })

  // ─── PATCH /comments/:id ─────────────────────────────────────────────────
  fastify.patch<{ Params: { id: string } }>('/comments/:id', {
    preHandler: requireAuth,
    schema: {
      tags: ['Comments'],
      summary: '댓글 수정',
      description: '본인이 작성한 댓글만 수정 가능합니다.',
      security: BearerAuth,
      params: {
        type: 'object',
        required: ['id'],
        properties: { id: { type: 'string', format: 'uuid', description: '댓글 UUID' } },
      },
      body: {
        type: 'object',
        required: ['content'],
        properties: {
          content: { type: 'string', minLength: 1, maxLength: 1000, description: '수정할 내용' },
        },
      },
      response: {
        200: { description: '수정 완료', ...CommentSchema },
        401: { description: '인증 필요', ...ErrorSchema },
        403: { description: '본인 댓글 아님', ...ErrorSchema },
        404: { description: '댓글 없음', ...ErrorSchema },
      },
    },
  }, async (request, reply) => {
    const comment = await prisma.comment.findUnique({ where: { id: request.params.id, isDeleted: false } })
    if (!comment) return reply.status(404).send({ error: '댓글을 찾을 수 없습니다.' })
    if (comment.authorId !== request.user!.id) return reply.status(403).send({ error: '본인의 댓글만 수정할 수 있습니다.' })

    const body = updateCommentSchema.safeParse(request.body)
    if (!body.success) return reply.status(400).send({ error: body.error.flatten() })

    const updated = await prisma.comment.update({ where: { id: comment.id }, data: { content: body.data.content } })
    return reply.send(updated)
  })

  // ─── DELETE /comments/:id ────────────────────────────────────────────────
  fastify.delete<{ Params: { id: string } }>('/comments/:id', {
    preHandler: requireAuth,
    schema: {
      tags: ['Comments'],
      summary: '댓글 삭제',
      description: '소프트 삭제. 본인 또는 플랫폼 Admin이 삭제 가능합니다.',
      security: BearerAuth,
      params: {
        type: 'object',
        required: ['id'],
        properties: { id: { type: 'string', format: 'uuid', description: '댓글 UUID' } },
      },
      response: {
        200: {
          description: '삭제 완료',
          type: 'object',
          properties: { message: { type: 'string' } },
        },
        401: { description: '인증 필요', ...ErrorSchema },
        403: { description: '권한 없음', ...ErrorSchema },
        404: { description: '댓글 없음', ...ErrorSchema },
      },
    },
  }, async (request, reply) => {
    const comment = await prisma.comment.findUnique({
      where: { id: request.params.id, isDeleted: false },
    })
    if (!comment) return reply.status(404).send({ error: '댓글을 찾을 수 없습니다.' })

    const isAuthor = comment.authorId === request.user!.id
    const isAdminUser = request.user!.role === 'admin' || request.user!.role === 'super_admin'
    if (!isAuthor && !isAdminUser) return reply.status(403).send({ error: '삭제 권한이 없습니다.' })

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await prisma.$transaction(async (tx: any) => {
      await tx.comment.update({ where: { id: comment.id }, data: { isDeleted: true } })
      await tx.post.update({ where: { id: comment.postId }, data: { commentCount: { decrement: 1 } } })
    })

    return reply.send({ message: '댓글이 삭제되었습니다.' })
  })

  // ─── POST /comments/:id/like ─────────────────────────────────────────────
  fastify.post<{ Params: { id: string } }>('/comments/:id/like', {
    preHandler: [requireAuth, withRateLimit('like')],
    schema: {
      tags: ['Comments'],
      summary: '댓글 좋아요 토글',
      description: `**조건:** Lv.2 이상, 본인 댓글 불가, 1시간 100회 제한 (게시글 좋아요와 공유)

- 좋아요 추가: 작성자에게 +1 포인트
- 좋아요 취소: 작성자에게 -1 포인트`,
      security: BearerAuth,
      params: {
        type: 'object',
        required: ['id'],
        properties: { id: { type: 'string', format: 'uuid', description: '댓글 UUID' } },
      },
      response: {
        200: {
          description: '좋아요 토글 결과',
          type: 'object',
          properties: {
            liked: { type: 'boolean', description: 'true: 좋아요 추가됨 / false: 좋아요 취소됨' },
          },
        },
        400: { description: '본인 댓글', ...ErrorSchema },
        401: { description: '인증 필요', ...ErrorSchema },
        403: { description: 'Lv.2 미만', ...ErrorSchema },
        404: { description: '댓글 없음', ...ErrorSchema },
        429: { description: '좋아요 한도 초과', ...ErrorSchema },
      },
    },
  }, async (request, reply) => {
    if (request.user!.grade < 2) {
      return reply.status(403).send({ error: '좋아요는 Lv.2 이상만 사용 가능합니다.' })
    }

    const comment = await prisma.comment.findUnique({ where: { id: request.params.id, isDeleted: false } })
    if (!comment) return reply.status(404).send({ error: '댓글을 찾을 수 없습니다.' })
    if (comment.authorId === request.user!.id) {
      return reply.status(400).send({ error: '본인 댓글에는 좋아요를 누를 수 없습니다.' })
    }

    const existing = await prisma.like.findUnique({
      where: { actorId_commentId: { actorId: request.user!.id, commentId: comment.id } },
    })

    if (existing) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await prisma.$transaction(async (tx: any) => {
        await tx.like.delete({ where: { id: existing.id } })
        await tx.comment.update({ where: { id: comment.id }, data: { likeCount: { decrement: 1 } } })
      })
      await addPoints(comment.authorId, 'like_cancelled_comment', comment.id)
      return reply.send({ liked: false })
    } else {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await prisma.$transaction(async (tx: any) => {
        await tx.like.create({ data: { actorId: request.user!.id, commentId: comment.id } })
        await tx.comment.update({ where: { id: comment.id }, data: { likeCount: { increment: 1 } } })
      })
      await addPoints(comment.authorId, 'like_received_comment', comment.id)
      return reply.send({ liked: true })
    }
  })
}
