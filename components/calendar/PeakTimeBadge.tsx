'use client'

import { Clock } from 'lucide-react'

interface PeakTimeBadgeProps {
    kicks: Array<{ occurred_at: string }>
}

export function PeakTimeBadge({ kicks }: PeakTimeBadgeProps) {
    if (kicks.length === 0) {
        return null
    }

    // Group kicks by hour to find peak
    const hourCounts = kicks.reduce((acc, kick) => {
        const hour = new Date(kick.occurred_at).getHours()
        acc[hour] = (acc[hour] || 0) + 1
        return acc
    }, {} as Record<number, number>)

    // Find peak hour
    let peakHour = 0
    let maxCount = 0

    Object.entries(hourCounts).forEach(([hour, count]) => {
        if (count > maxCount) {
            maxCount = count
            peakHour = parseInt(hour)
        }
    })

    // Format peak time range (e.g., "2:00-3:00 PM")
    const formatHour = (hour: number) => {
        const period = hour >= 12 ? 'PM' : 'AM'
        const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour
        return `${displayHour}:00 ${period}`
    }

    const nextHour = (peakHour + 1) % 24
    const timeRange = `${formatHour(peakHour)} - ${formatHour(nextHour)}`

    return (
        <div className="bg-gradient-to-r from-primary/10 to-primary/5 border border-primary/20 rounded-lg p-4">
            <div className="flex items-center gap-3">
                <div className="p-2 rounded-full bg-primary/20">
                    <Clock className="w-5 h-5 text-primary" />
                </div>
                <div>
                    <div className="text-xs text-muted-foreground">Peak Time</div>
                    <div className="font-semibold text-primary">{timeRange}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                        Most active with {maxCount} {maxCount === 1 ? 'kick' : 'kicks'}
                    </div>
                </div>
            </div>
        </div>
    )
}
