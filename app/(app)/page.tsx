'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { KickButton } from '@/components/KickButton'
import { PredictionCard } from '@/components/PredictionCard'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { getOfflineQueue } from '@/lib/offlineQueue'
import { predictNextKick } from '@/lib/prediction'
import { getTodayKicks } from '@/lib/analytics'
import { useToast } from '@/components/ui/use-toast'
import type { Kick, PredictionResult } from '@/lib/types'
import { diffDaysFromToday } from '@/lib/date'
import { calculatePregnancyWeekFromDueDate, getBabyFruitSize } from '@/lib/pregnancy'
import { Loader2, WifiOff, CheckCircle2 } from 'lucide-react'

export default function HomePage() {
  const [kicks, setKicks] = useState<Kick[]>([])
  const [todayCount, setTodayCount] = useState(0)
  const [prediction, setPrediction] = useState<PredictionResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [isOnline, setIsOnline] = useState(true)
  const [activityState, setActivityState] = useState<'resting' | 'standard' | 'active'>('resting')
  const [plannedBirthDate, setPlannedBirthDate] = useState<string | null>(null)
  const [dueDate, setDueDate] = useState<string | null>(null)
  const [skinTone, setSkinTone] = useState<'default' | 'light' | 'medium-light' | 'medium' | 'medium-dark' | 'dark'>('default')
  const { toast } = useToast()
  const supabase = createClient()
  const offlineQueue = getOfflineQueue()

  async function loadPreferences() {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from('profiles')
        .select('default_activity_state,planned_birth_date,due_date,skin_tone')
        .eq('id', user.id)
        .maybeSingle()

      if (error) return

      const saved = data?.default_activity_state
      if (saved === 'resting' || saved === 'standard' || saved === 'active') {
        setActivityState(saved)
      }

      const pbd = (data as any)?.planned_birth_date
      if (typeof pbd === 'string') {
        setPlannedBirthDate(pbd)
      }

      const dd = data?.due_date
      if (typeof dd === 'string') {
        setDueDate(dd)
      }

      const st = (data as any)?.skin_tone
      if (st && ['default', 'light', 'medium-light', 'medium', 'medium-dark', 'dark'].includes(st)) {
        setSkinTone(st)
      }
    } catch {
      // ignore
    }
  }

  async function saveActivityState(next: 'resting' | 'standard' | 'active') {
    setActivityState(next)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user || !user.email) return

      await supabase
        .from('profiles')
        .upsert(
          {
            id: user.id,
            email: user.email,
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            default_activity_state: next,
          },
          { onConflict: 'id' }
        )
    } catch {
      // ignore
    }
  }

  // Fetch kicks and compute prediction
  async function loadData() {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // Fetch last 90 days of kicks for better predictions (no artificial limit)
      const ninetyDaysAgo = new Date()
      ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90)

      const { data, error } = await supabase
        .from('kicks')
        .select('*')
        .eq('user_id', user.id)
        .gte('occurred_at', ninetyDaysAgo.toISOString())
        .order('occurred_at', { ascending: false })
        .limit(5000) // High limit for power users

      if (error) {
        console.error('Error fetching kicks:', error)
        return
      }

      setKicks(data || [])
      setTodayCount(getTodayKicks(data || []))

      // Compute prediction
      const pred = predictNextKick(data || [])
      setPrediction(pred)
    } catch (error) {
      console.error('Error loading data:', error)
    } finally {
      setLoading(false)
    }
  }

  // Handle delete kick
  async function handleDeleteKick(kickId: string) {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      console.log('Deleting kick:', kickId)

      // Delete from database
      const { error } = await supabase
        .from('kicks')
        .delete()
        .eq('id', kickId)
        .eq('user_id', user.id)

      if (error) {
        console.error('Error deleting kick:', error)
        toast({
          title: 'Error',
          description: 'Failed to delete kick',
          variant: 'destructive',
        })
        return
      }

      // Update UI
      setKicks(prev => prev.filter(k => k.id !== kickId))

      // Recalculate today's count
      const updatedKicks = kicks.filter(k => k.id !== kickId)
      setTodayCount(getTodayKicks(updatedKicks))

      // Recompute prediction
      const newPrediction = predictNextKick(updatedKicks)
      setPrediction(newPrediction)

      toast({
        title: 'Kick removed',
        description: 'The kick has been deleted',
      })
    } catch (error) {
      console.error('Error deleting kick:', error)
      toast({
        title: 'Error',
        description: 'Failed to delete kick',
        variant: 'destructive',
      })
    }
  }

  // Handle kick tap
  async function handleKick() {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        console.error('No user found when trying to record kick')
        toast({
          title: 'Not authenticated',
          description: 'Please sign in to record kicks',
          variant: 'destructive',
        })
        return
      }

      console.log('Recording kick for user:', user.id)

      const kickId = crypto.randomUUID()
      const occurredAt = new Date().toISOString()

      const newKick: Kick = {
        id: kickId,
        user_id: user.id,
        occurred_at: occurredAt,
        is_manual: false,
        activity_state: activityState,
        created_at: occurredAt,
      }

      // Add to offline queue
      console.log('Adding kick to offline queue:', kickId)
      offlineQueue.addKick({
        id: kickId,
        user_id: user.id,
        occurred_at: occurredAt,
        is_manual: false,
        activity_state: activityState,
      })

      // Optimistically update UI
      setKicks(prev => [newKick, ...prev])
      setTodayCount(prev => prev + 1)

      // Recompute prediction
      const updatedKicks = [newKick, ...kicks]
      const newPrediction = predictNextKick(updatedKicks)
      setPrediction(newPrediction)

      // Sync queue
      if (navigator.onLine) {
        console.log('Online - syncing queue...')
        setSyncing(true)
        const result = await offlineQueue.syncQueue()
        setSyncing(false)

        console.log('Sync result:', result)

        if (result.success) {
          toast({
            title: 'Kick recorded!',
            description: `Today's total: ${todayCount + 1}`,
          })
        } else {
          toast({
            title: 'Sync failed',
            description: `Failed to sync ${result.failedCount} kick(s). Will retry later.`,
            variant: 'destructive',
          })
        }
      } else {
        console.log('Offline - will sync later')
        toast({
          title: 'Kick saved offline',
          description: 'Will sync when connection is restored',
        })
      }
    } catch (error) {
      console.error('Error recording kick:', error)
      toast({
        title: 'Error',
        description: 'Failed to record kick',
        variant: 'destructive',
      })
    }
  }

  // Online/offline detection
  useEffect(() => {
    function handleOnline() {
      setIsOnline(true)
      // Try to sync when coming back online
      offlineQueue.syncQueue()
    }

    function handleOffline() {
      setIsOnline(false)
    }

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    setIsOnline(navigator.onLine)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Load initial data
  useEffect(() => {
    loadPreferences()
    loadData()

    // Reload data every minute to update prediction
    const interval = setInterval(() => {
      if (prediction && kicks.length > 0) {
        const newPrediction = predictNextKick(kicks)
        setPrediction(newPrediction)
      }
    }, 60000)

    return () => clearInterval(interval)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Reload preferences when page becomes visible (e.g., navigating back from settings)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        loadPreferences()
      }
    }

    const handleFocus = () => {
      loadPreferences()
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('focus', handleFocus)

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('focus', handleFocus)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    )
  }

  const birthCountdownLabel = (() => {
    if (!plannedBirthDate) return null
    const diff = diffDaysFromToday(plannedBirthDate)
    if (diff > 0) return `👶 ${diff} days till baby`
    if (diff === 0) return '👶 Baby is here'
    return `🍼 ${Math.abs(diff)} days since baby arrived`
  })()

  // Calculate baby fruit size
  const babyFruit = (() => {
    if (!dueDate) return null
    const week = calculatePregnancyWeekFromDueDate(dueDate)
    return getBabyFruitSize(week)
  })()

  return (
    <div className="container max-w-2xl mx-auto px-4 py-8 space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold flex items-baseline gap-2">
          KnockKnock
          {babyFruit && (
            <span className="text-lg text-primary font-semibold">
              Hello {babyFruit.name} baby
            </span>
          )}
        </h1>

        {/* Sync status */}
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {syncing ? (
            <>
              <Loader2 className="w-3 h-3 animate-spin" />
              <span>Syncing…</span>
            </>
          ) : !isOnline ? (
            <>
              <WifiOff className="w-3 h-3 text-orange-500" />
              <span>Offline</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="w-3 h-3 text-green-500" />
              <span>Synced</span>
            </>
          )}
        </div>
      </div>

      {/* Prediction card */}
      {prediction && (
        <PredictionCard
          prediction={prediction}
          todayCount={todayCount}
          birthCountdownLabel={birthCountdownLabel}
        />
      )}

      {/* Huge kick button */}
      <div className="py-8 flex flex-col items-center gap-6">
        <KickButton onKick={handleKick} disabled={syncing} count={todayCount} skinTone={skinTone} />

        {/* Activity state toggle */}
        <Card className="w-full">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="font-medium text-sm">Activity</div>
                <div className="text-xs text-muted-foreground">
                  Context for new kicks (default: Resting)
                </div>
              </div>
              <div className="flex rounded-lg border bg-background p-1">
                {(['resting', 'standard', 'active'] as const).map((s) => (
                  <button
                    key={s}
                    onClick={() => saveActivityState(s)}
                    className={
                      'px-3 py-1 text-xs rounded-md transition-colors ' +
                      (activityState === s
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:text-foreground hover:bg-accent')
                    }
                    aria-pressed={activityState === s}
                  >
                    {s === 'resting' ? 'Resting' : s === 'standard' ? 'Standard' : 'Active'}
                  </button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Count moved to header */}
      </div>

      {/* Recent kicks with delete option */}
      {kicks.length > 0 && (
        <div className="space-y-4">
          <div className="text-center text-sm text-muted-foreground">
            Last kick: {new Date(kicks[0].occurred_at).toLocaleTimeString()}
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Recent Kicks</CardTitle>
              <CardDescription>Tap X to remove if recorded by mistake</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {kicks.slice(0, 10).map((kick) => (
                <div
                  key={kick.id}
                  className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="text-2xl">👶</div>
                    <div>
                      <div className="text-sm font-medium">
                        {new Date(kick.occurred_at).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {new Date(kick.occurred_at).toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDeleteKick(kick.id)}
                    className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                  >
                    <span className="sr-only">Delete kick</span>
                    <span className="text-lg">×</span>
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

    </div>
  )
}

