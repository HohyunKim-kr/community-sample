'use client'

import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Heart, Reply, Trash2 } from 'lucide-react'
import { Avatar, GradeBadge } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Input'
import { formatRelativeTime } from '@/lib/utils'
import { api } from '@/lib/api'
import { useAuth } from '@/hooks/useAuth'
import type { Comment } from '@/types'

interface CommentItemProps {
  comment: Comment
  postId: string
  depth?: number
}

export function CommentItem({ comment, postId, depth = 0 }: CommentItemProps) {
  const { me, getAccessToken } = useAuth()
  const queryClient = useQueryClient()
  const [replyOpen, setReplyOpen] = useState(false)
  const [replyContent, setReplyContent] = useState('')
  const isOwn = me?.id === comment.author.id

  const likeMutation = useMutation({
    mutationFn: async () => {
      const token = await getAccessToken()
      if (!token) throw new Error('No token')
      return api.likeComment(token, comment.id)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['comments', postId] }),
    onError: (e: Error) => toast.error(e.message),
  })

  const deleteMutation = useMutation({
    mutationFn: async () => {
      const token = await getAccessToken()
      if (!token) throw new Error('No token')
      return api.deleteComment(token, comment.id)
    },
    onSuccess: () => {
      toast.success('댓글이 삭제되었습니다.')
      queryClient.invalidateQueries({ queryKey: ['comments', postId] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const replyMutation = useMutation({
    mutationFn: async (content: string) => {
      const token = await getAccessToken()
      if (!token) throw new Error('No token')
      return api.createComment(token, postId, { content, parentId: comment.id })
    },
    onSuccess: () => {
      setReplyOpen(false)
      setReplyContent('')
      queryClient.invalidateQueries({ queryKey: ['comments', postId] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  return (
    <div className={depth > 0 ? 'ml-8 border-l-2 border-gray-100 pl-4' : ''}>
      <div className="py-3">
        {/* 헤더 */}
        <div className="mb-2 flex items-center gap-2">
          <Avatar src={comment.author.avatarUrl} nickname={comment.author.nickname} size="xs" />
          <span className="text-sm font-medium text-gray-700">{comment.author.nickname}</span>
          <GradeBadge grade={comment.author.grade} />
          <span className="ml-auto text-xs text-gray-400">{formatRelativeTime(comment.createdAt)}</span>
        </div>

        {/* 내용 */}
        <p className="mb-2 text-sm leading-relaxed text-gray-700">{comment.content}</p>

        {/* 액션 */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => likeMutation.mutate()}
            className="flex items-center gap-1 text-xs text-gray-400 hover:text-red-500"
          >
            <Heart className="h-3.5 w-3.5" />
            {comment.likeCount}
          </button>
          {depth === 0 && me && (
            <button
              onClick={() => setReplyOpen((v) => !v)}
              className="flex items-center gap-1 text-xs text-gray-400 hover:text-primary-600"
            >
              <Reply className="h-3.5 w-3.5" />
              답글
            </button>
          )}
          {isOwn && (
            <button
              onClick={() => {
                if (confirm('댓글을 삭제할까요?')) deleteMutation.mutate()
              }}
              className="flex items-center gap-1 text-xs text-gray-400 hover:text-red-500"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* 답글 입력 */}
        {replyOpen && (
          <div className="mt-3 flex flex-col gap-2">
            <Textarea
              placeholder="답글을 입력하세요..."
              rows={3}
              value={replyContent}
              onChange={(e) => setReplyContent(e.target.value)}
            />
            <div className="flex justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={() => setReplyOpen(false)}>취소</Button>
              <Button
                size="sm"
                loading={replyMutation.isPending}
                onClick={() => replyContent.trim() && replyMutation.mutate(replyContent)}
              >
                답글 작성
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* 대댓글 */}
      {comment.replies && comment.replies.length > 0 && (
        <div>
          {comment.replies.map((reply) => (
            <CommentItem key={reply.id} comment={reply} postId={postId} depth={1} />
          ))}
        </div>
      )}
    </div>
  )
}
