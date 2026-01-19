'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Sparkles } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'

interface QuickSummaryCardProps {
    summary: string | null
    loading?: boolean
}

export function QuickSummaryCard({ summary, loading }: QuickSummaryCardProps) {
    if (loading) {
        return (
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <Sparkles className="w-5 h-5 text-primary" />
                        Quick Summary
                    </CardTitle>
                    <CardDescription>AI-generated overview of your activity</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-3/4" />
                </CardContent>
            </Card>
        )
    }

    if (!summary) {
        return null
    }

    return (
        <Card className="bg-gradient-to-br from-primary/5 to-background border-primary/10">
            <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                    <Sparkles className="w-5 h-5 text-primary" />
                    Quick Summary
                </CardTitle>
                <CardDescription>AI-generated overview of your activity</CardDescription>
            </CardHeader>
            <CardContent>
                <p className="text-sm leading-relaxed">{summary}</p>
            </CardContent>
        </Card>
    )
}
