const MS_PER_DAY = 1000 * 60 * 60 * 24

export function calculatePregnancyWeekFromDueDate(dueDate: string, now: Date = new Date()): number {
  // Due date is considered week 40.
  const due = new Date(dueDate)
  if (Number.isNaN(due.getTime())) return 0

  const daysUntilDue = Math.ceil((due.getTime() - now.getTime()) / MS_PER_DAY)
  const weeksUntilDue = Math.ceil(daysUntilDue / 7)
  const week = 40 - weeksUntilDue

  return clampInt(week, 0, 42)
}

export function getPregnancyLabel(week: number): string {
  const trimester =
    week < 14 ? '1st trimester' : week < 28 ? '2nd trimester' : '3rd trimester'
  return `Week ${week} • ${trimester}`
}

function clampInt(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(n)))
}


