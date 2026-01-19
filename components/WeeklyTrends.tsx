'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { TrendingUp } from 'lucide-react'
import type { Kick } from '@/lib/types'
import { getWeekKicks } from '@/lib/analytics'
import { subDays } from '@/lib/date'

interface WeeklyTrendsProps {
    kicks: Kick[]
}

export function WeeklyTrends({ kicks }: WeeklyTrendsProps) {
    const now = new Date()

    // Current week (last 7 days)
    const currentWeekStart = subDays(now, 7)
    const currentWeekKicks = kicks.filter(k => {
        const kickDate = new Date(k.occurred_at)
        return kickDate >= currentWeekStart
    })

    // Previous week (8-14 days ago)
    const previousWeekStart = subDays(now, 14)
    const previousWeekEnd = currentWeekStart
    const previousWeekKicks = kicks.filter(k => {
        const kickDate = new Date(k.occurred_at)
        return kickDate >= previousWeekStart && kickDate < previousWeekEnd
    })

    const currentCount = currentWeekKicks.length
    const previousCount = previousWeekKicks.length

    const percentChange = previousCount > 0
        ? Math.round(((currentCount - previousCount) / previousCount) * 100)
        : 0

    const isIncrease = percentChange > 0
    const isSignificantChange = Math.abs(percentChange) >= 5

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                    <TrendingUp className="w-5 h-5" />
                    Weekly Trends
                </CardTitle>
                <CardDescription>Last 7 days vs previous 7</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="grid grid-cols-2 gap-4">
                    {/* Current week */}
                    <div>
                        <p className="text-xs text-muted-foreground mb-1">This Week</p>
                        <div className="flex items-baseline gap-2">
                            <p className="text-3xl font-bold text-primary">{currentCount}</p>
                            {isSignificantChange && (
                                <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${isIncrease
                                    ? 'bg-green-500/10 text-green-500'
                                    : 'bg-orange-500/10 text-orange-500'
                                    }`}>
                                    {isIncrease ? '+' : ''}{percentChange}%
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">kicks</p>
                    </div>

                    {/* Previous week */}
                    <div>
                        <p className="text-xs text-muted-foreground mb-1">Last Week</p>
                        <p className="text-3xl font-bold text-muted-foreground">{previousCount}</p>
                        <p className="text-xs text-muted-foreground mt-1">kicks</p>
                    </div>
                </div>

                {/* Trend indicator */}
                {isSignificantChange && (
                    <p className="text-xs text-muted-foreground mt-4">
                        {isIncrease
                            ? '📈 Activity is trending up compared to last week'
                            : '📉 Activity is trending down compared to last week'
                        }
                    </p>
                )}
            </CardContent>
        </Card>
    )
}
