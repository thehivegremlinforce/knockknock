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

    // 6 time blocks (4 hours each): 12-4am, 4-8am, 8am-12pm, 12-4pm, 4-8pm, 8pm-12am
    const timeBlocks = [
        { label: '12-4am', startHour: 0, endHour: 4 },
        { label: '4-8am', startHour: 4, endHour: 8 },
        { label: '8am-12pm', startHour: 8, endHour: 12 },
        { label: '12-4pm', startHour: 12, endHour: 16 },
        { label: '4-8pm', startHour: 16, endHour: 20 },
        { label: '8pm-12am', startHour: 20, endHour: 24 },
    ]

    // Build heatmap data: days × 6 time blocks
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

        // Count kicks for each time block
        const blockCounts: number[] = new Array(6).fill(0)

        kicks.forEach(kick => {
            const kickDate = new Date(kick.occurred_at)
            if (kickDate >= dayStart && kickDate <= dayEnd) {
                const hour = kickDate.getHours()
                // Find which block this hour belongs to
                const blockIndex = Math.floor(hour / 4)
                if (blockIndex >= 0 && blockIndex < 6) {
                    blockCounts[blockIndex]++
                }
            }
        })

        heatmapData.push(blockCounts)
    }

    // Find max for color scaling
    const maxCount = Math.max(...heatmapData.flat(), 1)

    return (
        <Card>
            <CardHeader>
                <CardTitle className="text-lg">Activity Heatmap</CardTitle>
                <CardDescription>When baby kicks most (last {days} days)</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
                {/* Time block labels */}
                <div className="grid grid-cols-7 gap-1 text-xs text-muted-foreground">
                    <div></div> {/* Empty cell for day labels */}
                    {timeBlocks.map((block, i) => (
                        <div key={i} className="text-center text-[10px] leading-tight">
                            {block.label}
                        </div>
                    ))}
                </div>

                {/* Heatmap rows */}
                {heatmapData.map((dayBlocks, dayIndex) => (
                    <div key={dayIndex} className="grid grid-cols-7 gap-1">
                        {/* Day label */}
                        <div className="text-xs text-muted-foreground text-right pr-2 flex items-center justify-end">
                            {dayLabels[dayIndex]}
                        </div>

                        {/* Time block cells */}
                        {dayBlocks.map((count, blockIndex) => {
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
                                    key={blockIndex}
                                    className={`aspect-square rounded-md ${bgColor} transition-colors flex items-center justify-center`}
                                    title={`${dayLabels[dayIndex]} ${timeBlocks[blockIndex].label}: ${count} kick${count !== 1 ? 's' : ''}`}
                                >
                                    {count > 0 && (
                                        <span className="text-[10px] font-medium text-primary-foreground opacity-80">
                                            {count}
                                        </span>
                                    )}
                                </div>
                            )
                        })}
                    </div>
                ))}

                {/* Legend */}
                <div className="flex items-center justify-between pt-2 border-t">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span>Less</span>
                        <div className="flex gap-1">
                            <div className="w-4 h-4 rounded-sm bg-muted/30" />
                            <div className="w-4 h-4 rounded-sm bg-primary/20" />
                            <div className="w-4 h-4 rounded-sm bg-primary/40" />
                            <div className="w-4 h-4 rounded-sm bg-primary/60" />
                            <div className="w-4 h-4 rounded-sm bg-primary" />
                        </div>
                        <span>More</span>
                    </div>
                    <div className="text-xs text-muted-foreground">
                        4-hour blocks
                    </div>
                </div>
            </CardContent>
        </Card>
    )
}
