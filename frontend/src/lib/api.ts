import type { AuthUser, UserProfile, Community, Post, Comment, PointHistory, PaginatedResponse } from '@/types'

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

async function request<T>(
  path: string,
  options: RequestInit & { token?: string } = {},
): Promise<T> {
  const { token, ...init } = options

  const headers: Record<string, string> = {
    ...(init.body && !(init.body instanceof FormData) && { 'Content-Type': 'application/json' }),
    ...(init.headers as Record<string, string>),
  }

  if (token) headers['Authorization'] = `Bearer ${token}`

  let res: Response
  try {
    res = await fetch(`${API_URL}${path}`, { ...init, headers })
  } catch {
    throw new ApiError(0, '서버에 연결할 수 없습니다. 백엔드가 실행 중인지 확인하세요.')
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }))
    throw new ApiError(res.status, body.error ?? '요청에 실패했습니다.')
  }

  if (res.status === 204) return undefined as T
  return res.json() as Promise<T>
}

// ─── API 함수 ───────────────────────────────────────────────────────────────

export const api = {
  // Auth
  syncUser: (token: string) =>
    request<{ id: string; onboardingDone: boolean; isNew: boolean }>('/api/auth/sync', { method: 'POST', token }),

  onboard: (token: string, body: { nickname: string; displayName?: string }) =>
    request<AuthUser>('/api/auth/onboard', { method: 'POST', token, body: JSON.stringify(body) }),

  // Users
  getMe: (token: string) =>
    request<AuthUser>('/api/users/me', { token }),

  getUser: (id: string) =>
    request<UserProfile>(`/api/users/${id}`),

  updateProfile: (token: string, body: { displayName?: string; bio?: string }) =>
    request<{ displayName: string | null; bio: string | null }>('/api/users/me', { method: 'PATCH', token, body: JSON.stringify(body) }),

  updateNickname: (token: string, nickname: string) =>
    request<{ nickname: string }>('/api/users/me/nickname', { method: 'PATCH', token, body: JSON.stringify({ nickname }) }),

  uploadAvatar: async (token: string, file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    return request<{ avatarUrl: string }>('/api/users/me/avatar', { method: 'POST', token, body: formData })
  },

  checkIn: (token: string) =>
    request<{ streak: number; bonusGranted: boolean; message: string }>('/api/users/me/checkin', { method: 'POST', token }),

  getPointHistory: (token: string, page = 1) =>
    request<PaginatedResponse<PointHistory>>(`/api/users/me/points?page=${page}`, { token }),

  // Communities
  getCommunities: (params?: { page?: number; limit?: number; search?: string }) => {
    const q = new URLSearchParams()
    if (params?.page) q.set('page', String(params.page))
    if (params?.limit) q.set('limit', String(params.limit))
    if (params?.search) q.set('search', params.search)
    return request<PaginatedResponse<Community>>(`/api/communities?${q}`)
  },

  getCommunity: (slug: string, token?: string) =>
    request<Community>(`/api/communities/${slug}`, { token }),

  createCommunity: (token: string, body: object) =>
    request<Community>('/api/communities', { method: 'POST', token, body: JSON.stringify(body) }),

  updateCommunity: (token: string, slug: string, body: object) =>
    request<Community>(`/api/communities/${slug}`, { method: 'PATCH', token, body: JSON.stringify(body) }),

  joinCommunity: (token: string, slug: string) =>
    request<{ status: string; message: string }>(`/api/communities/${slug}/join`, { method: 'POST', token }),

  leaveCommunity: (token: string, slug: string) =>
    request<{ message: string }>(`/api/communities/${slug}/leave`, { method: 'DELETE', token }),

  // Posts
  getFeedPosts: (page = 1) =>
    request<PaginatedResponse<Post>>(`/api/posts?page=${page}`),

  getPosts: (boardId: string, page = 1) =>
    request<PaginatedResponse<Post>>(`/api/boards/${boardId}/posts?page=${page}`),

  createPost: (token: string, boardId: string, body: { title: string; content: string }) =>
    request<Post>(`/api/boards/${boardId}/posts`, { method: 'POST', token, body: JSON.stringify(body) }),

  getPost: (id: string, token?: string) =>
    request<Post>(`/api/posts/${id}`, { token }),

  updatePost: (token: string, id: string, body: { title?: string; content?: string }) =>
    request<Post>(`/api/posts/${id}`, { method: 'PATCH', token, body: JSON.stringify(body) }),

  deletePost: (token: string, id: string) =>
    request<{ message: string }>(`/api/posts/${id}`, { method: 'DELETE', token }),

  likePost: (token: string, id: string) =>
    request<{ liked: boolean }>(`/api/posts/${id}/like`, { method: 'POST', token }),

  // Comments
  getComments: (postId: string, page = 1) =>
    request<PaginatedResponse<Comment>>(`/api/posts/${postId}/comments?page=${page}`),

  createComment: (token: string, postId: string, body: { content: string; parentId?: string }) =>
    request<Comment>(`/api/posts/${postId}/comments`, { method: 'POST', token, body: JSON.stringify(body) }),

  updateComment: (token: string, id: string, content: string) =>
    request<Comment>(`/api/comments/${id}`, { method: 'PATCH', token, body: JSON.stringify({ content }) }),

  deleteComment: (token: string, id: string) =>
    request<{ message: string }>(`/api/comments/${id}`, { method: 'DELETE', token }),

  likeComment: (token: string, id: string) =>
    request<{ liked: boolean }>(`/api/comments/${id}/like`, { method: 'POST', token }),
}
