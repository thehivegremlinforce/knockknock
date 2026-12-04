# Knock Knock - Baby Kick Tracker 👶

A production-ready, mobile-optimized baby kick tracking app with one-tap recording, manual batch entry, and ML-powered kick predictions.

Open source under the MIT licence. See [LICENSE](LICENSE).

## Why I've open sourced this

Knock Knock began as a little project between Nicole and me. Along the way, it brought us more joy than we could have imagined and played a part in helping us welcome our baby into the world. I'm sharing it openly in the hope that it brings a little of that joy to others, too.

Going forward, Knock Knock will be maintained with the help of Grok.

## ✨ Features

- **One-Tap Recording** - Huge button on home page, tap instantly to log each kick
- **ML-Based Predictions** - Statistical time series model predicts next kick time with confidence levels
- **Manual Batch Entry** - Add multiple past kicks with custom dates and times
- **Offline Support** - Works without internet, auto-syncs when connection restores
- **Beautiful Analytics** - Charts, patterns, and insights from your kick data
- **Mobile-First Design** - Optimized for thumb-friendly, one-handed use
- **Dark Mode** - Beautiful in both light and dark themes

## 🚀 Optimized For Free Tiers

This app is specifically designed to work within the limits of:
- **Vercel Free Tier**: 100GB bandwidth/month, 10s serverless function timeout
- **Supabase Free Tier**: 500MB database, 2GB bandwidth/month, 50k MAU

Key optimizations:
- Client-side ML prediction (no serverless compute)
- Efficient database schema (~100 bytes per kick)
- Indexed queries for fast performance
- Batch operations to reduce API calls
- Edge runtime for auth checks

## 📦 Tech Stack

- **Framework**: Next.js 14 with App Router
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **UI Components**: shadcn/ui
- **Database**: Supabase Postgres
- **Authentication**: Supabase Auth (email + password)
- **Charts**: Recharts
- **Prediction**: simple-statistics (time series analysis)
- **AI Insights**: OpenAI (`gpt-4o`)
- **Deployment**: Vercel

## 🏗️ Architecture

### High-level system diagram

```mermaid
flowchart TD
  User[UserBrowser_iOS_PWA] --> NextApp[NextJS14_AppRouter]
  NextApp --> Middleware[NextMiddleware_SupabaseSSR]
  Middleware --> SupabaseAuth[SupabaseAuth]
  NextApp --> Pages[ClientPages_UI]
  Pages --> OfflineQueue[OfflineQueue_LocalStorage]
  OfflineQueue --> SupabaseDB[SupabasePostgres_RLS]
  Pages --> SupabaseClient[SupabaseJS_BrowserClient]
  SupabaseClient --> SupabaseDB

  Pages -->|"POST /api/ai/insights"| ApiAI[NextRouteHandler_AI]
  ApiAI --> SupabaseServer[SupabaseSSR_ServerClient]
  SupabaseServer --> SupabaseDB
  ApiAI --> OpenAI[gpt-4o_OpenAI_API]

  NextApp --> Icons[IconRoutes_ImageResponse]
  NextApp --> Manifest[public_manifest.json]
```

### Key flows (sequence)

```mermaid
sequenceDiagram
  participant U as User
  participant P as ClientPages
  participant Q as OfflineQueue
  participant S as SupabaseDB
  participant A as ApiAI
  participant O as OpenAI

  rect rgb(245,245,245)
    note over U,P: RecordKick_Tap
    U->>P: TapKickButton
    P->>Q: addKick(local)
    P->>P: optimisticUI_update
    alt online
      P->>Q: syncQueue()
      Q->>S: upsert_kicks(user_id,RLS)
      S-->>Q: success
    else offline
      note over Q: queued_until_online
    end
  end

  rect rgb(245,245,245)
    note over U,P: GenerateAIInsights
    U->>P: ClickGenerateInsights
    P->>A: POST /api/ai/insights {dueDate}
    A->>S: fetch profile+recent_kicks
    A->>O: prompt_with_stats_and_week
    O-->>A: json_insights
    A-->>P: AIInsights
  end
```

## 🛠️ Local Development Setup

### Prerequisites

- Node.js 18+ and npm
- A Supabase account (free tier)
- A Vercel account for deployment (free tier)

### Step 1: Clone and Install

```bash
git clone <your-repo-url>
cd knock-knock
npm install
```

### Step 2: Supabase Setup

1. **Create a Supabase project**
   - Go to https://supabase.com/dashboard
   - Click "New Project"
   - Choose organization (create one if needed)
   - Project Name: `knock-knock-tracker`
   - Generate a strong database password (save it!)
   - Choose region closest to your users
   - Select **Free** tier
   - Click "Create new project" (takes ~2 minutes)

2. **Run database schema**
   - In your Supabase project, go to **SQL Editor**
   - Click "New Query"
   - Copy the contents of `db/schema.sql`
   - Paste and click "Run"
   - Verify tables created under **Table Editor** tab

3. **Enable Row Level Security**
   - In SQL Editor, create another new query
   - Copy the contents of `db/rls.sql`
   - Paste and click "Run"
   - Verify policies under **Authentication** > **Policies**

4. **Configure authentication**
   - Go to **Authentication** > **Providers**
   - Ensure "Email" provider is enabled (default)
   - Under **Authentication** > **URL Configuration**:
     - Site URL: `http://localhost:3000`
     - Add redirect URL: `http://localhost:3000`

5. **Get API credentials**
   - Go to **Settings** > **API**
   - Copy two values:
     - **Project URL**: `https://xxxxx.supabase.co`
     - **anon public** key: `eyJhbGc...` (long JWT token)

### Step 3: Environment Variables

```bash
cp .env.example .env.local
```

Edit `.env.local` and replace the placeholders with your own values:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
OPENAI_API_KEY=your-openai-api-key
```

### Step 4: Run Development Server

```bash
npm run dev
```

Open http://localhost:3000 in your browser.

### Step 5: Create Account and Test

1. Click "Sign up"
2. Enter email and password
3. Click "Create account"
4. You'll be redirected to the home page
5. Tap the huge button to record kicks!

## 🌐 Deployment to Vercel

### Step 1: Push to GitHub

```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/yourusername/knock-knock.git
git push -u origin main
```

### Step 2: Deploy to Vercel

1. Go to https://vercel.com
2. Click "New Project"
3. Import your GitHub repository
4. Configure project:
   - **Framework Preset**: Next.js (auto-detected)
   - **Root Directory**: `./`
   - **Build Command**: `next build` (default)
   - **Output Directory**: `.next` (default)
5. Add environment variables:
   - Click "Environment Variables"
   - Add `NEXT_PUBLIC_SUPABASE_URL` with your Supabase URL
   - Add `NEXT_PUBLIC_SUPABASE_ANON_KEY` with your anon key
6. Click "Deploy"
7. Wait ~2 minutes for deployment

### Step 3: Update Supabase Redirect URLs

1. Copy your Vercel deployment URL (e.g., `https://knock-knock-abc123.vercel.app`)
2. Go to your Supabase dashboard
3. Navigate to **Authentication** > **URL Configuration**
4. Update:
   - **Site URL**: `https://your-app.vercel.app`
   - Add redirect URL: `https://your-app.vercel.app`

### Step 4: Test Production

- Visit your Vercel URL
- Sign up or log in
- Start tracking kicks!

## 📊 Database Schema

### Tables

**profiles**
- `id` (uuid, primary key) - References auth.users
- `email` (text) - User email
- `timezone` (text) - User timezone (default: UTC)
- `created_at` (timestamptz) - Account creation time

**kicks**
- `id` (uuid, primary key) - Unique kick ID
- `user_id` (uuid) - References auth.users
- `occurred_at` (timestamptz) - When the kick happened
- `is_manual` (boolean) - True if manually entered, false if real-time
- `created_at` (timestamptz) - When record was created

### Indexes

- `kicks_user_occurred_idx` - Fast queries by user and occurrence time
- `kicks_user_created_idx` - Fast queries for recently created kicks

## 🔐 Security

- **Row Level Security (RLS)** enabled on all tables
- Users can only access their own data
- Authentication required for all app routes
- Environment variables for sensitive credentials
- No secrets exposed in client code

## 📱 Features Breakdown

### Home Page
- Huge tap button for instant kick recording
- ML prediction card showing next expected kick time
- Confidence levels and probabilities
- Today's kick count
- Online/offline sync status

### Manual Entry
- Batch entry form for past kicks
- Date and time pickers
- Validation (no future dates, no duplicates)
- Batch list with review before submit

### History & Analytics
- Dashboard cards: today, this week, average, most active time
- Daily kicks line chart (last 30 days)
- Hour of day distribution bar chart
- Session list (kicks grouped by time proximity)
- Expandable sessions showing individual kick times

### Calendar
- Monthly calendar view
- Daily kick count badges
- Click day to see details
- Session breakdown per day
- Timeline of kicks

### Settings
- Account information
- Sign out
- Light/dark theme toggle
- Export data to CSV
- Clear all data (with confirmation)

## 🧠 ML Prediction Model

The prediction system uses **statistical time series analysis** (not heavy ML frameworks) for client-side efficiency:

1. **Hourly Probability Distribution** - Builds histogram of kicks by hour
2. **Inter-Kick Intervals** - Calculates time between consecutive kicks
3. **Circadian Patterns** - Identifies daily rhythm patterns
4. **Peak Hour Detection** - Finds top 3 most active hours
5. **Exponential Smoothing** - Weights recent data more heavily
6. **Confidence Calculation** - Based on pattern consistency and data volume

**Confidence Levels:**
- **High**: >60% of kicks in predicted window, consistent pattern
- **Medium**: 40-60% in window, moderate consistency
- **Low**: <40% in window or irregular pattern
- **Insufficient Data**: Less than 10 kicks recorded

## 📈 Free Tier Usage

### Expected Storage

- Average user over 9 months: ~5-10MB
- Each kick: ~100 bytes
- 500MB limit = ~5,000,000 kicks (way more than needed!)

### Expected Bandwidth

- Typical daily usage: ~1-2MB
- 2GB/month = ~70MB/day
- Supports ~35-70 daily active users comfortably

### Vercel Usage

- Static pages cached at edge
- Fast serverless functions (<100ms)
- 100GB bandwidth = ~500k page views/month

## 🐛 Troubleshooting

### "Project is paused" in Supabase

Supabase free projects pause after 7 days of inactivity.
- Go to Supabase dashboard
- Click "Restore" button
- All data is preserved

### Auth not working

- Check environment variables are set correctly
- Verify redirect URLs in Supabase settings include your domain
- Check browser console for specific errors
- Ensure RLS policies are enabled

### Kicks not syncing

- Check network tab in browser dev tools
- Verify Supabase API credentials
- Check RLS policies in Supabase dashboard
- Look at Supabase logs for errors

### Prediction showing "Insufficient Data"

- You need at least 10 kicks for predictions
- Keep tracking kicks, prediction accuracy improves over time

## 🤝 Contributing

This is a personal project, but suggestions are welcome! Open an issue if you find bugs or have feature requests.

## 📄 License

MIT License - feel free to use this for personal or commercial projects.

## 🙏 Acknowledgments

- Built with amazing open-source tools
- Inspired by the needs of expecting parents
- Optimized for real-world free tier constraints

---

Made with ❤️ for expecting families

**Happy tracking! 👶💙**

