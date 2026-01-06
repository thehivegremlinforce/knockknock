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
import { Loader2, Sparkles } from 'lucide-react'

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
  const [justGenerated, setJustGenerated] = useState(false)
  const [insights, setInsights] = useState<AIInsights | null>(null)
  const [dailyTypical, setDailyTypical] = useState<DailyTypical | null>(null)
  const [loadingTypical, setLoadingTypical] = useState(false)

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    async function loadTypical() {
      if (!dueDateSaved) return
      setLoadingTypical(true)
      try {
        const res = await fetch('/api/ai/typical-now')
        const body = await res.json().catch(() => null)
        if (res.ok) {
          setDailyTypical(body as DailyTypical)
        } else {
          // fall back silently to static copy
          console.warn('typical-now failed:', body?.error)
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
      if (!user) return
      if (!user.email) {
        toast({
          title: 'Could not save',
          description: 'Missing email on your account. Please sign out and sign in again.',
          variant: 'destructive',
        })
        return
      }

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
        console.error('Failed to save due date:', error)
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
    setJustGenerated(false)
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
      setJustGenerated(true)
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
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Sparkles className="w-6 h-6 text-primary" />
          AI Insights
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          Personalized insights from your kick history (not medical advice) ✨
        </p>
      </div>

      {/* Gestation-aware context */}
      {pregnancyWeek !== null && typicalNow && trimesterRing && (
        <Card>
          <CardHeader>
            <CardTitle>🫶 What’s typical right now</CardTitle>
            <CardDescription>
              Informational context for {getPregnancyLabel(pregnancyWeek)}.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex gap-4 items-start">
            <div
              className="w-14 h-14 rounded-full shrink-0 flex items-center justify-center"
              style={{
                background: `conic-gradient(hsl(var(--primary)) ${Math.round(
                  trimesterRing.progress0to1 * 360
                )}deg, hsl(var(--muted)) 0deg)`,
              }}
              aria-label="Trimester progress"
            >
              <div className="w-11 h-11 rounded-full bg-background flex items-center justify-center text-sm font-semibold">
                T{trimesterRing.trimester}
              </div>
            </div>

            <div className="space-y-2 text-sm">
              {loadingTypical && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Refreshing today’s context…
                </div>
              )}

              <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
                {(dailyTypical?.bullets?.length ? dailyTypical.bullets : typicalNow.bullets).map((b, idx) => (
                  <li key={idx}>{b}</li>
                ))}
              </ul>
              <p className="text-foreground">{dailyTypical?.sentence ?? typicalNow.sentence}</p>

              {dailyTypical?.generated_at && (
                <div className="text-xs text-muted-foreground">
                  Updated {new Date(dailyTypical.generated_at).toLocaleDateString()} at{' '}
                  {new Date(dailyTypical.generated_at).toLocaleTimeString([], {
                    hour: 'numeric',
                    minute: '2-digit',
                    hour12: true,
                  })}{' '}
                  - Analysed by OpenAI
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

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
              {dueDateSaved ? (
                <div className="space-y-1">
                  <div className="text-sm font-medium">
                    {dueDate
                      ? new Date(dueDate).toLocaleDateString(undefined, {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })
                      : '—'}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Due date is saved. Edit it anytime in Settings.
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <Label htmlFor="dueDate">Due date</Label>
                  <Input
                    id="dueDate"
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                  />
                </div>
              )}

              {pregnancyWeek !== null && (
                <div className="text-sm text-muted-foreground">
                  {getPregnancyLabel(pregnancyWeek)}
                </div>
              )}

              <div className="flex gap-2">
                {!dueDateSaved && (
                  <Button onClick={saveDueDate} variant="outline" disabled={savingDueDate}>
                    {savingDueDate ? 'Saving…' : 'Save due date'}
                  </Button>
                )}
                <Button onClick={generateInsights} disabled={generating || !dueDate}>
                  {generating ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Generating
                    </>
                  ) : justGenerated ? (
                    'Insights Generated ↓'
                  ) : (
                    'Generate insights'
                  )}
                </Button>
              </div>

              <div className="text-xs text-muted-foreground">
                <Link className="underline" href="/settings">
                  Edit due date in Settings
                </Link>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {insights && (
        <div className="space-y-4">
          {/* Rhythm fingerprint */}
          {insights.rhythm && (
            <Card>
              <CardHeader>
                <CardTitle>🕒 Your baby’s rhythm</CardTitle>
                <CardDescription>
                  Heatmap of the last {insights.explainability?.daysWindow ?? 14} days (darker = more kicks).
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-12 gap-1">
                  {insights.rhythm.bins.map((v, idx) => {
                    const max = Math.max(1, insights.rhythm?.max || 1)
                    const t = v / max
                    const alpha = 0.08 + t * 0.85
                    return (
                      <div
                        key={idx}
                        className="h-6 rounded"
                        title={`Bin ${idx + 1}: ${v} kicks`}
                        style={{ backgroundColor: `hsl(var(--primary) / ${alpha})` }}
                      />
                    )
                  })}
                </div>

                {insights.rhythm.windowLabel && (
                  <div className="text-sm">
                    <div className="font-medium">
                      Most active: {insights.rhythm.windowLabel}
                    </div>
                    {insights.rhythm.windowDaysWithActivity !== null &&
                      insights.rhythm.windowDaysTotal !== null && (
                        <div className="text-xs text-muted-foreground">
                          This window appeared on {insights.rhythm.windowDaysWithActivity} of the last{' '}
                          {insights.rhythm.windowDaysTotal} tracked day(s).
                        </div>
                      )}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Stability + trend */}
          {(insights.stability || insights.trend) && (
            <Card>
              <CardHeader>
                <CardTitle>📈 Consistency & trends</CardTitle>
                <CardDescription>Gentle observations based on your personal baseline.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                {insights.activityContext && (
                  <div>
                    <div className="font-medium">Activity context</div>
                    <div className="text-xs text-muted-foreground">
                      Default: {insights.activityContext.defaultActivityState}
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
                      <div className="rounded border p-2">
                        <div className="text-muted-foreground">Resting</div>
                        <div className="font-medium">{insights.activityContext.breakdown.resting}</div>
                      </div>
                      <div className="rounded border p-2">
                        <div className="text-muted-foreground">Standard</div>
                        <div className="font-medium">{insights.activityContext.breakdown.standard}</div>
                      </div>
                      <div className="rounded border p-2">
                        <div className="text-muted-foreground">Active</div>
                        <div className="font-medium">{insights.activityContext.breakdown.active}</div>
                      </div>
                    </div>
                  </div>
                )}

                {insights.stability && (
                  <div>
                    <div className="font-medium">
                      Pattern stability:{' '}
                      {insights.stability.label === 'stable'
                        ? 'Stable'
                        : insights.stability.label === 'slightly-variable'
                          ? 'Slightly variable'
                          : 'Highly variable'}
                    </div>
                    <div className="text-muted-foreground">{insights.stability.summary}</div>
                    {insights.stability.peakShiftMinutes !== null && (
                      <div className="text-xs text-muted-foreground mt-1">
                        Peak-time drift (approx): {Math.round(insights.stability.peakShiftMinutes)} minutes.
                      </div>
                    )}
                  </div>
                )}

                {insights.trend && (
                  <div>
                    <div className="font-medium">Trend</div>
                    <div className="text-muted-foreground">{insights.trend.summary}</div>
                    {insights.trend.baseline && (
                      <div className="text-xs text-muted-foreground mt-1">
                        Baseline: {insights.trend.baseline.summary}
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>✨ Summary</CardTitle>
              <CardDescription>
                Generated {new Date(insights.generated_at).toLocaleString()}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p>{insights.summary}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>👶 Kick analysis</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p>{insights.kickAnalysis}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>🔮 Next activity prediction</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p>{insights.activityPrediction}</p>
              {insights.nextActivity && (
                <div className="text-xs text-muted-foreground">
                  Confidence: <span className="font-medium">{insights.nextActivity.confidence}</span> —{' '}
                  {insights.nextActivity.reasoning}
                </div>
              )}
              {insights.suggestedCheckIn?.windowLabel && (
                <div className="text-xs text-muted-foreground">
                  Suggested check-in window: <span className="font-medium">{insights.suggestedCheckIn.windowLabel}</span>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>📊 Key stats</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <div className="text-muted-foreground text-xs">Total kicks</div>
                <div className="font-medium">{insights.stats.totalKicks}</div>
              </div>
              <div>
                <div className="text-muted-foreground text-xs">Days tracked</div>
                <div className="font-medium">{insights.stats.daysTracked}</div>
              </div>
              <div>
                <div className="text-muted-foreground text-xs">Avg/day</div>
                <div className="font-medium">{insights.stats.avgPerDay}</div>
              </div>
              <div>
                <div className="text-muted-foreground text-xs">Avg/week</div>
                <div className="font-medium">{insights.stats.avgPerWeek}</div>
              </div>
              <div>
                <div className="text-muted-foreground text-xs">Avg/month</div>
                <div className="font-medium">{insights.stats.avgPerMonth}</div>
              </div>
              <div>
                <div className="text-muted-foreground text-xs">Chance (next 60m)</div>
                <div className="font-medium">{insights.stats.probabilityNext60Min}%</div>
              </div>
            </CardContent>
          </Card>

          {insights.recommendations?.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>✅ Recommendations</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <ul className="list-disc pl-5 space-y-1">
                  {insights.recommendations.map((r, idx) => (
                    <li key={idx}>{r}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {insights.weeklySummary?.summary && (
            <Card>
              <CardHeader>
                <CardTitle>📝 This week in movement</CardTitle>
                <CardDescription>
                  {insights.weeklySummary.cached ? 'Cached' : 'Fresh'} • Week of {insights.weeklySummary.weekStart}
                </CardDescription>
              </CardHeader>
              <CardContent className="text-sm">
                <p>{insights.weeklySummary.summary}</p>
              </CardContent>
            </Card>
          )}

          {insights.cautions?.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>⚠️ Cautions</CardTitle>
                <CardDescription>
                  If you’re concerned, consider contacting your healthcare provider.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <ul className="list-disc pl-5 space-y-1">
                  {insights.cautions.map((c, idx) => (
                    <li key={idx}>{c}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {/* Explainable AI */}
          {insights.explainability && (
            <Card>
              <CardHeader>
                <CardTitle>🧩 Why am I seeing this?</CardTitle>
                <CardDescription>Explainable AI (what data was used).</CardDescription>
              </CardHeader>
              <CardContent className="text-sm">
                <details className="rounded-lg border p-3">
                  <summary className="cursor-pointer font-medium">Show details</summary>
                  <div className="mt-3 space-y-2 text-muted-foreground">
                    <div>
                      Window: last {insights.explainability.daysWindow} days • Kicks used: {insights.explainability.kicksUsed} • Days with data:{' '}
                      {insights.explainability.daysWithData}
                    </div>
                    <ul className="list-disc pl-5 space-y-1">
                      {insights.explainability.ignored.map((t, idx) => (
                        <li key={idx}>{t}</li>
                      ))}
                    </ul>
                  </div>
                </details>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  )
}


