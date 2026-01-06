"use client"

import { useEffect } from "react"
import { ThemeProvider } from "next-themes"
import { Toaster } from "@/components/ui/toaster"
import { applyThemePalette, readStoredPalette } from "@/lib/palette"
import { createClient } from "@/lib/supabase/client"

export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    // Apply palette ASAP (localStorage first, then DB as a fallback)
    const stored = readStoredPalette()
    if (stored) applyThemePalette(stored)

    async function loadFromProfileIfNeeded() {
      try {
        if (stored) return
        const supabase = createClient()
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) return
        const { data: profile } = await supabase
          .from('profiles')
          .select('theme_palette')
          .eq('id', user.id)
          .maybeSingle()
        const p = (profile as any)?.theme_palette
        if (typeof p === 'string') {
          applyThemePalette(p as any)
        }
      } catch {
        // ignore
      }
    }

    loadFromProfileIfNeeded()
  }, [])

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      {children}
      <Toaster />
    </ThemeProvider>
  )
}


