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
    <div className="min-h-screen bg-background pb-20">
      <Link
        href="/settings"
        aria-label="Settings"
        className="fixed right-4 top-1/2 -translate-y-1/2 z-50 rounded-full p-2 bg-background/70 backdrop-blur border border-border text-foreground hover:bg-accent transition-colors shadow-sm"
      >
        <Settings className="w-5 h-5" />
      </Link>
      {children}
      <AppNav />
    </div>
  )
}

