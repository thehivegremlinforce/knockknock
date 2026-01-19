'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/components/ui/use-toast'
import type { AIInsights } from '@/lib/types'
import {
  calculatePregnancyWeekFromDueDate,
  getPregnancyLabel,
  getTrimesterProgress,
  getTypicalNowCopy,
} from '@/lib/pregnancy'
import { getTodayKicks, getWeekKicks, getAverageKicksPerDay } from '@/lib/analytics'
import { Loader2 } from 'lucide-react'
import { AIHeroCard } from '@/components/ai/AIHeroCard'
import { InsightsTabs } from '@/components/ai/InsightsTabs'

type DailyTypical = {
  pregnancyWeek: number
  pregnancyLabel: string
  headline: string
  bullets: string[]
  sentence: string
  cached: boolean
  generated_at: string
}

export default function AIPage() {
  const supabase = createClient()
  const { toast } = useToast()

  const [dueDate, setDueDate] = useState<string>('')
  const [dueDateSaved, setDueDateSaved] = useState(false)
  const [loadingProfile, setLoadingProfile] = useState(true)
  const [savingDueDate, setSavingDueDate] = useState(false)

  const [generating, setGenerating] = useState(false)
  const [insights, setInsights] = useState<AIInsights | null>(null)
  const [dailyTypical, setDailyTypical] = useState<DailyTypical | null>(null)
  const [loadingTypical, setLoadingTypical] = useState(false)

  // Kick stats for hero card
  const [kickStats, setKickStats] = useState({ today: 0, week: 0, avg: 0 })
  const [loadingKicks, setLoadingKicks] = useState(true)

  const pregnancyWeek = useMemo(() => {
    if (!dueDate) return null
    return calculatePregnancyWeekFromDueDate(dueDate)
  }, [dueDate])

  const typicalNow = useMemo(() => {
    if (pregnancyWeek === null) return null
    return getTypicalNowCopy(pregnancyWeek)
  }, [pregnancyWeek])

  const trimesterRing = useMemo(() => {
    if (pregnancyWeek === null) return null
    return getTrimesterProgress(pregnancyWeek)
  }, [pregnancyWeek])

  useEffect(() => {
    async function loadProfile() {
      try {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) return

        const { data, error } = await supabase
          .from('profiles')
          .select('due_date')
          .eq('id', user.id)
          .maybeSingle()

        if (error) {
          console.error('Failed to load profile:', error)
          return
        }

        if (data?.due_date) {
          setDueDate(data.due_date)
          setDueDateSaved(true)
        } else {
          setDueDateSaved(false)
        }
      } finally {
        setLoadingProfile(false)
      }
    }

    loadProfile()
  }, [supabase])

  useEffect(() => {
    async function loadKickStats() {
      try {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) return

        const thirtyDaysAgo = new Date()
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

        const { data, error } = await supabase
          .from('kicks')
          .select('*')
          .eq('user_id', user.id)
          .gte('occurred_at', thirtyDaysAgo.toISOString())
          .order('occurred_at', { ascending: false })

        if (!error && data) {
          const todayKicks = getTodayKicks(data)
          const weekKicks = getWeekKicks(data)
          const avgPerDay = getAverageKicksPerDay(data, 30)

          setKickStats({
            today: todayKicks,
            week: weekKicks,
            avg: avgPerDay,
          })
        }
      } finally {
        setLoadingKicks(false)
      }
    }

    loadKickStats()
  }, [supabase])

  useEffect(() => {
    async function loadTypical() {
      if (!dueDateSaved) return
      setLoadingTypical(true)
      try {
        const res = await fetch('/api/ai/typical-now')
        const body = await res.json().catch(() => null)
        if (res.ok) {
          setDailyTypical(body as DailyTypical)
        }
      } catch (e) {
        // ignore
      } finally {
        setLoadingTypical(false)
      }
    }

    loadTypical()
  }, [dueDateSaved])

  async function saveDueDate() {
    if (!dueDate) {
      toast({
        title: 'Missing due date',
        description: 'Please pick a due date first.',
        variant: 'destructive',
      })
      return
    }

    setSavingDueDate(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user?.email) return

      const { error } = await supabase
        .from('profiles')
        .upsert(
          {
            id: user.id,
            email: user.email,
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            due_date: dueDate,
          },
          { onConflict: 'id' }
        )

      if (error) {
        toast({
          title: 'Could not save',
          description: error.message,
          variant: 'destructive',
        })
        return
      }

      toast({
        title: 'Saved',
        description: 'Due date updated.',
      })
      setDueDateSaved(true)
    } finally {
      setSavingDueDate(false)
    }
  }

  async function generateInsights() {
    if (!dueDate) {
      toast({
        title: 'Set your due date first',
        description: 'We need it to calculate pregnancy week for insights.',
        variant: 'destructive',
      })
      return
    }

    setGenerating(true)
    try {
      const res = await fetch('/api/ai/insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dueDate }),
      })
      const body = await res.json().catch(() => null)

      if (!res.ok) {
        toast({
          title: 'AI generation failed',
          description: body?.error ?? 'Please try again.',
          variant: 'destructive',
        })
        return
      }

      setInsights(body as AIInsights)
      setDueDateSaved(true)
    } catch (e) {
      toast({
        title: 'AI generation failed',
        description: 'Network error. Please try again.',
        variant: 'destructive',
      })
    } finally {
      setGenerating(false)
    }
  }

  return (
    <div className="container max-w-2xl mx-auto px-4 py-8 space-y-6">
      {/* Hero Card */}
      {!loadingProfile && !loadingKicks && (
        <AIHeroCard
          pregnancyWeek={pregnancyWeek}
          trimesterProgress={trimesterRing}
          todayKicks={kickStats.today}
          weekKicks={kickStats.week}
          avgPerDay={kickStats.avg}
          onGenerate={generateInsights}
          generating={generating}
        />
      )}

      {/* What's typical right now */}
      {pregnancyWeek !== null && typicalNow && trimesterRing && (
        <Card>
          <CardHeader>
            <CardTitle>🫶 What&apos;s typical right now</CardTitle>
            <CardDescription>
              Informational context for {getPregnancyLabel(pregnancyWeek)}.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {loadingTypical && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="w-3 h-3 animate-spin" />
                Refreshing today&apos;s context…
              </div>
            )}

            <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
              {(dailyTypical?.bullets?.length ? dailyTypical.bullets : typicalNow.bullets).map((b, idx) => (
                <li key={idx}>{b}</li>
              ))}
            </ul>
            <p className="text-foreground">{dailyTypical?.sentence ?? typicalNow.sentence}</p>

            {dailyTypical?.generated_at && (
              <div className="text-xs text-muted-foreground pt-2">
                Updated {new Date(dailyTypical.generated_at).toLocaleDateString()} at{' '}
                {new Date(dailyTypical.generated_at).toLocaleTimeString([], {
                  hour: 'numeric',
                  minute: '2-digit',
                  hour12: true,
                })}{' '}
                - Analysed by OpenAI
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Due date card - only show if not saved */}
      {!dueDateSaved && (
        <Card>
          <CardHeader>
            <CardTitle>Due date</CardTitle>
            <CardDescription>
              Used to calculate pregnancy week for more relevant insights.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {loadingProfile ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="w-4 h-4 animate-spin" />
                Loading…
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <Label htmlFor="dueDate">Due date</Label>
                  <Input
                    id="dueDate"
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                  />
                </div>

                {pregnancyWeek !== null && (
                  <div className="text-sm text-muted-foreground">
                    {getPregnancyLabel(pregnancyWeek)}
                  </div>
                )}

                <Button onClick={saveDueDate} variant="outline" disabled={savingDueDate}>
                  {savingDueDate ? 'Saving…' : 'Save due date'}
                </Button>

                <div className="text-xs text-muted-foreground">
                  <Link className="underline" href="/settings">
                    Edit due date in Settings
                  </Link>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* Insights Tabs */}
      {insights && <InsightsTabs insights={insights} loading={generating} />}
    </div>
  )
}
