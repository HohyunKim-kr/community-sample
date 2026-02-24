'use client'

import dynamic from 'next/dynamic'

// Privy는 브라우저 전용 SDK — SSR 완전 비활성화
const Providers = dynamic(() => import('@/providers').then((m) => m.Providers), { ssr: false })
const Header = dynamic(() => import('@/components/layout/Header').then((m) => m.Header), { ssr: false })
const Sidebar = dynamic(() => import('@/components/layout/Sidebar').then((m) => m.Sidebar), { ssr: false })
const OfflineBanner = dynamic(
  () => import('@/components/layout/OfflineBanner').then((m) => m.OfflineBanner),
  { ssr: false },
)

export function ClientWrapper({ children }: { children: React.ReactNode }) {
  return (
    <Providers>
      <Header />
      <OfflineBanner />
      <div className="mx-auto flex max-w-6xl gap-6 px-4 py-6">
        <Sidebar />
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </Providers>
  )
}
