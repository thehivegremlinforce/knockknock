'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { DayPicker } from 'react-day-picker'
import 'react-day-picker/dist/style.css'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import type { Kick } from '@/lib/types'
import { format, parseISO, startOfMonth, endOfMonth, getDayKey } from '@/lib/date'
import { groupKicksIntoSessions } from '@/lib/analytics'
import { Loader2, X } from 'lucide-react'
import { cn } from '@/lib/utils'

export default function CalendarPage() {
  const [kicks, setKicks] = useState<Kick[]>([])
  const [selectedDate, setSelectedDate] = useState<Date | undefined>()
  const [selectedMonth, setSelectedMonth] = useState(new Date())
  const [loading, setLoading] = useState(true)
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
        .select('*')
        .eq('user_id', user.id)
        .gte('occurred_at', start.toISOString())
        .lte('occurred_at', end.toISOString())
        .order('occurred_at', { ascending: false })

      if (error) {
        console.error('Error fetching kicks:', error)
        return
      }

      setKicks(data || [])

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
      setLoading(false)
    }
  }

  useEffect(() => {
    loadKicksForMonth(selectedMonth)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMonth])

  function handleMonthChange(month: Date) {
    setSelectedMonth(month)
    setLoading(true)
  }

  function handleDayClick(day: Date | undefined) {
    setSelectedDate(day)
  }

  const selectedDayKicks = selectedDate
    ? kicks.filter(kick => getDayKey(kick.occurred_at) === getDayKey(selectedDate))
    : []

  const sessions = selectedDate ? groupKicksIntoSessions(selectedDayKicks) : []

  // Custom day renderer with kick counts
  function DayContent(day: Date) {
    const dayKey = getDayKey(day)
    const count = dailyCounts.get(dayKey) || 0

    return (
      <div className="relative w-full h-full flex items-center justify-center">
        <span>{day.getDate()}</span>
        {count > 0 && (
          <span className="absolute bottom-0 right-0 w-5 h-5 bg-primary text-primary-foreground text-xs rounded-full flex items-center justify-center">
            {count}
          </span>
        )}
      </div>
    )
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="container max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Calendar</h1>
        <p className="text-muted-foreground text-sm mt-1">
          View kicks by day
        </p>
      </div>

      {/* Calendar */}
      <Card>
        <CardContent className="p-6">
          <div className="rdp-custom">
            <DayPicker
              mode="single"
              selected={selectedDate}
              onSelect={handleDayClick}
              month={selectedMonth}
              onMonthChange={handleMonthChange}
              modifiers={{
                hasKicks: (day) => {
                  const dayKey = getDayKey(day)
                  return (dailyCounts.get(dayKey) || 0) > 0
                },
              }}
              modifiersStyles={{
                hasKicks: {
                  fontWeight: 'bold',
                },
              }}
              className="mx-auto"
            />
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
              <div className="space-y-4">
                {/* Sessions */}
                {sessions.length > 0 && (
                  <div>
                    <h4 className="font-medium mb-2">Sessions ({sessions.length})</h4>
                    <div className="space-y-2">
                      {sessions.map((session, index) => (
                        <div key={index} className="p-3 rounded-lg border bg-card">
                          <div className="flex items-center justify-between">
                            <div>
                              <div className="font-medium">
                                {format(session.startTime, 'h:mm a')} - {format(session.endTime, 'h:mm a')}
                              </div>
                              <div className="text-sm text-muted-foreground">
                                {session.kickCount} kicks • {session.duration} minutes
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Timeline */}
                <div>
                  <h4 className="font-medium mb-2">Timeline</h4>
                  <div className="space-y-1">
                    {selectedDayKicks.map((kick, index) => (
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
                </div>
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
      `}</style>
    </div>
  )
}

