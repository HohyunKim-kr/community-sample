import { prisma } from '../lib/prisma'
import { addPoints } from './point.service'

export async function processCheckIn(
  userId: string,
): Promise<{ alreadyChecked: boolean; streak: number; bonusGranted: boolean }> {
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const existing = await prisma.checkIn.findUnique({
    where: {
      userId_checkedDate: {
        userId,
        checkedDate: today,
      },
    },
  })

  if (existing) {
    return { alreadyChecked: true, streak: existing.streak, bonusGranted: false }
  }

  // 어제 출석 여부 확인 (연속 출석 계산)
  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)

  const yesterdayCheckIn = await prisma.checkIn.findUnique({
    where: {
      userId_checkedDate: {
        userId,
        checkedDate: yesterday,
      },
    },
  })

  const streak = yesterdayCheckIn ? yesterdayCheckIn.streak + 1 : 1

  // 연속 출석 보너스 확인
  const streakBonusReasons: Array<{ days: number; reason: 'checkin_streak_7' | 'checkin_streak_30' | 'checkin_streak_100' }> = [
    { days: 7, reason: 'checkin_streak_7' },
    { days: 30, reason: 'checkin_streak_30' },
    { days: 100, reason: 'checkin_streak_100' },
  ]

  const bonusReason = streakBonusReasons.find((b) => streak === b.days)?.reason ?? null
  const bonusGranted = bonusReason !== null

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await prisma.$transaction(async (tx: any) => {
    await tx.checkIn.create({
      data: {
        userId,
        checkedDate: today,
        streak,
        bonusGranted,
      },
    })
  })

  // 기본 출석 포인트
  await addPoints(userId, 'checkin')

  // 연속 출석 보너스
  if (bonusReason) {
    await addPoints(userId, bonusReason)
  }

  return { alreadyChecked: false, streak, bonusGranted }
}
