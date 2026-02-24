export interface AuthUser {
  id: string
  privyDid: string
  email: string | null
  nickname: string | null
  displayName: string | null
  avatarUrl: string | null
  bio: string | null
  grade: 1 | 2 | 3 | 4
  totalPoints: number
  role: 'user' | 'admin' | 'super_admin'
  onboardingDone: boolean
}

export interface UserProfile {
  id: string
  nickname: string | null
  displayName: string | null
  avatarUrl: string | null
  bio: string | null
  grade: number
  totalPoints: number
  role?: string
  createdAt: string
  _count?: { posts: number; comments: number }
}

export interface Community {
  id: string
  slug: string
  name: string
  description: string | null
  coverUrl: string | null
  memberCount: number
  visibility: 'public' | 'private'
  joinCondition: 'anyone' | 'approval' | 'grade_2' | 'grade_3'
  postCondition: 'anyone' | 'member'
  isActive: boolean
  createdAt: string
  ownerId?: string
  owner: { nickname: string | null; avatarUrl: string | null }
  boards?: Board[]
  myMembership?: { role: string; status: string } | null
}

export interface Board {
  id: string
  name: string
  slug: string
  type: 'general' | 'notice' | 'free'
  writePermission: 'member' | 'admin_only'
  sortOrder: number
}

export interface Post {
  id: string
  boardId: string
  title: string
  content?: string
  viewCount: number
  likeCount: number
  commentCount: number
  isPinned: boolean
  isDeleted?: boolean
  isLiked?: boolean
  createdAt: string
  updatedAt?: string
  author: {
    id?: string
    nickname: string | null
    avatarUrl: string | null
    grade: number
  }
  images?: PostImage[]
}

export interface PostImage {
  id: string
  url: string
  sortOrder: number
}

export interface Comment {
  id: string
  postId: string
  parentId: string | null
  content: string
  likeCount: number
  createdAt: string
  updatedAt: string
  author: {
    id: string
    nickname: string | null
    avatarUrl: string | null
    grade: number
  }
  replies?: Comment[]
}

export interface PointHistory {
  id: string
  delta: number
  balance: number
  reason: string
  createdAt: string
}

export interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface PaginatedResponse<T> {
  data: T[]
  pagination: Pagination
}

export const GRADE_LABELS: Record<number, string> = {
  1: '새싹',
  2: '멤버',
  3: '활동가',
  4: '시니어',
}

export const GRADE_COLORS: Record<number, string> = {
  1: 'text-gray-500 bg-gray-100',
  2: 'text-emerald-600 bg-emerald-50',
  3: 'text-amber-600 bg-amber-50',
  4: 'text-purple-600 bg-purple-50',
}
