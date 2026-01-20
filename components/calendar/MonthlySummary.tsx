'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Sparkles, Flame } from 'lucide-react'
import { getDayKey } from '@/lib/date'

interface MonthlySummaryProps {
    kicks: Array<{ occurred_at: string }>
    month: Date
}

export function MonthlySummary({ kicks, month }: MonthlySummaryProps) {
    if (kicks.length === 0) {
        return null
    }

    // Calculate total kicks
    const totalKicks = kicks.length

    // Calculate active days
    const daysWithKicks = new Set<string>()
    kicks.forEach(kick => {
        daysWithKicks.add(getDayKey(kick.occurred_at))
    })
    const activeDays = daysWithKicks.size

    // Calculate days in month
    const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()

    // Calculate streak (consecutive days with kicks)
    const sortedDays = Array.from(daysWithKicks).sort().reverse()
    let streak = 0
    const today = getDayKey(new Date())

    for (let i = 0; i < sortedDays.length; i++) {
        const expectedDay = new Date()
        expectedDay.setDate(expectedDay.getDate() - i)
        const expectedKey = getDayKey(expectedDay)

        if (sortedDays[i] === expectedKey) {
            streak++
        } else {
            break
        }
    }

    // Daily trend data (last 30 days or month, whichever is less)
    const dailyCounts = new Map<string, number>()
    kicks.forEach(kick => {
        const key = getDayKey(kick.occurred_at)
        dailyCounts.set(key, (dailyCounts.get(key) || 0) + 1)
    })

    const trendDays = Math.min(30, daysInMonth)
    const trendData: number[] = []
    for (let i = trendDays - 1; i >= 0; i--) {
        const day = new Date(month.getFullYear(), month.getMonth(), month.getDate() - i)
        const key = getDayKey(day)
        trendData.push(dailyCounts.get(key) || 0)
    }

    // Determine achievement
    const getAchievement = () => {
        if (activeDays >= Math.floor(daysInMonth * 0.9)) return { emoji: '🎉', text: 'Most consistent month!' }
        if (streak >= 15) return { emoji: '🔥', text: `${streak}-day streak!` }
        if (totalKicks >= 500) return { emoji: '⭐', text: '500+ kicks this month!' }
        if (activeDays >= Math.floor(daysInMonth * 0.75)) return { emoji: '💪', text: 'Great consistency!' }
        return null
    }

    const achievement = getAchievement()

    // Simple sparkline SVG
    const maxValue = Math.max(...trendData, 1)
    const sparklineHeight = 60
    const sparklineWidth = 280
    const points = trendData.map((value, index) => {
        const x = (index / (trendData.length - 1)) * sparklineWidth
        const y = sparklineHeight - (value / maxValue) * sparklineHeight
        return `${x},${y}`
    }).join(' ')

    return (
        <Card className="bg-gradient-to-br from-primary/5 to-background border-primary/10">
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-primary" />
                    {month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })} Summary
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
                {/* Stats Grid */}
                <div className="grid grid-cols-3 gap-4">
                    <div className="text-center">
                        <div className="text-2xl font-bold text-primary">{totalKicks}</div>
                        <div className="text-xs text-muted-foreground mt-1">Total Kicks</div>
                    </div>
                    <div className="text-center">
                        <div className="text-2xl font-bold">{activeDays}/{daysInMonth}</div>
                        <div className="text-xs text-muted-foreground mt-1">Active Days</div>
                    </div>
                    <div className="text-center flex flex-col items-center">
                        <div className="flex items-center gap-1">
                            <Flame className="w-4 h-4 text-orange-500" />
                            <div className="text-2xl font-bold">{streak}</div>
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">Day Streak</div>
                    </div>
                </div>

                {/* Progress bar for active days */}
                <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>Monthly Progress</span>
                        <span>{Math.round((activeDays / daysInMonth) * 100)}%</span>
                    </div>
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                        <div
                            className="h-full bg-gradient-to-r from-primary to-purple-500 transition-all"
                            style={{ width: `${(activeDays / daysInMonth) * 100}%` }}
                        />
                    </div>
                </div>

                {/* Trend sparkline */}
                {trendData.length > 1 && (
                    <div>
                        <div className="text-xs text-muted-foreground mb-2">Daily Trend</div>
                        <svg
                            width="100%"
                            height={sparklineHeight}
                            viewBox={`0 0 ${sparklineWidth} ${sparklineHeight}`}
                            className="rounded-lg"
                        >
                            {/* Area under curve */}
                            <defs>
                                <linearGradient id="sparklineGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                                    <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0.3" />
                                    <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0.05" />
                                </linearGradient>
                            </defs>
                            <polygon
                                points={`0,${sparklineHeight} ${points} ${sparklineWidth},${sparklineHeight}`}
                                fill="url(#sparklineGradient)"
                            />
                            {/* Line */}
                            <polyline
                                points={points}
                                fill="none"
                                stroke="hsl(var(--primary))"
                                strokeWidth="2"
                                strokeLinejoin="round"
                                strokeLinecap="round"
                            />
                        </svg>
                    </div>
                )}

                {/* Achievement badge */}
                {achievement && (
                    <div className="bg-gradient-to-r from-primary/10 to-purple-500/10 border border-primary/20 rounded-lg p-3">
                        <div className="flex items-center gap-2 justify-center">
                            <span className="text-2xl">{achievement.emoji}</span>
                            <span className="font-medium text-sm">{achievement.text}</span>
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    )
}
