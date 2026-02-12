'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Trophy, Star, Clock } from 'lucide-react'
import type { Kick } from '@/lib/types'
import {
    getTotalKicks,
    getMostActiveWeekPeriod,
    getMostActiveTimeWindowTZ,
} from '@/lib/analytics'
import { useMemo } from 'react'

interface LifetimeStatisticsProps {
    kicks: Kick[]
    timeZone?: string
}

export function LifetimeStatistics({ kicks, timeZone = 'UTC' }: LifetimeStatisticsProps) {
    const stats = useMemo(() => {
        const total = getTotalKicks(kicks)
        const mostActiveWeek = getMostActiveWeekPeriod(kicks)
        const mostActiveTime = getMostActiveTimeWindowTZ(kicks, 365, timeZone) // Use all available data

        return {
            total,
            mostActiveWeek,
            mostActiveTime,
        }
    }, [kicks, timeZone])

    if (kicks.length === 0) {
        return (
            <Card className="bg-gradient-to-br from-amber-500/10 via-orange-500/5 to-background border-amber-500/20">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <Trophy className="w-5 h-5 text-amber-500" />
                        Lifetime Statistics
                    </CardTitle>
                    <CardDescription>
                        Start tracking to see lifetime statistics
                    </CardDescription>
                </CardHeader>
                <CardContent className="text-sm text-muted-foreground">
                    Your all-time statistics will appear here once you start recording kicks.
                </CardContent>
            </Card>
        )
    }

    return (
        <Card className="bg-gradient-to-br from-amber-500/10 via-orange-500/5 to-background border-amber-500/20">
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <Trophy className="w-5 h-5 text-amber-500" />
                    Lifetime Statistics
                </CardTitle>
                <CardDescription>
                    Your all-time tracking milestones
                </CardDescription>
            </CardHeader>
            <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* Total Kicks */}
                    <div className="flex flex-col items-center text-center p-4 rounded-lg bg-background/50">
                        <div className="p-3 rounded-full bg-amber-500/10 mb-3">
                            <Trophy className="w-6 h-6 text-amber-500" />
                        </div>
                        <p className="text-sm font-medium text-muted-foreground mb-1">
                            Total Kicks
                        </p>
                        <p className="text-4xl font-bold text-foreground mb-1">
                            {stats.total.toLocaleString()}
                        </p>
                        <p className="text-xs text-muted-foreground">
                            Since tracking began
                        </p>
                    </div>

                    {/* Most Active Week */}
                    <div className="flex flex-col items-center text-center p-4 rounded-lg bg-background/50">
                        <div className="p-3 rounded-full bg-orange-500/10 mb-3">
                            <Star className="w-6 h-6 text-orange-500" />
                        </div>
                        <p className="text-sm font-medium text-muted-foreground mb-1">
                            Most Active Week
                        </p>
                        {stats.mostActiveWeek ? (
                            <>
                                <p className="text-lg font-bold text-foreground mb-1">
                                    {stats.mostActiveWeek.label}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    {stats.mostActiveWeek.count} kicks
                                </p>
                            </>
                        ) : (
                            <p className="text-sm text-muted-foreground mt-2">
                                Keep tracking...
                            </p>
                        )}
                    </div>

                    {/* Most Active Time */}
                    <div className="flex flex-col items-center text-center p-4 rounded-lg bg-background/50">
                        <div className="p-3 rounded-full bg-amber-500/10 mb-3">
                            <Clock className="w-6 h-6 text-amber-500" />
                        </div>
                        <p className="text-sm font-medium text-muted-foreground mb-1">
                            Most Active Time
                        </p>
                        {stats.mostActiveTime ? (
                            <>
                                <p className="text-lg font-bold text-foreground mb-1">
                                    {stats.mostActiveTime.label}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    Based on your timezone
                                </p>
                            </>
                        ) : (
                            <p className="text-sm text-muted-foreground mt-2">
                                Keep tracking...
                            </p>
                        )}
                    </div>
                </div>
            </CardContent>
        </Card>
    )
}
