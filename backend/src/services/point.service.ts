import { prisma } from '../lib/prisma'
import { GRADE_THRESHOLDS, POINT_VALUES, type PointReason } from '../types'

export async function addPoints(
  userId: string,
  reason: PointReason,
  refId?: string,
  customDelta?: number,
  metadata?: Record<string, string | number | boolean | null>,
): Promise<{ newBalance: number; newGrade: number }> {
  const delta = customDelta ?? POINT_VALUES[reason]

  const result = await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUniqueOrThrow({
      where: { id: userId },
      select: { totalPoints: true, grade: true },
    })

    const newBalance = Math.max(0, user.totalPoints + delta)

    await tx.pointHistory.create({
      data: {
        userId,
        delta,
        balance: newBalance,
        reason,
        refId,
        metadata: metadata ? (metadata as object) : undefined,
      },
    })

    const newGrade = calculateGrade(newBalance)

    await tx.user.update({
      where: { id: userId },
      data: {
        totalPoints: newBalance,
        grade: newGrade,
      },
    })

    return { newBalance, newGrade }
  })

  return result
}

export function calculateGrade(points: number): number {
  if (points >= GRADE_THRESHOLDS[4]) return 4
  if (points >= GRADE_THRESHOLDS[3]) return 3
  if (points >= GRADE_THRESHOLDS[2]) return 2
  return 1
}

// 조회수 마일스톤 포인트 지급 (중복 방지)
export async function checkViewMilestone(
  postId: string,
  authorId: string,
  viewCount: number,
): Promise<void> {
  const milestones = [
    { count: 100, reason: 'view_milestone_100' as PointReason },
    { count: 500, reason: 'view_milestone_500' as PointReason },
  ]

  for (const milestone of milestones) {
    if (viewCount >= milestone.count) {
      const existing = await prisma.pointHistory.findFirst({
        where: {
          userId: authorId,
          reason: milestone.reason,
          refId: postId,
        },
      })

      if (!existing) {
        await addPoints(authorId, milestone.reason, postId)
      }
    }
  }
}
