'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { Kick } from '@/lib/types'
import { subDays } from '@/lib/date'

interface ActivityHeatmapProps {
    kicks: Kick[]
    days?: number
    timeZone?: string
}

export function ActivityHeatmap({ kicks, days = 7, timeZone }: ActivityHeatmapProps) {
    const now = new Date()
    const startDate = subDays(now, days)

    // Build heatmap data: days × hours grid
    const heatmapData: number[][] = []
    const dayLabels: string[] = []

    for (let dayOffset = days - 1; dayOffset >= 0; dayOffset--) {
        const dayDate = subDays(now, dayOffset)
        const dayStart = new Date(dayDate)
        dayStart.setHours(0, 0, 0, 0)
        const dayEnd = new Date(dayDate)
        dayEnd.setHours(23, 59, 59, 999)

        // Day label
        const dayLabel = dayDate.toLocaleDateString('en-US', { weekday: 'short' })
        dayLabels.push(dayLabel)

        // Count kicks for each hour
        const hourCounts: number[] = new Array(24).fill(0)

        kicks.forEach(kick => {
            const kickDate = new Date(kick.occurred_at)
            if (kickDate >= dayStart && kickDate <= dayEnd) {
                const hour = kickDate.getHours()
                hourCounts[hour]++
            }
        })

        heatmapData.push(hourCounts)
    }

    // Find max for color scaling
    const maxCount = Math.max(...heatmapData.flat(), 1)

    // Hour labels (show every 6 hours)
    const hourLabels = ['12a', '6a', '12p', '6p']

    return (
        <Card>
            <CardHeader>
                <CardTitle className="text-lg">Activity Heatmap</CardTitle>
                <CardDescription>When baby kicks most (last {days} days)</CardDescription>
            </CardHeader>
            <CardContent>
                {/* Horizontal scroll container for mobile */}
                <div className="overflow-x-auto -mx-4 px-4">
                    <div className="min-w-[800px] space-y-2">
                        {/* Hour labels */}
                        <div className="flex items-center">
                            <div className="w-12 flex-shrink-0" /> {/* Spacer for day labels */}
                            <div className="flex-1 grid grid-cols-4 text-xs text-muted-foreground text-center">
                                {hourLabels.map((label, i) => (
                                    <div key={i}>{label}</div>
                                ))}
                            </div>
                        </div>

                        {/* Heatmap rows */}
                        {heatmapData.map((dayHours, dayIndex) => (
                            <div key={dayIndex} className="flex items-center gap-2">
                                {/* Day label */}
                                <div className="w-10 flex-shrink-0 text-xs text-muted-foreground text-right">
                                    {dayLabels[dayIndex]}
                                </div>

                                {/* Hour cells */}
                                <div className="flex-1 grid grid-cols-24 gap-0.5">
                                    {dayHours.map((count, hourIndex) => {
                                        const intensity = maxCount > 0 ? count / maxCount : 0
                                        const bgColor = count === 0
                                            ? 'bg-muted/30'
                                            : intensity < 0.25
                                                ? 'bg-primary/20'
                                                : intensity < 0.5
                                                    ? 'bg-primary/40'
                                                    : intensity < 0.75
                                                        ? 'bg-primary/60'
                                                        : 'bg-primary'

                                        return (
                                            <div
                                                key={hourIndex}
                                                className={`aspect-square rounded-sm ${bgColor} transition-colors hover:ring-2 hover:ring-primary/50`}
                                                title={`${dayLabels[dayIndex]} ${hourIndex}:00 - ${count} kick${count !== 1 ? 's' : ''}`}
                                            />
                                        )
                                    })}
                                </div>
                            </div>
                        ))}

                        {/* Legend */}
                        <div className="flex items-center justify-end gap-2 mt-4 text-xs text-muted-foreground">
                            <span>Less</span>
                            <div className="flex gap-0.5">
                                <div className="w-3 h-3 rounded-sm bg-muted/30" />
                                <div className="w-3 h-3 rounded-sm bg-primary/20" />
                                <div className="w-3 h-3 rounded-sm bg-primary/40" />
                                <div className="w-3 h-3 rounded-sm bg-primary/60" />
                                <div className="w-3 h-3 rounded-sm bg-primary" />
                            </div>
                            <span>More</span>
                        </div>
                    </div>
                </div>

                {/* Mobile hint */}
                <p className="text-xs text-muted-foreground text-center mt-2 md:hidden">
                    ← Swipe to see all hours →
                </p>
            </CardContent>
        </Card>
    )
}
