'use client'

import { useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Heart, Eye, Trash2 } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import { Avatar, GradeBadge } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Input'
import { CommentItem } from '@/components/comment/CommentItem'
import { EmptyState } from '@/components/ui/EmptyState'
import { formatRelativeTime, formatNumber } from '@/lib/utils'
import { useAuth } from '@/hooks/useAuth'
import { api } from '@/lib/api'
import type { Post, PaginatedResponse, Comment } from '@/types'

export default function PostDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const { me, getAccessToken } = useAuth()
  const queryClient = useQueryClient()
  const [commentContent, setCommentContent] = useState('')

  const { data: post, isLoading } = useQuery<Post>({
    queryKey: ['post', id],
    queryFn: () => api.getPost(id) as Promise<Post>,
  })

  const { data: commentsData } = useQuery<PaginatedResponse<Comment>>({
    queryKey: ['comments', id],
    queryFn: () => api.getComments(id) as Promise<PaginatedResponse<Comment>>,
    enabled: !!id,
  })

  const likeMutation = useMutation({
    mutationFn: async () => {
      const token = await getAccessToken()
      if (!token) throw new Error('No token')
      return api.likePost(token, id)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['post', id] }),
    onError: (e: Error) => toast.error(e.message),
  })

  const deleteMutation = useMutation({
    mutationFn: async () => {
      const token = await getAccessToken()
      if (!token) throw new Error('No token')
      return api.deletePost(token, id)
    },
    onSuccess: () => {
      toast.success('게시글이 삭제되었습니다.')
      router.back()
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const commentMutation = useMutation({
    mutationFn: async (content: string) => {
      const token = await getAccessToken()
      if (!token) throw new Error('No token')
      return api.createComment(token, id, { content })
    },
    onSuccess: () => {
      setCommentContent('')
      queryClient.invalidateQueries({ queryKey: ['comments', id] })
      queryClient.invalidateQueries({ queryKey: ['post', id] })
      toast.success('댓글이 작성되었습니다.')
    },
    onError: (e: Error) => toast.error(e.message),
  })

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-2/3 animate-pulse rounded-lg bg-gray-100" />
        <div className="h-64 animate-pulse rounded-xl bg-gray-100" />
      </div>
    )
  }

  if (!post) return <EmptyState title="게시글을 찾을 수 없습니다." />

  const isOwn = me?.id === post.author.id

  return (
    <div className="flex flex-col gap-4">
      {/* 게시글 본문 */}
      <article className="rounded-xl border border-gray-200 bg-white p-6">
        {/* 헤더 */}
        <h1 className="mb-4 text-2xl font-bold text-gray-900">{post.title}</h1>
        <div className="mb-6 flex items-center gap-3 border-b border-gray-100 pb-4">
          <Avatar src={post.author.avatarUrl} nickname={post.author.nickname} size="sm" />
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-gray-700">{post.author.nickname}</span>
              <GradeBadge grade={post.author.grade} />
            </div>
            <span className="text-xs text-gray-400">{formatRelativeTime(post.createdAt)}</span>
          </div>
          <div className="ml-auto flex items-center gap-3 text-xs text-gray-400">
            <span className="flex items-center gap-1"><Eye className="h-3.5 w-3.5" />{formatNumber(post.viewCount)}</span>
            <span className="flex items-center gap-1"><Heart className="h-3.5 w-3.5" />{formatNumber(post.likeCount)}</span>
          </div>
        </div>

        {/* 이미지 */}
        {post.images && post.images.length > 0 && (
          <div className="mb-4 flex flex-col gap-2">
            {post.images.map((img) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={img.id} src={img.url} alt="" className="max-h-96 w-full rounded-lg object-contain" />
            ))}
          </div>
        )}

        {/* 본문 */}
        <div className="prose prose-sm max-w-none text-gray-700">
          <ReactMarkdown>{post.content ?? ''}</ReactMarkdown>
        </div>

        {/* 좋아요 / 삭제 */}
        <div className="mt-6 flex items-center justify-between border-t border-gray-100 pt-4">
          <button
            onClick={() => me ? likeMutation.mutate() : toast.error('로그인이 필요합니다.')}
            className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition-colors ${
              post.isLiked
                ? 'border-red-200 bg-red-50 text-red-500'
                : 'border-gray-200 text-gray-500 hover:border-red-200 hover:bg-red-50 hover:text-red-500'
            }`}
          >
            <Heart className={`h-4 w-4 ${post.isLiked ? 'fill-current' : ''}`} />
            좋아요 {formatNumber(post.likeCount)}
          </button>

          {isOwn && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => confirm('게시글을 삭제할까요?') && deleteMutation.mutate()}
              loading={deleteMutation.isPending}
            >
              <Trash2 className="h-4 w-4 text-red-400" />
            </Button>
          )}
        </div>
      </article>

      {/* 댓글 영역 */}
      <div className="rounded-xl border border-gray-200 bg-white p-6">
        <h2 className="mb-4 text-base font-semibold text-gray-900">
          댓글 {commentsData?.pagination.total ?? 0}개
        </h2>

        {/* 댓글 입력 */}
        {me ? (
          <div className="mb-6 flex flex-col gap-2">
            <Textarea
              placeholder="댓글을 입력하세요..."
              rows={3}
              value={commentContent}
              onChange={(e) => setCommentContent(e.target.value)}
            />
            <div className="flex justify-end">
              <Button
                size="sm"
                loading={commentMutation.isPending}
                onClick={() => commentContent.trim() && commentMutation.mutate(commentContent)}
              >
                댓글 작성
              </Button>
            </div>
          </div>
        ) : (
          <div className="mb-6 rounded-lg bg-gray-50 py-4 text-center text-sm text-gray-500">
            댓글을 작성하려면 로그인이 필요합니다.
          </div>
        )}

        {/* 댓글 목록 */}
        {commentsData?.data.length === 0 ? (
          <EmptyState title="아직 댓글이 없습니다" description="첫 댓글을 달아보세요!" />
        ) : (
          <div className="divide-y divide-gray-100">
            {commentsData?.data.map((comment) => (
              <CommentItem key={comment.id} comment={comment} postId={id} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
