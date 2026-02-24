import type { FastifyRequest } from 'fastify'

export interface AuthUser {
  id: string
  privyDid: string
  email: string | null
  nickname: string | null
  grade: number
  totalPoints: number
  role: 'user' | 'admin' | 'super_admin'
  isBanned: boolean
}

// Fastify request에 user 추가
declare module 'fastify' {
  interface FastifyRequest {
    user?: AuthUser
  }
}

// 포인트 이유 타입
export type PointReason =
  | 'signup_bonus'
  | 'profile_complete'
  | 'post_create'
  | 'comment_create'
  | 'like_received_post'
  | 'like_received_comment'
  | 'like_cancelled_post'
  | 'like_cancelled_comment'
  | 'checkin'
  | 'checkin_streak_7'
  | 'checkin_streak_30'
  | 'checkin_streak_100'
  | 'view_milestone_100'
  | 'view_milestone_500'
  | 'report_penalty'
  | 'admin_adjustment'

// 등급 임계값
export const GRADE_THRESHOLDS = {
  1: 0,
  2: 100,
  3: 500,
  4: 2000,
} as const

// 포인트 값
export const POINT_VALUES: Record<PointReason, number> = {
  signup_bonus: 30,
  profile_complete: 20,
  post_create: 5,
  comment_create: 2,
  like_received_post: 3,
  like_received_comment: 1,
  like_cancelled_post: -3,
  like_cancelled_comment: -1,
  checkin: 10,
  checkin_streak_7: 30,
  checkin_streak_30: 100,
  checkin_streak_100: 500,
  view_milestone_100: 5,
  view_milestone_500: 10,
  report_penalty: -10,
  admin_adjustment: 0,
}

// 커뮤니티 개설 조건
export const COMMUNITY_CREATE_REQUIREMENTS = {
  minGrade: 3,
  minPoints: 500,
  minDaysAfterSignup: 7,
  minPosts: 5,
  minComments: 10,
} as const
