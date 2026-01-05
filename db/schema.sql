-- Knock Knock Database Schema
-- Optimized for Supabase Free Tier (500MB database limit)

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- Profiles table
-- Stores user profile information
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  timezone text default 'UTC',
  due_date date,
  created_at timestamptz default now()
);

-- Kicks table
-- Stores all kick records with timestamp
-- Each kick is ~100 bytes, so 500MB = ~5,000,000 kicks (lifetime supply!)
create table if not exists kicks (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  occurred_at timestamptz not null,
  is_manual boolean default false,
  created_at timestamptz default now()
);

-- Indexes for fast queries (critical for free tier performance)
-- These indexes ensure queries stay fast even with thousands of kicks
create index if not exists kicks_user_occurred_idx on kicks(user_id, occurred_at desc);
create index if not exists kicks_user_created_idx on kicks(user_id, created_at desc);

-- Comments for documentation
comment on table profiles is 'User profile information';
comment on table kicks is 'Individual kick records with timestamps';
comment on column profiles.due_date is 'Expected due date for pregnancy tracking and AI insights';
comment on column kicks.is_manual is 'True if kick was manually entered, false if recorded in real-time';
comment on index kicks_user_occurred_idx is 'Optimizes queries for user kicks ordered by occurrence time';
comment on index kicks_user_created_idx is 'Optimizes queries for recently created kicks';

