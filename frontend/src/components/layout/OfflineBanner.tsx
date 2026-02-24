'use client'

import { useQuery } from '@tanstack/react-query'
import { AlertTriangle } from 'lucide-react'

export function OfflineBanner() {
  const { data, isError } = useQuery({
    queryKey: ['health'],
    queryFn: async () => {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'}/health`)
      if (!res.ok) throw new Error('offline')
      return res.json()
    },
    retry: false,
    staleTime: 1000 * 30,
    refetchInterval: 10000, // 10초마다 재확인
  })

  if (!isError) return null

  return (
    <div className="flex items-center justify-center gap-2 bg-red-50 px-4 py-2 text-sm text-red-700 border-b border-red-100">
      <AlertTriangle className="h-4 w-4 shrink-0" />
      <span>
        백엔드 서버에 연결할 수 없습니다. —{' '}
        <code className="rounded bg-red-100 px-1 text-xs">cd backend && npm run dev</code>
        를 실행했는지 확인하세요.
      </span>
    </div>
  )
}
