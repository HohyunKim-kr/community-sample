import Image from 'next/image'
import { cn } from '@/lib/utils'
import { GRADE_COLORS, GRADE_LABELS } from '@/types'

interface AvatarProps {
  src?: string | null
  nickname?: string | null
  size?: 'xs' | 'sm' | 'md' | 'lg'
  className?: string
}

const sizeMap = { xs: 24, sm: 32, md: 40, lg: 64 }
const sizeClass = {
  xs: 'h-6 w-6 text-xs',
  sm: 'h-8 w-8 text-sm',
  md: 'h-10 w-10 text-base',
  lg: 'h-16 w-16 text-xl',
}

export function Avatar({ src, nickname, size = 'md', className }: AvatarProps) {
  const initial = nickname?.[0]?.toUpperCase() ?? '?'
  const px = sizeMap[size]

  return (
    <div
      className={cn(
        'relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-gray-200 font-semibold text-gray-500',
        sizeClass[size],
        className,
      )}
    >
      {src ? (
        <Image src={src} alt={nickname ?? 'avatar'} width={px} height={px} className="object-cover" />
      ) : (
        initial
      )}
    </div>
  )
}

interface GradeBadgeProps {
  grade: number
  className?: string
}

export function GradeBadge({ grade, className }: GradeBadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
        GRADE_COLORS[grade] ?? 'text-gray-500 bg-gray-100',
        className,
      )}
    >
      Lv.{grade} {GRADE_LABELS[grade]}
    </span>
  )
}
