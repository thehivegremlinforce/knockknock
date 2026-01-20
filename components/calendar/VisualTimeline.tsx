'use client'

import { format } from '@/lib/date'

type SessionLite = {
    startTime: Date
    endTime: Date
    duration: number
    kickCount: number
}

interface VisualTimelineProps {
    sessions: SessionLite[]
}

export function VisualTimeline({ sessions }: VisualTimelineProps) {
    if (sessions.length === 0) {
        return null
    }

    // Get colors for sessions (alternate between purple and blue)
    const getSessionColor = (index: number) => {
        return index % 2 === 0
            ? 'from-purple-500/80 to-purple-600/80'
            : 'from-blue-500/80 to-blue-600/80'
    }

    const getSessionGlow = (index: number) => {
        return index % 2 === 0 ? 'shadow-purple-500/50' : 'shadow-blue-500/50'
    }

    return (
        <div className="space-y-4">
            <h4 className="font-medium text-sm">Session Timeline</h4>
            <div className="space-y-3">
                {sessions.map((session, index) => (
                    <div key={index} className="space-y-2">
                        {/* Time labels */}
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span>{format(session.startTime, 'h:mm a')}</span>
                            <span>{format(session.endTime, 'h:mm a')}</span>
                        </div>

                        {/* Session bar with glow */}
                        <div
                            className={`
                relative h-10 rounded-lg bg-gradient-to-r ${getSessionColor(index)}
                shadow-lg ${getSessionGlow(index)}
                flex items-center justify-center
                transition-all hover:scale-[1.02]
              `}
                        >
                            <div className="text-white text-sm font-medium">
                                {session.kickCount} kicks • {session.duration} min
                            </div>

                            {/* Glow effect */}
                            <div
                                className={`
                  absolute inset-0 rounded-lg bg-gradient-to-r ${getSessionColor(index)}
                  blur-md opacity-50 -z-10
                `}
                            />
                        </div>
                    </div>
                ))}
            </div>
        </div>
    )
}
