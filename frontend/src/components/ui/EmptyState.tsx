import { cn } from '@/lib/utils'

interface EmptyStateProps {
  title: string
  description?: string
  action?: React.ReactNode
  className?: string
}

export function EmptyState({ title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center justify-center py-16 text-center', className)}>
      <div className="mb-4 text-5xl">📭</div>
      <h3 className="mb-1 text-base font-semibold text-gray-700">{title}</h3>
      {description && <p className="mb-4 text-sm text-gray-400">{description}</p>}
      {action}
    </div>
  )
}
