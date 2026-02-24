'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import Link from 'next/link'
import { api } from '@/lib/api'
import { PostCard } from '@/components/post/PostCard'
import { EmptyState } from '@/components/ui/EmptyState'
import { Button } from '@/components/ui/Button'
import type { PaginatedResponse, Post } from '@/types'

export default function HomePage() {
  const [page, setPage] = useState(1)

  const { data, isLoading } = useQuery<PaginatedResponse<Post>>({
    queryKey: ['feed', page],
    queryFn: () => api.getFeedPosts(page) as Promise<PaginatedResponse<Post>>,
  })

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-900">최근 게시글</h1>
        <Link href="/communities">
          <Button size="sm" variant="secondary">커뮤니티 탐색</Button>
        </Link>
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        {isLoading ? (
          <div className="flex flex-col">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="border-b border-gray-100 px-4 py-4">
                <div className="mb-2 h-4 w-3/4 animate-pulse rounded bg-gray-100" />
                <div className="h-3 w-1/2 animate-pulse rounded bg-gray-100" />
              </div>
            ))}
          </div>
        ) : data?.data.length === 0 ? (
          <EmptyState
            title="아직 게시글이 없습니다"
            description="커뮤니티에 가입하고 첫 번째 글을 작성해보세요!"
          />
        ) : (
          data?.data.map((post) => <PostCard key={post.id} post={post} />)
        )}
      </div>

      {data && data.pagination.totalPages > 1 && (
        <div className="flex justify-center gap-2">
          <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            이전
          </Button>
          <span className="flex items-center px-3 text-sm text-gray-600">
            {page} / {data.pagination.totalPages}
          </span>
          <Button
            variant="secondary"
            size="sm"
            disabled={page >= data.pagination.totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            다음
          </Button>
        </div>
      )}
    </div>
  )
}
