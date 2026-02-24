'use client'

import { usePrivy } from '@privy-io/react-auth'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { useState, useEffect } from 'react'
import { api } from '@/lib/api'
import type { AuthUser } from '@/types'

export function useAuth() {
  const { ready, authenticated, user: privyUser, login, logout, getAccessToken } = usePrivy()
  const queryClient = useQueryClient()
  const router = useRouter()
  const [synced, setSynced] = useState(false)

  // 로그인 후 서버 동기화 (유저 생성/확인)
  const syncMutation = useMutation({
    mutationFn: async () => {
      const token = await getAccessToken()
      if (!token) throw new Error('No token')
      return api.syncUser(token)
    },
    onSuccess: (data) => {
      setSynced(true)
      queryClient.invalidateQueries({ queryKey: ['me'] })
      if (!data.onboardingDone) {
        router.push('/onboard')
      }
    },
  })

  useEffect(() => {
    if (ready && authenticated && !synced && !syncMutation.isPending) {
      syncMutation.mutate()
    }
    if (!authenticated) {
      setSynced(false)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, authenticated])

  // sync 완료 후에만 실행
  const { data: me, isLoading: meLoading } = useQuery<AuthUser>({
    queryKey: ['me'],
    queryFn: async () => {
      const token = await getAccessToken()
      if (!token) throw new Error('No token')
      return api.getMe(token) as Promise<AuthUser>
    },
    enabled: ready && authenticated && synced,
    staleTime: 1000 * 60 * 5,
    retry: false,
  })

  return {
    ready,
    authenticated,
    privyUser,
    me,
    isLoading: !ready || (authenticated && (!synced || meLoading)),
    login,
    logout,
    getAccessToken,
  }
}
