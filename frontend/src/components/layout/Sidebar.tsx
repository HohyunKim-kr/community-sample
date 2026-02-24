'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { Home, Users, PlusCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { api } from '@/lib/api'
import type { Community, PaginatedResponse } from '@/types'

const navItems = [
  { href: '/', label: '홈', icon: Home },
  { href: '/communities', label: '커뮤니티', icon: Users },
]

export function Sidebar() {
  const pathname = usePathname()

  const { data } = useQuery<PaginatedResponse<Community>>({
    queryKey: ['communities', 'sidebar'],
    queryFn: () => api.getCommunities({ limit: 8 } as Parameters<typeof api.getCommunities>[0]) as Promise<PaginatedResponse<Community>>,
    staleTime: 1000 * 60 * 5,
  })

  return (
    <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-56 shrink-0 flex-col gap-1 overflow-y-auto py-4 lg:flex">
      {/* 메인 네비게이션 */}
      <nav className="flex flex-col gap-0.5">
        {navItems.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
              pathname === href
                ? 'bg-primary-50 text-primary-700'
                : 'text-gray-600 hover:bg-gray-100',
            )}
          >
            <Icon className="h-4 w-4" />
            {label}
          </Link>
        ))}
      </nav>

      {/* 커뮤니티 목록 */}
      {data && data.data.length > 0 && (
        <div className="mt-4">
          <div className="mb-1 flex items-center justify-between px-3">
            <span className="text-xs font-semibold uppercase tracking-wide text-gray-400">
              커뮤니티
            </span>
            <Link href="/communities/new" className="text-gray-400 hover:text-primary-600">
              <PlusCircle className="h-4 w-4" />
            </Link>
          </div>
          <div className="flex flex-col gap-0.5">
            {data.data.map((community) => (
              <Link
                key={community.id}
                href={`/communities/${community.slug}`}
                className={cn(
                  'flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors',
                  pathname.startsWith(`/communities/${community.slug}`)
                    ? 'bg-primary-50 text-primary-700 font-medium'
                    : 'text-gray-600 hover:bg-gray-100',
                )}
              >
                <span className="truncate">{community.name}</span>
                <span className="ml-auto shrink-0 text-xs text-gray-400">
                  {community.memberCount.toLocaleString()}
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </aside>
  )
}
