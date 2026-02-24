'use client'

import { useParams, useRouter } from 'next/navigation'
import { useMutation } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { PostForm } from '@/components/post/PostForm'
import { useAuth } from '@/hooks/useAuth'
import { api } from '@/lib/api'

export default function WritePostPage() {
  const { slug, boardId } = useParams<{ slug: string; boardId: string }>()
  const router = useRouter()
  const { getAccessToken } = useAuth()

  const mutation = useMutation({
    mutationFn: async (values: { title: string; content: string }) => {
      const token = await getAccessToken()
      if (!token) throw new Error('No token')
      return api.createPost(token, boardId, values)
    },
    onSuccess: (data) => {
      toast.success('게시글이 작성되었습니다.')
      router.push(`/posts/${data.id}`)
    },
    onError: (e: Error) => toast.error(e.message),
  })

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-bold text-gray-900">글쓰기</h1>
      <div className="rounded-xl border border-gray-200 bg-white p-6">
        <PostForm
          onSubmit={async (v) => { await mutation.mutateAsync(v) }}
          loading={mutation.isPending}
          onCancel={() => router.back()}
        />
      </div>
    </div>
  )
}
