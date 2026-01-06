import {
  format,
  isToday,
  isThisWeek,
  isThisMonth,
  startOfDay,
  endOfDay,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  startOfHour,
  subDays,
  subHours,
  addHours,
  differenceInMinutes,
  differenceInSeconds,
  parseISO,
  isAfter,
  isBefore,
} from 'date-fns'

export {
  format,
  isToday,
  isThisWeek,
  isThisMonth,
  startOfDay,
  endOfDay,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  startOfHour,
  subDays,
  subHours,
  addHours,
  differenceInMinutes,
  differenceInSeconds,
  parseISO,
  isAfter,
  isBefore,
}

export function formatTime(date: Date | string): string {
  const d = typeof date === 'string' ? parseISO(date) : date
  return format(d, 'h:mm a')
}

// Date-only diff to avoid timezone/DST off-by-one issues.
// Accepts YYYY-MM-DD and returns whole-day difference (target - today).
export function diffDaysFromToday(dateISO: string, now: Date = new Date()): number {
  const [y, m, d] = dateISO.split('-').map(Number)
  if (!y || !m || !d) return 0

  const targetUTC = Date.UTC(y, m - 1, d)
  const todayUTC = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  return Math.round((targetUTC - todayUTC) / (24 * 60 * 60 * 1000))
}

export function formatDate(date: Date | string): string {
  const d = typeof date === 'string' ? parseISO(date) : date
  return format(d, 'MMM d, yyyy')
}

export function formatDateTime(date: Date | string): string {
  const d = typeof date === 'string' ? parseISO(date) : date
  return format(d, 'MMM d, yyyy h:mm a')
}

export function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = seconds % 60
  return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`
}

export function getHourOfDay(date: Date | string): number {
  const d = typeof date === 'string' ? parseISO(date) : date
  return d.getHours()
}

export function getDayKey(date: Date | string): string {
  const d = typeof date === 'string' ? parseISO(date) : date
  return format(d, 'yyyy-MM-dd')
}

export function getLast30Days(): { start: Date; end: Date } {
  const end = new Date()
  const start = subDays(end, 30)
  return { start, end }
}

export function getLast14Days(): { start: Date; end: Date } {
  const end = new Date()
  const start = subDays(end, 14)
  return { start, end }
}

export function getThisWeek(): { start: Date; end: Date } {
  const now = new Date()
  return {
    start: startOfWeek(now),
    end: endOfWeek(now),
  }
}

export function getToday(): { start: Date; end: Date } {
  const now = new Date()
  return {
    start: startOfDay(now),
    end: endOfDay(now),
  }
}

