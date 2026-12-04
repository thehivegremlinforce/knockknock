# Quick Setup Guide

## Get Started in 5 Minutes

### 1. Install Dependencies

```bash
npm install
```

### 2. Setup Supabase

1. Create account at https://supabase.com
2. Create new project (Free tier)
3. In SQL Editor, run `db/schema.sql`
4. Then run `db/rls.sql`
5. Get credentials from Settings > API

### 3. Configure Environment

```bash
cp .env.example .env.local
```

Add your credentials to `.env.local`:
```
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
OPENAI_API_KEY=your-openai-api-key
```

### 4. Run Development Server

```bash
npm run dev
```

Open http://localhost:3000

### 5. Create Account & Start Tracking!

That's it! 🎉

## Deploy to Vercel

1. Push to GitHub
2. Import to Vercel
3. Add environment variables
4. Deploy!

See full README.md for detailed instructions.

