'use client'

import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { useAuth } from '@/hooks/useAuth'
import { api } from '@/lib/api'
import { Input, Textarea } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { COMMUNITY_REQUIREMENTS } from '@/lib/constants'

const schema = z.object({
  slug: z.string().min(3).max(50).regex(/^[a-z0-9-]+$/, '소문자, 숫자, 하이픈만 허용됩니다.'),
  name: z.string().min(2, '2자 이상 입력하세요').max(50),
  description: z.string().max(500).optional(),
  visibility: z.enum(['public', 'private']),
  joinCondition: z.enum(['anyone', 'approval', 'grade_2', 'grade_3']),
  postCondition: z.enum(['anyone', 'member']),
})

type FormValues = z.infer<typeof schema>

export default function NewCommunityPage() {
  const router = useRouter()
  const { me, getAccessToken } = useAuth()

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      visibility: 'public',
      joinCondition: 'anyone',
      postCondition: 'member',
    },
  })

  const mutation = useMutation({
    mutationFn: async (values: FormValues) => {
      const token = await getAccessToken()
      if (!token) throw new Error('No token')
      return api.createCommunity(token, values)
    },
    onSuccess: (data) => {
      toast.success('커뮤니티가 개설되었습니다!')
      router.push(`/communities/${data.slug}`)
    },
    onError: (e: Error) => toast.error(e.message),
  })

  if (!me) return null

  if (me.grade < 3) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <div className="mb-4 text-5xl">🔒</div>
        <h2 className="mb-2 text-xl font-bold text-gray-800">Lv.3 이상만 개설 가능합니다</h2>
        <p className="text-sm text-gray-500">
          현재 등급: <strong>Lv.{me.grade}</strong> ({me.totalPoints.toLocaleString()}P)
          <br />
          포인트 500점 이상이 필요합니다.
        </p>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-6 text-xl font-bold text-gray-900">커뮤니티 개설</h1>

      <div className="mb-6 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
        <strong>개설 조건 확인</strong>
        <ul className="mt-2 list-inside list-disc space-y-1 text-xs">
          <li>Lv.3 이상 (포인트 500+) ✅</li>
          <li>가입 후 7일 이상 경과</li>
          <li>게시글 5개 이상 작성</li>
          <li>댓글 10개 이상 작성</li>
        </ul>
      </div>

      <form
        onSubmit={handleSubmit((v) => mutation.mutate(v))}
        className="flex flex-col gap-5 rounded-xl border border-gray-200 bg-white p-6"
      >
        <Input
          label="URL Slug *"
          id="slug"
          placeholder="my-community"
          error={errors.slug?.message}
          hint="소문자, 숫자, 하이픈만 허용 (3~50자)"
          {...register('slug')}
        />
        <Input
          label="커뮤니티 이름 *"
          id="name"
          placeholder="커뮤니티 이름"
          error={errors.name?.message}
          {...register('name')}
        />
        <Textarea
          label="설명"
          id="description"
          placeholder="커뮤니티를 소개해주세요 (500자 이하)"
          rows={3}
          error={errors.description?.message}
          {...register('description')}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-gray-700">공개 범위</label>
            <select
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none"
              {...register('visibility')}
            >
              <option value="public">공개</option>
              <option value="private">비공개</option>
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-gray-700">가입 조건</label>
            <select
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none"
              {...register('joinCondition')}
            >
              <option value="anyone">누구나</option>
              <option value="approval">승인 필요</option>
              <option value="grade_2">Lv.2 이상</option>
              <option value="grade_3">Lv.3 이상</option>
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-gray-700">작성 조건</label>
            <select
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none"
              {...register('postCondition')}
            >
              <option value="member">가입 멤버</option>
              <option value="anyone">누구나</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={() => router.back()}>취소</Button>
          <Button type="submit" loading={mutation.isPending}>개설하기</Button>
        </div>
      </form>
    </div>
  )
}
