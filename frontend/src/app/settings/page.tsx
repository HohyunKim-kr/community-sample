'use client'

import { useRef } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Camera } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { Avatar, GradeBadge } from '@/components/ui/Avatar'
import { Input, Textarea } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { api } from '@/lib/api'

const profileSchema = z.object({
  displayName: z.string().min(1, '1자 이상 입력하세요').max(30),
  bio: z.string().max(200, '200자 이하').optional(),
})

const nicknameSchema = z.object({
  nickname: z
    .string()
    .min(2, '2자 이상 입력하세요')
    .max(20, '20자 이하')
    .regex(/^[a-zA-Z0-9가-힣_]+$/, '영문, 숫자, 한글, 언더스코어만 허용됩니다.'),
})

type ProfileForm = z.infer<typeof profileSchema>
type NicknameForm = z.infer<typeof nicknameSchema>

export default function SettingsPage() {
  const { me, getAccessToken } = useAuth()
  const queryClient = useQueryClient()
  const fileRef = useRef<HTMLInputElement>(null)

  const profileForm = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    values: { displayName: me?.displayName ?? '', bio: me?.bio ?? '' },
  })

  const nicknameForm = useForm<NicknameForm>({
    resolver: zodResolver(nicknameSchema),
    values: { nickname: me?.nickname ?? '' },
  })

  const profileMutation = useMutation({
    mutationFn: async (values: ProfileForm) => {
      const token = await getAccessToken()
      if (!token) throw new Error('No token')
      return api.updateProfile(token, values)
    },
    onSuccess: () => {
      toast.success('프로필이 저장되었습니다.')
      queryClient.invalidateQueries({ queryKey: ['me'] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const nicknameMutation = useMutation({
    mutationFn: async (values: NicknameForm) => {
      const token = await getAccessToken()
      if (!token) throw new Error('No token')
      return api.updateNickname(token, values.nickname)
    },
    onSuccess: () => {
      toast.success('닉네임이 변경되었습니다.')
      queryClient.invalidateQueries({ queryKey: ['me'] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const avatarMutation = useMutation({
    mutationFn: async (file: File) => {
      const token = await getAccessToken()
      if (!token) throw new Error('No token')
      return api.uploadAvatar(token, file)
    },
    onSuccess: () => {
      toast.success('프로필 사진이 변경되었습니다.')
      queryClient.invalidateQueries({ queryKey: ['me'] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  if (!me) {
    return (
      <div className="flex items-center justify-center py-24 text-gray-400">
        로그인이 필요합니다.
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-xl flex flex-col gap-6">
      <h1 className="text-xl font-bold text-gray-900">설정</h1>

      {/* 유저 상태 카드 */}
      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <div className="flex items-center gap-4">
          {/* 아바타 */}
          <div className="relative">
            <Avatar src={me.avatarUrl} nickname={me.nickname} size="lg" />
            <button
              onClick={() => fileRef.current?.click()}
              className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-primary-600 text-white shadow"
            >
              <Camera className="h-3.5 w-3.5" />
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) avatarMutation.mutate(file)
              }}
            />
          </div>

          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-gray-900">{me.nickname}</span>
              <GradeBadge grade={me.grade} />
            </div>
            <p className="mt-0.5 text-sm text-gray-500">
              {me.totalPoints.toLocaleString()}P · {me.email}
            </p>
          </div>
        </div>
      </div>

      {/* 닉네임 변경 */}
      <section className="rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="mb-4 font-semibold text-gray-800">닉네임 변경</h2>
        <p className="mb-4 text-xs text-amber-600 bg-amber-50 rounded-lg p-2">
          닉네임은 30일에 1회만 변경 가능합니다.
        </p>
        <form
          onSubmit={nicknameForm.handleSubmit((v) => nicknameMutation.mutate(v))}
          className="flex flex-col gap-3"
        >
          <Input
            label="새 닉네임"
            error={nicknameForm.formState.errors.nickname?.message}
            {...nicknameForm.register('nickname')}
          />
          <div className="flex justify-end">
            <Button type="submit" loading={nicknameMutation.isPending} size="sm">
              변경하기
            </Button>
          </div>
        </form>
      </section>

      {/* 프로필 수정 */}
      <section className="rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="mb-4 font-semibold text-gray-800">프로필 수정</h2>
        <form
          onSubmit={profileForm.handleSubmit((v) => profileMutation.mutate(v))}
          className="flex flex-col gap-3"
        >
          <Input
            label="표시 이름"
            error={profileForm.formState.errors.displayName?.message}
            {...profileForm.register('displayName')}
          />
          <Textarea
            label="자기소개"
            rows={3}
            placeholder="200자 이내"
            error={profileForm.formState.errors.bio?.message}
            {...profileForm.register('bio')}
          />
          <div className="flex justify-end">
            <Button type="submit" loading={profileMutation.isPending} size="sm">
              저장
            </Button>
          </div>
        </form>
      </section>
    </div>
  )
}
