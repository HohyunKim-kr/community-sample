# 커뮤니티 플랫폼 설계 문서

> 작성일: 2026-02-24

---

## 목차

1. [기술 스택](#1-기술-스택)
2. [인증 시스템 (Privy)](#2-인증-시스템-privy)
3. [이미지 저장소 비교](#3-이미지-저장소-비교)
4. [유저 시스템 및 등급](#4-유저-시스템-및-등급)
5. [권한 시스템](#5-권한-시스템)
6. [포인트 시스템](#6-포인트-시스템)
7. [시빌 방지 (Sybil Prevention)](#7-시빌-방지-sybil-prevention)
8. [커뮤니티 구조](#8-커뮤니티-구조)
9. [데이터베이스 스키마](#9-데이터베이스-스키마)
10. [API 설계 개요](#10-api-설계-개요)

---

## 1. 기술 스택

| 영역 | 선택 | 이유 |
|------|------|------|
| Frontend | Next.js 15 (App Router) | SSR/SSG, 풍부한 생태계 |
| Auth | Privy | 소셜 로그인 + 지갑 연동 가능 |
| Database | Supabase (PostgreSQL) | RLS, Realtime, Storage 통합 |
| Image Storage | **Supabase Storage** | DB와 동일 플랫폼, RLS 적용 가능 |
| ORM | Prisma 또는 Drizzle | 타입 안전성 |
| 배포 | Vercel + Supabase | 간편한 연동 |
| Rate Limiting | Upstash Redis | Serverless 환경 최적화 |

---

## 2. 인증 시스템 (Privy)

### 로그인 방식
- **Google OAuth** (주요 방식)
- 필요 시 추후 Email / Wallet 추가 가능

### 유저 프로필 커스텀 (로그인 후)
Privy에서 받아오는 기본 정보를 DB에 저장하고, 추가 정보를 사용자가 직접 설정한다.

```
Privy → privy_did (고유 식별자) → users 테이블 upsert
```

**커스텀 가능 필드:**
- 닉네임 (중복 불가, 변경 제한: 30일에 1회)
- 프로필 이미지 (Supabase Storage 업로드)
- 소개글 (200자 이내)
- 표시 이름

### 온보딩 플로우
```
Google 로그인
  → Privy 인증 완료
  → users 테이블에 privy_did 존재 여부 확인
  → 신규: 프로필 설정 페이지로 리다이렉트 (닉네임 필수 설정)
  → 기존: 메인 피드로 이동
```

---

## 3. 이미지 저장소 비교

### 옵션 비교

| 서비스 | 비용 | 장점 | 단점 | 추천도 |
|--------|------|------|------|--------|
| **Supabase Storage** | Free 1GB, $0.021/GB | DB와 통합, RLS 적용, S3 호환 | CDN 최적화 제한적 | ★★★★★ |
| Cloudinary | Free 25GB | 이미지 변환/최적화, CDN 강력 | 유료 플랜 비쌈 | ★★★★ |
| AWS S3 + CloudFront | 종량제 | 확장성 최고 | 설정 복잡, 비용 예측 어려움 | ★★★ |
| Uploadthing | Free 2GB | Next.js 통합 쉬움 | 기능 제한적 | ★★★ |
| Vercel Blob | $0.023/GB | Vercel 통합 | Supabase와 중복 | ★★ |
| Bitbucket | ❌ | - | 코드 저장소, 이미지 저장 부적합 | ❌ |

### 권장: **Supabase Storage**

**이유:**
- DB(PostgreSQL) + Auth + Storage를 하나의 플랫폼에서 관리
- Row Level Security로 파일 접근 권한을 DB 수준에서 제어
- 버킷 단위 공개/비공개 설정
- 이미지 리사이징이 필요하다면 `imgproxy`와 통합 가능

**버킷 구조:**
```
supabase-storage/
├── avatars/          # 유저 프로필 이미지 (공개)
├── post-images/      # 게시글 이미지 (공개)
└── community-covers/ # 커뮤니티 커버 이미지 (공개)
```

**업로드 제한:**
- 파일 크기: 최대 5MB
- 허용 형식: jpg, png, gif, webp
- 닉네임별 경로 분리: `avatars/{user_id}/{filename}`

---

## 4. 유저 시스템 및 등급

### 등급 체계

| 등급 | 이름 | 필요 포인트 | 특징 |
|------|------|------------|------|
| Lv.1 | 새싹 (Sprout) | 0 ~ 99 | 기본 게시글/댓글 가능 |
| Lv.2 | 멤버 (Member) | 100 ~ 499 | 이미지 첨부 가능, 좋아요 가능 |
| Lv.3 | 활동가 (Active) | 500 ~ 1,999 | 커뮤니티 개설 가능, 투표 생성 가능 |
| Lv.4 | 시니어 (Senior) | 2,000+ | 신고 처리 우선권, 커뮤니티 복수 개설 |

> **커뮤니티 개설 조건:** Lv.3 이상 (포인트 500 이상)

### 등급 업 조건
- 포인트 누적만으로 자동 승급 (별도 신청 불필요)
- 등급 강등 없음 (포인트 차감 시에도 등급 유지)
  - 단, 어뷰징 적발 시 Admin이 수동 강등 가능

---

## 5. 권한 시스템

```
SUPER_ADMIN
  └── ADMIN (플랫폼 전체 관리)
        └── COMMUNITY_ADMIN (특정 커뮤니티 관리자 = 개설자)
              └── MODERATOR (커뮤니티 내 부운영자)
                    └── USER (일반 유저, Lv.1 ~ Lv.4)
```

### 권한 매트릭스

| 기능 | Lv.1 | Lv.2 | Lv.3+ | Community Admin | Admin |
|------|------|------|-------|-----------------|-------|
| 게시글 작성 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 이미지 첨부 | ❌ | ✅ | ✅ | ✅ | ✅ |
| 좋아요 | ❌ | ✅ | ✅ | ✅ | ✅ |
| 댓글 작성 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 커뮤니티 개설 | ❌ | ❌ | ✅ | ✅ | ✅ |
| 게시글 삭제 (본인) | ✅ | ✅ | ✅ | ✅ | ✅ |
| 타인 게시글 삭제 | ❌ | ❌ | ❌ | ✅ (자기 커뮤) | ✅ |
| 유저 정지 | ❌ | ❌ | ❌ | ✅ (자기 커뮤) | ✅ |
| 포인트 조정 | ❌ | ❌ | ❌ | ❌ | ✅ |

---

## 6. 포인트 시스템

### 포인트 획득

| 활동 | 포인트 | 일일 한도 | 비고 |
|------|--------|-----------|------|
| 출석 체크 | +10 | 1회 | 자정 기준 리셋 |
| 게시글 작성 | +5 | 5회 (최대 +25) | 삭제 시 차감 없음 |
| 댓글 작성 | +2 | 10회 (최대 +20) | |
| 게시글에 좋아요 받기 | +3 | 무제한 | 취소 시 차감 |
| 댓글에 좋아요 받기 | +1 | 무제한 | 취소 시 차감 |
| 게시글 조회수 100 달성 | +5 | 게시글당 1회 | 이후 500, 1000도 추가 |
| 게시글 조회수 500 달성 | +10 | 게시글당 1회 | |
| 프로필 완성 (최초 1회) | +20 | 1회 | |
| 신규 가입 보너스 | +30 | 1회 | |

### 포인트 차감

| 상황 | 차감 |
|------|------|
| 게시글 신고 처리 완료 | -10 |
| 댓글 신고 처리 완료 | -5 |
| Admin 패널티 | Admin 재량 |

### 출석 체크 연속 보너스

| 연속 출석 | 추가 보너스 |
|----------|------------|
| 7일 | +30 |
| 30일 | +100 |
| 100일 | +500 |

---

## 7. 시빌 방지 (Sybil Prevention)

### 핵심 원칙
> **"한 사람 = 한 계정"** 을 기술적으로 강제하고, 반복 어뷰징을 차단한다.

### 계층별 방어 전략

#### Layer 1: 계정 생성 단계
- **Privy + Google OAuth**: Google 계정 1개당 1개의 privy_did 발급
- Google 계정은 전화번호 인증을 요구하므로 대량 생성이 어려움
- 동일 Google 계정으로 재가입 시 기존 계정으로 자동 복귀

#### Layer 2: 활동 제한 (Rate Limiting)

**Redis 기반 Rate Limiter (Upstash)**
```
키 구조: rl:{action}:{user_id}:{window}
예시:    rl:post_create:usr_abc123:2026-02-21
```

| 액션 | 시간 창 | 최대 횟수 |
|------|--------|----------|
| 게시글 작성 | 1일 | 10개 |
| 댓글 작성 | 1시간 | 20개 |
| 좋아요 | 1시간 | 100개 |
| 출석 체크 | 1일 | 1회 |
| 프로필 수정 | 1일 | 3회 |
| 닉네임 변경 | 30일 | 1회 |
| 이미지 업로드 | 1일 | 20장 |
| 신고하기 | 1일 | 10회 |

#### Layer 3: 포인트 어뷰징 방지

**자기 자신 좋아요 방지**
```sql
-- likes 테이블 제약
CHECK (actor_user_id != target_user_id)
```

**좋아요 중복 방지**
```sql
UNIQUE (actor_user_id, post_id)
UNIQUE (actor_user_id, comment_id)
```

**포인트 이력 감사 (audit trail)**
- 모든 포인트 변동을 `point_history` 테이블에 기록
- 취소/롤백 불가 구조 (이력 삭제 금지)

#### Layer 4: 이상 행동 탐지

**자동 플래그 기준:**
- 가입 후 1시간 내 포인트 100 이상 획득
- 동일 IP에서 3개 이상 계정 활동 (로그 기록, 자동 정지는 X → Admin 검토)
- 24시간 내 좋아요 수신 50개 이상 (봇 좋아요 의심)
- 게시글 작성 후 5분 내 삭제 반복 (5회 이상)

**플래그 처리:**
```
suspicious_activity 테이블에 기록
→ Admin 대시보드에서 검토
→ 정상 / 경고 / 정지 / 영구 정지 결정
```

#### Layer 5: 커뮤니티 개설 추가 조건

포인트 500 이상 + 아래 조건 모두 충족:
- [ ] 가입 후 **7일 이상** 경과
- [ ] 게시글 **5개 이상** 작성
- [ ] 댓글 **10개 이상** 작성
- [ ] 정지 이력 없음

---

## 8. 커뮤니티 구조

### 계층 구조
```
플랫폼 (전체)
├── 자유게시판 (기본 제공, 모든 유저 접근)
└── 하위 커뮤니티 (유저 개설)
    ├── 커뮤니티 A (개설자 = Community Admin)
    │   ├── 일반 게시판
    │   ├── 공지 게시판 (Admin/Community Admin만 작성)
    │   └── 자유 게시판
    └── 커뮤니티 B
        └── ...
```

### 커뮤니티 설정 옵션
- 공개 / 비공개 (가입 승인 필요)
- 가입 조건: 누구나 / 특정 등급 이상
- 게시글 작성 조건: 가입 멤버만 / 누구나

---

## 9. 데이터베이스 스키마

### users
```sql
CREATE TABLE users (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  privy_did       TEXT UNIQUE NOT NULL,       -- Privy 고유 식별자
  email           TEXT,
  nickname        TEXT UNIQUE,                -- 커스텀 닉네임
  display_name    TEXT,
  avatar_url      TEXT,                       -- Supabase Storage URL
  bio             TEXT CHECK (char_length(bio) <= 200),
  role            TEXT NOT NULL DEFAULT 'user', -- 'user' | 'admin' | 'super_admin'
  grade           SMALLINT NOT NULL DEFAULT 1,  -- 1 ~ 4
  total_points    INTEGER NOT NULL DEFAULT 0,
  is_banned       BOOLEAN NOT NULL DEFAULT false,
  ban_until       TIMESTAMPTZ,
  onboarding_done BOOLEAN NOT NULL DEFAULT false,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  nickname_changed_at TIMESTAMPTZ             -- 닉네임 변경 이력 추적
);
```

### communities
```sql
CREATE TABLE communities (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug            TEXT UNIQUE NOT NULL,       -- URL용 고유 식별자
  name            TEXT NOT NULL,
  description     TEXT,
  cover_url       TEXT,
  owner_id        UUID NOT NULL REFERENCES users(id),
  visibility      TEXT NOT NULL DEFAULT 'public', -- 'public' | 'private'
  join_condition  TEXT NOT NULL DEFAULT 'anyone',  -- 'anyone' | 'approval' | 'grade_2' | 'grade_3'
  post_condition  TEXT NOT NULL DEFAULT 'member',  -- 'member' | 'anyone'
  member_count    INTEGER NOT NULL DEFAULT 0,
  is_active       BOOLEAN NOT NULL DEFAULT true,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### community_members
```sql
CREATE TABLE community_members (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id    UUID NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role            TEXT NOT NULL DEFAULT 'member', -- 'member' | 'moderator' | 'admin'
  status          TEXT NOT NULL DEFAULT 'active', -- 'active' | 'banned' | 'pending'
  joined_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (community_id, user_id)
);
```

### boards
```sql
CREATE TABLE boards (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id    UUID REFERENCES communities(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,
  slug            TEXT NOT NULL,
  type            TEXT NOT NULL DEFAULT 'general', -- 'general' | 'notice' | 'free'
  write_permission TEXT NOT NULL DEFAULT 'member', -- 'member' | 'admin_only'
  sort_order      SMALLINT NOT NULL DEFAULT 0,
  is_default      BOOLEAN NOT NULL DEFAULT false,  -- 플랫폼 기본 게시판
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### posts
```sql
CREATE TABLE posts (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  board_id        UUID NOT NULL REFERENCES boards(id),
  author_id       UUID NOT NULL REFERENCES users(id),
  title           TEXT NOT NULL CHECK (char_length(title) <= 200),
  content         TEXT NOT NULL,
  view_count      INTEGER NOT NULL DEFAULT 0,
  like_count      INTEGER NOT NULL DEFAULT 0,
  comment_count   INTEGER NOT NULL DEFAULT 0,
  is_deleted      BOOLEAN NOT NULL DEFAULT false,
  is_pinned       BOOLEAN NOT NULL DEFAULT false,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### post_images
```sql
CREATE TABLE post_images (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id         UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  storage_path    TEXT NOT NULL,    -- Supabase Storage 경로
  url             TEXT NOT NULL,
  size_bytes      INTEGER,
  sort_order      SMALLINT NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### comments
```sql
CREATE TABLE comments (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id         UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  author_id       UUID NOT NULL REFERENCES users(id),
  parent_id       UUID REFERENCES comments(id),  -- 대댓글
  content         TEXT NOT NULL CHECK (char_length(content) <= 1000),
  like_count      INTEGER NOT NULL DEFAULT 0,
  is_deleted      BOOLEAN NOT NULL DEFAULT false,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### likes
```sql
CREATE TABLE likes (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id        UUID NOT NULL REFERENCES users(id),
  post_id         UUID REFERENCES posts(id) ON DELETE CASCADE,
  comment_id      UUID REFERENCES comments(id) ON DELETE CASCADE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT likes_target_check CHECK (
    (post_id IS NOT NULL AND comment_id IS NULL) OR
    (post_id IS NULL AND comment_id IS NOT NULL)
  ),
  CONSTRAINT likes_no_self_post CHECK (
    post_id IS NULL OR actor_id != (SELECT author_id FROM posts WHERE id = post_id)
  ),
  UNIQUE (actor_id, post_id),
  UNIQUE (actor_id, comment_id)
);
```

### point_history
```sql
CREATE TABLE point_history (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id),
  delta           INTEGER NOT NULL,           -- 양수: 획득, 음수: 차감
  balance         INTEGER NOT NULL,           -- 변동 후 잔액
  reason          TEXT NOT NULL,              -- 'post_create' | 'comment' | 'like_received' | 'checkin' | ...
  ref_id          UUID,                       -- 관련 게시글/댓글 ID
  metadata        JSONB,                      -- 추가 정보
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- 삭제 금지 (감사 테이블)
```

### check_ins
```sql
CREATE TABLE check_ins (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id),
  checked_date    DATE NOT NULL,              -- 출석 날짜
  streak          INTEGER NOT NULL DEFAULT 1, -- 연속 출석일
  bonus_granted   BOOLEAN NOT NULL DEFAULT false,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, checked_date)
);
```

### suspicious_activities
```sql
CREATE TABLE suspicious_activities (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id),
  type            TEXT NOT NULL,     -- 'rapid_points' | 'multi_account' | 'bot_likes' | ...
  detail          JSONB,
  status          TEXT NOT NULL DEFAULT 'pending', -- 'pending' | 'cleared' | 'warned' | 'banned'
  reviewed_by     UUID REFERENCES users(id),
  reviewed_at     TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

---

## 10. API 설계 개요

### 인증
```
POST /api/auth/sync          # Privy 인증 후 유저 동기화
POST /api/auth/onboard       # 온보딩 (닉네임 설정)
```

### 유저
```
GET  /api/users/:id          # 프로필 조회
PATCH /api/users/me          # 프로필 수정
POST /api/users/me/avatar    # 아바타 업로드
POST /api/users/me/checkin   # 출석 체크
GET  /api/users/me/points    # 포인트 이력
```

### 커뮤니티
```
GET  /api/communities                # 전체 목록
POST /api/communities                # 개설 (Lv.3 이상)
GET  /api/communities/:slug          # 상세 조회
PATCH /api/communities/:slug         # 수정 (Community Admin)
POST /api/communities/:slug/join     # 가입
DELETE /api/communities/:slug/leave  # 탈퇴
```

### 게시글
```
GET  /api/boards/:boardId/posts      # 목록
POST /api/boards/:boardId/posts      # 작성
GET  /api/posts/:id                  # 상세 (조회수 +1)
PATCH /api/posts/:id                 # 수정
DELETE /api/posts/:id                # 삭제
POST /api/posts/:id/like             # 좋아요 토글
```

### 댓글
```
GET  /api/posts/:postId/comments     # 댓글 목록
POST /api/posts/:postId/comments     # 댓글 작성
PATCH /api/comments/:id              # 수정
DELETE /api/comments/:id             # 삭제
POST /api/comments/:id/like          # 좋아요 토글
```

---

## 부록: 포인트 계산 트리거 예시 (Supabase Edge Function)

```typescript
// supabase/functions/on-like-insert/index.ts
Deno.serve(async (req) => {
  const { record } = await req.json();
  // 게시글 작성자에게 포인트 지급
  const post = await getPost(record.post_id);
  if (post && post.author_id !== record.actor_id) {
    await addPoints(post.author_id, 3, 'like_received', record.post_id);
  }
});
```

---

*이 문서는 초기 설계안이며, 개발 진행에 따라 수정될 수 있습니다.*
