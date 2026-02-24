import { prisma } from '../lib/prisma'

type SuspiciousType =
  | 'rapid_points'
  | 'bot_likes'
  | 'rapid_delete'

export async function flagSuspiciousActivity(
  userId: string,
  type: SuspiciousType,
  detail: Record<string, string | number | boolean | null>,
): Promise<void> {
  await prisma.suspiciousActivity.create({
    data: {
      userId,
      type,
      detail: detail as object,
    },
  })
}

// 가입 후 1시간 내 포인트 100 이상 획득 여부 체크
export async function checkRapidPoints(userId: string): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { createdAt: true, totalPoints: true },
  })

  if (!user) return

  const hourAfterSignup = new Date(user.createdAt.getTime() + 60 * 60 * 1000)
  const now = new Date()

  if (now < hourAfterSignup && user.totalPoints >= 100) {
    await flagSuspiciousActivity(userId, 'rapid_points', {
      totalPoints: user.totalPoints,
      minutesSinceSignup: Math.floor((now.getTime() - user.createdAt.getTime()) / 60000),
    })
  }
}

// 24시간 내 좋아요 수신 50개 이상 체크
export async function checkBotLikes(userId: string): Promise<void> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000)

  const recentLikes = await prisma.like.count({
    where: {
      post: { authorId: userId },
      createdAt: { gte: since },
    },
  })

  if (recentLikes >= 50) {
    await flagSuspiciousActivity(userId, 'bot_likes', {
      likesIn24h: recentLikes,
    })
  }
}
