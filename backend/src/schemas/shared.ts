// ─── 공통 재사용 스키마 ─────────────────────────────────────────────────────

export const ErrorSchema = {
  type: 'object',
  properties: {
    error: { type: 'string', description: '오류 메시지' },
  },
} as const

export const PaginationSchema = {
  type: 'object',
  properties: {
    page: { type: 'integer', description: '현재 페이지' },
    limit: { type: 'integer', description: '페이지당 항목 수' },
    total: { type: 'integer', description: '전체 항목 수' },
    totalPages: { type: 'integer', description: '전체 페이지 수' },
  },
} as const

export const PaginationQuerySchema = {
  type: 'object',
  properties: {
    page: { type: 'integer', minimum: 1, default: 1, description: '페이지 번호' },
    limit: { type: 'integer', minimum: 1, maximum: 50, default: 20, description: '페이지당 항목 수' },
  },
} as const

// ─── User ─────────────────────────────────────────────────────────────────────

export const UserSummarySchema = {
  type: 'object',
  properties: {
    id: { type: 'string', format: 'uuid' },
    nickname: { type: 'string', nullable: true },
    displayName: { type: 'string', nullable: true },
    avatarUrl: { type: 'string', nullable: true },
    grade: { type: 'integer', minimum: 1, maximum: 4 },
  },
} as const

export const UserProfileSchema = {
  type: 'object',
  properties: {
    id: { type: 'string', format: 'uuid' },
    email: { type: 'string', nullable: true },
    nickname: { type: 'string', nullable: true },
    displayName: { type: 'string', nullable: true },
    avatarUrl: { type: 'string', nullable: true },
    bio: { type: 'string', nullable: true },
    grade: { type: 'integer', minimum: 1, maximum: 4 },
    totalPoints: { type: 'integer' },
    role: { type: 'string', enum: ['user', 'admin', 'super_admin'] },
    createdAt: { type: 'string', format: 'date-time' },
    nicknameChangedAt: { type: 'string', format: 'date-time', nullable: true },
    _count: {
      type: 'object',
      properties: {
        posts: { type: 'integer' },
        comments: { type: 'integer' },
      },
    },
  },
} as const

// ─── Post ─────────────────────────────────────────────────────────────────────

export const PostSummarySchema = {
  type: 'object',
  properties: {
    id: { type: 'string', format: 'uuid' },
    title: { type: 'string' },
    viewCount: { type: 'integer' },
    likeCount: { type: 'integer' },
    commentCount: { type: 'integer' },
    isPinned: { type: 'boolean' },
    createdAt: { type: 'string', format: 'date-time' },
    author: UserSummarySchema,
  },
} as const

export const PostDetailSchema = {
  type: 'object',
  properties: {
    id: { type: 'string', format: 'uuid' },
    boardId: { type: 'string', format: 'uuid' },
    title: { type: 'string' },
    content: { type: 'string' },
    viewCount: { type: 'integer' },
    likeCount: { type: 'integer' },
    commentCount: { type: 'integer' },
    isPinned: { type: 'boolean' },
    isDeleted: { type: 'boolean' },
    isLiked: { type: 'boolean' },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' },
    author: UserSummarySchema,
    images: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          url: { type: 'string' },
          sortOrder: { type: 'integer' },
        },
      },
    },
  },
} as const

// ─── Comment ──────────────────────────────────────────────────────────────────

export const CommentSchema = {
  type: 'object',
  properties: {
    id: { type: 'string', format: 'uuid' },
    postId: { type: 'string', format: 'uuid' },
    parentId: { type: 'string', format: 'uuid', nullable: true },
    content: { type: 'string' },
    likeCount: { type: 'integer' },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' },
    author: UserSummarySchema,
    replies: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          content: { type: 'string' },
          likeCount: { type: 'integer' },
          createdAt: { type: 'string', format: 'date-time' },
          author: UserSummarySchema,
        },
      },
    },
  },
} as const

// ─── Community ────────────────────────────────────────────────────────────────

export const CommunitySummarySchema = {
  type: 'object',
  properties: {
    id: { type: 'string', format: 'uuid' },
    slug: { type: 'string' },
    name: { type: 'string' },
    description: { type: 'string', nullable: true },
    coverUrl: { type: 'string', nullable: true },
    memberCount: { type: 'integer' },
    createdAt: { type: 'string', format: 'date-time' },
    owner: UserSummarySchema,
  },
} as const

export const BoardSchema = {
  type: 'object',
  properties: {
    id: { type: 'string', format: 'uuid' },
    name: { type: 'string' },
    slug: { type: 'string' },
    type: { type: 'string', enum: ['general', 'notice', 'free'] },
    writePermission: { type: 'string', enum: ['member', 'admin_only'] },
    sortOrder: { type: 'integer' },
  },
} as const

// ─── Security ─────────────────────────────────────────────────────────────────

export const BearerAuth = [{ bearerAuth: [] }]
