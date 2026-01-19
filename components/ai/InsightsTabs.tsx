'use client'

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { AIInsights } from '@/lib/types'
import { QuickSummaryCard } from './QuickSummaryCard'
import { ConfidenceBadge } from './ConfidenceBadge'
import { Clock, TrendingUp, Calendar, Activity } from 'lucide-react'

interface InsightsTabsProps {
    insights: AIInsights
    loading?: boolean
}

export function InsightsTabs({ insights, loading }: InsightsTabsProps) {
    return (
        <Tabs defaultValue="overview" className="w-full">
            <TabsList className="grid w-full grid-cols-4 mb-6">
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="patterns">Patterns</TabsTrigger>
                <TabsTrigger value="predictions">Predictions</TabsTrigger>
                <TabsTrigger value="weekly">Weekly</TabsTrigger>
            </TabsList>

            {/* OVERVIEW TAB */}
            <TabsContent value="overview" className="space-y-4">
                <QuickSummaryCard summary={insights.summary} loading={loading} />

                {/* Key Stats */}
                <Card>
                    <CardHeader>
                        <CardTitle className="text-lg">Key Stats</CardTitle>
                        <CardDescription>Your kick tracking at a glance</CardDescription>
                    </CardHeader>
                    <CardContent className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                            <div className="text-xs text-muted-foreground">Total Kicks</div>
                            <div className="text-3xl font-bold text-primary">{insights.stats.totalKicks}</div>
                        </div>
                        <div className="space-y-1">
                            <div className="text-xs text-muted-foreground">Days Tracked</div>
                            <div className="text-3xl font-bold">{insights.stats.daysTracked}</div>
                        </div>
                        <div className="space-y-1">
                            <div className="text-xs text-muted-foreground">Avg per Day</div>
                            <div className="text-2xl font-bold">{insights.stats.avgPerDay}</div>
                        </div>
                        <div className="space-y-1">
                            <div className="text-xs text-muted-foreground">Avg per Week</div>
                            <div className="text-2xl font-bold">{insights.stats.avgPerWeek}</div>
                        </div>
                    </CardContent>
                </Card>

                {/* Trend */}
                {insights.trend && (
                    <Card>
                        <CardHeader>
                            <div className="flex items-center justify-between">
                                <CardTitle className="text-lg flex items-center gap-2">
                                    <TrendingUp className="w-5 h-5" />
                                    Recent Trend
                                </CardTitle>
                            </div>
                        </CardHeader>
                        <CardContent className="space-y-2">
                            <p className="text-sm">{insights.trend.summary}</p>
                            {insights.trend.baseline && (
                                <p className="text-xs text-muted-foreground">{insights.trend.baseline.summary}</p>
                            )}
                        </CardContent>
                    </Card>
                )}
            </TabsContent>

            {/* PATTERNS TAB */}
            <TabsContent value="patterns" className="space-y-4">
                {/* Rhythm */}
                {insights.rhythm && (
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-lg flex items-center gap-2">
                                <Clock className="w-5 h-5" />
                                Your Baby&apos;s Rhythm
                            </CardTitle>
                            <CardDescription>
                                Activity pattern over the last {insights.explainability?.daysWindow ?? 14} days
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid grid-cols-12 gap-1">
                                {insights.rhythm.bins.map((v, idx) => {
                                    const max = Math.max(1, insights.rhythm?.max || 1)
                                    const t = v / max
                                    const alpha = 0.08 + t * 0.85
                                    return (
                                        <div
                                            key={idx}
                                            className="h-8 rounded"
                                            title={`Bin ${idx + 1}: ${v} kicks`}
                                            style={{ backgroundColor: `hsl(var(--primary) / ${alpha})` }}
                                        />
                                    )
                                })}
                            </div>

                            {insights.rhythm.windowLabel && (
                                <div className="space-y-1">
                                    <div className="font-medium text-sm">Most active: {insights.rhythm.windowLabel}</div>
                                    {insights.rhythm.windowDaysWithActivity !== null &&
                                        insights.rhythm.windowDaysTotal !== null && (
                                            <div className="text-xs text-muted-foreground">
                                                Appeared on {insights.rhythm.windowDaysWithActivity} of {insights.rhythm.windowDaysTotal} tracked days
                                            </div>
                                        )}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                )}

                {/* Stability */}
                {insights.stability && (
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-lg">Pattern Stability</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-2">
                            <div className="flex items-center gap-2">
                                <span className="font-medium">
                                    {insights.stability.label === 'stable'
                                        ? 'Stable'
                                        : insights.stability.label === 'slightly-variable'
                                            ? 'Slightly Variable'
                                            : 'Highly Variable'}
                                </span>
                            </div>
                            <p className="text-sm text-muted-foreground">{insights.stability.summary}</p>
                        </CardContent>
                    </Card>
                )}

                {/* Activity Context */}
                {insights.activityContext && (
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-lg flex items-center gap-2">
                                <Activity className="w-5 h-5" />
                                Activity Context
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            <div className="text-sm">
                                <span className="text-muted-foreground">Default state:</span>{' '}
                                <span className="font-medium">{insights.activityContext.defaultActivityState}</span>
                            </div>
                            <div className="grid grid-cols-3 gap-3">
                                <div className="bg-muted/50 rounded-lg p-3 text-center">
                                    <div className="text-xs text-muted-foreground mb-1">Resting</div>
                                    <div className="text-2xl font-bold">{insights.activityContext.breakdown.resting}</div>
                                </div>
                                <div className="bg-muted/50 rounded-lg p-3 text center">
                                    <div className="text-xs text-muted-foreground mb-1">Standard</div>
                                    <div className="text-2xl font-bold">{insights.activityContext.breakdown.standard}</div>
                                </div>
                                <div className="bg-muted/50 rounded-lg p-3 text-center">
                                    <div className="text-xs text-muted-foreground mb-1">Active</div>
                                    <div className="text-2xl font-bold">{insights.activityContext.breakdown.active}</div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                )}
            </TabsContent>

            {/* PREDICTIONS TAB */}
            <TabsContent value="predictions" className="space-y-4">
                {/* Next Activity */}
                <Card>
                    <CardHeader>
                        <div className="flex items-center justify-between">
                            <CardTitle className="text-lg">Next Activity Prediction</CardTitle>
                            {insights.nextActivity && (
                                <ConfidenceBadge confidence={insights.nextActivity.confidence} />
                            )}
                        </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                        <p className="text-sm">{insights.activityPrediction}</p>
                        {insights.nextActivity && (
                            <p className="text-xs text-muted-foreground">{insights.nextActivity.reasoning}</p>
                        )}
                    </CardContent>
                </Card>

                {/* Suggested Check-in */}
                {insights.suggestedCheckIn?.windowLabel && (
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-lg">Suggested Check-In</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-2">
                            <div className="text-2xl font-bold text-primary">{insights.suggestedCheckIn.windowLabel}</div>
                            <p className="text-sm text-muted-foreground">{insights.suggestedCheckIn.reason}</p>
                        </CardContent>
                    </Card>
                )}

                {/* Probabilities */}
                <Card>
                    <CardHeader>
                        <CardTitle className="text-lg">Kick Probability</CardTitle>
                        <CardDescription>Likelihood of baby kicking in the next hour</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <span className="text-sm">Next 30 minutes</span>
                                <span className="text-2xl font-bold text-primary">{insights.stats.probabilityNext30Min}%</span>
                            </div>
                            <div className="h-2 bg-muted rounded-full overflow-hidden">
                                <div
                                    className="h-full bg-primary transition-all"
                                    style={{ width: `${insights.stats.probabilityNext30Min}%` }}
                                />
                            </div>
                        </div>
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <span className="text-sm">Next 60 minutes</span>
                                <span className="text-2xl font-bold text-primary">{insights.stats.probabilityNext60Min}%</span>
                            </div>
                            <div className="h-2 bg-muted rounded-full overflow-hidden">
                                <div
                                    className="h-full bg-primary transition-all"
                                    style={{ width: `${insights.stats.probabilityNext60Min}%` }}
                                />
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* Kick Analysis */}
                <Card>
                    <CardHeader>
                        <CardTitle className="text-lg">Kick Analysis</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="text-sm">{insights.kickAnalysis}</p>
                    </CardContent>
                </Card>
            </TabsContent>

            {/* WEEKLY TAB */}
            <TabsContent value="weekly" className="space-y-4">
                {/* Weekly Summary */}
                {insights.weeklySummary?.summary && (
                    <Card>
                        <CardHeader>
                            <div className="flex items-center gap-2">
                                <Calendar className="w-5 h-5" />
                                <CardTitle className="text-lg">This Week in Movement</CardTitle>
                            </div>
                            <CardDescription>
                                Week of {insights.weeklySummary.weekStart}
                                {insights.weeklySummary.cached && ' • Cached'}
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <p className="text-sm leading-relaxed">{insights.weeklySummary.summary}</p>
                        </CardContent>
                    </Card>
                )}

                {/* Recommendations */}
                {insights.recommendations && insights.recommendations.length > 0 && (
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-lg">Recommendations</CardTitle>
                            <CardDescription>Tips for tracking and monitoring</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <ul className="space-y-2">
                                {insights.recommendations.map((rec, idx) => (
                                    <li key={idx} className="flex items-start gap-2 text-sm">
                                        <span className="text-primary mt-0.5">✓</span>
                                        <span>{rec}</span>
                                    </li>
                                ))}
                            </ul>
                        </CardContent>
                    </Card>
                )}

                {/* Cautions */}
                {insights.cautions && insights.cautions.length > 0 && (
                    <Card className="border-orange-500/20 bg-orange-500/5">
                        <CardHeader>
                            <CardTitle className="text-lg text-orange-500">Cautions</CardTitle>
                            <CardDescription>If concerned, contact your healthcare provider</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <ul className="space-y-2">
                                {insights.cautions.map((caution, idx) => (
                                    <li key={idx} className="flex items-start gap-2 text-sm">
                                        <span className="text-orange-500 mt-0.5">⚠</span>
                                        <span>{caution}</span>
                                    </li>
                                ))}
                            </ul>
                        </CardContent>
                    </Card>
                )}

                {/* Explainability */}
                {insights.explainability && (
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-lg">Data Used</CardTitle>
                            <CardDescription>Transparency about AI analysis</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-2 text-sm text-muted-foreground">
                            <div>
                                <span className="font-medium text-foreground">Window:</span> Last {insights.explainability.daysWindow} days
                            </div>
                            <div>
                                <span className="font-medium text-foreground">Kicks analyzed:</span> {insights.explainability.kicksUsed}
                            </div>
                            <div>
                                <span className="font-medium text-foreground">Days with data:</span> {insights.explainability.daysWithData}
                            </div>
                        </CardContent>
                    </Card>
                )}
            </TabsContent>
        </Tabs>
    )
}
