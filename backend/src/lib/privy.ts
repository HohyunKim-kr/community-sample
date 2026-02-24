import { createRemoteJWKSet, jwtVerify } from 'jose'
import { env } from '../config/env'

// Privy JWKS 원격 공개키 (자동 캐싱, 60분)
const jwks = createRemoteJWKSet(
  new URL(`https://auth.privy.io/api/v1/apps/${env.PRIVY_APP_ID}/jwks.json`),
  { cacheMaxAge: 60 * 60 * 1000 },
)

export interface PrivyClaims {
  user_id: string
  app_id: string
  session_id: string
  issued_at: number
  expiration: number
}

export async function verifyPrivyToken(token: string): Promise<PrivyClaims | null> {
  try {
    const { payload } = await jwtVerify(token, jwks, {
      audience: env.PRIVY_APP_ID,
    })

    return {
      user_id: payload.sub ?? '',
      app_id: (payload['aud'] as string) ?? env.PRIVY_APP_ID,
      session_id: (payload['sid'] as string) ?? '',
      issued_at: payload.iat ?? 0,
      expiration: payload.exp ?? 0,
    }
  } catch (err) {
    console.error('[Privy] 토큰 검증 실패:', err instanceof Error ? err.message : err)
    return null
  }
}
