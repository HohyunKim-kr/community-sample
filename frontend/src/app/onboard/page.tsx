'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { useAuth } from '@/hooks/useAuth'
import { api } from '@/lib/api'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'

const schema = z.object({
  nickname: z
    .string()
    .min(2, '닉네임은 2자 이상이어야 합니다.')
    .max(20, '닉네임은 20자 이하여야 합니다.')
    .regex(/^[a-zA-Z0-9가-힣_]+$/, '영문, 숫자, 한글, 언더스코어만 허용됩니다.'),
  displayName: z.string().max(30).optional(),
})

type FormValues = z.infer<typeof schema>

export default function OnboardPage() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { authenticated, me, getAccessToken } = useAuth()

  // 이미 온보딩 완료한 경우 리다이렉트
  useEffect(() => {
    if (me?.onboardingDone) router.replace('/')
  }, [me, router])

  useEffect(() => {
    if (!authenticated) router.replace('/')
  }, [authenticated, router])

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  const mutation = useMutation({
    mutationFn: async (values: FormValues) => {
      const token = await getAccessToken()
      if (!token) throw new Error('No token')
      return api.onboard(token, values)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me'] })
      toast.success('환영합니다! 🎉')
      router.replace('/')
    },
    onError: (e: Error) => toast.error(e.message),
  })

  return (
    <div className="mx-auto max-w-md py-16">
      <div className="rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
        <div className="mb-8 text-center">
          <div className="mb-3 text-5xl">🌿</div>
          <h1 className="text-2xl font-bold text-gray-900">환영합니다!</h1>
          <p className="mt-2 text-sm text-gray-500">커뮤니티에서 사용할 닉네임을 설정하세요.</p>
        </div>

        <form onSubmit={handleSubmit((v) => mutation.mutate(v))} className="flex flex-col gap-4">
          <Input
            label="닉네임 *"
            id="nickname"
            placeholder="2~20자, 영문/숫자/한글/언더스코어"
            error={errors.nickname?.message}
            {...register('nickname')}
          />
          <Input
            label="표시 이름"
            id="displayName"
            placeholder="미입력 시 닉네임과 동일"
            error={errors.displayName?.message}
            {...register('displayName')}
          />

          <div className="mt-2 rounded-lg bg-blue-50 p-3 text-xs text-blue-700">
            <strong>가입 보너스</strong> — 닉네임 설정 시 <strong>+20 포인트</strong>가 지급됩니다.
          </div>

          <Button type="submit" loading={mutation.isPending} className="mt-2">
            시작하기
          </Button>
        </form>
      </div>
    </div>
  )
}
