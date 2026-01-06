# KnockKnock – Current Plan / Runbook (as-built)

This document reflects the current shipped state of the app and the operational steps needed to run it in production.

## Product goals

- One-tap baby kick logging (fast, offline-friendly).
- Easy correction flows (delete mistaken kicks, bulk manual backfill).
- Insights:
  - Statistical prediction (client-side).
  - AI-generated insights using OpenAI (server-side, on-demand).
- Mobile-first UI (PWA-friendly).

## Key features shipped

- **Auth**: Supabase email/password auth, protected routes via `middleware.ts`.
- **Home** (`app/(app)/page.tsx`):
  - Large “TAP” kick button.
  - Offline queue + background sync.
  - Sync status indicator.
  - Delete mistaken kicks (recent kicks list).
- **Manual entry** (`app/(app)/manual/page.tsx`):
  - Add past kicks by date/time.
  - Enter a **count** and it expands into multiple kicks (spaced 1 second apart).
- **History** (`app/(app)/history/page.tsx`):
  - Charts + analytics (sessions, distributions).
- **Calendar** (`app/(app)/calendar/page.tsx`):
  - Dots on days with kicks.
  - Avg kicks per day/week/month stats.
- **Settings** (`app/(app)/settings/page.tsx`):
  - Theme toggle, export CSV, clear all data, logout.
  - **Due date editor** (used for AI pregnancy week).
  - “Built by Brian in Australia 🇦🇺” in About.
- **AI tab** (`app/(app)/ai/page.tsx`):
  - Computes pregnancy week from due date.
  - “Generate insights” button calls server route that:
    - fetches kicks + due date
    - calculates kick stats + near-term probability
    - calls OpenAI (`gpt-4o`)
    - returns structured insights JSON rendered as cards (with emojis).
  - Due date input is shown only until saved; editing occurs in **Settings**.
- **Navigation**:
  - Bottom nav (`components/AppNav.tsx`) with a **yellow** AI tab in the middle.
  - Settings is accessed via a floating gear button (layout-level).

## Supabase: required database objects

### Tables + indexes (baseline)

Run:
- `db/schema.sql`
- `db/rls.sql`

This creates:
- `public.profiles`
- `public.kicks`
- `public.ai_weekly_summaries` (weekly narrative cache for AI)

### Additional column required for AI

The AI + Settings due-date feature requires:

```sql
alter table public.profiles add column if not exists due_date date;
comment on column public.profiles.due_date is 'Expected due date for pregnancy tracking and AI insights';
```

### Activity state (Resting / Standard / Active)

The Home “Activity” toggle stores:
- `profiles.default_activity_state` (default for new kicks)
- `kicks.activity_state` (captured per kick)

If you deployed before this feature, run:

```sql
alter table public.profiles
  add column if not exists default_activity_state text default 'resting';
alter table public.kicks
  add column if not exists activity_state text default 'resting';

update public.profiles
  set default_activity_state = 'resting'
  where default_activity_state is null;

update public.kicks
  set activity_state = 'resting'
  where activity_state is null;
```

### Weekly narrative cache (optional but recommended)

If you want the “This week in movement” summary to be cached (cheaper + consistent), ensure these exist:
- Table: `public.ai_weekly_summaries` (created by `db/schema.sql`)
- RLS policies (created by `db/rls.sql`)

### Daily “What’s typical right now” cache (optional but recommended)

To refresh the “What’s typical right now” section daily (with gentle personalization), the app can cache a small daily record:
- Table: `public.ai_daily_typical` (created by `db/schema.sql`)
- RLS policies (created by `db/rls.sql`)

If the table isn’t present, the app still shows the static week-based copy and will skip caching.

### Theme palettes (user selectable)

Users can choose a maternal color palette in Settings. The selection is applied via an `html[data-palette]` attribute and stored in:
- `profiles.theme_palette` (syncs across devices)
- localStorage key `kk_theme_palette` (instant load on refresh)

**DB change**: run `db/schema.sql` to add `profiles.theme_palette` (idempotent).

### Common gotchas

- If “nothing saves” and Supabase shows **0 tables**, the schema wasn’t run.
- If signup email verification links point to `localhost`, update Supabase:
  - **Authentication → URL Configuration**
  - set **Site URL** to production
  - add redirect: `https://your-app.vercel.app/**`

## Environment variables

### Required (Vercel + local)

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

### Required for AI

- `OPENAI_API_KEY` (server-only; set in Vercel env vars, never commit)

Model used: `gpt-4o` in `app/api/ai/insights/route.ts`.

## Icons / PWA / iOS home screen

- Emoji-based icon generation via Next.js `ImageResponse`:
  - `app/icon.tsx` (favicon)
  - `app/apple-icon.tsx` (iOS)
  - `app/icon-192.png/route.tsx` and `app/icon-512.png/route.tsx` (manifest icons)

Notes:
- iOS aggressively caches icons; if you change icons, remove the home-screen shortcut and re-add.

## Routing / security

- Protected app routes under `app/(app)/...` require auth; middleware redirects unauthenticated users to `/login`.
- API routes should validate auth server-side (AI route does).
- RLS policies in `db/rls.sql` ensure users can only access their own rows.

## AI insights: data flow

```mermaid
flowchart TD
  User[User] --> AITab[AI Tab]
  AITab -->|"POST /api/ai/insights (dueDate)"| Api[AI Route]
  Api --> Supa[Supabase]
  Supa -->|profiles.due_date + kicks| Api
  Api -->|stats + pregnancy week| Prompt[Prompt Builder]
  Prompt --> OpenAI[OpenAI gpt-4o]
  OpenAI --> Api
  Api --> AITab
```

## Operational checklist (production)

1. **Supabase**
   - Run `db/schema.sql`
   - Run `db/rls.sql`
   - Run `alter table ... add due_date ...` (above)
   - Configure Auth URL settings for production.
2. **Vercel**
   - Set env vars:
     - `NEXT_PUBLIC_SUPABASE_URL`
     - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
     - `OPENAI_API_KEY`
3. **Verify**
   - Sign up + verify email
   - Tap kicks (confirm they appear in Supabase `kicks`)
   - Calendar shows dots
   - Manual batch insert works
   - AI insights returns content

## Troubleshooting quick hits

- **AI says “Please set a due date first”**:
  - Confirm `profiles.due_date` exists and is set for the user.
  - Confirm Settings saves the due date successfully.
- **Vercel build fails for icon routes**:
  - Route handlers with JSX must be `route.tsx` (not `route.ts`).


