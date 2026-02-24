import 'dotenv/config'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  // 이미 존재하는지 확인
  const existing = await prisma.board.findFirst({
    where: { slug: 'free', communityId: null },
  })

  if (existing) {
    console.log('✅ 자유게시판이 이미 존재합니다.')
    console.log(`\nNEXT_PUBLIC_FREE_BOARD_ID=${existing.id}`)
    return
  }

  const board = await prisma.board.create({
    data: {
      name: '자유게시판',
      slug: 'free',
      type: 'free',
      writePermission: 'member',
      isDefault: true,
      sortOrder: 0,
    },
  })

  console.log('✅ 자유게시판 생성 완료!')
  console.log(`\nNEXT_PUBLIC_FREE_BOARD_ID=${board.id}`)
}

main()
  .catch((e) => {
    console.error('❌ 실패:', e.message)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
