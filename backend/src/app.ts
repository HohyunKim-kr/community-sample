import Fastify from 'fastify'
import cors from '@fastify/cors'
import multipart from '@fastify/multipart'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'
import { env } from './config/env'
import { authRoutes } from './routes/auth'
import { userRoutes } from './routes/users'
import { communityRoutes } from './routes/communities'
import { postRoutes } from './routes/posts'
import { commentRoutes } from './routes/comments'

export function buildApp() {
  const app = Fastify({
    ajv: {
      customOptions: {
        strict: 'log',
        keywords: ['example'],
      },
    },
    logger: {
      level: env.NODE_ENV === 'development' ? 'info' : 'warn',
      transport:
        env.NODE_ENV === 'development'
          ? { target: 'pino-pretty', options: { colorize: true } }
          : undefined,
    },
  })

  // ─── Swagger ──────────────────────────────────────────────────────────────
  app.register(swagger, {
    openapi: {
      openapi: '3.0.3',
      info: {
        title: 'Community Platform API',
        description: `
## 커뮤니티 플랫폼 REST API

### 인증
- **Privy (Google OAuth)** 로 로그인 후 발급받은 JWT를 \`Authorization: Bearer <token>\` 헤더로 전달
- 인증이 필요한 엔드포인트는 🔒 자물쇠 아이콘으로 표시됨

### 유저 등급
| 등급 | 이름 | 포인트 |
|------|------|--------|
| Lv.1 | 새싹 | 0 ~ 99 |
| Lv.2 | 멤버 | 100 ~ 499 |
| Lv.3 | 활동가 | 500 ~ 1,999 |
| Lv.4 | 시니어 | 2,000+ |

### Rate Limiting
응답 헤더에서 남은 요청 횟수를 확인할 수 있습니다.
- \`X-RateLimit-Remaining\`: 남은 요청 횟수
- \`X-RateLimit-Reset\`: 초기화 시각 (Unix ms)
        `.trim(),
        version: '1.0.0',
        contact: {
          name: 'API Support',
        },
      },
      components: {
        securitySchemes: {
          bearerAuth: {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT',
            description: 'Privy에서 발급한 JWT 토큰',
          },
        },
      },
      tags: [
        { name: 'Auth', description: '인증 (Privy 동기화, 온보딩)' },
        { name: 'Users', description: '유저 프로필, 출석체크, 포인트' },
        { name: 'Communities', description: '커뮤니티 개설 및 관리' },
        { name: 'Posts', description: '게시글 CRUD 및 좋아요' },
        { name: 'Comments', description: '댓글 CRUD 및 좋아요' },
      ],
      servers: [
        { url: `http://localhost:${env.PORT}`, description: 'Local Dev' },
      ],
    },
  })

  app.register(swaggerUi, {
    routePrefix: '/docs',
    uiConfig: {
      docExpansion: 'list',
      deepLinking: true,
      displayRequestDuration: true,
      tryItOutEnabled: true,
      persistAuthorization: true,
    },
    staticCSP: false,
  })

  // ─── 플러그인 ──────────────────────────────────────────────────────────────
  app.register(cors, {
    origin: env.CORS_ORIGIN,
    credentials: true,
  })

  app.register(multipart, {
    limits: { fileSize: 5 * 1024 * 1024 },
  })

  // ─── 헬스 체크 ────────────────────────────────────────────────────────────
  app.get(
    '/health',
    {
      schema: {
        hide: true,
      },
    },
    async () => ({ status: 'ok', timestamp: new Date().toISOString() }),
  )

  // ─── 라우트 ───────────────────────────────────────────────────────────────
  app.register(authRoutes, { prefix: '/api/auth' })
  app.register(userRoutes, { prefix: '/api/users' })
  app.register(communityRoutes, { prefix: '/api/communities' })
  app.register(postRoutes, { prefix: '/api' })
  app.register(commentRoutes, { prefix: '/api' })

  // ─── 에러 핸들러 ─────────────────────────────────────────────────────────
  app.setErrorHandler((error, _request, reply) => {
    app.log.error(error)

    if (error.validation) {
      return reply.status(400).send({ error: '요청 형식이 올바르지 않습니다.', detail: error.validation })
    }

    const statusCode = error.statusCode ?? 500
    return reply.status(statusCode).send({
      error: statusCode === 500 ? '서버 오류가 발생했습니다.' : error.message,
    })
  })

  return app
}
