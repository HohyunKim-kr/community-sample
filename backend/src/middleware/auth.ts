import type { FastifyRequest, FastifyReply } from 'fastify'
import { verifyPrivyToken } from '../lib/privy'
import { prisma } from '../lib/prisma'

export async function requireAuth(request: FastifyRequest, reply: FastifyReply) {
  const authHeader = request.headers.authorization
  if (!authHeader?.startsWith('Bearer ')) {
    return reply.status(401).send({ error: '인증이 필요합니다.' })
  }

  const token = authHeader.slice(7)
  const claims = await verifyPrivyToken(token)

  if (!claims) {
    return reply.status(401).send({ error: '유효하지 않은 토큰입니다.' })
  }

  const user = await prisma.user.findUnique({
    where: { privyDid: claims.user_id },
    select: {
      id: true,
      privyDid: true,
      email: true,
      nickname: true,
      grade: true,
      totalPoints: true,
      role: true,
      isBanned: true,
      banUntil: true,
    },
  })

  if (!user) {
    return reply.status(401).send({ error: '등록되지 않은 유저입니다. /api/auth/sync를 먼저 호출하세요.' })
  }

  if (user.isBanned) {
    const now = new Date()
    if (!user.banUntil || user.banUntil > now) {
      return reply.status(403).send({ error: '이용이 정지된 계정입니다.' })
    }
  }

  request.user = {
    id: user.id,
    privyDid: user.privyDid,
    email: user.email,
    nickname: user.nickname,
    grade: user.grade,
    totalPoints: user.totalPoints,
    role: user.role as 'user' | 'admin' | 'super_admin',
    isBanned: user.isBanned,
  }
}

export async function requireAdmin(request: FastifyRequest, reply: FastifyReply) {
  await requireAuth(request, reply)
  if (!request.user) return

  if (request.user.role !== 'admin' && request.user.role !== 'super_admin') {
    return reply.status(403).send({ error: '관리자 권한이 필요합니다.' })
  }
}

export async function optionalAuth(request: FastifyRequest, _reply: FastifyReply) {
  const authHeader = request.headers.authorization
  if (!authHeader?.startsWith('Bearer ')) return

  const token = authHeader.slice(7)
  const claims = await verifyPrivyToken(token)
  if (!claims) return

  const user = await prisma.user.findUnique({
    where: { privyDid: claims.user_id },
    select: {
      id: true,
      privyDid: true,
      email: true,
      nickname: true,
      grade: true,
      totalPoints: true,
      role: true,
      isBanned: true,
    },
  })

  if (user && !user.isBanned) {
    request.user = {
      id: user.id,
      privyDid: user.privyDid,
      email: user.email,
      nickname: user.nickname,
      grade: user.grade,
      totalPoints: user.totalPoints,
      role: user.role as 'user' | 'admin' | 'super_admin',
      isBanned: user.isBanned,
    }
  }
}
