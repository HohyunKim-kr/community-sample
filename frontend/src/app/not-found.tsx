import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center py-32 text-center">
      <div className="mb-4 text-7xl font-bold text-gray-200">404</div>
      <h1 className="mb-2 text-xl font-bold text-gray-700">페이지를 찾을 수 없습니다</h1>
      <p className="mb-6 text-sm text-gray-400">요청하신 페이지가 존재하지 않거나 이동되었습니다.</p>
      <Link
        href="/"
        className="rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700"
      >
        홈으로 돌아가기
      </Link>
    </div>
  )
}
