import type { FastifyRequest, FastifyReply } from 'fastify'
import { checkRateLimit, type RateLimiterKey } from '../lib/redis'

export function withRateLimit(limiterKey: RateLimiterKey) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    if (!request.user) {
      return reply.status(401).send({ error: '인증이 필요합니다.' })
    }

    const result = await checkRateLimit(limiterKey, request.user.id)

    reply.header('X-RateLimit-Remaining', result.remaining)
    reply.header('X-RateLimit-Reset', result.reset)

    if (!result.success) {
      return reply.status(429).send({
        error: '요청 한도를 초과했습니다. 잠시 후 다시 시도하세요.',
        retryAfter: Math.ceil((result.reset - Date.now()) / 1000),
      })
    }
  }
}
