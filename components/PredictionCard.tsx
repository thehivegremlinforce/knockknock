'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { PredictionResult } from '@/lib/types'
import { formatTime } from '@/lib/date'
import { TrendingUp, Clock, Activity } from 'lucide-react'
import { cn } from '@/lib/utils'

interface PredictionCardProps {
  prediction: PredictionResult
}

export function PredictionCard({ prediction }: PredictionCardProps) {
  const { nextKickTime, confidence, probabilityNext30Min, probabilityNext60Min, topPeakHours } = prediction

  // Confidence colors
  const confidenceColors = {
    'high': 'text-green-600 dark:text-green-400',
    'medium': 'text-yellow-600 dark:text-yellow-400',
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
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <TrendingUp className="w-5 h-5" />
          Next Kick Prediction
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Predicted time */}
        {nextKickTime && (
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-full bg-primary/20">
              <Clock className="w-5 h-5 text-primary" />
            </div>
            <div>
              <div className="text-2xl font-bold">
                {formatTime(nextKickTime)}
              </div>
              <div className="text-sm text-muted-foreground">Expected time</div>
            </div>
          </div>
        )}

        {/* Confidence level */}
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Confidence:</span>
          <span className={cn('font-medium', confidenceColors[confidence])}>
            {confidenceLabels[confidence]}
          </span>
        </div>

        {/* Probabilities */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Next 30 min:</span>
            <span className="font-semibold">{probabilityNext30Min}%</span>
          </div>
          <div className="w-full bg-secondary rounded-full h-2">
            <div
              className="bg-primary h-2 rounded-full transition-all"
              style={{ width: `${probabilityNext30Min}%` }}
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Next 60 min:</span>
            <span className="font-semibold">{probabilityNext60Min}%</span>
          </div>
          <div className="w-full bg-secondary rounded-full h-2">
            <div
              className="bg-primary h-2 rounded-full transition-all"
              style={{ width: `${probabilityNext60Min}%` }}
            />
          </div>
        </div>

        {/* Peak hours */}
        {topPeakHours.length > 0 && (
          <div className="pt-2 border-t">
            <div className="text-xs text-muted-foreground mb-2">Most active hours:</div>
            <div className="flex gap-2">
              {topPeakHours.map((peak) => (
                <div
                  key={peak.hour}
                  className="px-2 py-1 rounded bg-primary/20 text-xs font-medium"
                >
                  {peak.hour === 0 ? '12 AM' : peak.hour < 12 ? `${peak.hour} AM` : peak.hour === 12 ? '12 PM' : `${peak.hour - 12} PM`}
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

