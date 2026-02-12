'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { DashboardCards } from '@/components/DashboardCards'
import { DailyKicksChart } from '@/components/Charts'
import { SmartInsights } from '@/components/SmartInsights'
import { WeeklyTrends } from '@/components/WeeklyTrends'
import { PeriodComparison } from '@/components/PeriodComparison'
import { ActivityHeatmap } from '@/components/ActivityHeatmap'
import { StreakCounter } from '@/components/StreakCounter'
import { LifetimeStatistics } from '@/components/LifetimeStatistics'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  getTodayKicks,
  getWeekKicks,
  getAverageKicksPerDay,
  getMostActiveTimeWindow,
  getDailyKickStats,
  groupKicksIntoSessions,
} from '@/lib/analytics'
import type { Kick, KickSession } from '@/lib/types'
import { Loader2, ChevronDown, ChevronUp } from 'lucide-react'
import { format } from '@/lib/date'

export default function HistoryPage() {
  const [kicks, setKicks] = useState<Kick[]>([])
  const [sessions, setSessions] = useState<KickSession[]>([])
  const [expandedSession, setExpandedSession] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [timeZone, setTimeZone] = useState<string>('UTC')
  const supabase = createClient()

  async function loadData() {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // Fetch user profile to get timezone
      const { data: profile } = await supabase
        .from('profiles')
        .select('timezone')
        .eq('id', user.id)
        .single()

      if (profile?.timezone) {
        setTimeZone(profile.timezone)
      } else {
        // Default to browser timezone if not set
        setTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone)
      }

      // Fetch ALL kicks for lifetime statistics (not just 90 days)
      const { data, error } = await supabase
        .from('kicks')
        .select('*')
        .eq('user_id', user.id)
        .order('occurred_at', { ascending: false })
        .limit(1000000) // 1 million kick limit for lifetime statistics

      if (error) {
        console.error('Error fetching kicks:', error)
        return
      }

      console.log(`Loaded ${data?.length || 0} kicks for lifetime statistics`)
      setKicks(data || [])

      // Group into sessions
      const grouped = groupKicksIntoSessions(data || [])
      setSessions(grouped)
    } catch (error) {
      console.error('Error loading data:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const todayKicks = getTodayKicks(kicks)
  const weekKicks = getWeekKicks(kicks)
  const avgPerDay = getAverageKicksPerDay(kicks, 30)
  const mostActiveWindow = getMostActiveTimeWindow(kicks, 14)
  const dailyStats = getDailyKickStats(kicks, 30)

  return (
    <div className="container max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">History & Analytics</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Insights from your tracking data
        </p>
      </div>

      {loading && (
        <Card>
          <CardContent className="py-10 flex items-center justify-center gap-2 text-muted-foreground">
            <Loader2 className="w-5 h-5 animate-spin text-primary" />
            Loading history…
          </CardContent>
        </Card>
      )}

      {/* Streak Counter */}
      {!loading && kicks.length > 0 && <StreakCounter />}

      {/* Lifetime Statistics */}
      {!loading && kicks.length > 0 && <LifetimeStatistics kicks={kicks} timeZone={timeZone} />}

      {/* Smart Insights */}
      {!loading && <SmartInsights kicks={kicks} />}

      {/* Weekly Trends & Period Comparison - side by side on larger screens */}
      {!loading && kicks.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <WeeklyTrends kicks={kicks} />
          <PeriodComparison kicks={kicks} />
        </div>
      )}

      {/* Dashboard cards */}
      {!loading && (
        <DashboardCards
          todayKicks={todayKicks}
          weekKicks={weekKicks}
          avgPerDay={avgPerDay}
          mostActiveWindow={mostActiveWindow?.label || null}
        />
      )}

      {/* Activity Heatmap - replaces hourly distribution */}
      {!loading && kicks.length > 0 && (
        <ActivityHeatmap kicks={kicks} days={7} />
      )}

      {/* Daily kicks chart */}
      {!loading && dailyStats.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Daily Kicks</CardTitle>
            <CardDescription>Kicks per day over the last 30 days</CardDescription>
          </CardHeader>
          <CardContent>
            <DailyKicksChart data={dailyStats} />
          </CardContent>
        </Card>
      )}

      {/* Sessions list */}
      {!loading && sessions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Recent Sessions</CardTitle>
            <CardDescription>
              {sessions.length} sessions detected (kicks within 30 minutes)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {sessions.slice(0, 20).map((session, index) => (
              <div key={index} className="border rounded-lg">
                <button
                  onClick={() => setExpandedSession(expandedSession === index ? null : index)}
                  className="w-full p-4 flex items-center justify-between hover:bg-accent transition-colors"
                >
                  <div className="text-left">
                    <div className="font-medium">
                      {format(session.startTime, 'MMM d, yyyy h:mm a')}
                    </div>
                    <div className="text-sm text-muted-foreground mt-1">
                      {session.kickCount} kicks • {session.duration} minutes
                    </div>
                  </div>
                  {expandedSession === index ? (
                    <ChevronUp className="w-5 h-5 text-muted-foreground" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-muted-foreground" />
                  )}
                </button>

                {expandedSession === index && (
                  <div className="p-4 pt-0 border-t bg-muted/30">
                    <p className="text-sm font-medium mb-2">Individual kicks:</p>
                    <div className="space-y-1">
                      {session.kicks.map((kick, kickIndex) => (
                        <div key={kick.id} className="text-sm text-muted-foreground flex items-center gap-2">
                          <span className="w-6 text-right">{kickIndex + 1}.</span>
                          <span>{format(new Date(kick.occurred_at), 'h:mm:ss a')}</span>
                          {kick.is_manual && (
                            <span className="text-xs bg-secondary px-2 py-0.5 rounded">manual</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {!loading && kicks.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <p>No kicks recorded yet</p>
            <p className="text-sm mt-1">Start tracking on the home page</p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

