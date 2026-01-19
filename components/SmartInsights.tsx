'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Clock, CheckCircle2, Sparkles, TrendingUp, TrendingDown, Activity } from 'lucide-react'
import type { Kick } from '@/lib/types'
import {
    getMostActiveTimeWindowTZ,
    computeStability,
    computeBaseline,
    computeTrend,
    groupKicksIntoSessions,
} from '@/lib/analytics'

interface SmartInsightsProps {
    kicks: Kick[]
    timeZone?: string
}

export function SmartInsights({ kicks, timeZone }: SmartInsightsProps) {
    if (kicks.length < 10) {
        return (
            <Card className="bg-gradient-to-br from-primary/10 via-primary/5 to-background border-primary/20">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <Sparkles className="w-5 h-5 text-primary" />
                        Your Insights
                    </CardTitle>
                    <CardDescription>
                        Keep tracking to unlock personalized insights
                    </CardDescription>
                </CardHeader>
                <CardContent className="text-sm text-muted-foreground">
                    Record at least 10 kicks to see patterns and insights about your baby&apos;s activity.
                </CardContent>
            </Card>
        )
    }

    // Generate insights
    const insights: Array<{ icon: React.ReactNode; text: string; type: 'info' | 'success' | 'warning' }> = []

    // Recent session
    const sessions = groupKicksIntoSessions(kicks)
    if (sessions.length > 0) {
        const recentSession = sessions[0] // Most recent session
        const sessionDuration = Math.round((new Date(recentSession.endTime).getTime() - new Date(recentSession.startTime).getTime()) / (1000 * 60))
        const sessionTime = new Date(recentSession.startTime).toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
            hour12: true
        }).toLowerCase()

        insights.push({
            icon: <Activity className="w-5 h-5 text-primary" />,
            text: `Recent session: ${recentSession.kickCount} kick${recentSession.kickCount !== 1 ? 's' : ''} in ${sessionDuration} min${sessionDuration !== 1 ? 's' : ''} at ${sessionTime}`,
            type: 'info',
        })
    }

    // Peak activity time
    const mostActive = getMostActiveTimeWindowTZ(kicks, 14, timeZone)
    if (mostActive) {
        insights.push({
            icon: <Clock className="w-5 h-5 text-primary" />,
            text: `Most active between ${mostActive.label}`,
            type: 'info',
        })
    }

    // Baseline comparison
    const baseline = computeBaseline(kicks, 14, new Date(), timeZone)
    if (baseline.label !== 'insufficient-data') {
        const icon = baseline.label.includes('quieter')
            ? <TrendingDown className="w-5 h-5 text-orange-500" />
            : baseline.label.includes('higher')
                ? <TrendingUp className="w-5 h-5 text-green-500" />
                : <CheckCircle2 className="w-5 h-5 text-green-500" />

        insights.push({
            icon,
            text: baseline.summary,
            type: baseline.label === 'within-normal' ? 'success' : baseline.label.includes('quieter') ? 'warning' : 'info',
        })
    }

    // Rhythm stability
    const stability = computeStability(kicks, 14, new Date(), timeZone)
    if (stability.label === 'stable') {
        insights.push({
            icon: <Sparkles className="w-5 h-5 text-primary" />,
            text: stability.summary,
            type: 'success',
        })
    }

    // Trend
    const trend = computeTrend(kicks, 5, new Date(), timeZone)
    if (trend.deltaPct !== null && Math.abs(trend.deltaPct) > 8) {
        insights.push({
            icon: trend.deltaPct > 0
                ? <TrendingUp className="w-5 h-5 text-green-500" />
                : <TrendingDown className="w-5 h-5 text-orange-500" />,
            text: trend.summary,
            type: 'info',
        })
    }

    // Show top 3 insights
    const displayInsights = insights.slice(0, 3)

    return (
        <Card className="bg-gradient-to-br from-primary/10 via-primary/5 to-background border-primary/20 backdrop-blur-sm">
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-primary" />
                    Your Insights
                </CardTitle>
                <CardDescription>
                    Personalized observations from your tracking data
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
                {displayInsights.map((insight, index) => (
                    <div key={index} className="flex items-start gap-3">
                        <div className="mt-0.5">{insight.icon}</div>
                        <p className="text-sm text-foreground">{insight.text}</p>
                    </div>
                ))}
            </CardContent>
        </Card>
    )
}
