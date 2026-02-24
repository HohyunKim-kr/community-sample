'use client'

import { useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Users, LogIn, LogOut, PenSquare } from 'lucide-react'
import { PostCard } from '@/components/post/PostCard'
import { EmptyState } from '@/components/ui/EmptyState'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/hooks/useAuth'
import { api } from '@/lib/api'
import type { Community, PaginatedResponse, Post } from '@/types'

export default function CommunityPage() {
  const { slug } = useParams<{ slug: string }>()
  const { me, getAccessToken } = useAuth()
  const queryClient = useQueryClient()
  const [selectedBoardId, setSelectedBoardId] = useState<string | null>(null)
  const [page, setPage] = useState(1)

  const { data: community, isLoading: communityLoading, refetch: refetchCommunity } = useQuery<Community>({
    queryKey: ['community', slug],
    queryFn: async () => {
      const token = me ? await getAccessToken() : undefined
      return api.getCommunity(slug, token ?? undefined) as Promise<Community>
    },
  })

  // 첫 게시판 자동 선택
  const boardId = selectedBoardId ?? community?.boards?.[0]?.id ?? null

  const { data: posts, isLoading: postsLoading } = useQuery<PaginatedResponse<Post>>({
    queryKey: ['posts', boardId, page],
    queryFn: () => api.getPosts(boardId!, page) as Promise<PaginatedResponse<Post>>,
    enabled: !!boardId,
  })

  const joinMutation = useMutation({
    mutationFn: async () => {
      const token = await getAccessToken()
      if (!token) throw new Error('No token')
      return api.joinCommunity(token, slug)
    },
    onSuccess: (data) => {
      toast.success(data.message)
      refetchCommunity()
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const leaveMutation = useMutation({
    mutationFn: async () => {
      const token = await getAccessToken()
      if (!token) throw new Error('No token')
      return api.leaveCommunity(token, slug)
    },
    onSuccess: () => {
      toast.success('커뮤니티를 탈퇴했습니다.')
      refetchCommunity()
    },
    onError: (e: Error) => toast.error(e.message),
  })

  if (communityLoading) {
    return (
      <div className="space-y-4">
        <div className="h-32 animate-pulse rounded-xl bg-gray-100" />
        <div className="h-96 animate-pulse rounded-xl bg-gray-100" />
      </div>
    )
  }

  if (!community) return <EmptyState title="커뮤니티를 찾을 수 없습니다." />

  return (
    <div className="flex flex-col gap-4">
      {/* 커뮤니티 헤더 */}
      <div className="rounded-xl border border-gray-200 bg-white p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-gradient-to-br from-primary-100 to-primary-200 text-2xl font-bold text-primary-700">
              {community.name[0]}
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">{community.name}</h1>
              {community.description && (
                <p className="mt-1 text-sm text-gray-500">{community.description}</p>
              )}
              <div className="mt-2 flex items-center gap-2 text-sm text-gray-400">
                <Users className="h-4 w-4" />
                <span>{community.memberCount.toLocaleString()}명</span>
              </div>
            </div>
          </div>

          {me && (() => {
            const isOwner = community.ownerId === me.id
            const membership = community.myMembership
            if (isOwner) return null
            if (membership?.status === 'active') return (
              <Button variant="secondary" size="sm" onClick={() => leaveMutation.mutate()} loading={leaveMutation.isPending}>
                <LogOut className="h-4 w-4" />
                탈퇴하기
              </Button>
            )
            if (membership?.status === 'pending') return (
              <span className="text-sm text-amber-600">승인 대기 중</span>
            )
            return (
              <Button variant="secondary" size="sm" onClick={() => joinMutation.mutate()} loading={joinMutation.isPending}>
                <LogIn className="h-4 w-4" />
                가입하기
              </Button>
            )
          })()}
        </div>
      </div>

      {/* 게시판 탭 */}
      {community.boards && community.boards.length > 0 && (
        <div className="flex gap-1 overflow-x-auto rounded-lg bg-gray-100 p-1">
          {community.boards.map((board) => (
            <button
              key={board.id}
              onClick={() => { setSelectedBoardId(board.id); setPage(1) }}
              className={`shrink-0 rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${
                boardId === board.id
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {board.name}
            </button>
          ))}
        </div>
      )}

      {/* 글쓰기 버튼 */}
      {me && boardId && (
        <div className="flex justify-end">
          <Link href={`/communities/${slug}/boards/${boardId}/write`}>
            <Button size="sm">
              <PenSquare className="h-4 w-4" />
              글쓰기
            </Button>
          </Link>
        </div>
      )}

      {/* 게시글 목록 */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        {postsLoading ? (
          <div>
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="border-b border-gray-100 px-4 py-4">
                <div className="mb-2 h-4 w-3/4 animate-pulse rounded bg-gray-100" />
                <div className="h-3 w-1/2 animate-pulse rounded bg-gray-100" />
              </div>
            ))}
          </div>
        ) : posts?.data.length === 0 ? (
          <EmptyState title="게시글이 없습니다" description="첫 글을 작성해보세요!" />
        ) : (
          posts?.data.map((post) => <PostCard key={post.id} post={post} />)
        )}
      </div>

      {/* 페이지네이션 */}
      {posts && posts.pagination.totalPages > 1 && (
        <div className="flex justify-center gap-2">
          <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>이전</Button>
          <span className="flex items-center px-3 text-sm text-gray-600">{page} / {posts.pagination.totalPages}</span>
          <Button variant="secondary" size="sm" disabled={page >= posts.pagination.totalPages} onClick={() => setPage((p) => p + 1)}>다음</Button>
        </div>
      )}
    </div>
  )
}
