import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { prisma } from '../lib/prisma'
import { verifyPrivyToken } from '../lib/privy'
import { addPoints } from '../services/point.service'
import { requireAuth } from '../middleware/auth'
import { ErrorSchema, BearerAuth, UserProfileSchema } from '../schemas/shared'

const onboardSchema = z.object({
  nickname: z
    .string()
    .min(2, '닉네임은 2자 이상이어야 합니다.')
    .max(20, '닉네임은 20자 이하여야 합니다.')
    .regex(/^[a-zA-Z0-9가-힣_]+$/, '닉네임은 영문, 숫자, 한글, 언더스코어만 사용 가능합니다.'),
  displayName: z.string().max(30).optional(),
})

export async function authRoutes(fastify: FastifyInstance) {
  // ─── POST /sync ─────────────────────────────────────────────────────────
  fastify.post('/sync', {
    schema: {
      tags: ['Auth'],
      summary: 'Privy 인증 후 유저 동기화',
      description: '`Authorization: Bearer <privy_token>` 으로 호출합니다. 최초 호출 시 유저를 생성하고 가입 보너스(+30)를 지급합니다.',
      security: BearerAuth,
      response: {
        200: {
          description: '기존 유저 정보',
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            privyDid: { type: 'string' },
            email: { type: 'string', nullable: true },
            nickname: { type: 'string', nullable: true },
            grade: { type: 'integer' },
            totalPoints: { type: 'integer' },
            onboardingDone: { type: 'boolean' },
            isNew: { type: 'boolean', description: '신규 가입 여부' },
          },
        },
        401: { description: '유효하지 않은 Privy 토큰', ...ErrorSchema },
      },
    },
  }, async (request, reply) => {
    const authHeader = request.headers.authorization
    if (!authHeader?.startsWith('Bearer ')) {
      return reply.status(401).send({ error: '인증 토큰이 필요합니다.' })
    }

    const token = authHeader.slice(7)
    const claims = await verifyPrivyToken(token)

    if (!claims) {
      return reply.status(401).send({ error: '유효하지 않은 Privy 토큰입니다.' })
    }

    const privyDid = claims.user_id
    const email: string | undefined = undefined

    let user = await prisma.user.findUnique({ where: { privyDid } })
    let isNew = false

    if (!user) {
      user = await prisma.user.create({
        data: { privyDid, email: email ?? null },
      })
      isNew = true
      await addPoints(user.id, 'signup_bonus')
    }

    return reply.send({
      id: user.id,
      privyDid: user.privyDid,
      email: user.email,
      nickname: user.nickname,
      grade: user.grade,
      totalPoints: user.totalPoints,
      onboardingDone: user.onboardingDone,
      isNew,
    })
  })

  // ─── POST /onboard ───────────────────────────────────────────────────────
  fastify.post('/onboard', {
    preHandler: requireAuth,
    schema: {
      tags: ['Auth'],
      summary: '온보딩 — 닉네임 설정',
      description: '신규 가입 후 최초 1회 닉네임을 설정합니다. 완료 시 프로필 완성 보너스(+20)를 지급합니다.',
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
            description: '영문, 숫자, 한글, 언더스코어만 허용 (2~20자)',
            example: 'john_doe',
          },
          displayName: {
            type: 'string',
            maxLength: 30,
            description: '표시 이름 (미입력 시 닉네임과 동일)',
          },
        },
      },
      response: {
        200: {
          description: '온보딩 완료',
          ...UserProfileSchema,
        },
        400: { description: '유효성 검증 실패', ...ErrorSchema },
        401: { description: '인증 필요', ...ErrorSchema },
        409: { description: '닉네임 중복', ...ErrorSchema },
      },
    },
  }, async (request, reply) => {
    const user = request.user!
    const existingUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { onboardingDone: true },
    })

    if (existingUser?.onboardingDone) {
      return reply.status(400).send({ error: '이미 온보딩이 완료된 계정입니다.' })
    }

    const body = onboardSchema.safeParse(request.body)
    if (!body.success) {
      return reply.status(400).send({ error: body.error.flatten() })
    }

    const { nickname, displayName } = body.data

    const nicknameExists = await prisma.user.findUnique({ where: { nickname } })
    if (nicknameExists) {
      return reply.status(409).send({ error: '이미 사용 중인 닉네임입니다.' })
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        nickname,
        displayName: displayName ?? nickname,
        onboardingDone: true,
      },
    })

    await addPoints(user.id, 'profile_complete')

    return reply.send({
      id: updated.id,
      nickname: updated.nickname,
      displayName: updated.displayName,
      totalPoints: updated.totalPoints,
      grade: updated.grade,
    })
  })
}
