'use client'

import { CheckCircle2, AlertTriangle, HelpCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

type ConfidenceLevel = 'high' | 'medium' | 'low' | 'insufficient-data'

interface ConfidenceBadgeProps {
    confidence: ConfidenceLevel
    className?: string
}

export function ConfidenceBadge({ confidence, className }: ConfidenceBadgeProps) {
    const config = {
        high: {
            label: 'High confidence',
            icon: CheckCircle2,
            className: 'bg-green-500/10 text-green-500 border-green-500/20',
        },
        medium: {
            label: 'Medium confidence',
            icon: AlertTriangle,
            className: 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20',
        },
        low: {
            label: 'Low confidence',
            icon: HelpCircle,
            className: 'bg-muted text-muted-foreground border-border',
        },
        'insufficient-data': {
            label: 'Need more data',
            icon: HelpCircle,
            className: 'bg-muted text-muted-foreground border-border',
        },
    }

    const { label, icon: Icon, className: badgeClassName } = config[confidence]

    return (
        <span
            className={cn(
                'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border',
                badgeClassName,
                className
            )}
        >
            <Icon className="w-3.5 h-3.5" />
            {label}
        </span>
    )
}
