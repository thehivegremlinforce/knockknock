import type { Kick, KickSession, DailyKickStats, HourlyDistribution } from '@/lib/types'
import {
  isToday,
  isThisWeek,
  parseISO,
  differenceInMinutes,
  startOfDay,
  format,
} from '@/lib/date'

/**
 * Calculate today's kick count
 */
export function getTodayKicks(kicks: Kick[]): number {
  return kicks.filter(kick => isToday(parseISO(kick.occurred_at))).length
}

/**
 * Calculate this week's kick count
 */
export function getWeekKicks(kicks: Kick[]): number {
  return kicks.filter(kick => isThisWeek(parseISO(kick.occurred_at))).length
}

/**
 * Calculate average kicks per day over a period
 */
export function getAverageKicksPerDay(kicks: Kick[], days: number = 30): number {
  if (kicks.length === 0 || days === 0) return 0
  return Math.round(kicks.length / days * 10) / 10
}

/**
 * Group kicks into sessions based on time proximity
 * Kicks within maxGapMinutes of each other are considered part of the same session
 */
export function groupKicksIntoSessions(kicks: Kick[], maxGapMinutes: number = 30): KickSession[] {
  if (kicks.length === 0) return []

  // Sort kicks by time
  const sortedKicks = [...kicks].sort((a, b) => 
    new Date(a.occurred_at).getTime() - new Date(b.occurred_at).getTime()
  )

  const sessions: KickSession[] = []
  let currentSession: Kick[] = [sortedKicks[0]]

  for (let i = 1; i < sortedKicks.length; i++) {
    const prevKick = sortedKicks[i - 1]
    const currentKick = sortedKicks[i]
    
    const gap = differenceInMinutes(
      parseISO(currentKick.occurred_at),
      parseISO(prevKick.occurred_at)
    )

    if (gap <= maxGapMinutes) {
      // Same session
      currentSession.push(currentKick)
    } else {
      // New session
      sessions.push(createSession(currentSession))
      currentSession = [currentKick]
    }
  }

  // Add last session
  if (currentSession.length > 0) {
    sessions.push(createSession(currentSession))
  }

  return sessions.reverse() // Most recent first
}

function createSession(kicks: Kick[]): KickSession {
  const startTime = parseISO(kicks[0].occurred_at)
  const endTime = parseISO(kicks[kicks.length - 1].occurred_at)
  const duration = differenceInMinutes(endTime, startTime)

  return {
    startTime,
    endTime,
    kicks,
    duration,
    kickCount: kicks.length,
  }
}

/**
 * Get most active time window (2-hour sliding window with highest kick count)
 */
export function getMostActiveTimeWindow(kicks: Kick[], days: number = 14): { 
  startHour: number
  endHour: number
  count: number
  label: string
} | null {
  if (kicks.length < 5) return null

  // Build hourly histogram
  const hourCounts = new Array(24).fill(0)
  
  kicks.forEach(kick => {
    const hour = parseISO(kick.occurred_at).getHours()
    hourCounts[hour]++
  })

  // Find best 2-hour window
  let maxCount = 0
  let bestStartHour = 0

  for (let hour = 0; hour < 24; hour++) {
    const nextHour = (hour + 1) % 24
    const windowCount = hourCounts[hour] + hourCounts[nextHour]
    
    if (windowCount > maxCount) {
      maxCount = windowCount
      bestStartHour = hour
    }
  }

  const endHour = (bestStartHour + 2) % 24

  return {
    startHour: bestStartHour,
    endHour,
    count: maxCount,
    label: formatTimeWindow(bestStartHour, endHour),
  }
}

function formatTimeWindow(startHour: number, endHour: number): string {
  const formatHour = (hour: number) => {
    const period = hour >= 12 ? 'PM' : 'AM'
    const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour
    return `${displayHour} ${period}`
  }

  return `${formatHour(startHour)} - ${formatHour(endHour)}`
}

/**
 * Build hourly distribution of kicks
 */
export function getHourlyDistribution(kicks: Kick[]): HourlyDistribution[] {
  const hourCounts = new Array(24).fill(0)
  
  kicks.forEach(kick => {
    const hour = parseISO(kick.occurred_at).getHours()
    hourCounts[hour]++
  })

  const total = kicks.length

  return hourCounts.map((count, hour) => ({
    hour,
    count,
    percentage: total > 0 ? Math.round((count / total) * 100) : 0,
  }))
}

/**
 * Get daily kick statistics
 */
export function getDailyKickStats(kicks: Kick[], days: number = 30): DailyKickStats[] {
  const dailyMap = new Map<string, Kick[]>()

  kicks.forEach(kick => {
    const date = format(startOfDay(parseISO(kick.occurred_at)), 'yyyy-MM-dd')
    if (!dailyMap.has(date)) {
      dailyMap.set(date, [])
    }
    dailyMap.get(date)!.push(kick)
  })

  const stats: DailyKickStats[] = []

  dailyMap.forEach((dayKicks, date) => {
    stats.push({
      date,
      count: dayKicks.length,
      sessions: groupKicksIntoSessions(dayKicks),
    })
  })

  return stats.sort((a, b) => b.date.localeCompare(a.date))
}

/**
 * Calculate inter-kick intervals (time between consecutive kicks)
 */
export function getInterKickIntervals(kicks: Kick[]): number[] {
  if (kicks.length < 2) return []

  const sortedKicks = [...kicks].sort((a, b) => 
    new Date(a.occurred_at).getTime() - new Date(b.occurred_at).getTime()
  )

  const intervals: number[] = []

  for (let i = 1; i < sortedKicks.length; i++) {
    const interval = differenceInMinutes(
      parseISO(sortedKicks[i].occurred_at),
      parseISO(sortedKicks[i - 1].occurred_at)
    )
    // Only include intervals less than 2 hours (likely same session)
    if (interval < 120) {
      intervals.push(interval)
    }
  }

  return intervals
}

/**
 * Get longest kick-free period (in hours)
 */
export function getLongestKickFreePeriod(kicks: Kick[]): number {
  if (kicks.length < 2) return 0

  const sortedKicks = [...kicks].sort((a, b) => 
    new Date(a.occurred_at).getTime() - new Date(b.occurred_at).getTime()
  )

  let maxGap = 0

  for (let i = 1; i < sortedKicks.length; i++) {
    const gap = differenceInMinutes(
      parseISO(sortedKicks[i].occurred_at),
      parseISO(sortedKicks[i - 1].occurred_at)
    )
    if (gap > maxGap) {
      maxGap = gap
    }
  }

  return Math.round(maxGap / 60 * 10) / 10 // Convert to hours with 1 decimal
}

