-- ============================================================================
-- AI 求职助手 V2：Supabase 数据库初始化脚本
-- 包含 4 张核心表：profiles / resumes / analyses / usage_logs
-- 以及：索引、updated_at 触发器、新用户自动建档、防篡改额度扣减函数、RLS 行级安全策略
--
-- 使用方法：
-- 打开 Supabase Dashboard -> SQL Editor -> New query -> 粘贴全部内容 -> 点击 Run
-- ============================================================================

-- 1. 通用 updated_at 触发器函数
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================================
-- 表 1：public.profiles（用户资料与调用额度表，1:1 关联 auth.users）
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  target_role text,
  plan text not null default 'free' check (plan in ('free', 'pro')),
  credits_remaining integer not null default 10 check (credits_remaining >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

-- 防止前端客户端直接篡改 plan 和 credits_remaining
create or replace function public.protect_profile_billing_fields()
returns trigger
language plpgsql
as $$
begin
  if auth.role() = 'authenticated'
     and coalesce(current_setting('app.allow_credit_update', true), '') <> 'true' then
    new.plan = old.plan;
    new.credits_remaining = old.credits_remaining;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_profiles_protect_billing on public.profiles;
create trigger trg_profiles_protect_billing
  before update on public.profiles
  for each row
  execute function public.protect_profile_billing_fields();

-- 新用户在 auth.users 注册后自动创建 public.profiles 记录
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, ''), '@', 1)),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- 安全的原子扣减分析额度函数（仅允许当前登录用户扣减自己的 1 次额度）
create or replace function public.consume_analysis_credit()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_remaining integer;
begin
  if v_user_id is null then
    raise exception 'UNAUTHORIZED';
  end if;

  perform set_config('app.allow_credit_update', 'true', true);

  update public.profiles
  set credits_remaining = credits_remaining - 1
  where id = v_user_id
    and credits_remaining > 0
  returning credits_remaining into v_remaining;

  if not found then
    raise exception 'INSUFFICIENT_CREDITS';
  end if;

  return v_remaining;
end;
$$;

grant execute on function public.consume_analysis_credit() to authenticated;

-- ============================================================================
-- 表 2：public.resumes（用户简历库，一次上传多次复用）
-- ============================================================================
create table if not exists public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  file_name text not null,
  file_size integer not null default 0 check (file_size >= 0),
  page_count integer not null default 1 check (page_count >= 0),
  character_count integer not null default 0 check (character_count >= 0),
  extracted_text text not null,
  storage_path text,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_resumes_user_updated
  on public.resumes (user_id, updated_at desc);

drop trigger if exists trg_resumes_updated_at on public.resumes;
create trigger trg_resumes_updated_at
  before update on public.resumes
  for each row
  execute function public.set_updated_at();

-- ============================================================================
-- 表 3：public.analyses（AI 求职分析记录表）
-- ============================================================================
create table if not exists public.analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  resume_id uuid references public.resumes (id) on delete set null,
  resume_title text,
  resume_snapshot text not null,
  company_name text,
  job_title text,
  job_description text not null,
  match_score integer not null default 0 check (match_score between 0 and 100),
  match_summary text not null default '',
  match_analysis jsonb not null default '{}'::jsonb,
  resume_suggestions jsonb not null default '[]'::jsonb,
  recommended_keywords text[] not null default '{}',
  cover_letter text not null default '',
  interview_questions jsonb not null default '[]'::jsonb,
  application_status text not null default 'saved'
    check (application_status in ('saved', 'applied', 'interviewing', 'offer', 'rejected')),
  is_starred boolean not null default false,
  status text not null default 'completed'
    check (status in ('pending', 'completed', 'failed')),
  model_used text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_analyses_user_created
  on public.analyses (user_id, created_at desc);

create index if not exists idx_analyses_user_score
  on public.analyses (user_id, match_score desc);

create index if not exists idx_analyses_user_status
  on public.analyses (user_id, application_status);

drop trigger if exists trg_analyses_updated_at on public.analyses;
create trigger trg_analyses_updated_at
  before update on public.analyses
  for each row
  execute function public.set_updated_at();

-- ============================================================================
-- 表 4：public.usage_logs（AI 调用消耗与审计日志表）
-- ============================================================================
create table if not exists public.usage_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  analysis_id uuid references public.analyses (id) on delete set null,
  model text not null,
  prompt_tokens integer not null default 0 check (prompt_tokens >= 0),
  completion_tokens integer not null default 0 check (completion_tokens >= 0),
  total_tokens integer not null default 0 check (total_tokens >= 0),
  duration_ms integer not null default 0 check (duration_ms >= 0),
  status text not null check (status in ('success', 'error')),
  error_message text,
  created_at timestamptz not null default now()
);

create index if not exists idx_usage_logs_user_created
  on public.usage_logs (user_id, created_at desc);

-- ============================================================================
-- 开启 RLS（行级安全策略）：所有数据严格按用户隔离
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.resumes enable row level security;
alter table public.analyses enable row level security;
alter table public.usage_logs enable row level security;

-- profiles 策略
drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- resumes 策略
drop policy if exists "Users can view own resumes" on public.resumes;
create policy "Users can view own resumes"
  on public.resumes for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own resumes" on public.resumes;
create policy "Users can insert own resumes"
  on public.resumes for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own resumes" on public.resumes;
create policy "Users can update own resumes"
  on public.resumes for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own resumes" on public.resumes;
create policy "Users can delete own resumes"
  on public.resumes for delete
  using (auth.uid() = user_id);

-- analyses 策略
drop policy if exists "Users can view own analyses" on public.analyses;
create policy "Users can view own analyses"
  on public.analyses for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own analyses" on public.analyses;
create policy "Users can insert own analyses"
  on public.analyses for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own analyses" on public.analyses;
create policy "Users can update own analyses"
  on public.analyses for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own analyses" on public.analyses;
create policy "Users can delete own analyses"
  on public.analyses for delete
  using (auth.uid() = user_id);

-- usage_logs 策略（只允许查询与写入，禁止客户端篡改或删除审计日志）
drop policy if exists "Users can view own usage logs" on public.usage_logs;
create policy "Users can view own usage logs"
  on public.usage_logs for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own usage logs" on public.usage_logs;
create policy "Users can insert own usage logs"
  on public.usage_logs for insert
  with check (auth.uid() = user_id);

-- 表级最小权限授权（配合 RLS：匿名角色禁止访问，登录用户仅获得必要操作权限）
revoke all on public.profiles, public.resumes, public.analyses, public.usage_logs from anon;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.resumes to authenticated;
grant select, insert, update, delete on public.analyses to authenticated;
grant select, insert on public.usage_logs to authenticated;
grant all on public.profiles, public.resumes, public.analyses, public.usage_logs to service_role;

-- 为已存在的 auth.users 补齐 profiles（如有提前创建的测试账号）
insert into public.profiles (id, email, full_name, avatar_url)
select
  u.id,
  u.email,
  coalesce(u.raw_user_meta_data ->> 'full_name', split_part(coalesce(u.email, ''), '@', 1)),
  u.raw_user_meta_data ->> 'avatar_url'
from auth.users u
on conflict (id) do nothing;
