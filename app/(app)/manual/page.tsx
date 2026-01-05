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

    // Create timestamp
    const timestamp = new Date(`${date}T${time}`)

    // Check if future
    if (timestamp > new Date()) {
      toast({
        title: 'Invalid date',
        description: 'Cannot add kicks in the future',
        variant: 'destructive',
      })
      return
    }

    // Check for duplicates in pending list
    const isDuplicate = pendingKicks.some(
      kick => Math.abs(kick.timestamp.getTime() - timestamp.getTime()) < 60000 // Within 1 minute
    )

    if (isDuplicate) {
      toast({
        title: 'Duplicate kick',
        description: 'A kick at this time is already in the list',
        variant: 'destructive',
      })
      return
    }

    const newKick: PendingKick = {
      id: crypto.randomUUID(),
      date,
      time,
      timestamp,
    }

    setPendingKicks(prev => [...prev, newKick].sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime()))

    toast({
      title: 'Added to batch',
      description: `${pendingKicks.length + 1} kicks ready to submit`,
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

          <Button
            onClick={addToBatch}
            className="w-full"
            variant="outline"
          >
            <Plus className="w-4 h-4 mr-2" />
            Add to Batch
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

