import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { AppNav } from '@/components/AppNav'
import Link from 'next/link'
import { Settings } from 'lucide-react'

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 bg-background/70 backdrop-blur border-b border-border">
        <div className="max-w-lg mx-auto px-4 pt-[env(safe-area-inset-top)]">
          <div className="h-14 flex items-center justify-end">
            <Link
              href="/settings"
              aria-label="Settings"
              className="rounded-full p-2 border border-border text-foreground hover:bg-accent transition-colors"
            >
              <Settings className="w-5 h-5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="pb-20">
        {children}
      </main>
      <AppNav />
    </div>
  )
}

