'use client'

import { Card, CardContent } from '@/components/ui/card'
import { Flame } from 'lucide-react'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

export function StreakCounter() {
    const [streak, setStreak] = useState<number>(0)
    const [loading, setLoading] = useState(true)
    const supabase = createClient()

    useEffect(() => {
        async function calculateStreak() {
            try {
                const { data: { user } } = await supabase.auth.getUser()
                if (!user) return

                // Fetch ALL kicks ever (no date limit) to calculate true streak
                const { data: kicks, error } = await supabase
                    .from('kicks')
                    .select('occurred_at')
                    .eq('user_id', user.id)
                    .order('occurred_at', { ascending: false })
                    .limit(10000) // Very high limit to get all data

                if (error || !kicks || kicks.length === 0) {
                    setStreak(0)
                    return
                }

                const today = new Date()
                today.setHours(0, 0, 0, 0)

                // Get unique days with kicks
                const daysWithKicks = new Set<string>()
                kicks.forEach(kick => {
                    const kickDate = new Date(kick.occurred_at)
                    kickDate.setHours(0, 0, 0, 0)
                    daysWithKicks.add(kickDate.toISOString().split('T')[0])
                })

                let streakCount = 0
                let currentDate = new Date(today)

                // Count backwards from today
                while (streakCount < 1000) { // Safety limit
                    const dateKey = currentDate.toISOString().split('T')[0]
                    if (daysWithKicks.has(dateKey)) {
                        streakCount++
                        currentDate.setDate(currentDate.getDate() - 1)
                    } else {
                        break
                    }
                }

                setStreak(streakCount)
            } finally {
                setLoading(false)
            }
        }

        calculateStreak()
    }, [supabase])

    if (loading || streak === 0) {
        return null
    }

    return (
        <Card className="bg-gradient-to-r from-orange-500/10 to-red-500/10 border-orange-500/20">
            <CardContent className="py-4">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="p-2 rounded-full bg-orange-500/20">
                            <Flame className="w-5 h-5 text-orange-500" />
                        </div>
                        <div>
                            <p className="text-2xl font-bold">{streak} {streak === 1 ? 'day' : 'days'}</p>
                            <p className="text-sm text-muted-foreground">Tracking streak</p>
                        </div>
                    </div>
                    {streak >= 7 && (
                        <div className="text-right">
                            <p className="text-lg">🎉</p>
                            <p className="text-xs text-muted-foreground">Keep it up!</p>
                        </div>
                    )}
                </div>
            </CardContent>
        </Card>
    )
}
