// Core types for the application

export interface Kick {
  id: string
  user_id: string
  occurred_at: string // ISO timestamp
  is_manual: boolean
  created_at: string
}

export interface Profile {
  id: string
  email: string
  timezone: string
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

