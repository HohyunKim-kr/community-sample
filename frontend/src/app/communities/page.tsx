'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { Search, PlusCircle } from 'lucide-react'
import { CommunityCard } from '@/components/community/CommunityCard'
import { EmptyState } from '@/components/ui/EmptyState'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/hooks/useAuth'
import { api } from '@/lib/api'
import type { PaginatedResponse, Community } from '@/types'

export default function CommunitiesPage() {
  const { me } = useAuth()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  const { data, isLoading } = useQuery<PaginatedResponse<Community>>({
    queryKey: ['communities', page, search],
    queryFn: () => api.getCommunities({ page, search: search || undefined }) as Promise<PaginatedResponse<Community>>,
    staleTime: 1000 * 30,
  })

  return (
    <div className="flex flex-col gap-6">
      {/* 헤더 */}
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-900">커뮤니티</h1>
        {me && me.grade >= 3 && (
          <Link href="/communities/new">
            <Button size="sm">
              <PlusCircle className="h-4 w-4" />
              커뮤니티 개설
            </Button>
          </Link>
        )}
      </div>

      {/* 검색 */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          placeholder="커뮤니티 이름으로 검색"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1) }}
          className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-10 pr-4 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
        />
      </div>

      {/* 목록 */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-32 animate-pulse rounded-xl bg-gray-100" />
          ))}
        </div>
      ) : data?.data.length === 0 ? (
        <EmptyState
          title="커뮤니티가 없습니다"
          description={search ? `'${search}' 검색 결과가 없습니다.` : '첫 커뮤니티를 개설해보세요!'}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {data?.data.map((c) => <CommunityCard key={c.id} community={c} />)}
        </div>
      )}

      {/* 페이지네이션 */}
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
