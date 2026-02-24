'use client'

import { useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { PenSquare } from 'lucide-react'
import { PostCard } from '@/components/post/PostCard'
import { EmptyState } from '@/components/ui/EmptyState'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/hooks/useAuth'
import { api } from '@/lib/api'
import type { PaginatedResponse, Post } from '@/types'

export default function BoardPage() {
  const { slug, boardId } = useParams<{ slug: string; boardId: string }>()
  const { me } = useAuth()
  const [page, setPage] = useState(1)

  const { data, isLoading } = useQuery<PaginatedResponse<Post>>({
    queryKey: ['posts', boardId, page],
    queryFn: () => api.getPosts(boardId, page) as Promise<PaginatedResponse<Post>>,
  })

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <nav className="text-sm text-gray-500">
          <Link href={`/communities/${slug}`} className="hover:text-primary-600">커뮤니티</Link>
          <span className="mx-2">/</span>
          <span className="font-medium text-gray-900">게시판</span>
        </nav>
        {me && (
          <Link href={`/communities/${slug}/boards/${boardId}/write`}>
            <Button size="sm"><PenSquare className="h-4 w-4" />글쓰기</Button>
          </Link>
        )}
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        {isLoading ? (
          Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="border-b border-gray-100 px-4 py-4">
              <div className="mb-2 h-4 w-3/4 animate-pulse rounded bg-gray-100" />
              <div className="h-3 w-1/2 animate-pulse rounded bg-gray-100" />
            </div>
          ))
        ) : data?.data.length === 0 ? (
          <EmptyState title="게시글이 없습니다" />
        ) : (
          data?.data.map((post) => <PostCard key={post.id} post={post} />)
        )}
      </div>

      {data && data.pagination.totalPages > 1 && (
        <div className="flex justify-center gap-2">
          <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>이전</Button>
          <span className="flex items-center px-3 text-sm text-gray-600">{page} / {data.pagination.totalPages}</span>
          <Button variant="secondary" size="sm" disabled={page >= data.pagination.totalPages} onClick={() => setPage((p) => p + 1)}>다음</Button>
        </div>
      )}
    </div>
  )
}
