import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { prisma } from '../lib/prisma'
import { supabase, STORAGE_BUCKETS } from '../lib/supabase'
import { requireAuth } from '../middleware/auth'
import { withRateLimit } from '../middleware/rateLimit'
import { processCheckIn } from '../services/checkin.service'
import { addPoints } from '../services/point.service'
import {
  ErrorSchema,
  BearerAuth,
  UserProfileSchema,
  PaginationSchema,
  PaginationQuerySchema,
} from '../schemas/shared'

const profileUpdateSchema = z.object({
  displayName: z.string().min(1).max(30).optional(),
  bio: z.string().max(200).optional(),
})

const nicknameUpdateSchema = z.object({
  nickname: z
    .string()
    .min(2)
    .max(20)
    .regex(/^[a-zA-Z0-9가-힣_]+$/),
})

export async function userRoutes(fastify: FastifyInstance) {
  // ─── GET /me ─────────────────────────────────────────────────────────────
  fastify.get('/me', {
    preHandler: requireAuth,
    schema: {
      tags: ['Users'],
      summary: '내 프로필 조회',
      security: BearerAuth,
      response: {
        200: { description: '내 프로필', ...UserProfileSchema },
        401: { description: '인증 필요', ...ErrorSchema },
      },
    },
  }, async (request, reply) => {
    const user = await prisma.user.findUnique({
      where: { id: request.user!.id },
      select: {
        id: true,
        email: true,
        nickname: true,
        displayName: true,
        avatarUrl: true,
        bio: true,
        grade: true,
        totalPoints: true,
        role: true,
        createdAt: true,
        nicknameChangedAt: true,
        _count: { select: { posts: true, comments: true } },
      },
    })
    return reply.send(user)
  })

  // ─── GET /:id ─────────────────────────────────────────────────────────────
  fastify.get<{ Params: { id: string } }>('/:id', {
    schema: {
      tags: ['Users'],
      summary: '타인 프로필 조회',
      params: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'string', format: 'uuid', description: '유저 UUID' },
        },
      },
      response: {
        200: { description: '유저 프로필', ...UserProfileSchema },
        404: { description: '유저 없음', ...ErrorSchema },
      },
    },
  }, async (request, reply) => {
    const user = await prisma.user.findUnique({
      where: { id: request.params.id },
      select: {
        id: true,
        nickname: true,
        displayName: true,
        avatarUrl: true,
        bio: true,
        grade: true,
        totalPoints: true,
        createdAt: true,
        _count: { select: { posts: true, comments: true } },
      },
    })
    if (!user) return reply.status(404).send({ error: '유저를 찾을 수 없습니다.' })
    return reply.send(user)
  })

  // ─── PATCH /me ───────────────────────────────────────────────────────────
  fastify.patch('/me', {
    preHandler: [requireAuth, withRateLimit('profileUpdate')],
    schema: {
      tags: ['Users'],
      summary: '프로필 수정 (닉네임 제외)',
      description: '하루 3회 제한. 최초 bio 설정 시 프로필 완성 보너스(+20) 지급.',
      security: BearerAuth,
      body: {
        type: 'object',
        properties: {
          displayName: { type: 'string', minLength: 1, maxLength: 30, description: '표시 이름' },
          bio: { type: 'string', maxLength: 200, description: '자기소개 (최대 200자)' },
        },
      },
      response: {
        200: {
          description: '수정된 프로필',
          type: 'object',
          properties: {
            displayName: { type: 'string', nullable: true },
            bio: { type: 'string', nullable: true },
          },
        },
        400: { description: '유효성 오류', ...ErrorSchema },
        401: { description: '인증 필요', ...ErrorSchema },
        429: { description: '요청 한도 초과', ...ErrorSchema },
      },
    },
  }, async (request, reply) => {
    const body = profileUpdateSchema.safeParse(request.body)
    if (!body.success) {
      return reply.status(400).send({ error: body.error.flatten() })
    }

    const updated = await prisma.user.update({
      where: { id: request.user!.id },
      data: body.data,
    })

    if (body.data.bio) {
      const alreadyBonused = await prisma.pointHistory.findFirst({
        where: { userId: request.user!.id, reason: 'profile_complete' },
      })
      if (!alreadyBonused) {
        await addPoints(request.user!.id, 'profile_complete')
      }
    }

    return reply.send({ displayName: updated.displayName, bio: updated.bio })
  })

  // ─── PATCH /me/nickname ──────────────────────────────────────────────────
  fastify.patch('/me/nickname', {
    preHandler: requireAuth,
    schema: {
      tags: ['Users'],
      summary: '닉네임 변경',
      description: '30일에 1회만 변경 가능합니다.',
      security: BearerAuth,
      body: {
        type: 'object',
        required: ['nickname'],
        properties: {
          nickname: {
            type: 'string',
            minLength: 2,
            maxLength: 20,
            pattern: '^[a-zA-Z0-9가-힣_]+$',
            description: '새 닉네임 (2~20자, 영문/숫자/한글/언더스코어)',
          },
        },
      },
      response: {
        200: {
          description: '변경된 닉네임',
          type: 'object',
          properties: { nickname: { type: 'string' } },
        },
        400: { description: '유효성 오류', ...ErrorSchema },
        401: { description: '인증 필요', ...ErrorSchema },
        409: { description: '닉네임 중복', ...ErrorSchema },
        429: { description: '30일 제한 (변경 불가 기간)', ...ErrorSchema },
      },
    },
  }, async (request, reply) => {
    const body = nicknameUpdateSchema.safeParse(request.body)
    if (!body.success) {
      return reply.status(400).send({ error: body.error.flatten() })
    }

    const user = await prisma.user.findUnique({
      where: { id: request.user!.id },
      select: { nicknameChangedAt: true },
    })

    if (user?.nicknameChangedAt) {
      const daysSince =
        (Date.now() - user.nicknameChangedAt.getTime()) / (1000 * 60 * 60 * 24)
      if (daysSince < 30) {
        const daysLeft = Math.ceil(30 - daysSince)
        return reply
          .status(429)
          .send({ error: `닉네임은 30일에 1회만 변경 가능합니다. ${daysLeft}일 후 변경 가능합니다.` })
      }
    }

    const nicknameExists = await prisma.user.findUnique({ where: { nickname: body.data.nickname } })
    if (nicknameExists && nicknameExists.id !== request.user!.id) {
      return reply.status(409).send({ error: '이미 사용 중인 닉네임입니다.' })
    }

    await prisma.user.update({
      where: { id: request.user!.id },
      data: { nickname: body.data.nickname, nicknameChangedAt: new Date() },
    })

    return reply.send({ nickname: body.data.nickname })
  })

  // ─── POST /me/avatar ─────────────────────────────────────────────────────
  fastify.post('/me/avatar', {
    preHandler: [requireAuth, withRateLimit('imageUpload')],
    schema: {
      tags: ['Users'],
      summary: '아바타 이미지 업로드',
      description: 'multipart/form-data로 이미지를 전송합니다. 최대 5MB, jpg/png/webp/gif 허용. 하루 20회 제한.',
      security: BearerAuth,
      consumes: ['multipart/form-data'],
      body: {
        type: 'object',
        properties: {
          file: { type: 'string', format: 'binary', description: '이미지 파일' },
        },
      },
      response: {
        200: {
          description: '업로드된 아바타 URL',
          type: 'object',
          properties: { avatarUrl: { type: 'string', format: 'uri' } },
        },
        400: { description: '파일 없음 / 형식 오류 / 크기 초과', ...ErrorSchema },
        401: { description: '인증 필요', ...ErrorSchema },
        429: { description: '업로드 한도 초과', ...ErrorSchema },
      },
    },
  }, async (request, reply) => {
    const data = await request.file()
    if (!data) return reply.status(400).send({ error: '파일이 없습니다.' })

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
    if (!allowedTypes.includes(data.mimetype)) {
      return reply.status(400).send({ error: '지원하지 않는 파일 형식입니다.' })
    }

    const chunks: Buffer[] = []
    for await (const chunk of data.file) {
      chunks.push(chunk as Buffer)
    }
    const buffer = Buffer.concat(chunks)

    if (buffer.length > 5 * 1024 * 1024) {
      return reply.status(400).send({ error: '파일 크기는 5MB 이하여야 합니다.' })
    }

    const ext = data.mimetype.split('/')[1]
    const path = `${request.user!.id}/avatar.${ext}`

    const { error } = await supabase.storage
      .from(STORAGE_BUCKETS.AVATARS)
      .upload(path, buffer, { contentType: data.mimetype, upsert: true })

    if (error) return reply.status(500).send({ error: '이미지 업로드에 실패했습니다.' })

    const { data: urlData } = supabase.storage
      .from(STORAGE_BUCKETS.AVATARS)
      .getPublicUrl(path)

    await prisma.user.update({
      where: { id: request.user!.id },
      data: { avatarUrl: urlData.publicUrl },
    })

    return reply.send({ avatarUrl: urlData.publicUrl })
  })

  // ─── POST /me/checkin ────────────────────────────────────────────────────
  fastify.post('/me/checkin', {
    preHandler: [requireAuth, withRateLimit('checkIn')],
    schema: {
      tags: ['Users'],
      summary: '출석 체크',
      description: `하루 1회, 자정(KST) 기준 리셋.
- 기본: +10 포인트
- 7일 연속: +30 포인트 추가
- 30일 연속: +100 포인트 추가
- 100일 연속: +500 포인트 추가`,
      security: BearerAuth,
      response: {
        200: {
          description: '출석 체크 완료',
          type: 'object',
          properties: {
            streak: { type: 'integer', description: '연속 출석일' },
            bonusGranted: { type: 'boolean', description: '연속 보너스 지급 여부' },
            message: { type: 'string' },
          },
        },
        401: { description: '인증 필요', ...ErrorSchema },
        409: { description: '오늘 이미 체크인 완료', ...ErrorSchema },
        429: { description: '요청 한도 초과', ...ErrorSchema },
      },
    },
  }, async (request, reply) => {
    const result = await processCheckIn(request.user!.id)

    if (result.alreadyChecked) {
      return reply.status(409).send({ error: '오늘은 이미 출석체크를 완료했습니다.' })
    }

    return reply.send({
      streak: result.streak,
      bonusGranted: result.bonusGranted,
      message: result.bonusGranted
        ? `🎉 ${result.streak}일 연속 출석 보너스를 받았습니다!`
        : `출석체크 완료! (${result.streak}일 연속)`,
    })
  })

  // ─── GET /me/points ──────────────────────────────────────────────────────
  fastify.get('/me/points', {
    preHandler: requireAuth,
    schema: {
      tags: ['Users'],
      summary: '포인트 이력 조회',
      security: BearerAuth,
      querystring: {
        ...PaginationQuerySchema,
      },
      response: {
        200: {
          description: '포인트 이력 목록',
          type: 'object',
          properties: {
            data: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string', format: 'uuid' },
                  delta: { type: 'integer', description: '변동량 (양수: 획득, 음수: 차감)' },
                  balance: { type: 'integer', description: '변동 후 잔액' },
                  reason: { type: 'string', description: '변동 사유' },
                  createdAt: { type: 'string', format: 'date-time' },
                },
              },
            },
            pagination: PaginationSchema,
          },
        },
        401: { description: '인증 필요', ...ErrorSchema },
      },
    },
  }, async (request, reply) => {
    const query = request.query as { page?: string; limit?: string }
    const page = parseInt(query.page ?? '1')
    const limit = Math.min(parseInt(query.limit ?? '20'), 50)
    const skip = (page - 1) * limit

    const [history, total] = await Promise.all([
      prisma.pointHistory.findMany({
        where: { userId: request.user!.id },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.pointHistory.count({ where: { userId: request.user!.id } }),
    ])

    return reply.send({
      data: history,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    })
  })
}
