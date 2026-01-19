'use client'

import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Sparkles, Activity, TrendingUp, Calendar } from 'lucide-react'

interface AIHeroCardProps {
    pregnancyWeek: number | null
    trimesterProgress: {
        trimester: number
        progress0to1: number
    } | null
    todayKicks?: number
    weekKicks?: number
    avgPerDay?: number
    onGenerate: () => void
    generating: boolean
}

export function AIHeroCard({
    pregnancyWeek,
    trimesterProgress,
    todayKicks = 0,
    weekKicks = 0,
    avgPerDay = 0,
    onGenerate,
    generating,
}: AIHeroCardProps) {
    return (
        <Card className="bg-gradient-to-br from-primary/10 via-primary/5 to-background border-primary/20 overflow-hidden relative">
            {/* Decorative gradient blob */}
            <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-3xl -z-10" />

            <CardContent className="pt-6 pb-6 space-y-6">
                {/* Header */}
                <div className="flex items-center gap-2">
                    <Sparkles className="w-6 h-6 text-primary" />
                    <h2 className="text-2xl font-bold">AI Insights</h2>
                </div>

                {/* Main content: Trimester ring + Week info */}
                {pregnancyWeek !== null && trimesterProgress ? (
                    <div className="flex items-center gap-6">
                        {/* Trimester progress ring */}
                        <div
                            className="w-24 h-24 rounded-full shrink-0 flex items-center justify-center relative"
                            style={{
                                background: `conic-gradient(
                  hsl(var(--primary)) ${Math.round(trimesterProgress.progress0to1 * 360)}deg, 
                  hsl(var(--muted)) 0deg
                )`,
                            }}
                        >
                            <div className="w-20 h-20 rounded-full bg-background flex items-center justify-center">
                                <div className="text-center">
                                    <div className="text-sm text-muted-foreground">T{trimesterProgress.trimester}</div>
                                    <div className="text-xs text-muted-foreground">
                                        {Math.round(trimesterProgress.progress0to1 * 100)}%
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Week info */}
                        <div className="flex-1">
                            <div className="text-3xl font-bold text-primary">Week {pregnancyWeek}</div>
                            <div className="text-sm text-muted-foreground">
                                {trimesterProgress.trimester === 1 && 'First Trimester'}
                                {trimesterProgress.trimester === 2 && 'Second Trimester'}
                                {trimesterProgress.trimester === 3 && 'Third Trimester'}
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="text-muted-foreground text-sm">
                        Set your due date to see pregnancy progress
                    </div>
                )}

                {/* Quick stats grid */}
                <div className="grid grid-cols-2 gap-3">
                    <div className="bg-background/50 backdrop-blur-sm rounded-lg p-3 border border-border/50">
                        <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                            <Activity className="w-3.5 h-3.5" />
                            Today
                        </div>
                        <div className="text-2xl font-bold">{todayKicks}</div>
                        <div className="text-xs text-muted-foreground">kicks</div>
                    </div>

                    <div className="bg-background/50 backdrop-blur-sm rounded-lg p-3 border border-border/50">
                        <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                            <TrendingUp className="w-3.5 h-3.5" />
                            Average
                        </div>
                        <div className="text-2xl font-bold">{avgPerDay.toFixed(1)}</div>
                        <div className="text-xs text-muted-foreground">per day</div>
                    </div>

                    <div className="bg-background/50 backdrop-blur-sm rounded-lg p-3 border border-border/50 col-span-2">
                        <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                            <Calendar className="w-3.5 h-3.5" />
                            This Week
                        </div>
                        <div className="text-2xl font-bold">{weekKicks}</div>
                        <div className="text-xs text-muted-foreground">kicks tracked</div>
                    </div>
                </div>

                {/* Generate button */}
                <Button
                    onClick={onGenerate}
                    disabled={generating || pregnancyWeek === null}
                    className="w-full h-12 text-base font-semibold"
                    size="lg"
                >
                    {generating ? (
                        <>
                            <Sparkles className="w-5 h-5 mr-2 animate-pulse" />
                            Generating Insights...
                        </>
                    ) : (
                        <>
                            <Sparkles className="w-5 h-5 mr-2" />
                            Generate AI Insights
                        </>
                    )}
                </Button>

                {pregnancyWeek === null && (
                    <p className="text-xs text-muted-foreground text-center">
                        Set your due date below to generate insights
                    </p>
                )}
            </CardContent>
        </Card>
    )
}
