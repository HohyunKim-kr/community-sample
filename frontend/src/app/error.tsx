'use client'

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <div className="flex flex-col items-center justify-center py-32 text-center">
      <div className="mb-4 text-5xl">⚠️</div>
      <h2 className="mb-2 text-lg font-bold text-gray-700">오류가 발생했습니다</h2>
      <p className="mb-6 text-sm text-gray-400">{error.message}</p>
      <button
        onClick={reset}
        className="rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700"
      >
        다시 시도
      </button>
    </div>
  )
}
