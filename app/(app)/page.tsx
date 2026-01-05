'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { KickButton } from '@/components/KickButton'
import { PredictionCard } from '@/components/PredictionCard'
import { getOfflineQueue } from '@/lib/offlineQueue'
import { predictNextKick } from '@/lib/prediction'
import { getTodayKicks } from '@/lib/analytics'
import { useToast } from '@/components/ui/use-toast'
import type { Kick, PredictionResult } from '@/lib/types'
import { Loader2, WifiOff, CheckCircle2 } from 'lucide-react'

export default function HomePage() {
  const [kicks, setKicks] = useState<Kick[]>([])
  const [todayCount, setTodayCount] = useState(0)
  const [prediction, setPrediction] = useState<PredictionResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [isOnline, setIsOnline] = useState(true)
  const { toast } = useToast()
  const supabase = createClient()
  const offlineQueue = getOfflineQueue()

  // Fetch kicks and compute prediction
  async function loadData() {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // Fetch last 60 days of kicks for better predictions
      const sixtyDaysAgo = new Date()
      sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 60)

      const { data, error } = await supabase
        .from('kicks')
        .select('*')
        .eq('user_id', user.id)
        .gte('occurred_at', sixtyDaysAgo.toISOString())
        .order('occurred_at', { ascending: false })
        .limit(500)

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
        created_at: occurredAt,
      }

      // Add to offline queue
      console.log('Adding kick to offline queue:', kickId)
      offlineQueue.addKick({
        id: kickId,
        user_id: user.id,
        occurred_at: occurredAt,
        is_manual: false,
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

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="container max-w-2xl mx-auto px-4 py-8 space-y-8">
      {/* Sync status indicator */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Knock Knock</h1>
        <div className="flex items-center gap-2 text-sm">
          {syncing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span className="text-muted-foreground">Syncing...</span>
            </>
          ) : !isOnline ? (
            <>
              <WifiOff className="w-4 h-4 text-orange-500" />
              <span className="text-muted-foreground">Offline</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="w-4 h-4 text-green-500" />
              <span className="text-muted-foreground">Synced</span>
            </>
          )}
        </div>
      </div>

      {/* Prediction card */}
      {prediction && (
        <PredictionCard prediction={prediction} />
      )}

      {/* Huge kick button */}
      <div className="py-8 flex flex-col items-center gap-6">
        <KickButton onKick={handleKick} disabled={syncing} />

        {/* Today's count */}
        <div className="text-center">
          <div className="text-5xl font-bold text-primary">{todayCount}</div>
          <div className="text-sm text-muted-foreground mt-1">kicks today</div>
        </div>
      </div>

      {/* Last kick time */}
      {kicks.length > 0 && (
        <div className="text-center text-sm text-muted-foreground">
          Last kick: {new Date(kicks[0].occurred_at).toLocaleTimeString()}
        </div>
      )}
    </div>
  )
}

