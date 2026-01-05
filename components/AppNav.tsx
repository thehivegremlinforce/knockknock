'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Home, Plus, BarChart3, Calendar, Settings, Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'

const navigation = [
  { name: 'Home', href: '/', icon: Home },
  { name: 'Manual', href: '/manual', icon: Plus },
  { name: 'AI', href: '/ai', icon: Sparkles },
  { name: 'History', href: '/history', icon: BarChart3 },
  { name: 'Calendar', href: '/calendar', icon: Calendar },
  { name: 'Settings', href: '/settings', icon: Settings },
]

export function AppNav() {
  const pathname = usePathname()

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-background border-t border-border">
      <div className="flex items-center justify-around max-w-lg mx-auto px-2 py-2 safe-area-inset-bottom">
        {navigation.map((item) => {
          const isActive = pathname === item.href
          const Icon = item.icon
          const isAI = item.href === '/ai'

          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                'flex flex-col items-center justify-center px-3 py-2 rounded-lg transition-colors min-w-[64px] min-h-[52px]',
                isAI
                  ? cn(
                      'bg-primary text-primary-foreground shadow-lg hover:bg-primary/90',
                      'ring-1 ring-primary/30',
                      'relative -mt-3 min-h-[64px] min-w-[72px]'
                    )
                  : isActive
                    ? 'text-primary bg-primary/10'
                    : 'text-muted-foreground hover:text-foreground hover:bg-accent'
              )}
            >
              <Icon
                className={cn(
                  isAI ? 'w-7 h-7' : 'w-6 h-6',
                  isActive && !isAI && 'stroke-[2.5]',
                  isAI && isActive && 'stroke-[2.5]'
                )}
              />
              <span className={cn('text-xs mt-1 font-medium', isAI && 'text-primary-foreground')}>
                {item.name}
              </span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}

