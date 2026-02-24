'use client'

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Input, Textarea } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'

const schema = z.object({
  title: z.string().min(1, '제목을 입력하세요').max(200, '200자 이하'),
  content: z.string().min(1, '내용을 입력하세요'),
})

type FormValues = z.infer<typeof schema>

interface PostFormProps {
  defaultValues?: Partial<FormValues>
  onSubmit: (values: FormValues) => Promise<void>
  submitLabel?: string
  loading?: boolean
  onCancel?: () => void
}

export function PostForm({
  defaultValues,
  onSubmit,
  submitLabel = '작성',
  loading,
  onCancel,
}: PostFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues,
  })

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
      <Input
        label="제목"
        placeholder="제목을 입력하세요"
        error={errors.title?.message}
        {...register('title')}
      />
      <Textarea
        label="내용"
        placeholder="내용을 입력하세요"
        rows={12}
        error={errors.content?.message}
        {...register('content')}
      />
      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="secondary" onClick={onCancel}>
            취소
          </Button>
        )}
        <Button type="submit" loading={loading}>
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}
