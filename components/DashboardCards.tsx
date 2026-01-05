'use client'

import { Card, CardContent } from '@/components/ui/card'
import { Activity, Calendar, TrendingUp, Clock } from 'lucide-react'

interface StatCardProps {
  title: string
  value: string | number
  icon: React.ReactNode
  description?: string
}

function StatCard({ title, value, icon, description }: StatCardProps) {
  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <p className="text-3xl font-bold mt-2">{value}</p>
            {description && (
              <p className="text-xs text-muted-foreground mt-1">{description}</p>
            )}
          </div>
          <div className="p-2 rounded-full bg-primary/10">
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

interface DashboardCardsProps {
  todayKicks: number
  weekKicks: number
  avgPerDay: number
  mostActiveWindow: string | null
}

export function DashboardCards({ todayKicks, weekKicks, avgPerDay, mostActiveWindow }: DashboardCardsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <StatCard
        title="Today's Kicks"
        value={todayKicks}
        icon={<Activity className="w-5 h-5 text-primary" />}
      />
      <StatCard
        title="This Week"
        value={weekKicks}
        icon={<Calendar className="w-5 h-5 text-primary" />}
      />
      <StatCard
        title="Average per Day"
        value={avgPerDay}
        icon={<TrendingUp className="w-5 h-5 text-primary" />}
        description="Last 30 days"
      />
      <StatCard
        title="Most Active Time"
        value={mostActiveWindow || 'N/A'}
        icon={<Clock className="w-5 h-5 text-primary" />}
      />
    </div>
  )
}

