'use client'

import { Card, CardContent } from '@/components/ui/card'
import { Flame } from 'lucide-react'
import type { Kick } from '@/lib/types'

interface StreakCounterProps {
    kicks: Kick[]
}

export function StreakCounter({ kicks }: StreakCounterProps) {
    // Calculate consecutive days with at least one kick
    const calculateStreak = () => {
        if (kicks.length === 0) return 0

        const today = new Date()
        today.setHours(0, 0, 0, 0)

        // Get unique days with kicks
        const daysWithKicks = new Set<string>()
        kicks.forEach(kick => {
            const kickDate = new Date(kick.occurred_at)
            kickDate.setHours(0, 0, 0, 0)
            daysWithKicks.add(kickDate.toISOString().split('T')[0])
        })

        let streak = 0
        let currentDate = new Date(today)

        // Count backwards from today
        while (true) {
            const dateKey = currentDate.toISOString().split('T')[0]
            if (daysWithKicks.has(dateKey)) {
                streak++
                currentDate.setDate(currentDate.getDate() - 1)
            } else {
                break
            }
        }

        return streak
    }

    const streak = calculateStreak()

    if (streak === 0) {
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
