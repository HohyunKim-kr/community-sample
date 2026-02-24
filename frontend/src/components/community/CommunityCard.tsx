import Link from 'next/link'
import { Users } from 'lucide-react'
import type { Community } from '@/types'
import { Avatar } from '@/components/ui/Avatar'

interface CommunityCardProps {
  community: Community
}

export function CommunityCard({ community }: CommunityCardProps) {
  return (
    <Link href={`/communities/${community.slug}`}>
      <article className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4 transition-shadow hover:shadow-md">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary-100 to-primary-200 text-xl font-bold text-primary-700">
            {community.name[0]}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="truncate font-semibold text-gray-900">{community.name}</h3>
            <p className="mt-0.5 line-clamp-2 text-xs text-gray-500">{community.description ?? '설명 없음'}</p>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-gray-400">
          <div className="flex items-center gap-1">
            <Users className="h-3.5 w-3.5" />
            <span>{community.memberCount.toLocaleString()}명</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Avatar src={community.owner.avatarUrl} nickname={community.owner.nickname} size="xs" />
            <span>{community.owner.nickname}</span>
          </div>
        </div>
      </article>
    </Link>
  )
}
