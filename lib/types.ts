// Core types for the application

export interface Kick {
  id: string
  user_id: string
  occurred_at: string // ISO timestamp
  is_manual: boolean
  activity_state?: 'resting' | 'standard' | 'active' | null
  created_at: string
}

export interface Profile {
  id: string
  email: string
  timezone: string
  due_date?: string | null // YYYY-MM-DD
  planned_birth_date?: string | null // YYYY-MM-DD (scheduled birth/C-section date)
  default_activity_state?: 'resting' | 'standard' | 'active' | null
  theme_palette?: 'sage' | 'classic' | 'rose' | 'lavender' | 'peach' | 'baby' | 'custom' | null
  skin_tone?: 'default' | 'light' | 'medium-light' | 'medium' | 'medium-dark' | 'dark' | null
  created_at: string
}

export interface PredictionResult {
  nextKickTime: Date | null
  confidence: 'high' | 'medium' | 'low' | 'insufficient-data'
  probabilityNext30Min: number // 0-100
  probabilityNext60Min: number // 0-100
  topPeakHours: Array<{ hour: number; count: number; probability: number }>
}

export interface KickSession {
  startTime: Date
  endTime: Date
  kicks: Kick[]
  duration: number // minutes
  kickCount: number
}

export interface OfflineQueueItem {
  id: string
  user_id: string
  occurred_at: string
  is_manual: boolean
  activity_state?: 'resting' | 'standard' | 'active' | null
  synced: boolean
  retryCount: number
  createdAt: string
}

export interface DailyKickStats {
  date: string
  count: number
  sessions: KickSession[]
}

export interface HourlyDistribution {
  hour: number
  count: number
  percentage: number
}

export interface AIInsights {
  pregnancyWeek: number
  pregnancyLabel: string
  summary: string
  kickAnalysis: string
  activityPrediction: string
  stats: {
    totalKicks: number
    daysTracked: number
    avgPerDay: number
    avgPerWeek: number
    avgPerMonth: number
    lastKickAt: string | null
    probabilityNext30Min: number
    probabilityNext60Min: number
    topPeakHours: Array<{ hour: number; probability: number }>
  }
  recommendations: string[]
  cautions: string[]
  typicalNow?: {
    headline: string
    bullets: string[]
    sentence: string
  }
  rhythm?: {
    binMinutes: 30 | 60
    bins: number[]
    max: number
    windowLabel: string | null
    windowDaysWithActivity: number | null
    windowDaysTotal: number | null
  }
  stability?: {
    label: 'stable' | 'slightly-variable' | 'highly-variable'
    summary: string
    dailyStdDev: number | null
    peakShiftMinutes: number | null
  }
  trend?: {
    summary: string
    deltaPct5d: number | null
    baseline?: {
      label:
        | 'within-normal'
        | 'slightly-quieter'
        | 'much-quieter'
        | 'slightly-higher'
        | 'much-higher'
        | 'insufficient-data'
      summary: string
      zScore: number | null
    }
  }
  nextActivity?: {
    confidence: 'high' | 'medium' | 'low' | 'insufficient-data'
    reasoning: string
  }
  suggestedCheckIn?: {
    windowLabel: string | null
    reason: string
  }
  explainability?: {
    daysWindow: number
    kicksUsed: number
    daysWithData: number
    ignored: string[]
  }
  weeklySummary?: {
    weekStart: string
    weekEnd: string
    pregnancyWeek: number
    summary: string
    cached: boolean
    generated_at: string
  }
  activityContext?: {
    defaultActivityState: 'resting' | 'standard' | 'active'
    breakdown: Record<'resting' | 'standard' | 'active', number>
  }
  generated_at: string
}

