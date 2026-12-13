-- 대시보드 출금예정금액(직접 수정한 값) 테이블 생성 스크립트
-- 기본값(계약금 × 0.85 − 출금)은 화면에서 계산하고, 사용자가 고친 값만 여기에 저장한다.
-- Supabase 대시보드 > SQL Editor 에 붙여 넣고 한 번 실행하세요.

create table if not exists public."출금예정금액" (
  "현장id"   bigint      not null,   -- 현장정보.id
  "구분"     text        not null,   -- 나비 / 한샘 / 홈씨씨
  "금액"     bigint      not null,
  "수정자"   text,
  "수정일시" timestamptz not null default now(),
  primary key ("현장id", "구분")
);

alter table public."출금예정금액" enable row level security;

notify pgrst, 'reload schema';
