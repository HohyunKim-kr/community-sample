'use client'

import { useParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { Avatar, GradeBadge } from '@/components/ui/Avatar'
import { EmptyState } from '@/components/ui/EmptyState'
import { api } from '@/lib/api'
import { formatRelativeTime } from '@/lib/utils'
import type { UserProfile } from '@/types'

export default function UserProfilePage() {
  const { id } = useParams<{ id: string }>()

  const { data: user, isLoading } = useQuery<UserProfile>({
    queryKey: ['user', id],
    queryFn: () => api.getUser(id) as Promise<UserProfile>,
  })

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-40 animate-pulse rounded-xl bg-gray-100" />
      </div>
    )
  }

  if (!user) return <EmptyState title="유저를 찾을 수 없습니다." />

  return (
    <div className="mx-auto max-w-xl flex flex-col gap-4">
      <div className="rounded-xl border border-gray-200 bg-white p-6">
        <div className="flex items-center gap-4">
          <Avatar src={user.avatarUrl} nickname={user.nickname} size="lg" />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-gray-900">{user.nickname ?? user.displayName}</h1>
              <GradeBadge grade={user.grade} />
            </div>
            {user.bio && <p className="mt-1 text-sm text-gray-500">{user.bio}</p>}
            <p className="mt-2 text-xs text-gray-400">
              가입일: {formatRelativeTime(user.createdAt)}
            </p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-3 gap-4 border-t border-gray-100 pt-5">
          <div className="text-center">
            <div className="text-2xl font-bold text-gray-900">{user.totalPoints.toLocaleString()}</div>
            <div className="text-xs text-gray-400">포인트</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-gray-900">{user._count?.posts ?? 0}</div>
            <div className="text-xs text-gray-400">게시글</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-gray-900">{user._count?.comments ?? 0}</div>
            <div className="text-xs text-gray-400">댓글</div>
          </div>
        </div>
      </div>
    </div>
  )
}
