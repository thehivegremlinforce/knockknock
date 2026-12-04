# Deployment Checklist

Use this checklist to deploy Knock Knock to production.

## Prerequisites
- [ ] GitHub account
- [ ] Vercel account (free tier)
- [ ] Supabase account (free tier)
- [ ] Node.js 18+ installed locally

## Local Setup

### 1. Install Dependencies
```bash
npm install
```
- [ ] No errors during installation

### 2. Supabase Project Setup
- [ ] Created new Supabase project
- [ ] Saved database password
- [ ] Selected region closest to users
- [ ] Project creation completed (~2 minutes)

### 3. Database Schema
- [ ] Opened SQL Editor in Supabase
- [ ] Ran `db/schema.sql` successfully
- [ ] Verified tables created in Table Editor
- [ ] Ran `db/rls.sql` successfully
- [ ] Verified RLS policies in Authentication > Policies

### 4. Supabase Auth Configuration
- [ ] Email provider enabled (Authentication > Providers)
- [ ] Site URL set to `http://localhost:3000`
- [ ] Redirect URL added: `http://localhost:3000`

### 5. Environment Variables
- [ ] Copied `.env.example` to `.env.local`
- [ ] Added `NEXT_PUBLIC_SUPABASE_URL`
- [ ] Added `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- [ ] Added `OPENAI_API_KEY` (needed for AI insights)

### 6. Local Testing
```bash
npm run dev
```
- [ ] Server starts without errors
- [ ] App opens at http://localhost:3000
- [ ] Can create account
- [ ] Can log in
- [ ] Can record kicks
- [ ] Can view history
- [ ] Can use calendar
- [ ] Manual entry works
- [ ] Settings page loads
- [ ] Can log out

## Production Deployment

### 1. GitHub Setup
```bash
git init
git add .
git commit -m "Initial commit: Knock Knock baby kick tracker"
git branch -M main
git remote add origin <your-repo-url>
git push -u origin main
```
- [ ] Repository created on GitHub
- [ ] Code pushed successfully

### 2. Vercel Deployment
- [ ] Logged into Vercel
- [ ] Clicked "New Project"
- [ ] Imported GitHub repository
- [ ] Framework preset detected as Next.js
- [ ] Added environment variable: `NEXT_PUBLIC_SUPABASE_URL`
- [ ] Added environment variable: `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- [ ] Clicked "Deploy"
- [ ] Deployment completed successfully
- [ ] Copied production URL

### 3. Update Supabase for Production
- [ ] Opened Supabase project settings
- [ ] Navigated to Authentication > URL Configuration
- [ ] Updated Site URL to Vercel URL (e.g., `https://your-app.vercel.app`)
- [ ] Added redirect URL: `https://your-app.vercel.app/**` (note the `/**` at the end)
- [ ] Saved changes
- [ ] **IMPORTANT**: This must be done BEFORE users can verify their emails!

### 4. Production Testing
- [ ] Visited production URL
- [ ] Can create new account
- [ ] Can log in
- [ ] Can record kicks
- [ ] Kick predictions working
- [ ] Manual entry working
- [ ] History page showing charts
- [ ] Calendar page working
- [ ] Settings page functional
- [ ] Dark mode toggle works
- [ ] Can export data
- [ ] Can log out
- [ ] Mobile responsive
- [ ] Offline mode works (test by disabling network)
- [ ] Kicks sync when back online

## Post-Deployment

### Monitor Usage
- [ ] Check Vercel Analytics
- [ ] Check Supabase Dashboard > Usage
- [ ] Verify staying within free tier limits

### Optional Enhancements
- [ ] Custom domain (if desired)
- [ ] Set up monitoring alerts
- [ ] Enable Vercel Analytics
- [ ] Add PWA icons (192x192, 512x512)

## Free Tier Limits

### Vercel
- Bandwidth: 100GB/month
- Deployments: Unlimited
- Expected usage: ~500k page views/month

### Supabase
- Database: 500MB (~5M kicks)
- Bandwidth: 2GB/month
- Auth users: 50k MAU
- Expected usage: 5-10MB for 9 months of tracking

## Troubleshooting

### If deployment fails:
- [ ] Check build logs in Vercel
- [ ] Verify environment variables are set
- [ ] Ensure Node.js version compatibility (18+)

### If auth doesn't work:
- [ ] Verify redirect URLs match exactly
- [ ] Check browser console for errors
- [ ] Verify Supabase credentials are correct

### If kicks don't save:
- [ ] Check RLS policies are enabled
- [ ] Verify user is authenticated
- [ ] Check Supabase logs for errors

## Success! 🎉

Once all items are checked, your Knock Knock app is live and ready to track baby kicks!

Share the URL with users and start tracking! 👶💙

