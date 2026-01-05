-- Row Level Security Policies
-- Ensures users can only access their own data

-- Enable RLS on all tables
alter table profiles enable row level security;
alter table kicks enable row level security;
alter table ai_weekly_summaries enable row level security;
alter table ai_daily_typical enable row level security;

-- Profiles policies
-- Users can only view and update their own profile
create policy "Users can view own profile"
  on profiles for select
  using (auth.uid() = id);

create policy "Users can update own profile"
  on profiles for update
  using (auth.uid() = id);

create policy "Users can insert own profile"
  on profiles for insert
  with check (auth.uid() = id);

-- Kicks policies
-- Users can only access their own kicks

create policy "Users can view own kicks"
  on kicks for select
  using (auth.uid() = user_id);

create policy "Users can insert own kicks"
  on kicks for insert
  with check (auth.uid() = user_id);

create policy "Users can delete own kicks"
  on kicks for delete
  using (auth.uid() = user_id);

create policy "Users can update own kicks"
  on kicks for update
  using (auth.uid() = user_id);

-- AI weekly summaries policies
do $$
begin
  create policy "Users can view own weekly AI summaries"
    on ai_weekly_summaries for select
    using (auth.uid() = user_id);
exception when duplicate_object then null;
end $$;

do $$
begin
  create policy "Users can insert own weekly AI summaries"
    on ai_weekly_summaries for insert
    with check (auth.uid() = user_id);
exception when duplicate_object then null;
end $$;

do $$
begin
  create policy "Users can update own weekly AI summaries"
    on ai_weekly_summaries for update
    using (auth.uid() = user_id);
exception when duplicate_object then null;
end $$;

-- AI daily typical policies
do $$
begin
  create policy "Users can view own daily AI typical"
    on ai_daily_typical for select
    using (auth.uid() = user_id);
exception when duplicate_object then null;
end $$;

do $$
begin
  create policy "Users can insert own daily AI typical"
    on ai_daily_typical for insert
    with check (auth.uid() = user_id);
exception when duplicate_object then null;
end $$;

do $$
begin
  create policy "Users can update own daily AI typical"
    on ai_daily_typical for update
    using (auth.uid() = user_id);
exception when duplicate_object then null;
end $$;

-- Verify RLS is enabled
-- Run this to check:
-- select tablename, rowsecurity from pg_tables where schemaname = 'public';

