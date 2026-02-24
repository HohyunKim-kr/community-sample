import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { prisma } from '../lib/prisma'
import { requireAuth, optionalAuth } from '../middleware/auth'
import { COMMUNITY_CREATE_REQUIREMENTS } from '../types'
import {
  ErrorSchema,
  BearerAuth,
  CommunitySummarySchema,
  BoardSchema,
  PaginationSchema,
  PaginationQuerySchema,
} from '../schemas/shared'

const createCommunitySchema = z.object({
  slug: z
    .string()
    .min(3)
    .max(50)
    .regex(/^[a-z0-9-]+$/, 'slug는 소문자, 숫자, 하이픈만 사용 가능합니다.'),
  name: z.string().min(2).max(50),
  description: z.string().max(500).optional(),
  visibility: z.enum(['public', 'private']).default('public'),
  joinCondition: z.enum(['anyone', 'approval', 'grade_2', 'grade_3']).default('anyone'),
  postCondition: z.enum(['anyone', 'member']).default('member'),
})

const updateCommunitySchema = createCommunitySchema.omit({ slug: true }).partial()

const CommunityDetailSchema = {
  type: 'object',
  properties: {
    ...CommunitySummarySchema.properties,
    visibility: { type: 'string', enum: ['public', 'private'] },
    joinCondition: { type: 'string', enum: ['anyone', 'approval', 'grade_2', 'grade_3'] },
    postCondition: { type: 'string', enum: ['anyone', 'member'] },
    isActive: { type: 'boolean' },
    boards: { type: 'array', items: BoardSchema },
    _count: {
      type: 'object',
      properties: { members: { type: 'integer' } },
    },
  },
} as const

export async function communityRoutes(fastify: FastifyInstance) {
  // ─── GET / ───────────────────────────────────────────────────────────────
  fastify.get('/', {
    schema: {
      tags: ['Communities'],
      summary: '커뮤니티 목록',
      description: '공개 커뮤니티 목록을 멤버 수 내림차순으로 조회합니다.',
      querystring: {
        type: 'object',
        properties: {
          ...PaginationQuerySchema.properties,
          search: { type: 'string', description: '이름/설명 검색어' },
        },
      },
      response: {
        200: {
          description: '커뮤니티 목록',
          type: 'object',
          properties: {
            data: { type: 'array', items: CommunitySummarySchema },
            pagination: PaginationSchema,
          },
        },
      },
    },
  }, async (request, reply) => {
    const query = request.query as { page?: string; limit?: string; search?: string }
    const page = parseInt(query.page ?? '1')
    const limit = Math.min(parseInt(query.limit ?? '20'), 50)
    const skip = (page - 1) * limit

    const where = {
      isActive: true,
      visibility: 'public' as const,
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' as const } },
              { description: { contains: query.search, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    }

    const [communities, total] = await Promise.all([
      prisma.community.findMany({
        where,
        select: {
          id: true,
          slug: true,
          name: true,
          description: true,
          coverUrl: true,
          memberCount: true,
          createdAt: true,
          owner: { select: { nickname: true, avatarUrl: true } },
        },
        orderBy: { memberCount: 'desc' },
        skip,
        take: limit,
      }),
      prisma.community.count({ where }),
    ])

    return reply.send({
      data: communities,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    })
  })

  // ─── POST / ──────────────────────────────────────────────────────────────
  fastify.post('/', {
    preHandler: requireAuth,
    schema: {
      tags: ['Communities'],
      summary: '커뮤니티 개설',
      description: `**개설 조건 (모두 충족 필요):**
- Lv.3 이상 (포인트 500+)
- 가입 후 7일 이상 경과
- 게시글 5개 이상 작성
- 댓글 10개 이상 작성
- 정지 이력 없음

개설 시 기본 게시판 3개(공지/자유/일반)가 자동으로 생성됩니다.`,
      security: BearerAuth,
      body: {
        type: 'object',
        required: ['slug', 'name'],
        properties: {
          slug: {
            type: 'string',
            minLength: 3,
            maxLength: 50,
            pattern: '^[a-z0-9-]+$',
            description: 'URL 식별자 (소문자, 숫자, 하이픈만 허용)',
            example: 'my-community',
          },
          name: { type: 'string', minLength: 2, maxLength: 50, description: '커뮤니티 이름', example: '내 커뮤니티' },
          description: { type: 'string', maxLength: 500, description: '커뮤니티 설명' },
          visibility: {
            type: 'string',
            enum: ['public', 'private'],
            default: 'public',
            description: 'public: 공개 / private: 비공개',
          },
          joinCondition: {
            type: 'string',
            enum: ['anyone', 'approval', 'grade_2', 'grade_3'],
            default: 'anyone',
            description: 'anyone: 누구나 / approval: 승인 필요 / grade_2: Lv.2+ / grade_3: Lv.3+',
          },
          postCondition: {
            type: 'string',
            enum: ['anyone', 'member'],
            default: 'member',
            description: 'member: 가입 멤버만 / anyone: 누구나',
          },
        },
      },
      response: {
        201: { description: '커뮤니티 개설 완료', ...CommunitySummarySchema },
        400: { description: '유효성 오류', ...ErrorSchema },
        401: { description: '인증 필요', ...ErrorSchema },
        403: { description: '개설 조건 미충족', ...ErrorSchema },
        409: { description: 'slug 중복', ...ErrorSchema },
      },
    },
  }, async (request, reply) => {
    const user = request.user!

    if (user.grade < COMMUNITY_CREATE_REQUIREMENTS.minGrade) {
      return reply.status(403).send({
        error: `커뮤니티 개설은 Lv.${COMMUNITY_CREATE_REQUIREMENTS.minGrade} 이상만 가능합니다.`,
      })
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: {
        createdAt: true,
        _count: { select: { posts: true, comments: true } },
      },
    })

    if (!dbUser) return reply.status(404).send({ error: '유저를 찾을 수 없습니다.' })

    const isAdmin = user.role === 'admin' || user.role === 'super_admin'

    if (!isAdmin) {
      const daysSinceSignup = (Date.now() - dbUser.createdAt.getTime()) / (1000 * 60 * 60 * 24)
      if (daysSinceSignup < COMMUNITY_CREATE_REQUIREMENTS.minDaysAfterSignup) {
        return reply.status(403).send({ error: `커뮤니티 개설은 가입 후 ${COMMUNITY_CREATE_REQUIREMENTS.minDaysAfterSignup}일 이후 가능합니다.` })
      }
      if (dbUser._count.comments < COMMUNITY_CREATE_REQUIREMENTS.minComments) {
        return reply.status(403).send({ error: `커뮤니티 개설을 위해 댓글 ${COMMUNITY_CREATE_REQUIREMENTS.minComments}개 이상 작성이 필요합니다.` })
      }
    }

    const body = createCommunitySchema.safeParse(request.body)
    if (!body.success) return reply.status(400).send({ error: body.error.flatten() })

    const { slug, name, description, visibility, joinCondition, postCondition } = body.data

    const slugExists = await prisma.community.findUnique({ where: { slug } })
    if (slugExists) return reply.status(409).send({ error: '이미 사용 중인 slug입니다.' })

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const community = await prisma.$transaction(async (tx: any) => {
      const newCommunity = await tx.community.create({
        data: { slug, name, description, ownerId: user.id, visibility, joinCondition, postCondition, memberCount: 1 },
      })
      await tx.communityMember.create({
        data: { communityId: newCommunity.id, userId: user.id, role: 'admin', status: 'active' },
      })
      await tx.board.createMany({
        data: [
          { communityId: newCommunity.id, name: '공지사항', slug: 'notice', type: 'notice', writePermission: 'admin_only', sortOrder: 0 },
          { communityId: newCommunity.id, name: '자유게시판', slug: 'free', type: 'free', writePermission: 'member', sortOrder: 1 },
          { communityId: newCommunity.id, name: '일반', slug: 'general', type: 'general', writePermission: 'member', sortOrder: 2 },
        ],
      })
      return newCommunity
    })

    return reply.status(201).send(community)
  })

  // ─── GET /:slug ──────────────────────────────────────────────────────────
  fastify.get<{ Params: { slug: string } }>('/:slug', {
    preHandler: optionalAuth,
    schema: {
      tags: ['Communities'],
      summary: '커뮤니티 상세 조회',
      params: {
        type: 'object',
        required: ['slug'],
        properties: { slug: { type: 'string', description: '커뮤니티 slug', example: 'my-community' } },
      },
      response: {
        200: { description: '커뮤니티 상세', ...CommunityDetailSchema },
        404: { description: '커뮤니티 없음', ...ErrorSchema },
      },
    },
  }, async (request, reply) => {
    const community = await prisma.community.findUnique({
      where: { slug: request.params.slug },
      include: {
        owner: { select: { nickname: true, avatarUrl: true } },
        boards: { orderBy: { sortOrder: 'asc' } },
        _count: { select: { members: true } },
      },
    })

    if (!community || !community.isActive) {
      return reply.status(404).send({ error: '커뮤니티를 찾을 수 없습니다.' })
    }

    // 현재 유저의 멤버십 상태 포함
    let myMembership = null
    if (request.user) {
      myMembership = await prisma.communityMember.findUnique({
        where: { communityId_userId: { communityId: community.id, userId: request.user.id } },
        select: { role: true, status: true },
      })
    }

    return reply.send({ ...community, myMembership })
  })

  // ─── PATCH /:slug ────────────────────────────────────────────────────────
  fastify.patch<{ Params: { slug: string } }>('/:slug', {
    preHandler: requireAuth,
    schema: {
      tags: ['Communities'],
      summary: '커뮤니티 수정',
      description: '커뮤니티 개설자 또는 플랫폼 Admin만 수정 가능합니다.',
      security: BearerAuth,
      params: {
        type: 'object',
        required: ['slug'],
        properties: { slug: { type: 'string', description: '커뮤니티 slug' } },
      },
      body: {
        type: 'object',
        properties: {
          name: { type: 'string', minLength: 2, maxLength: 50 },
          description: { type: 'string', maxLength: 500 },
          visibility: { type: 'string', enum: ['public', 'private'] },
          joinCondition: { type: 'string', enum: ['anyone', 'approval', 'grade_2', 'grade_3'] },
          postCondition: { type: 'string', enum: ['anyone', 'member'] },
        },
      },
      response: {
        200: { description: '수정 완료', ...CommunitySummarySchema },
        401: { description: '인증 필요', ...ErrorSchema },
        403: { description: '권한 없음', ...ErrorSchema },
        404: { description: '커뮤니티 없음', ...ErrorSchema },
      },
    },
  }, async (request, reply) => {
    const community = await prisma.community.findUnique({ where: { slug: request.params.slug } })
    if (!community) return reply.status(404).send({ error: '커뮤니티를 찾을 수 없습니다.' })

    const isOwner = community.ownerId === request.user!.id
    const isSuperAdmin = request.user!.role === 'admin' || request.user!.role === 'super_admin'
    if (!isOwner && !isSuperAdmin) {
      return reply.status(403).send({ error: '커뮤니티 관리자만 수정할 수 있습니다.' })
    }

    const body = updateCommunitySchema.safeParse(request.body)
    if (!body.success) return reply.status(400).send({ error: body.error.flatten() })

    const updated = await prisma.community.update({ where: { id: community.id }, data: body.data })
    return reply.send(updated)
  })

  // ─── POST /:slug/join ────────────────────────────────────────────────────
  fastify.post<{ Params: { slug: string } }>('/:slug/join', {
    preHandler: requireAuth,
    schema: {
      tags: ['Communities'],
      summary: '커뮤니티 가입',
      description: '가입 조건(등급, 승인 방식)에 따라 즉시 가입 또는 승인 대기 상태가 됩니다.',
      security: BearerAuth,
      params: {
        type: 'object',
        required: ['slug'],
        properties: { slug: { type: 'string', description: '커뮤니티 slug' } },
      },
      response: {
        200: {
          description: '가입 결과',
          type: 'object',
          properties: {
            status: { type: 'string', enum: ['active', 'pending'], description: 'active: 가입 완료 / pending: 승인 대기' },
            message: { type: 'string' },
          },
        },
        401: { description: '인증 필요', ...ErrorSchema },
        403: { description: '등급 조건 미충족', ...ErrorSchema },
        404: { description: '커뮤니티 없음', ...ErrorSchema },
        409: { description: '이미 가입함', ...ErrorSchema },
      },
    },
  }, async (request, reply) => {
    const community = await prisma.community.findUnique({ where: { slug: request.params.slug } })
    if (!community || !community.isActive) {
      return reply.status(404).send({ error: '커뮤니티를 찾을 수 없습니다.' })
    }

    const gradeRequired = community.joinCondition === 'grade_2' ? 2 : community.joinCondition === 'grade_3' ? 3 : 1
    if (request.user!.grade < gradeRequired) {
      return reply.status(403).send({ error: `이 커뮤니티는 Lv.${gradeRequired} 이상만 가입 가능합니다.` })
    }

    const existing = await prisma.communityMember.findUnique({
      where: { communityId_userId: { communityId: community.id, userId: request.user!.id } },
    })
    if (existing) return reply.status(409).send({ error: '이미 가입한 커뮤니티입니다.' })

    const status = community.joinCondition === 'approval' ? 'pending' : 'active'

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await prisma.$transaction(async (tx: any) => {
      await tx.communityMember.create({
        data: { communityId: community.id, userId: request.user!.id, status },
      })
      if (status === 'active') {
        await tx.community.update({ where: { id: community.id }, data: { memberCount: { increment: 1 } } })
      }
    })

    return reply.send({
      status,
      message: status === 'pending' ? '가입 신청이 완료되었습니다. 승인을 기다려주세요.' : '가입이 완료되었습니다.',
    })
  })

  // ─── DELETE /:slug/leave ─────────────────────────────────────────────────
  fastify.delete<{ Params: { slug: string } }>('/:slug/leave', {
    preHandler: requireAuth,
    schema: {
      tags: ['Communities'],
      summary: '커뮤니티 탈퇴',
      description: '커뮤니티 개설자는 탈퇴할 수 없습니다.',
      security: BearerAuth,
      params: {
        type: 'object',
        required: ['slug'],
        properties: { slug: { type: 'string', description: '커뮤니티 slug' } },
      },
      response: {
        200: {
          description: '탈퇴 완료',
          type: 'object',
          properties: { message: { type: 'string' } },
        },
        400: { description: '탈퇴 불가 (개설자 또는 미가입)', ...ErrorSchema },
        401: { description: '인증 필요', ...ErrorSchema },
        404: { description: '커뮤니티 없음', ...ErrorSchema },
      },
    },
  }, async (request, reply) => {
    const community = await prisma.community.findUnique({ where: { slug: request.params.slug } })
    if (!community) return reply.status(404).send({ error: '커뮤니티를 찾을 수 없습니다.' })
    if (community.ownerId === request.user!.id) {
      return reply.status(400).send({ error: '커뮤니티 개설자는 탈퇴할 수 없습니다.' })
    }

    const member = await prisma.communityMember.findUnique({
      where: { communityId_userId: { communityId: community.id, userId: request.user!.id } },
    })
    if (!member) return reply.status(400).send({ error: '가입된 커뮤니티가 아닙니다.' })

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await prisma.$transaction(async (tx: any) => {
      await tx.communityMember.delete({
        where: { communityId_userId: { communityId: community.id, userId: request.user!.id } },
      })
      if (member.status === 'active') {
        await tx.community.update({ where: { id: community.id }, data: { memberCount: { decrement: 1 } } })
      }
    })

    return reply.send({ message: '커뮤니티를 탈퇴했습니다.' })
  })
}
