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
import { calculatePregnancyWeekFromDueDate, getPregnancyLabel } from '@/lib/pregnancy'
import { Loader2, Sparkles } from 'lucide-react'

export default function AIPage() {
  const supabase = createClient()
  const { toast } = useToast()

  const [dueDate, setDueDate] = useState<string>('')
  const [dueDateSaved, setDueDateSaved] = useState(false)
  const [loadingProfile, setLoadingProfile] = useState(true)
  const [savingDueDate, setSavingDueDate] = useState(false)

  const [generating, setGenerating] = useState(false)
  const [insights, setInsights] = useState<AIInsights | null>(null)

  const pregnancyWeek = useMemo(() => {
    if (!dueDate) return null
    return calculatePregnancyWeekFromDueDate(dueDate)
  }, [dueDate])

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
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Sparkles className="w-6 h-6 text-primary" />
          AI Insights
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          Personalized insights from your kick history (not medical advice) ✨
        </p>
      </div>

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
                  {generating ? 'Generating…' : 'Generate insights'}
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
        </div>
      )}
    </div>
  )
}


