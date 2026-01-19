'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { Home, Plus, BarChart3, Calendar, Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'

const navigation = [
  { name: 'Home', href: '/', icon: Home },
  { name: 'Manual', href: '/manual', icon: Plus },
  { name: 'AI', href: '/ai', icon: Sparkles },
  { name: 'Insights', href: '/history', icon: BarChart3 },
  { name: 'Calendar', href: '/calendar', icon: Calendar },
]

export function AppNav() {
  const pathname = usePathname()
  const router = useRouter()

  useEffect(() => {
    // Prefetch tab routes for snappier navigation
    navigation.forEach((item) => router.prefetch(item.href))
  }, [router])

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-background border-t border-border">
      <div className="flex items-center max-w-lg mx-auto px-2 py-2 safe-area-inset-bottom">
        {navigation.map((item) => {
          const isActive = pathname === item.href
          const Icon = item.icon
          const isAI = item.href === '/ai'

          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                'flex-1 flex flex-col items-center justify-center px-3 py-2 rounded-lg transition-colors min-h-[52px]',
                isAI
                  ? cn(
                    isActive
                      ? 'bg-[hsl(var(--brand-accent))] text-[hsl(var(--brand-accent-foreground))]'
                      : 'bg-[hsl(var(--brand-accent)/0.15)] text-[hsl(var(--brand-accent))] hover:bg-[hsl(var(--brand-accent)/0.20)]',
                    'ring-1 ring-[hsl(var(--brand-accent)/0.30)]'
                  )
                  : isActive
                    ? 'text-primary bg-primary/10'
                    : 'text-muted-foreground hover:text-foreground hover:bg-accent'
              )}
            >
              <Icon
                className={cn(
                  'w-6 h-6',
                  isActive && 'stroke-[2.5]'
                )}
              />
              <span className="text-xs mt-1 font-medium">
                {item.name}
              </span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}

