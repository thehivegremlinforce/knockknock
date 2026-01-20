'use client'

type ActivityPeriod = {
    label: string
    count: number
    percentage: number
    color: string
}

interface ActivityPieChartProps {
    kicks: Array<{ occurred_at: string }>
}

export function ActivityPieChart({ kicks }: ActivityPieChartProps) {
    if (kicks.length === 0) {
        return null
    }

    // Categorize kicks by time of day
    const periods = kicks.reduce(
        (acc, kick) => {
            const hour = new Date(kick.occurred_at).getHours()

            if (hour >= 5 && hour < 12) {
                acc.morning++
            } else if (hour >= 12 && hour < 17) {
                acc.afternoon++
            } else if (hour >= 17 && hour < 21) {
                acc.evening++
            } else {
                acc.night++
            }

            return acc
        },
        { morning: 0, afternoon: 0, evening: 0, night: 0 }
    )

    const total = kicks.length

    const data: ActivityPeriod[] = [
        {
            label: 'Morning',
            count: periods.morning,
            percentage: (periods.morning / total) * 100,
            color: 'bg-purple-500',
        },
        {
            label: 'Afternoon',
            count: periods.afternoon,
            percentage: (periods.afternoon / total) * 100,
            color: 'bg-blue-500',
        },
        {
            label: 'Evening',
            count: periods.evening,
            percentage: (periods.evening / total) * 100,
            color: 'bg-pink-500',
        },
        {
            label: 'Night',
            count: periods.night,
            percentage: (periods.night / total) * 100,
            color: 'bg-indigo-500',
        },
    ].filter(d => d.count > 0)

    return (
        <div className="space-y-4">
            <h4 className="font-medium text-sm">Activity Distribution</h4>

            {/* Simple bar chart instead of pie for clarity on mobile */}
            <div className="space-y-2">
                {data.map((period) => (
                    <div key={period.label} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                            <div className="flex items-center gap-2">
                                <div className={`w-3 h-3 rounded-full ${period.color}`} />
                                <span className="text-muted-foreground">{period.label}</span>
                            </div>
                            <span className="font-medium">
                                {period.count} ({Math.round(period.percentage)}%)
                            </span>
                        </div>
                        <div className="h-2 bg-muted rounded-full overflow-hidden">
                            <div
                                className={`h-full ${period.color} transition-all`}
                                style={{ width: `${period.percentage}%` }}
                            />
                        </div>
                    </div>
                ))}
            </div>
        </div>
    )
}
