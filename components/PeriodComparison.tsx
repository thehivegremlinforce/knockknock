'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useState } from 'react'
import type { Kick } from '@/lib/types'
import { subDays } from '@/lib/date'

interface PeriodComparisonProps {
    kicks: Kick[]
}

type Period = 7 | 14 | 30

export function PeriodComparison({ kicks }: PeriodComparisonProps) {
    const [selectedPeriod, setSelectedPeriod] = useState<Period>(14)

    const now = new Date()

    // Current period
    const currentPeriodStart = subDays(now, selectedPeriod)
    const currentKicks = kicks.filter(k => {
        const kickDate = new Date(k.occurred_at)
        return kickDate >= currentPeriodStart
    })

    // Previous period (same length, immediately before current)
    const previousPeriodStart = subDays(now, selectedPeriod * 2)
    const previousPeriodEnd = currentPeriodStart
    const previousKicks = kicks.filter(k => {
        const kickDate = new Date(k.occurred_at)
        return kickDate >= previousPeriodStart && kickDate < previousPeriodEnd
    })

    const currentCount = currentKicks.length
    const previousCount = previousKicks.length

    const currentAvg = (currentCount / selectedPeriod).toFixed(1)
    const previousAvg = (previousCount / selectedPeriod).toFixed(1)

    const percentChange = previousCount > 0
        ? Math.round(((currentCount - previousCount) / previousCount) * 100)
        : 0

    const isIncrease = percentChange > 0

    return (
        <Card>
            <CardHeader>
                <CardTitle className="text-lg">Period Comparison</CardTitle>
                <CardDescription>Compare activity across different timeframes</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                {/* Period selector */}
                <div className="flex gap-2 bg-muted p-1 rounded-lg">
                    {([7, 14, 30] as Period[]).map(period => (
                        <button
                            key={period}
                            onClick={() => setSelectedPeriod(period)}
                            className={`flex-1 px-4 py-2 text-sm font-medium rounded-md transition-colors ${selectedPeriod === period
                                ? 'bg-primary text-primary-foreground'
                                : 'text-muted-foreground hover:text-foreground'
                                }`}
                        >
                            {period} Days
                        </button>
                    ))}
                </div>

                {/* Comparison */}
                <div className="grid grid-cols-2 gap-4">
                    {/* Current period */}
                    <div className="space-y-1">
                        <p className="text-xs font-medium text-muted-foreground">Current Period</p>
                        <p className="text-4xl font-bold text-primary">{currentCount}</p>
                        <p className="text-sm text-muted-foreground">avg {currentAvg}/day</p>
                    </div>

                    {/* Divider with change indicator */}
                    <div className="space-y-1">
                        <p className="text-xs font-medium text-muted-foreground">Previous Period</p>
                        <p className="text-4xl font-bold text-muted-foreground">{previousCount}</p>
                        <p className="text-sm text-muted-foreground">avg {previousAvg}/day</p>
                    </div>
                </div>

                {/* Change indicator */}
                {Math.abs(percentChange) > 0 && (
                    <div className="flex items-center justify-center pt-2">
                        <span className={`text-sm font-medium px-3 py-1 rounded-full ${isIncrease
                            ? 'bg-green-500/10 text-green-500'
                            : 'bg-orange-500/10 text-orange-500'
                            }`}>
                            {isIncrease ? '↑' : '↓'} {Math.abs(percentChange)}% {isIncrease ? 'increase' : 'decrease'}
                        </span>
                    </div>
                )}
            </CardContent>
        </Card>
    )
}
