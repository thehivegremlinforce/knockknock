'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useToast } from '@/components/ui/use-toast'
import { Plus, X, Save } from 'lucide-react'
import { format, parseISO } from '@/lib/date'

interface PendingKick {
  id: string
  date: string // YYYY-MM-DD
  time: string // HH:MM
  timestamp: Date
}

export default function ManualEntryPage() {
  const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'))
  const [time, setTime] = useState(format(new Date(), 'HH:mm'))
  const [count, setCount] = useState('1')
  const [pendingKicks, setPendingKicks] = useState<PendingKick[]>([])
  const [submitting, setSubmitting] = useState(false)
  const { toast } = useToast()
  const supabase = createClient()

  function addToBatch() {
    // Validate date and time
    if (!date || !time) {
      toast({
        title: 'Invalid input',
        description: 'Please select both date and time',
        variant: 'destructive',
      })
      return
    }

    // Validate count
    const kickCount = parseInt(count)
    if (isNaN(kickCount) || kickCount < 1 || kickCount > 50) {
      toast({
        title: 'Invalid count',
        description: 'Please enter a number between 1 and 50',
        variant: 'destructive',
      })
      return
    }

    // Create timestamp
    const baseTimestamp = new Date(`${date}T${time}`)

    // Check if future
    if (baseTimestamp > new Date()) {
      toast({
        title: 'Invalid date',
        description: 'Cannot add kicks in the future',
        variant: 'destructive',
      })
      return
    }

    // Create multiple kicks with slight time variations (1 second apart)
    const newKicks: PendingKick[] = []
    for (let i = 0; i < kickCount; i++) {
      const timestamp = new Date(baseTimestamp.getTime() + (i * 1000)) // Add i seconds
      
      // Check for duplicates in pending list
      const isDuplicate = pendingKicks.some(
        kick => Math.abs(kick.timestamp.getTime() - timestamp.getTime()) < 1000 // Within 1 second
      )

      if (!isDuplicate) {
        newKicks.push({
          id: crypto.randomUUID(),
          date: format(timestamp, 'yyyy-MM-dd'),
          time: format(timestamp, 'HH:mm:ss'),
          timestamp,
        })
      }
    }

    if (newKicks.length === 0) {
      toast({
        title: 'Duplicate kicks',
        description: 'These kicks are already in the batch',
        variant: 'destructive',
      })
      return
    }

    setPendingKicks(prev => [...prev, ...newKicks].sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime()))

    toast({
      title: 'Added to batch',
      description: `${newKicks.length} kick${newKicks.length > 1 ? 's' : ''} added. Total: ${pendingKicks.length + newKicks.length}`,
    })
  }

  function removeFromBatch(id: string) {
    setPendingKicks(prev => prev.filter(kick => kick.id !== id))
  }

  function clearBatch() {
    setPendingKicks([])
    toast({
      title: 'Batch cleared',
      description: 'All pending kicks removed',
    })
  }

  async function submitBatch() {
    if (pendingKicks.length === 0) {
      toast({
        title: 'No kicks to submit',
        description: 'Add some kicks to the batch first',
        variant: 'destructive',
      })
      return
    }

    setSubmitting(true)

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        toast({
          title: 'Not authenticated',
          description: 'Please sign in to submit kicks',
          variant: 'destructive',
        })
        return
      }

      // Prepare kicks for batch insert
      const kicksToInsert = pendingKicks.map(kick => ({
        id: kick.id,
        user_id: user.id,
        occurred_at: kick.timestamp.toISOString(),
        is_manual: true,
        activity_state: 'resting',
      }))

      // Batch insert
      const { error } = await supabase
        .from('kicks')
        .insert(kicksToInsert)

      if (error) {
        console.error('Insert error:', error)
        toast({
          title: 'Failed to submit kicks',
          description: error.message,
          variant: 'destructive',
        })
      } else {
        toast({
          title: 'Success!',
          description: `${pendingKicks.length} kicks added to your history`,
        })
        setPendingKicks([])
        setDate(format(new Date(), 'yyyy-MM-dd'))
        setTime(format(new Date(), 'HH:mm'))
        setCount('1')
      }
    } catch (error) {
      console.error('Submit error:', error)
      toast({
        title: 'Error',
        description: 'An unexpected error occurred',
        variant: 'destructive',
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="container max-w-2xl mx-auto px-4 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Add Manual Kicks</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Backfill kicks you may have missed recording
        </p>
      </div>

      {/* Input form */}
      <Card>
        <CardHeader>
          <CardTitle>Add Kick</CardTitle>
          <CardDescription>
            Select the date and time when the kick occurred
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="date">Date</Label>
              <Input
                id="date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                max={format(new Date(), 'yyyy-MM-dd')}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="time">Time</Label>
              <Input
                id="time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="count">Number of Kicks</Label>
            <Input
              id="count"
              type="number"
              min="1"
              max="50"
              value={count}
              onChange={(e) => setCount(e.target.value)}
              placeholder="Enter number of kicks"
            />
            <p className="text-xs text-muted-foreground">
              Enter how many kicks you felt at this time (1-50)
            </p>
          </div>

          <Button
            onClick={addToBatch}
            className="w-full"
            variant="outline"
          >
            <Plus className="w-4 h-4 mr-2" />
            Add {count && parseInt(count) > 1 ? `${count} Kicks` : 'to Batch'}
          </Button>
        </CardContent>
      </Card>

      {/* Batch list */}
      {pendingKicks.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Batch List ({pendingKicks.length})</CardTitle>
                <CardDescription>
                  Review kicks before submitting
                </CardDescription>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={clearBatch}
                disabled={submitting}
              >
                Clear All
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="max-h-64 overflow-y-auto space-y-2">
              {pendingKicks.map((kick) => (
                <div
                  key={kick.id}
                  className="flex items-center justify-between p-3 rounded-lg border bg-card"
                >
                  <div>
                    <div className="font-medium">
                      {format(kick.timestamp, 'MMM d, yyyy')}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {format(kick.timestamp, 'h:mm a')}
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => removeFromBatch(kick.id)}
                    disabled={submitting}
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              ))}
            </div>

            <Button
              onClick={submitBatch}
              className="w-full"
              size="lg"
              disabled={submitting}
            >
              <Save className="w-4 h-4 mr-2" />
              {submitting ? 'Submitting...' : `Submit ${pendingKicks.length} Kicks`}
            </Button>
          </CardContent>
        </Card>
      )}

      {pendingKicks.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <p>No kicks in batch yet</p>
            <p className="text-sm mt-1">Add kicks using the form above</p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

