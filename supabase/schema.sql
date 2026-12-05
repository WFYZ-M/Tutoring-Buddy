-- =============================================================================
-- Tutoring Buddy · Supabase 同步建表脚本 / Supabase sync schema
-- -----------------------------------------------------------------------------
-- 使用方法 / How to use:
--   1. 打开 Supabase Dashboard → SQL Editor，粘贴本文件全部内容并执行。
--   2. 在「项目设置 → API」复制 Project URL 与 Anon / Access Key，填入应用
--      「设置 → 云同步 → Supabase」。
--   3. 应用会以登录用户的 JWT 访问以下数据表与私有存储桶 tutor-files。
--      不要使用 service_role key，它绕过 RLS，会破坏数据隔离。
--
-- 设计约定 / Design notes:
--   * 每张表以 sync_uuid 作为跨设备稳定主键，本地自增 id 不上传。
--   * updated_at / deleted_at 均为 ISO 文本，用于增量合并与软删除墓碑。
--   * 子表通过 student_sync_uuid / lesson_sync_uuid 引用父记录，避免设备间
--     数字 ID 冲突。
--   * 所有表启用 RLS，仅允许 auth.uid() = user_id 的读写。
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 学生 / Students
-- ---------------------------------------------------------------------------
create table if not exists public.students (
  sync_uuid text primary key,
  user_id uuid not null default auth.uid(),
  student_code text not null,
  name text not null,
  age integer,
  gender text default '',
  grade text default '',
  electives text default '',
  subject text default '',
  parent_contact text default '',
  address text default '',
  commute_route text default '',
  teaching_mode text default 'offline',
  online_platform text default '',
  student_persona text default '',
  parent_persona text default '',
  personal_memo text default '',
  reminders_json text default '[]',
  hourly_rate numeric default 0,
  status text default 'active',
  created_at text not null,
  updated_at text not null,
  deleted_at text,
  constraint students_user_code_unique unique (user_id, student_code)
);

comment on table public.students is '学生档案 / Student profiles';
comment on column public.students.sync_uuid is '跨设备稳定标识 / Stable cross-device identity';

-- ---------------------------------------------------------------------------
-- 课程与课消 / Lessons
-- ---------------------------------------------------------------------------
create table if not exists public.lessons (
  sync_uuid text primary key,
  user_id uuid not null default auth.uid(),
  student_sync_uuid text not null,
  lesson_datetime text not null,
  duration_hours numeric default 0,
  chapter text default '',
  homework_status text default '',
  status text default 'scheduled',
  summary text,
  created_at text not null,
  updated_at text not null,
  deleted_at text
);

comment on table public.lessons is '排课与课消 / Scheduled and completed lessons';

-- ---------------------------------------------------------------------------
-- 成绩 / Assessments
-- ---------------------------------------------------------------------------
create table if not exists public.assessments (
  sync_uuid text primary key,
  user_id uuid not null default auth.uid(),
  student_sync_uuid text not null,
  exam_date text not null,
  exam_name text not null,
  subject text default '',
  score numeric default 0,
  full_score numeric default 150,
  weak_points text,
  created_at text not null,
  updated_at text not null,
  deleted_at text
);

comment on table public.assessments is '成绩记录 / Exam scores';

-- ---------------------------------------------------------------------------
-- 备课资料 / Materials（relative_path 仅存相对路径）
-- ---------------------------------------------------------------------------
create table if not exists public.materials (
  sync_uuid text primary key,
  user_id uuid not null default auth.uid(),
  student_sync_uuid text not null,
  lesson_sync_uuid text,
  title text not null,
  category text default 'handout',
  relative_path text not null,
  note text,
  mastery_status text default 'unmastered',
  created_at text not null,
  updated_at text not null,
  deleted_at text
);

comment on table public.materials is '备课资料元数据 / Teaching material metadata (files live in Storage)';

-- ---------------------------------------------------------------------------
-- 薄弱分析 / Weakness reports
-- ---------------------------------------------------------------------------
create table if not exists public.weakness_reports (
  sync_uuid text primary key,
  user_id uuid not null default auth.uid(),
  student_sync_uuid text not null,
  source_type text default 'manual',
  model_used text,
  tags jsonb default '[]'::jsonb,
  content text default '',
  created_at text not null,
  updated_at text not null,
  deleted_at text
);

comment on table public.weakness_reports is '薄弱点诊断报告 / Weakness diagnosis reports';

-- ---------------------------------------------------------------------------
-- 收支记账 / Ledger entries
-- ---------------------------------------------------------------------------
create table if not exists public.ledger_entries (
  sync_uuid text primary key,
  user_id uuid not null default auth.uid(),
  student_sync_uuid text not null,
  lesson_sync_uuid text,
  entry_date text not null,
  entry_type text not null,
  category text default '',
  amount numeric default 0,
  note text,
  attachment_path text,
  created_at text not null,
  updated_at text not null,
  deleted_at text
);

comment on table public.ledger_entries is '收支记账 / Ledger entries';

-- ---------------------------------------------------------------------------
-- 个人简历 / Tutor resume（每个用户仅一条）
-- ---------------------------------------------------------------------------
create table if not exists public.tutor_resume (
  sync_uuid text primary key,
  user_id uuid not null default auth.uid(),
  display_name text default '',
  tagline text default '',
  education text default '',
  subjects jsonb default '[]'::jsonb,
  highlights jsonb default '[]'::jsonb,
  updated_at text not null,
  deleted_at text
);

comment on table public.tutor_resume is '教师个人简历 / Tutor resume (one row per user)';

-- ---------------------------------------------------------------------------
-- 学生速记 / Quick notes
-- ---------------------------------------------------------------------------
create table if not exists public.student_quick_notes (
  sync_uuid text primary key,
  user_id uuid not null default auth.uid(),
  id text not null,
  student_sync_uuid text not null,
  tag text default '',
  content text default '',
  created_at text not null,
  updated_at text not null,
  deleted_at text
);

comment on table public.student_quick_notes is '学生快速笔记 / Student quick notes';

-- ---------------------------------------------------------------------------
-- 备课笔记 / Prep notes
-- ---------------------------------------------------------------------------
create table if not exists public.prep_notes (
  id text primary key,
  user_id uuid not null default auth.uid(),
  student_sync_uuid text,
  title text not null default '',
  content text not null default '',
  updated_at text not null
);

comment on table public.prep_notes is '备课编辑器笔记 / Prep editor notes';

-- ---------------------------------------------------------------------------
-- 索引 / Indexes（同步按 user + updated_at 过滤）
-- ---------------------------------------------------------------------------
create index if not exists students_user_updated_idx on public.students (user_id, updated_at);
create index if not exists lessons_user_updated_idx on public.lessons (user_id, updated_at);
create index if not exists lessons_student_idx on public.lessons (user_id, student_sync_uuid);
create index if not exists assessments_user_updated_idx on public.assessments (user_id, updated_at);
create index if not exists assessments_student_idx on public.assessments (user_id, student_sync_uuid);
create index if not exists materials_user_updated_idx on public.materials (user_id, updated_at);
create index if not exists materials_student_idx on public.materials (user_id, student_sync_uuid);
create index if not exists weakness_user_updated_idx on public.weakness_reports (user_id, updated_at);
create index if not exists ledger_user_updated_idx on public.ledger_entries (user_id, updated_at);
create index if not exists ledger_student_idx on public.ledger_entries (user_id, student_sync_uuid);
create index if not exists quick_notes_user_updated_idx on public.student_quick_notes (user_id, updated_at);
create index if not exists prep_notes_user_updated_idx on public.prep_notes (user_id, updated_at);

-- ---------------------------------------------------------------------------
-- 行级安全 / Row Level Security
-- 每张表只允许当前登录用户读写自己的行。
-- ---------------------------------------------------------------------------
alter table public.students enable row level security;
alter table public.lessons enable row level security;
alter table public.assessments enable row level security;
alter table public.materials enable row level security;
alter table public.weakness_reports enable row level security;
alter table public.ledger_entries enable row level security;
alter table public.tutor_resume enable row level security;
alter table public.student_quick_notes enable row level security;
alter table public.prep_notes enable row level security;

do $$
declare
  target text;
begin
  foreach target in array array[
    'students', 'lessons', 'assessments', 'materials', 'weakness_reports',
    'ledger_entries', 'tutor_resume', 'student_quick_notes', 'prep_notes'
  ] loop
    execute format('drop policy if exists %I on public.%I', target || '_select_own', target);
    execute format('drop policy if exists %I on public.%I', target || '_insert_own', target);
    execute format('drop policy if exists %I on public.%I', target || '_update_own', target);
    execute format('drop policy if exists %I on public.%I', target || '_delete_own', target);

    execute format(
      'create policy %I on public.%I for select using (auth.uid() = user_id)',
      target || '_select_own', target
    );
    execute format(
      'create policy %I on public.%I for insert with check (auth.uid() = user_id)',
      target || '_insert_own', target
    );
    execute format(
      'create policy %I on public.%I for update using (auth.uid() = user_id) with check (auth.uid() = user_id)',
      target || '_update_own', target
    );
    execute format(
      'create policy %I on public.%I for delete using (auth.uid() = user_id)',
      target || '_delete_own', target
    );
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 私有存储桶 / Private storage bucket
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('tutor-files', 'tutor-files', false)
on conflict (id) do nothing;

-- 只允许文件所有者读写 tutor-files 桶中的对象。
drop policy if exists tutor_files_select_own on storage.objects;
drop policy if exists tutor_files_insert_own on storage.objects;
drop policy if exists tutor_files_update_own on storage.objects;
drop policy if exists tutor_files_delete_own on storage.objects;

create policy tutor_files_select_own on storage.objects
  for select using (bucket_id = 'tutor-files' and owner = auth.uid());

create policy tutor_files_insert_own on storage.objects
  for insert with check (bucket_id = 'tutor-files' and owner = auth.uid());

create policy tutor_files_update_own on storage.objects
  for update using (bucket_id = 'tutor-files' and owner = auth.uid())
  with check (bucket_id = 'tutor-files' and owner = auth.uid());

create policy tutor_files_delete_own on storage.objects
  for delete using (bucket_id = 'tutor-files' and owner = auth.uid());

-- 附件路径约定 / Attachment path convention:
--   files/{student_code}_{name}/... 与 files/公共资料库/... 与本地 TutorDesk/files 保持一致。
--   Bucket 中的对象名与数据库 materials.relative_path 完全相同。

-- ---------------------------------------------------------------------------
-- 验证 / Verify
-- ---------------------------------------------------------------------------
-- select tablename, rowsecurity from pg_tables where schemaname = 'public';
-- select id, public from storage.buckets where id = 'tutor-files';
