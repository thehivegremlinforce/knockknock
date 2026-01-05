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

