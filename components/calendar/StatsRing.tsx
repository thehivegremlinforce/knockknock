'use client'

interface StatsRingProps {
    value: number
    maxValue: number
    label: string
    color: 'purple' | 'blue' | 'green'
    size?: number
}

export function StatsRing({ value, maxValue, label, color, size = 120 }: StatsRingProps) {
    const percentage = Math.min(100, (value / maxValue) * 100)
    const strokeWidth = 10
    const radius = (size - strokeWidth) / 2
    const circumference = 2 * Math.PI * radius
    const strokeDashoffset = circumference - (percentage / 100) * circumference

    const colorClasses = {
        purple: {
            stroke: 'stroke-purple-500',
            text: 'text-purple-500',
            glow: 'drop-shadow-[0_0_8px_rgba(168,85,247,0.5)]',
        },
        blue: {
            stroke: 'stroke-blue-500',
            text: 'text-blue-500',
            glow: 'drop-shadow-[0_0_8px_rgba(59,130,246,0.5)]',
        },
        green: {
            stroke: 'stroke-green-500',
            text: 'text-green-500',
            glow: 'drop-shadow-[0_0_8px_rgba(34,197,94,0.5)]',
        },
    }

    const colors = colorClasses[color]

    return (
        <div className="flex flex-col items-center gap-2">
            <div className="relative" style={{ width: size, height: size }}>
                <svg width={size} height={size} className="transform -rotate-90">
                    {/* Background circle */}
                    <circle
                        cx={size / 2}
                        cy={size / 2}
                        r={radius}
                        fill="none"
                        stroke="hsl(var(--muted))"
                        strokeWidth={strokeWidth}
                    />
                    {/* Progress circle */}
                    <circle
                        cx={size / 2}
                        cy={size / 2}
                        r={radius}
                        fill="none"
                        className={`${colors.stroke} ${colors.glow} transition-all duration-1000 ease-out`}
                        strokeWidth={strokeWidth}
                        strokeDasharray={circumference}
                        strokeDashoffset={strokeDashoffset}
                        strokeLinecap="round"
                    />
                </svg>

                {/* Center text */}
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <div className={`text-2xl font-bold ${colors.text}`}>
                        {Math.round(value * 10) / 10}
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                        {Math.round(percentage)}%
                    </div>
                </div>
            </div>

            <div className="text-sm text-center text-muted-foreground">
                {label}
            </div>
        </div>
    )
}
