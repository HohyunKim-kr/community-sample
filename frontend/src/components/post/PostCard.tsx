import Link from 'next/link'
import { Eye, Heart, MessageCircle } from 'lucide-react'
import { Avatar, GradeBadge } from '@/components/ui/Avatar'
import { formatRelativeTime, formatNumber } from '@/lib/utils'
import type { Post } from '@/types'

interface PostCardProps {
  post: Post
}

export function PostCard({ post }: PostCardProps) {
  return (
    <article className="border-b border-gray-100 px-4 py-4 transition-colors hover:bg-gray-50/50">
      <Link href={`/posts/${post.id}`}>
        {/* 작성자 정보 */}
        <div className="mb-2 flex items-center gap-2">
          <Avatar src={post.author.avatarUrl} nickname={post.author.nickname} size="xs" />
          <span className="text-sm text-gray-700">{post.author.nickname ?? '알 수 없음'}</span>
          <GradeBadge grade={post.author.grade} />
          <span className="ml-auto text-xs text-gray-400">{formatRelativeTime(post.createdAt)}</span>
        </div>

        {/* 제목 */}
        <h2 className="mb-2 font-medium text-gray-900 line-clamp-2">
          {post.isPinned && (
            <span className="mr-1.5 rounded bg-primary-100 px-1.5 py-0.5 text-xs font-semibold text-primary-700">
              공지
            </span>
          )}
          {post.title}
        </h2>

        {/* 통계 */}
        <div className="flex items-center gap-4 text-xs text-gray-400">
          <span className="flex items-center gap-1">
            <Eye className="h-3.5 w-3.5" />
            {formatNumber(post.viewCount)}
          </span>
          <span className="flex items-center gap-1">
            <Heart className="h-3.5 w-3.5" />
            {formatNumber(post.likeCount)}
          </span>
          <span className="flex items-center gap-1">
            <MessageCircle className="h-3.5 w-3.5" />
            {formatNumber(post.commentCount)}
          </span>
        </div>
      </Link>
    </article>
  )
}
