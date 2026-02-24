import 'dotenv/config' // .env 로드 (환경 변수 검증 전)
import './config/env' // 환경 변수 검증
import { buildApp } from './app'

const app = buildApp()

const start = async () => {
  try {
    const port = parseInt(process.env.PORT ?? '3001')
    await app.listen({ port, host: '0.0.0.0' })
    console.log(`🚀 서버 실행 중: http://localhost:${port}`)
  } catch (err) {
    app.log.error(err)
    process.exit(1)
  }
}

start()
