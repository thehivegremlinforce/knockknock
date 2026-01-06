'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { DashboardCards } from '@/components/DashboardCards'
import { DailyKicksChart, HourlyDistributionChart } from '@/components/Charts'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  getTodayKicks,
  getWeekKicks,
  getAverageKicksPerDay,
  getMostActiveTimeWindow,
  getHourlyDistribution,
  getDailyKickStats,
  groupKicksIntoSessions,
} from '@/lib/analytics'
import type { Kick, KickSession } from '@/lib/types'
import { Loader2, ChevronDown, ChevronUp } from 'lucide-react'
import { format } from '@/lib/date'
import { Button } from '@/components/ui/button'

export default function HistoryPage() {
  const [kicks, setKicks] = useState<Kick[]>([])
  const [sessions, setSessions] = useState<KickSession[]>([])
  const [expandedSession, setExpandedSession] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const supabase = createClient()

  async function loadData() {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // Fetch last 30 days
      const thirtyDaysAgo = new Date()
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

      const { data, error } = await supabase
        .from('kicks')
        .select('*')
        .eq('user_id', user.id)
        .gte('occurred_at', thirtyDaysAgo.toISOString())
        .order('occurred_at', { ascending: false })
        .limit(1000)

      if (error) {
        console.error('Error fetching kicks:', error)
        return
      }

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
  const hourlyDist = getHourlyDistribution(kicks)
  const dailyStats = getDailyKickStats(kicks, 30)

  return (
    <div className="container max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">History & Analytics</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Insights from the last 30 days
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

      {/* Dashboard cards */}
      {!loading && (
        <DashboardCards
          todayKicks={todayKicks}
          weekKicks={weekKicks}
          avgPerDay={avgPerDay}
          mostActiveWindow={mostActiveWindow?.label || null}
        />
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

      {/* Hourly distribution */}
      {!loading && hourlyDist.some(h => h.count > 0) && (
        <Card>
          <CardHeader>
            <CardTitle>Hour of Day Distribution</CardTitle>
            <CardDescription>When kicks are most likely to occur</CardDescription>
          </CardHeader>
          <CardContent>
            <HourlyDistributionChart data={hourlyDist} />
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

