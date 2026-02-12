import type { Kick, KickSession, DailyKickStats, HourlyDistribution } from '@/lib/types'
import {
  isToday,
  isThisWeek,
  parseISO,
  differenceInMinutes,
  startOfDay,
  format,
  subDays,
  isAfter,
} from '@/lib/date'
import { mean, standardDeviation } from 'simple-statistics'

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

const MS_PER_DAY = 1000 * 60 * 60 * 24

function defaultTimeZone(): string {
  // Browser: user locale tz. Server: default to UTC.
  if (typeof window !== 'undefined') {
    return Intl.DateTimeFormat().resolvedOptions().timeZone
  }
  return 'UTC'
}

function getZonedParts(iso: string, timeZone: string): { dayKey: string; hour: number; minute: number } {
  const d = new Date(iso)
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(d)

  const map: Record<string, string> = {}
  for (const p of parts) map[p.type] = p.value

  const dayKey = `${map.year}-${map.month}-${map.day}`
  const hour = Number(map.hour)
  const minute = Number(map.minute)

  return { dayKey, hour, minute }
}

function getZonedDayKeyFromDate(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)

  const map: Record<string, string> = {}
  for (const p of parts) map[p.type] = p.value
  return `${map.year}-${map.month}-${map.day}`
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

export type RhythmBins = {
  binMinutes: 30 | 60
  bins: number[]
  max: number
  daysWindow: number
  kicksUsed: number
  daysWithData: number
}

export type ActivityWindow = {
  startMinute: number
  endMinute: number
  label: string
}

export type StabilityResult = {
  label: 'stable' | 'slightly-variable' | 'highly-variable'
  summary: string
  dailyStdDev: number | null
  peakShiftMinutes: number | null
}

export type BaselineResult = {
  label: 'within-normal' | 'slightly-quieter' | 'much-quieter' | 'slightly-higher' | 'much-higher' | 'insufficient-data'
  summary: string
  zScore: number | null
  todayCount: number
  baselineMean: number | null
  baselineStdDev: number | null
}

/**
 * Build a 24h rhythm “fingerprint” as bins (30m or 60m).
 * Uses kicks in the last `daysWindow` days.
 */
export function buildRhythmBins(
  kicks: Kick[],
  daysWindow: number = 14,
  binMinutes: 30 | 60 = 60,
  now: Date = new Date(),
  timeZone: string = defaultTimeZone()
): RhythmBins {
  const start = subDays(now, daysWindow)
  const binsCount = Math.floor((24 * 60) / binMinutes)
  const bins = new Array(binsCount).fill(0)

  const daySet = new Set<string>()
  let used = 0

  for (const k of kicks) {
    const d = parseISO(k.occurred_at)
    if (!isAfter(d, start) && d.getTime() !== start.getTime()) continue

    const zp = getZonedParts(k.occurred_at, timeZone)
    const minutes = zp.hour * 60 + zp.minute
    const idx = Math.max(0, Math.min(binsCount - 1, Math.floor(minutes / binMinutes)))
    bins[idx]++
    used++
    daySet.add(zp.dayKey)
  }

  const max = bins.reduce((m, v) => (v > m ? v : m), 0)
  return {
    binMinutes,
    bins,
    max,
    daysWindow,
    kicksUsed: used,
    daysWithData: daySet.size,
  }
}

export function formatWindowLabel(startMinute: number, endMinute: number): string {
  const fmt = (m: number) => {
    const h = Math.floor(m / 60) % 24
    const min = m % 60
    const period = h >= 12 ? 'PM' : 'AM'
    const displayH = h === 0 ? 12 : h > 12 ? h - 12 : h
    const mm = min.toString().padStart(2, '0')
    return `${displayH}:${mm} ${period}`
  }
  return `${fmt(startMinute)} – ${fmt(endMinute)}`
}

/**
 * Best 2-hour window computed from rhythm bins.
 */
export function getSuggestedCheckinWindow(rhythm: RhythmBins): ActivityWindow | null {
  if (rhythm.kicksUsed < 10) return null

  const binsPerHour = 60 / rhythm.binMinutes
  const windowBins = Math.round(2 * binsPerHour) // 2 hours

  let bestStart = 0
  let bestScore = -1

  for (let startIdx = 0; startIdx < rhythm.bins.length; startIdx++) {
    let score = 0
    for (let i = 0; i < windowBins; i++) {
      score += rhythm.bins[(startIdx + i) % rhythm.bins.length]
    }
    if (score > bestScore) {
      bestScore = score
      bestStart = startIdx
    }
  }

  const startMinute = bestStart * rhythm.binMinutes
  const endMinute = (startMinute + 120) % (24 * 60)
  // handle wrap in label by normalizing end
  const label = endMinute > startMinute
    ? formatWindowLabel(startMinute, endMinute)
    : `${formatWindowLabel(startMinute, 24 * 60)} / ${formatWindowLabel(0, endMinute)}`

  return { startMinute, endMinute, label }
}

/**
 * How many of the last N days had activity inside the given window?
 */
export function countDaysWithActivityInWindow(
  kicks: Kick[],
  window: ActivityWindow,
  daysWindow: number = 7,
  now: Date = new Date(),
  timeZone: string = defaultTimeZone()
): { daysWithActivity: number; daysTotal: number } {
  const start = subDays(now, daysWindow)
  const dayToHas = new Map<string, boolean>()

  for (const k of kicks) {
    const d = parseISO(k.occurred_at)
    if (!isAfter(d, start) && d.getTime() !== start.getTime()) continue

    const zp = getZonedParts(k.occurred_at, timeZone)
    const dayKey = zp.dayKey
    if (dayToHas.get(dayKey)) continue

    const mins = zp.hour * 60 + zp.minute
    const inWindow = window.endMinute > window.startMinute
      ? mins >= window.startMinute && mins < window.endMinute
      : mins >= window.startMinute || mins < window.endMinute

    if (inWindow) dayToHas.set(dayKey, true)
    else if (!dayToHas.has(dayKey)) dayToHas.set(dayKey, false)
  }

  // Count only days in the window that have at least one kick recorded that day.
  const keys = Array.from(dayToHas.keys())
  const daysTotal = keys.length
  const daysWithActivity = keys.filter(k => dayToHas.get(k)).length
  return { daysWithActivity, daysTotal }
}

/**
 * Simple stability classification based on daily totals variability and peak-time drift.
 */
export function computeStability(
  kicks: Kick[],
  daysWindow: number = 14,
  now: Date = new Date(),
  timeZone: string = defaultTimeZone()
): StabilityResult {
  const start = subDays(now, daysWindow)

  const dailyCounts = new Map<string, number>()
  const dailyPeakMinute = new Map<string, number>()

  for (const k of kicks) {
    const d = parseISO(k.occurred_at)
    if (!isAfter(d, start) && d.getTime() !== start.getTime()) continue

    const dayKey = getZonedParts(k.occurred_at, timeZone).dayKey
    dailyCounts.set(dayKey, (dailyCounts.get(dayKey) || 0) + 1)
  }

  // Peak minute per day via hour histogram (good enough for drift).
  for (const dayKey of Array.from(dailyCounts.keys())) {
    const dayKicks = kicks.filter(k => getZonedParts(k.occurred_at, timeZone).dayKey === dayKey)
    const hourCounts = new Array(24).fill(0)
    for (const k of dayKicks) {
      const hour = getZonedParts(k.occurred_at, timeZone).hour
      hourCounts[hour]++
    }
    let bestHour = 0
    let best = -1
    for (let h = 0; h < 24; h++) {
      if (hourCounts[h] > best) {
        best = hourCounts[h]
        bestHour = h
      }
    }
    dailyPeakMinute.set(dayKey, bestHour * 60 + 30) // middle of the hour
  }

  const counts = Array.from(dailyCounts.values())
  const dailyStdDev = counts.length >= 3 ? round1(standardDeviation(counts)) : null

  const peaks = Array.from(dailyPeakMinute.values())
  const peakShiftMinutes =
    peaks.length >= 3 ? round1(standardDeviation(peaks)) : null

  // Heuristic thresholds tuned for “soft” labels.
  const std = dailyStdDev ?? 0
  const drift = peakShiftMinutes ?? 0

  let label: StabilityResult['label'] = 'stable'
  if (std > 8 || drift > 75) label = 'highly-variable'
  else if (std > 4 || drift > 40) label = 'slightly-variable'

  const summary =
    label === 'stable'
      ? 'Activity timing has been fairly consistent recently.'
      : label === 'slightly-variable'
        ? 'Activity patterns show some normal day-to-day variation.'
        : 'Activity timing has varied more across days recently.'

  return { label, summary, dailyStdDev, peakShiftMinutes }
}

/**
 * Baseline delta: compares today to recent days (personal norm), not population.
 */
export function computeBaseline(
  kicks: Kick[],
  baselineDays: number = 14,
  now: Date = new Date(),
  timeZone: string = defaultTimeZone()
): BaselineResult {
  const todayKey = getZonedDayKeyFromDate(now, timeZone)
  const start = subDays(now, baselineDays)

  const dailyCounts = new Map<string, number>()
  for (const k of kicks) {
    const d = parseISO(k.occurred_at)
    if (!isAfter(d, start) && d.getTime() !== start.getTime()) continue
    const key = getZonedParts(k.occurred_at, timeZone).dayKey
    dailyCounts.set(key, (dailyCounts.get(key) || 0) + 1)
  }

  const todayCount = dailyCounts.get(todayKey) || 0
  const baseline = Array.from(dailyCounts.entries())
    .filter(([k]) => k !== todayKey)
    .map(([, v]) => v)

  if (baseline.length < 5) {
    return {
      label: 'insufficient-data',
      summary: 'Building a personal baseline—check back after a few more days of tracking.',
      zScore: null,
      todayCount,
      baselineMean: null,
      baselineStdDev: null,
    }
  }

  const m = mean(baseline)
  const sd = standardDeviation(baseline)
  const z = sd > 0 ? (todayCount - m) / sd : 0

  let label: BaselineResult['label'] = 'within-normal'
  if (z <= -1.5) label = 'much-quieter'
  else if (z <= -0.75) label = 'slightly-quieter'
  else if (z >= 1.5) label = 'much-higher'
  else if (z >= 0.75) label = 'slightly-higher'

  const summary =
    label === 'within-normal'
      ? 'Today is within your normal range.'
      : label === 'slightly-quieter'
        ? 'Today looks a bit quieter than your recent average.'
        : label === 'much-quieter'
          ? 'Today is noticeably quieter than your recent average.'
          : label === 'slightly-higher'
            ? 'Today is a bit more active than your recent average.'
            : 'Today is noticeably more active than your recent average.'

  return {
    label,
    summary,
    zScore: round1(z),
    todayCount,
    baselineMean: round1(m),
    baselineStdDev: round1(sd),
  }
}

/**
 * Gentle trend: compares last N days vs the prior N days.
 */
export function computeTrend(
  kicks: Kick[],
  daysBlock: number = 5,
  now: Date = new Date(),
  timeZone: string = defaultTimeZone()
): { deltaPct: number | null; summary: string } {
  const start = subDays(now, daysBlock * 2)
  const dailyCounts = new Map<string, number>()

  for (const k of kicks) {
    const d = parseISO(k.occurred_at)
    if (!isAfter(d, start) && d.getTime() !== start.getTime()) continue
    const key = getZonedParts(k.occurred_at, timeZone).dayKey
    dailyCounts.set(key, (dailyCounts.get(key) || 0) + 1)
  }

  const keys = Array.from(dailyCounts.keys()).sort()
  if (keys.length < daysBlock * 2) {
    return { deltaPct: null, summary: 'Not enough history yet to describe a short-term trend.' }
  }

  const lastKeys = keys.slice(-daysBlock)
  const prevKeys = keys.slice(-daysBlock * 2, -daysBlock)
  const lastAvg = mean(lastKeys.map(k => dailyCounts.get(k) || 0))
  const prevAvg = mean(prevKeys.map(k => dailyCounts.get(k) || 0))

  const deltaPct = prevAvg > 0 ? ((lastAvg - prevAvg) / prevAvg) * 100 : null
  const dPct = deltaPct === null ? null : round1(deltaPct)

  const summary =
    dPct === null
      ? 'Not enough history yet to describe a short-term trend.'
      : dPct > 8
        ? 'Average daily kicks have increased gradually over the past few days.'
        : dPct < -8
          ? 'Average daily kicks have been a bit lower over the past few days.'
          : 'Movement intensity has remained fairly steady recently.'

  return { deltaPct: dPct, summary }
}

function round1(n: number): number {
  return Math.round(n * 10) / 10
}

/**
 * Timezone-aware variants for existing analytics outputs.
 * These keep backward compatibility by defaulting to browser tz (client) or UTC (server).
 */
export function getHourlyDistributionTZ(kicks: Kick[], timeZone: string = defaultTimeZone()): HourlyDistribution[] {
  const hourCounts = new Array(24).fill(0)
  kicks.forEach(kick => {
    const hour = getZonedParts(kick.occurred_at, timeZone).hour
    hourCounts[hour]++
  })
  const total = kicks.length
  return hourCounts.map((count, hour) => ({
    hour,
    count,
    percentage: total > 0 ? Math.round((count / total) * 100) : 0,
  }))
}

export function getMostActiveTimeWindowTZ(
  kicks: Kick[],
  days: number = 14,
  timeZone: string = defaultTimeZone(),
  now: Date = new Date()
): { startHour: number; endHour: number; count: number; label: string } | null {
  if (kicks.length < 5) return null

  const start = subDays(now, days)
  const hourCounts = new Array(24).fill(0)

  kicks.forEach(kick => {
    const d = parseISO(kick.occurred_at)
    if (!isAfter(d, start) && d.getTime() !== start.getTime()) return
    const hour = getZonedParts(kick.occurred_at, timeZone).hour
    hourCounts[hour]++
  })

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

export function getDailyKickStatsTZ(
  kicks: Kick[],
  days: number = 30,
  timeZone: string = defaultTimeZone()
): DailyKickStats[] {
  const dailyMap = new Map<string, Kick[]>()

  kicks.forEach(kick => {
    const dateKey = getZonedParts(kick.occurred_at, timeZone).dayKey
    if (!dailyMap.has(dateKey)) dailyMap.set(dateKey, [])
    dailyMap.get(dateKey)!.push(kick)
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
 * Get total count of all kicks (lifetime)
 */
export function getTotalKicks(kicks: Kick[]): number {
  return kicks.length
}

/**
 * Find the most active 7-day rolling window
 * Returns the consecutive 7-day period with the highest kick count
 */
export function getMostActiveWeekPeriod(kicks: Kick[]): {
  startDate: Date
  endDate: Date
  count: number
  label: string
} | null {
  if (kicks.length < 7) return null

  // Sort kicks by date
  const sortedKicks = [...kicks].sort((a, b) => 
    new Date(a.occurred_at).getTime() - new Date(b.occurred_at).getTime()
  )

  // Get unique dates
  const dateMap = new Map<string, Kick[]>()
  sortedKicks.forEach(kick => {
    const dateKey = format(startOfDay(parseISO(kick.occurred_at)), 'yyyy-MM-dd')
    if (!dateMap.has(dateKey)) {
      dateMap.set(dateKey, [])
    }
    dateMap.get(dateKey)!.push(kick)
  })

  const allDates = Array.from(dateMap.keys()).sort()
  if (allDates.length < 7) return null

  let maxCount = 0
  let bestStartDate: Date | null = null
  let bestEndDate: Date | null = null

  // Check every possible 7-day window
  for (let i = 0; i < allDates.length; i++) {
    const windowStart = parseISO(allDates[i])
    const windowEnd = new Date(windowStart)
    windowEnd.setDate(windowEnd.getDate() + 6) // 7 days total (inclusive)

    // Count kicks in this 7-day window
    let count = 0
    for (const kick of sortedKicks) {
      const kickDate = parseISO(kick.occurred_at)
      if (kickDate >= windowStart && kickDate <= windowEnd) {
        count++
      }
    }

    if (count > maxCount) {
      maxCount = count
      bestStartDate = windowStart
      bestEndDate = windowEnd
    }
  }

  if (!bestStartDate || !bestEndDate) return null

  // Format label
  const startFormatted = format(bestStartDate, 'MMM d')
  const endFormatted = format(bestEndDate, 'MMM d, yyyy')
  const label = `${startFormatted} - ${endFormatted}`

  return {
    startDate: bestStartDate,
    endDate: bestEndDate,
    count: maxCount,
    label,
  }
}

