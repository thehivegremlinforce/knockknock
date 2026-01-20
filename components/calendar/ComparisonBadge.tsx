'use client'

import { TrendingUp, TrendingDown, Minus } from 'lucide-react'

interface ComparisonBadgeProps {
    current: number
    previous: number
    label?: string
}

export function ComparisonBadge({ current, previous, label = 'vs Last Month' }: ComparisonBadgeProps) {
    if (previous === 0) {
        return null
    }

    const diff = current - previous
    const percentChange = Math.round((diff / previous) * 100)

    const isPositive = percentChange > 0
    const isNeutral = percentChange === 0

    const Icon = isNeutral ? Minus : isPositive ? TrendingUp : TrendingDown
    const colorClass = isNeutral
        ? 'bg-muted/50 text-muted-foreground'
        : isPositive
            ? 'bg-green-500/10 text-green-500 border-green-500/20'
            : 'bg-orange-500/10 text-orange-500 border-orange-500/20'

    return (
        <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-full border ${colorClass}`}>
            <Icon className="w-4 h-4" />
            <span className="text-sm font-medium">
                {label}: {isPositive && '+'}{percentChange}%
            </span>
        </div>
    )
}
