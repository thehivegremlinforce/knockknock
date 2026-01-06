'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { PredictionResult } from '@/lib/types'
import { formatTime } from '@/lib/date'
import { TrendingUp, Clock, Activity } from 'lucide-react'
import { cn } from '@/lib/utils'

interface PredictionCardProps {
  prediction: PredictionResult
  todayCount?: number
  birthCountdownLabel?: string | null
}

export function PredictionCard({ prediction, todayCount, birthCountdownLabel }: PredictionCardProps) {
  const { nextKickTime, confidence, probabilityNext30Min, probabilityNext60Min, topPeakHours } = prediction

  // Confidence colors
  const confidenceColors = {
    'high': 'text-green-600 dark:text-green-400',
    'medium': 'text-[hsl(var(--brand-accent))]',
    'low': 'text-orange-600 dark:text-orange-400',
    'insufficient-data': 'text-muted-foreground',
  }

  const confidenceLabels = {
    'high': 'High Confidence',
    'medium': 'Medium Confidence',
    'low': 'Low Confidence',
    'insufficient-data': 'Insufficient Data',
  }

  if (confidence === 'insufficient-data') {
    return (
      <Card className="bg-gradient-to-br from-primary/5 to-primary/10">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Activity className="w-5 h-5" />
            Keep tracking!
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Record at least 10 kicks to see predictions and patterns
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="bg-gradient-to-br from-primary/5 to-primary/10">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-3">
          <CardTitle className="text-base flex items-center gap-2">
            <TrendingUp className="w-4 h-4" />
            Next Kick
        </CardTitle>
          <span className={cn('text-xs font-semibold', confidenceColors[confidence])}>
            {confidenceLabels[confidence]}
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Time + key probabilities in one compact block */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-full bg-primary/20">
              <Clock className="w-4 h-4 text-primary" />
            </div>
            <div>
              <div className="text-xl font-bold leading-none">
                {nextKickTime ? formatTime(nextKickTime) : '—'}
              </div>
              <div className="text-xs text-muted-foreground">Expected</div>
            </div>
          </div>

          <div className="text-right">
            <div className="text-xs text-muted-foreground">30m / 60m</div>
            <div className="text-sm font-semibold tabular-nums">
              {probabilityNext30Min}% / {probabilityNext60Min}%
          </div>
          </div>
        </div>

        {/* Slim bars */}
        <div className="space-y-2">
          <div className="w-full bg-secondary rounded-full h-1.5">
            <div className="bg-primary h-1.5 rounded-full transition-all" style={{ width: `${probabilityNext30Min}%` }} />
          </div>
          <div className="w-full bg-secondary rounded-full h-1.5">
            <div className="bg-primary h-1.5 rounded-full transition-all" style={{ width: `${probabilityNext60Min}%` }} />
          </div>
        </div>

        {/* Most active times (single line) */}
        {topPeakHours.length > 0 && (
          <div className="text-xs text-muted-foreground">
            Most active times:{' '}
            <span className="text-foreground font-medium">
              {topPeakHours
                .slice(0, 3)
                .map((peak) =>
                  peak.hour === 0
                    ? '12 AM'
                    : peak.hour < 12
                      ? `${peak.hour} AM`
                      : peak.hour === 12
                        ? '12 PM'
                        : `${peak.hour - 12} PM`
                )
                .join(', ')}
            </span>
                </div>
        )}

        {/* Stats bubbles - kicks today + countdown */}
        {(todayCount !== undefined || birthCountdownLabel) && (
          <div className="pt-3 border-t border-border/50 flex gap-3 flex-wrap">
            {todayCount !== undefined && (
              <div className="flex-1 min-w-[150px] px-3 py-2 rounded-lg bg-[hsl(var(--brand-accent)/0.15)] text-[hsl(var(--brand-accent))] text-sm font-semibold ring-1 ring-[hsl(var(--brand-accent)/0.30)]">
                {todayCount} {todayCount === 1 ? 'kick' : 'kicks'} today
              </div>
            )}
            {birthCountdownLabel && (
              <div className="flex-1 min-w-[150px] px-3 py-2 rounded-lg bg-[hsl(var(--brand-accent)/0.15)] text-[hsl(var(--brand-accent))] text-sm font-semibold ring-1 ring-[hsl(var(--brand-accent)/0.30)] animate-pulse">
                {birthCountdownLabel}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

