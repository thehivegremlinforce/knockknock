'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { DayPicker } from 'react-day-picker'
import 'react-day-picker/dist/style.css'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import type { Kick } from '@/lib/types'
import { format, parseISO, startOfMonth, endOfMonth, getDayKey } from '@/lib/date'
import { buildRhythmBins, getSuggestedCheckinWindow } from '@/lib/analytics'
import { Loader2, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { VisualTimeline } from '@/components/calendar/VisualTimeline'
import { ActivityPieChart } from '@/components/calendar/ActivityPieChart'
import { PeakTimeBadge } from '@/components/calendar/PeakTimeBadge'
import { StatsRing } from '@/components/calendar/StatsRing'
import { ComparisonBadge } from '@/components/calendar/ComparisonBadge'
import { MonthlySummary } from '@/components/calendar/MonthlySummary'

type MonthKick = Pick<Kick, 'id' | 'occurred_at' | 'is_manual'>
type StatKick = Pick<Kick, 'occurred_at'>
type SessionLite = { startTime: Date; endTime: Date; duration: number; kickCount: number }

function groupIntoSessionsLite(kicks: MonthKick[], maxGapMinutes: number = 30): SessionLite[] {
  if (kicks.length === 0) return []
  const sorted = [...kicks].sort((a, b) => new Date(a.occurred_at).getTime() - new Date(b.occurred_at).getTime())

  const sessions: SessionLite[] = []
  let start = new Date(sorted[0].occurred_at)
  let end = start
  let count = 1

  for (let i = 1; i < sorted.length; i++) {
    const prev = new Date(sorted[i - 1].occurred_at)
    const cur = new Date(sorted[i].occurred_at)
    const gapMin = (cur.getTime() - prev.getTime()) / (1000 * 60)
    if (gapMin <= maxGapMinutes) {
      end = cur
      count += 1
    } else {
      sessions.push({
        startTime: start,
        endTime: end,
        kickCount: count,
        duration: Math.max(0, Math.round((end.getTime() - start.getTime()) / (1000 * 60))),
      })
      start = cur
      end = cur
      count = 1
    }
  }

  sessions.push({
    startTime: start,
    endTime: end,
    kickCount: count,
    duration: Math.max(0, Math.round((end.getTime() - start.getTime()) / (1000 * 60))),
  })

  return sessions.reverse()
}

export default function CalendarPage() {
  const [kicks, setKicks] = useState<MonthKick[]>([])
  const [allKicks, setAllKicks] = useState<StatKick[]>([]) // For stats calculation
  const [prevMonthKicks, setPrevMonthKicks] = useState<StatKick[]>([]) // For comparison
  const [selectedDate, setSelectedDate] = useState<Date | undefined>()
  const [selectedMonth, setSelectedMonth] = useState(new Date())
  const [monthLoading, setMonthLoading] = useState(true)
  const [statsLoading, setStatsLoading] = useState(true)
  const [dailyCounts, setDailyCounts] = useState<Map<string, number>>(new Map())
  const supabase = createClient()

  async function loadKicksForMonth(month: Date) {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const start = startOfMonth(month)
      const end = endOfMonth(month)

      const { data, error } = await supabase
        .from('kicks')
        .select('id,occurred_at,is_manual')
        .eq('user_id', user.id)
        .gte('occurred_at', start.toISOString())
        .lte('occurred_at', end.toISOString())
        .order('occurred_at', { ascending: false })

      if (error) {
        console.error('Error fetching kicks:', error)
        return
      }

      setKicks((data as MonthKick[]) || [])

      // Build daily counts
      const counts = new Map<string, number>()
      data?.forEach(kick => {
        const dayKey = getDayKey(kick.occurred_at)
        counts.set(dayKey, (counts.get(dayKey) || 0) + 1)
      })
      setDailyCounts(counts)
    } catch (error) {
      console.error('Error loading data:', error)
    } finally {
      setMonthLoading(false)
    }
  }

  async function loadAllKicks() {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // Load a bounded window for statistics (keeps tab switching snappy as history grows)
      const ninetyDaysAgo = new Date()
      ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90)

      const { data, error } = await supabase
        .from('kicks')
        .select('occurred_at')
        .eq('user_id', user.id)
        .gte('occurred_at', ninetyDaysAgo.toISOString())
        .order('occurred_at', { ascending: false })
        .limit(5000)

      if (error) {
        console.error('Error fetching all kicks:', error)
        return
      }

      setAllKicks((data as StatKick[]) || [])
    } catch (error) {
      console.error('Error loading all kicks:', error)
    } finally {
      setStatsLoading(false)
    }
  }

  async function loadPrevMonthKicks() {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const prevMonth = new Date(selectedMonth)
      prevMonth.setMonth(prevMonth.getMonth() - 1)
      const start = startOfMonth(prevMonth)
      const end = endOfMonth(prevMonth)

      const { data } = await supabase
        .from('kicks')
        .select('occurred_at')
        .eq('user_id', user.id)
        .gte('occurred_at', start.toISOString())
        .lte('occurred_at', end.toISOString())

      setPrevMonthKicks((data as StatKick[]) || [])
    } catch (error) {
      console.error('Error loading previous month:', error)
    }
  }

  function calculateStats() {
    if (allKicks.length === 0) {
      return { avgPerDay: 0, avgPerWeek: 0, avgPerMonth: 0, thisMonth: 0, thisWeek: 0 }
    }

    // Group kicks by day
    const dayMap = new Map<string, number>()
    allKicks.forEach(kick => {
      const dayKey = getDayKey(kick.occurred_at)
      dayMap.set(dayKey, (dayMap.get(dayKey) || 0) + 1)
    })

    const daysWithKicks = dayMap.size
    const totalKicks = allKicks.length

    // Calculate date range
    const oldestKick = new Date(allKicks[allKicks.length - 1].occurred_at)
    const newestKick = new Date(allKicks[0].occurred_at)
    const daysDiff = Math.max(1, Math.ceil((newestKick.getTime() - oldestKick.getTime()) / (1000 * 60 * 60 * 24)))

    // Calculate averages
    const avgPerDay = daysWithKicks > 0 ? totalKicks / daysWithKicks : 0
    const avgPerWeek = (totalKicks / daysDiff) * 7
    const avgPerMonth = (totalKicks / daysDiff) * 30

    // This month and week
    const thisMonthKicks = kicks.length
    const sevenDaysAgo = new Date()
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)
    const thisWeekKicks = allKicks.filter(k => new Date(k.occurred_at) >= sevenDaysAgo).length

    return {
      avgPerDay: Math.round(avgPerDay * 10) / 10,
      avgPerWeek: Math.round(avgPerWeek * 10) / 10,
      avgPerMonth: Math.round(avgPerMonth * 10) / 10,
      thisMonth: thisMonthKicks,
      thisWeek: thisWeekKicks,
    }
  }

  const stats = calculateStats()
  const prevMonthTotal = prevMonthKicks.length

  useEffect(() => {
    loadAllKicks()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    loadKicksForMonth(selectedMonth)
    loadPrevMonthKicks()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMonth])

  function handleMonthChange(month: Date) {
    setSelectedMonth(month)
    setMonthLoading(true)
  }

  function handleDayClick(day: Date | undefined) {
    setSelectedDate(day)
  }

  const selectedDayKicks = selectedDate
    ? kicks.filter(kick => getDayKey(kick.occurred_at) === getDayKey(selectedDate))
    : []

  const sessions = selectedDate ? groupIntoSessionsLite(selectedDayKicks) : []

  const miniRhythm = allKicks.length > 0 ? buildRhythmBins(allKicks as any, 7, 60) : null
  const miniWindow = miniRhythm ? getSuggestedCheckinWindow(miniRhythm) : null

  // Days with kicks for dot indicator
  const daysWithKicks = Array.from(dailyCounts.keys())
    .filter(key => (dailyCounts.get(key) || 0) > 0)
    .map(key => {
      const [year, month, day] = key.split('-').map(Number)
      return new Date(year, month - 1, day)
    })

  return (
    <div className="container max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Calendar</h1>
        <p className="text-muted-foreground text-sm mt-1">
          View kicks by day
        </p>
      </div>

      {/* Monthly Summary */}
      {!statsLoading && kicks.length > 0 && (
        <MonthlySummary kicks={kicks} month={selectedMonth} />
      )}

      {/* Circular Stats Rings */}
      {!statsLoading && allKicks.length > 0 && (
        <div>
          <div className="grid grid-cols-3 gap-6 mb-4">
            <StatsRing
              value={stats.avgPerDay}
              maxValue={30}
              label="Daily Average"
              color="purple"
            />
            <StatsRing
              value={stats.thisWeek}
              maxValue={200}
              label="This Week"
              color="blue"
            />
            <StatsRing
              value={stats.thisMonth}
              maxValue={500}
              label="This Month"
              color="green"
            />
          </div>
          <div className="flex justify-center">
            <ComparisonBadge current={stats.thisMonth} previous={prevMonthTotal} />
          </div>
        </div>
      )}

      {/* Rhythm fingerprint (mini) */}
      {!statsLoading && miniRhythm && (
        <Card>
          <CardContent className="p-6 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-medium">Your baby’s rhythm (last 7 days)</div>
                <div className="text-xs text-muted-foreground">
                  Darker = more kicks logged
                </div>
              </div>
              {miniWindow?.label && (
                <div className="text-xs text-muted-foreground text-right">
                  Top window<br />
                  <span className="font-medium text-foreground">{miniWindow.label}</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-12 gap-1">
              {miniRhythm.bins.map((v, idx) => {
                const max = Math.max(1, miniRhythm.max)
                const t = v / max
                const alpha = 0.08 + t * 0.85
                return (
                  <div
                    key={idx}
                    className="h-5 rounded"
                    title={`Bin ${idx + 1}: ${v} kicks`}
                    style={{ backgroundColor: `hsl(var(--primary) / ${alpha})` }}
                  />
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Calendar */}
      <Card>
        <CardContent className="p-6">
          {monthLoading && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-3">
              <Loader2 className="w-3 h-3 animate-spin" />
              Loading month…
            </div>
          )}
          <div className="rdp-custom">
            <DayPicker
              mode="single"
              selected={selectedDate}
              onSelect={handleDayClick}
              month={selectedMonth}
              onMonthChange={handleMonthChange}
              modifiers={{
                hasKicks: daysWithKicks,
              }}
              modifiersClassNames={{
                hasKicks: 'has-kicks-day',
              }}
              className="mx-auto"
            />
          </div>

          {/* Legend */}
          <div className="flex items-center justify-center gap-3 mt-4 text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <div className="w-4 h-4 rounded bg-muted"></div>
              <span>0</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-4 h-4 rounded" style={{ backgroundColor: 'hsl(var(--primary) / 0.15)' }}></div>
              <span>1-5</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-4 h-4 rounded" style={{ backgroundColor: 'hsl(var(--primary) / 0.3)' }}></div>
              <span>6-10</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-4 h-4 rounded" style={{ backgroundColor: 'hsl(var(--primary) / 0.5)' }}></div>
              <span>11-15</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-4 h-4 rounded" style={{ backgroundColor: 'hsl(var(--primary) / 0.7)' }}></div>
              <span>16-20</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-4 h-4 rounded" style={{ backgroundColor: 'hsl(var(--primary) / 0.9)' }}></div>
              <span>20+</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Day drawer/details */}
      {selectedDate && (
        <Card>
          <CardContent className="p-6">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-lg font-semibold">
                  {format(selectedDate, 'MMMM d, yyyy')}
                </h3>
                <p className="text-sm text-muted-foreground mt-1">
                  {selectedDayKicks.length} kicks recorded
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setSelectedDate(undefined)}
              >
                <X className="w-4 h-4" />
              </Button>
            </div>

            {selectedDayKicks.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                No kicks recorded on this day
              </p>
            ) : (
              <div className="space-y-6">
                {/* Peak Time Badge */}
                <PeakTimeBadge kicks={selectedDayKicks} />

                {/* Visual Timeline */}
                {sessions.length > 0 && <VisualTimeline sessions={sessions} />}

                {/* Activity Distribution */}
                <ActivityPieChart kicks={selectedDayKicks} />

                {/* Individual Kicks Timeline (collapsible) */}
                <details className="group">
                  <summary className="cursor-pointer font-medium text-sm flex items-center gap-2 hover:text-primary transition-colors">
                    <span>All Kicks ({selectedDayKicks.length})</span>
                    <span className="text-xs text-muted-foreground group-open:hidden">Show</span>
                    <span className="text-xs text-muted-foreground hidden group-open:inline">Hide</span>
                  </summary>
                  <div className="mt-3 space-y-1">
                    {selectedDayKicks.map((kick) => (
                      <div
                        key={kick.id}
                        className="flex items-center gap-3 text-sm"
                      >
                        <span className="text-muted-foreground w-20">
                          {format(parseISO(kick.occurred_at), 'h:mm:ss a')}
                        </span>
                        <div className="flex-1 h-px bg-border" />
                        {kick.is_manual && (
                          <span className="text-xs bg-secondary px-2 py-0.5 rounded">
                            manual
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </details>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Custom styles for calendar */}
      <style jsx global>{`
        .rdp-custom .rdp {
          --rdp-cell-size: 48px;
          --rdp-accent-color: hsl(var(--primary));
          --rdp-background-color: hsl(var(--primary) / 0.1);
        }
        .rdp-custom .rdp-day_selected {
          background-color: hsl(var(--primary));
          color: hsl(var(--primary-foreground));
        }
        .rdp-custom .rdp-day_today {
          font-weight: bold;
          color: hsl(var(--primary));
        }
        .rdp-custom .has-kicks-day {
          position: relative;
          font-weight: 600;
          border-radius: 8px;
          transition: all 0.2s;
        }
        .rdp-custom .has-kicks-day::after {
          content: '';
          position: absolute;
          bottom: 2px;
          left: 50%;
          transform: translateX(-50%);
          width: 6px;
          height: 6px;
          background-color: hsl(var(--primary));
          border-radius: 50%;
        }
        .rdp-custom .has-kicks-day:hover {
          transform: scale(1.05);
        }
        .rdp-custom .rdp-day_selected.has-kicks-day::after {
          background-color: hsl(var(--primary-foreground));
        }
      `}</style>
    </div>
  )
}

