'use client'

import Link from 'next/link'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { LogOut, Settings, User, Zap } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { Avatar, GradeBadge } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { api } from '@/lib/api'

export function Header() {
  const queryClient = useQueryClient()
  const { ready, authenticated, me, login, logout, getAccessToken } = useAuth()

  const checkinMutation = useMutation({
    mutationFn: async () => {
      const token = await getAccessToken()
      if (!token) throw new Error('No token')
      return api.checkIn(token)
    },
    onSuccess: (data) => {
      toast.success(data.message)
      queryClient.invalidateQueries({ queryKey: ['me'] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  return (
    <header className="sticky top-0 z-50 border-b border-gray-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
        {/* 로고 */}
        <Link href="/" className="flex items-center gap-2 font-bold text-gray-900">
          <span className="text-xl">🌿</span>
          <span className="text-lg">커뮤니티</span>
        </Link>

        {/* 오른쪽 */}
        <div className="flex items-center gap-3">
          {!ready ? (
            <div className="h-8 w-24 animate-pulse rounded-lg bg-gray-100" />
          ) : authenticated && me ? (
            <>
              {/* 출석 체크 */}
              <button
                onClick={() => checkinMutation.mutate()}
                disabled={checkinMutation.isPending}
                className="flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-sm text-amber-700 transition hover:bg-amber-100"
                title="출석 체크"
              >
                <Zap className="h-3.5 w-3.5" />
                <span className="font-medium">{me.totalPoints.toLocaleString()}P</span>
              </button>

              {/* 등급 */}
              <GradeBadge grade={me.grade} />

              {/* 유저 메뉴 */}
              <div className="group relative">
                <button className="flex items-center gap-2 rounded-lg p-1 hover:bg-gray-50">
                  <Avatar src={me.avatarUrl} nickname={me.nickname} size="sm" />
                  <span className="hidden text-sm font-medium text-gray-700 sm:block">
                    {me.nickname ?? me.displayName ?? '유저'}
                  </span>
                </button>

                {/* 드롭다운 */}
                <div className="invisible absolute right-0 top-full mt-1 w-44 rounded-xl border border-gray-100 bg-white py-1 shadow-lg group-hover:visible">
                  <Link
                    href={`/users/${me.id}`}
                    className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                  >
                    <User className="h-4 w-4" />
                    프로필
                  </Link>
                  <Link
                    href="/settings"
                    className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                  >
                    <Settings className="h-4 w-4" />
                    설정
                  </Link>
                  <hr className="my-1 border-gray-100" />
                  <button
                    onClick={() => {
                      logout()
                      queryClient.clear()
                    }}
                    className="flex w-full items-center gap-2 px-4 py-2 text-sm text-red-500 hover:bg-red-50"
                  >
                    <LogOut className="h-4 w-4" />
                    로그아웃
                  </button>
                </div>
              </div>
            </>
          ) : (
            <Button onClick={login} size="sm">
              Google로 로그인
            </Button>
          )}
        </div>
      </div>
    </header>
  )
}
