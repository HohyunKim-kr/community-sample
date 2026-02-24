import { env } from '../config/env'

const redisEnabled = !!(env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN)

// Redis 없이 실행 시 모든 rate limit 통과 (개발 모드)
const noopResult = { success: true, remaining: 999, reset: 0 }

export type RateLimiterKey =
  | 'postCreate'
  | 'commentCreate'
  | 'like'
  | 'checkIn'
  | 'imageUpload'
  | 'report'
  | 'profileUpdate'

type Limiter = { limit: (id: string) => Promise<{ success: boolean; remaining: number; reset: number }> }

let limiters: Record<RateLimiterKey, Limiter> | null = null

function getLimiters(): Record<RateLimiterKey, Limiter> | null {
  if (!redisEnabled) return null
  if (limiters) return limiters

  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Redis } = require('@upstash/redis')
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Ratelimit } = require('@upstash/ratelimit')

  const redis = new Redis({
    url: env.UPSTASH_REDIS_REST_URL!,
    token: env.UPSTASH_REDIS_REST_TOKEN!,
  })

  limiters = {
    postCreate: new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(10, '1 d'), prefix: 'rl:post_create' }),
    commentCreate: new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(20, '1 h'), prefix: 'rl:comment_create' }),
    like: new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(100, '1 h'), prefix: 'rl:like' }),
    checkIn: new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(1, '1 d'), prefix: 'rl:checkin' }),
    imageUpload: new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(20, '1 d'), prefix: 'rl:image_upload' }),
    report: new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(10, '1 d'), prefix: 'rl:report' }),
    profileUpdate: new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(3, '1 d'), prefix: 'rl:profile_update' }),
  }

  return limiters
}

if (redisEnabled) {
  console.log('✅ Upstash Redis 연결됨 (Rate Limiting 활성화)')
} else {
  console.warn('⚠️  UPSTASH_REDIS 미설정 — Rate Limiting 비활성화 (개발 모드)')
}

export async function checkRateLimit(
  limiterKey: RateLimiterKey,
  userId: string,
): Promise<{ success: boolean; remaining: number; reset: number }> {
  const l = getLimiters()
  if (!l) return noopResult
  const result = await l[limiterKey].limit(userId)
  return { success: result.success, remaining: result.remaining, reset: result.reset }
}
