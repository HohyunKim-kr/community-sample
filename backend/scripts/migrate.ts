import 'dotenv/config'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log('🚀 마이그레이션 시작...')

  await prisma.$executeRawUnsafe(`
    DO $$ BEGIN
      CREATE TYPE "Role" AS ENUM ('user', 'admin', 'super_admin');
    EXCEPTION WHEN duplicate_object THEN NULL; END $$
  `)
  await prisma.$executeRawUnsafe(`
    DO $$ BEGIN
      CREATE TYPE "CommunityVisibility" AS ENUM ('public', 'private');
    EXCEPTION WHEN duplicate_object THEN NULL; END $$
  `)
  await prisma.$executeRawUnsafe(`
    DO $$ BEGIN
      CREATE TYPE "JoinCondition" AS ENUM ('anyone', 'approval', 'grade_2', 'grade_3');
    EXCEPTION WHEN duplicate_object THEN NULL; END $$
  `)
  await prisma.$executeRawUnsafe(`
    DO $$ BEGIN
      CREATE TYPE "PostCondition" AS ENUM ('anyone', 'member');
    EXCEPTION WHEN duplicate_object THEN NULL; END $$
  `)
  await prisma.$executeRawUnsafe(`
    DO $$ BEGIN
      CREATE TYPE "MemberRole" AS ENUM ('member', 'moderator', 'admin');
    EXCEPTION WHEN duplicate_object THEN NULL; END $$
  `)
  await prisma.$executeRawUnsafe(`
    DO $$ BEGIN
      CREATE TYPE "MemberStatus" AS ENUM ('active', 'banned', 'pending');
    EXCEPTION WHEN duplicate_object THEN NULL; END $$
  `)
  await prisma.$executeRawUnsafe(`
    DO $$ BEGIN
      CREATE TYPE "BoardType" AS ENUM ('general', 'notice', 'free');
    EXCEPTION WHEN duplicate_object THEN NULL; END $$
  `)
  await prisma.$executeRawUnsafe(`
    DO $$ BEGIN
      CREATE TYPE "WritePermission" AS ENUM ('member', 'admin_only');
    EXCEPTION WHEN duplicate_object THEN NULL; END $$
  `)
  await prisma.$executeRawUnsafe(`
    DO $$ BEGIN
      CREATE TYPE "SuspiciousStatus" AS ENUM ('pending', 'cleared', 'warned', 'banned');
    EXCEPTION WHEN duplicate_object THEN NULL; END $$
  `)
  console.log('✅ ENUM 타입 생성')

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "users" (
      "id" UUID NOT NULL DEFAULT gen_random_uuid(),
      "privy_did" TEXT NOT NULL,
      "email" TEXT,
      "nickname" TEXT,
      "display_name" TEXT,
      "avatar_url" TEXT,
      "bio" TEXT,
      "role" "Role" NOT NULL DEFAULT 'user',
      "grade" SMALLINT NOT NULL DEFAULT 1,
      "total_points" INTEGER NOT NULL DEFAULT 0,
      "is_banned" BOOLEAN NOT NULL DEFAULT false,
      "ban_until" TIMESTAMPTZ,
      "onboarding_done" BOOLEAN NOT NULL DEFAULT false,
      "nickname_changed_at" TIMESTAMPTZ,
      "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "users_pkey" PRIMARY KEY ("id")
    )
  `)
  console.log('✅ users 테이블')

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "communities" (
      "id" UUID NOT NULL DEFAULT gen_random_uuid(),
      "slug" TEXT NOT NULL,
      "name" TEXT NOT NULL,
      "description" TEXT,
      "cover_url" TEXT,
      "owner_id" UUID NOT NULL,
      "visibility" "CommunityVisibility" NOT NULL DEFAULT 'public',
      "join_condition" "JoinCondition" NOT NULL DEFAULT 'anyone',
      "post_condition" "PostCondition" NOT NULL DEFAULT 'member',
      "member_count" INTEGER NOT NULL DEFAULT 0,
      "is_active" BOOLEAN NOT NULL DEFAULT true,
      "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "communities_pkey" PRIMARY KEY ("id")
    )
  `)
  console.log('✅ communities 테이블')

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "community_members" (
      "id" UUID NOT NULL DEFAULT gen_random_uuid(),
      "community_id" UUID NOT NULL,
      "user_id" UUID NOT NULL,
      "role" "MemberRole" NOT NULL DEFAULT 'member',
      "status" "MemberStatus" NOT NULL DEFAULT 'active',
      "joined_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "community_members_pkey" PRIMARY KEY ("id")
    )
  `)
  console.log('✅ community_members 테이블')

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "boards" (
      "id" UUID NOT NULL DEFAULT gen_random_uuid(),
      "community_id" UUID,
      "name" TEXT NOT NULL,
      "slug" TEXT NOT NULL,
      "type" "BoardType" NOT NULL DEFAULT 'general',
      "write_permission" "WritePermission" NOT NULL DEFAULT 'member',
      "sort_order" SMALLINT NOT NULL DEFAULT 0,
      "is_default" BOOLEAN NOT NULL DEFAULT false,
      "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "boards_pkey" PRIMARY KEY ("id")
    )
  `)
  console.log('✅ boards 테이블')

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "posts" (
      "id" UUID NOT NULL DEFAULT gen_random_uuid(),
      "board_id" UUID NOT NULL,
      "author_id" UUID NOT NULL,
      "title" TEXT NOT NULL,
      "content" TEXT NOT NULL,
      "view_count" INTEGER NOT NULL DEFAULT 0,
      "like_count" INTEGER NOT NULL DEFAULT 0,
      "comment_count" INTEGER NOT NULL DEFAULT 0,
      "is_deleted" BOOLEAN NOT NULL DEFAULT false,
      "is_pinned" BOOLEAN NOT NULL DEFAULT false,
      "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "posts_pkey" PRIMARY KEY ("id")
    )
  `)
  console.log('✅ posts 테이블')

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "post_images" (
      "id" UUID NOT NULL DEFAULT gen_random_uuid(),
      "post_id" UUID NOT NULL,
      "storage_path" TEXT NOT NULL,
      "url" TEXT NOT NULL,
      "size_bytes" INTEGER,
      "sort_order" SMALLINT NOT NULL DEFAULT 0,
      "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "post_images_pkey" PRIMARY KEY ("id")
    )
  `)
  console.log('✅ post_images 테이블')

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "comments" (
      "id" UUID NOT NULL DEFAULT gen_random_uuid(),
      "post_id" UUID NOT NULL,
      "author_id" UUID NOT NULL,
      "parent_id" UUID,
      "content" TEXT NOT NULL,
      "like_count" INTEGER NOT NULL DEFAULT 0,
      "is_deleted" BOOLEAN NOT NULL DEFAULT false,
      "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "comments_pkey" PRIMARY KEY ("id")
    )
  `)
  console.log('✅ comments 테이블')

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "likes" (
      "id" UUID NOT NULL DEFAULT gen_random_uuid(),
      "actor_id" UUID NOT NULL,
      "post_id" UUID,
      "comment_id" UUID,
      "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "likes_pkey" PRIMARY KEY ("id")
    )
  `)
  console.log('✅ likes 테이블')

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "point_history" (
      "id" UUID NOT NULL DEFAULT gen_random_uuid(),
      "user_id" UUID NOT NULL,
      "delta" INTEGER NOT NULL,
      "balance" INTEGER NOT NULL,
      "reason" TEXT NOT NULL,
      "ref_id" UUID,
      "metadata" JSONB,
      "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "point_history_pkey" PRIMARY KEY ("id")
    )
  `)
  console.log('✅ point_history 테이블')

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "check_ins" (
      "id" UUID NOT NULL DEFAULT gen_random_uuid(),
      "user_id" UUID NOT NULL,
      "checked_date" DATE NOT NULL,
      "streak" INTEGER NOT NULL DEFAULT 1,
      "bonus_granted" BOOLEAN NOT NULL DEFAULT false,
      "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "check_ins_pkey" PRIMARY KEY ("id")
    )
  `)
  console.log('✅ check_ins 테이블')

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "suspicious_activities" (
      "id" UUID NOT NULL DEFAULT gen_random_uuid(),
      "user_id" UUID NOT NULL,
      "type" TEXT NOT NULL,
      "detail" JSONB,
      "status" "SuspiciousStatus" NOT NULL DEFAULT 'pending',
      "reviewed_by" UUID,
      "reviewed_at" TIMESTAMPTZ,
      "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "suspicious_activities_pkey" PRIMARY KEY ("id")
    )
  `)
  console.log('✅ suspicious_activities 테이블')

  // 인덱스
  await prisma.$executeRawUnsafe(`CREATE UNIQUE INDEX IF NOT EXISTS "users_privy_did_key" ON "users"("privy_did")`)
  await prisma.$executeRawUnsafe(`CREATE UNIQUE INDEX IF NOT EXISTS "users_nickname_key" ON "users"("nickname")`)
  await prisma.$executeRawUnsafe(`CREATE UNIQUE INDEX IF NOT EXISTS "communities_slug_key" ON "communities"("slug")`)
  await prisma.$executeRawUnsafe(`CREATE UNIQUE INDEX IF NOT EXISTS "community_members_community_id_user_id_key" ON "community_members"("community_id", "user_id")`)
  await prisma.$executeRawUnsafe(`CREATE UNIQUE INDEX IF NOT EXISTS "likes_actor_id_post_id_key" ON "likes"("actor_id", "post_id")`)
  await prisma.$executeRawUnsafe(`CREATE UNIQUE INDEX IF NOT EXISTS "likes_actor_id_comment_id_key" ON "likes"("actor_id", "comment_id")`)
  await prisma.$executeRawUnsafe(`CREATE UNIQUE INDEX IF NOT EXISTS "check_ins_user_id_checked_date_key" ON "check_ins"("user_id", "checked_date")`)
  console.log('✅ 인덱스 생성')

  // 외래키
  await prisma.$executeRawUnsafe(`ALTER TABLE "communities" ADD CONSTRAINT "communities_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE`)
  await prisma.$executeRawUnsafe(`ALTER TABLE "community_members" ADD CONSTRAINT "community_members_community_id_fkey" FOREIGN KEY ("community_id") REFERENCES "communities"("id") ON DELETE CASCADE ON UPDATE CASCADE`)
  await prisma.$executeRawUnsafe(`ALTER TABLE "community_members" ADD CONSTRAINT "community_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE`)
  await prisma.$executeRawUnsafe(`ALTER TABLE "boards" ADD CONSTRAINT "boards_community_id_fkey" FOREIGN KEY ("community_id") REFERENCES "communities"("id") ON DELETE CASCADE ON UPDATE CASCADE`)
  await prisma.$executeRawUnsafe(`ALTER TABLE "posts" ADD CONSTRAINT "posts_board_id_fkey" FOREIGN KEY ("board_id") REFERENCES "boards"("id") ON DELETE RESTRICT ON UPDATE CASCADE`)
  await prisma.$executeRawUnsafe(`ALTER TABLE "posts" ADD CONSTRAINT "posts_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE`)
  await prisma.$executeRawUnsafe(`ALTER TABLE "post_images" ADD CONSTRAINT "post_images_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "posts"("id") ON DELETE CASCADE ON UPDATE CASCADE`)
  await prisma.$executeRawUnsafe(`ALTER TABLE "comments" ADD CONSTRAINT "comments_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "posts"("id") ON DELETE CASCADE ON UPDATE CASCADE`)
  await prisma.$executeRawUnsafe(`ALTER TABLE "comments" ADD CONSTRAINT "comments_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE`)
  await prisma.$executeRawUnsafe(`ALTER TABLE "comments" ADD CONSTRAINT "comments_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "comments"("id") ON DELETE SET NULL ON UPDATE CASCADE`)
  await prisma.$executeRawUnsafe(`ALTER TABLE "likes" ADD CONSTRAINT "likes_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE`)
  await prisma.$executeRawUnsafe(`ALTER TABLE "likes" ADD CONSTRAINT "likes_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "posts"("id") ON DELETE CASCADE ON UPDATE CASCADE`)
  await prisma.$executeRawUnsafe(`ALTER TABLE "likes" ADD CONSTRAINT "likes_comment_id_fkey" FOREIGN KEY ("comment_id") REFERENCES "comments"("id") ON DELETE CASCADE ON UPDATE CASCADE`)
  await prisma.$executeRawUnsafe(`ALTER TABLE "point_history" ADD CONSTRAINT "point_history_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE`)
  await prisma.$executeRawUnsafe(`ALTER TABLE "check_ins" ADD CONSTRAINT "check_ins_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE`)
  await prisma.$executeRawUnsafe(`ALTER TABLE "suspicious_activities" ADD CONSTRAINT "suspicious_activities_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE`)
  await prisma.$executeRawUnsafe(`ALTER TABLE "suspicious_activities" ADD CONSTRAINT "suspicious_activities_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE`)
  console.log('✅ 외래키 설정')

  console.log('\n🎉 마이그레이션 완료!')
}

main()
  .catch((e) => {
    console.error('❌ 마이그레이션 실패:', e.message)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
