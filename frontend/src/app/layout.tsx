
import type { Metadata } from 'next'
import './globals.css'
import { Providers } from '@/providers'
import { Header } from '@/components/layout/Header'
import { Sidebar } from '@/components/layout/Sidebar'

export const metadata: Metadata = {
  title: { default: '커뮤니티', template: '%s | 커뮤니티' },
  description: '함께 만드는 커뮤니티 플랫폼',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <Providers>
          <Header />
          <div className="mx-auto flex max-w-6xl gap-6 px-4 py-6">
            <Sidebar />
            <main className="min-w-0 flex-1">{children}</main>
          </div>
        </Providers>
      </body>
    </html>
  )
}
