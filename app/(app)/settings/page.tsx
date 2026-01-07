'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useToast } from '@/components/ui/use-toast'
import { useTheme } from 'next-themes'
import { LogOut, Moon, Sun, Download, Trash2 } from 'lucide-react'
import type { Kick } from '@/lib/types'
import { format } from '@/lib/date'
import { applyThemePalette, PALETTES, readStoredPalette, storePalette, type ThemePaletteId } from '@/lib/palette'

export default function SettingsPage() {
  const [email, setEmail] = useState<string>('')
  const [loading, setLoading] = useState(false)
  const [dueDate, setDueDate] = useState<string>('')
  const [plannedBirthDate, setPlannedBirthDate] = useState<string>('')
  const [savingDueDate, setSavingDueDate] = useState(false)
  const [palette, setPalette] = useState<ThemePaletteId>('sage')
  const [savingPalette, setSavingPalette] = useState(false)
  const [skinTone, setSkinTone] = useState<'default' | 'light' | 'medium-light' | 'medium' | 'medium-dark' | 'dark'>('default')
  const router = useRouter()
  const { toast } = useToast()
  const { theme, setTheme } = useTheme()
  const supabase = createClient()

  useEffect(() => {
    async function loadUser() {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        setEmail(user.email || '')

        const { data: profile, error } = await supabase
          .from('profiles')
          .select('due_date,planned_birth_date,theme_palette,skin_tone')
          .eq('id', user.id)
          .maybeSingle()

        if (!error && profile?.due_date) {
          setDueDate(profile.due_date)
        }
        if (!error && (profile as any)?.planned_birth_date) {
          setPlannedBirthDate((profile as any).planned_birth_date)
        }

        const stored = readStoredPalette()
        const dbPalette = (profile as any)?.theme_palette as ThemePaletteId | null | undefined
        const initial = stored || dbPalette || 'sage'
        setPalette(initial)
        applyThemePalette(initial)

        const st = (profile as any)?.skin_tone
        if (st && ['default', 'light', 'medium-light', 'medium', 'medium-dark', 'dark'].includes(st)) {
          setSkinTone(st)
        }
      }
    }
    loadUser()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function handleSelectPalette(next: ThemePaletteId) {
    setPalette(next)
    applyThemePalette(next)
    storePalette(next)

    setSavingPalette(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      if (!user.email) return

      const { error } = await supabase
        .from('profiles')
        .upsert(
          {
            id: user.id,
            email: user.email,
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            theme_palette: next,
          } as any,
          { onConflict: 'id' }
        )

      if (error) {
        toast({
          title: 'Could not save',
          description: error.message,
          variant: 'destructive',
        })
        return
      }
    } finally {
      setSavingPalette(false)
    }

    toast({
      title: 'Updated',
      description: 'Theme palette updated.',
    })
  }

  async function handleSelectSkinTone(next: 'default' | 'light' | 'medium-light' | 'medium' | 'medium-dark' | 'dark') {
    setSkinTone(next)

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      if (!user.email) return

      const { error } = await supabase
        .from('profiles')
        .upsert(
          {
            id: user.id,
            email: user.email,
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            skin_tone: next,
          } as any,
          { onConflict: 'id' }
        )

      if (error) {
        toast({
          title: 'Could not save',
          description: error.message,
          variant: 'destructive',
        })
        return
      }

      toast({
        title: 'Updated',
        description: 'Baby emoji skin tone updated.',
      })
    } catch (err) {
      toast({
        title: 'Error',
        description: 'Failed to update skin tone',
        variant: 'destructive',
      })
    }
  }

  async function handleSaveDueDate() {
    setSavingDueDate(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      if (!user.email) {
        toast({
          title: 'Could not save',
          description: 'Missing email on your account. Please sign out and sign in again.',
          variant: 'destructive',
        })
        return
      }

      const { error } = await supabase
        .from('profiles')
        .upsert(
          {
            id: user.id,
            email: user.email,
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            due_date: dueDate || null,
            planned_birth_date: plannedBirthDate || null,
          },
          { onConflict: 'id' }
        )

      if (error) {
        toast({
          title: 'Could not save',
          description: error.message,
          variant: 'destructive',
        })
        return
      }

      toast({
        title: 'Saved',
        description: 'Dates updated.',
      })
    } finally {
      setSavingDueDate(false)
    }
  }

  async function handleLogout() {
    setLoading(true)
    try {
      await supabase.auth.signOut()
      toast({
        title: 'Signed out',
        description: 'You have been signed out successfully',
      })
      router.push('/login')
      router.refresh()
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to sign out',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  async function handleExportData() {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from('kicks')
        .select('*')
        .eq('user_id', user.id)
        .order('occurred_at', { ascending: true })

      if (error) {
        toast({
          title: 'Export failed',
          description: error.message,
          variant: 'destructive',
        })
        return
      }

      // Convert to CSV
      const kicks = data as Kick[]
      const csv = [
        'Date,Time,Is Manual',
        ...kicks.map(kick => {
          const date = new Date(kick.occurred_at)
          return `${format(date, 'yyyy-MM-dd')},${format(date, 'HH:mm:ss')},${kick.is_manual ? 'Yes' : 'No'}`
        })
      ].join('\n')

      // Download
      const blob = new Blob([csv], { type: 'text/csv' })
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `knock-knock-export-${format(new Date(), 'yyyy-MM-dd')}.csv`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      window.URL.revokeObjectURL(url)

      toast({
        title: 'Data exported',
        description: `${kicks.length} kicks exported to CSV`,
      })
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to export data',
        variant: 'destructive',
      })
    }
  }

  async function handleClearData() {
    if (!confirm('Are you sure you want to delete all your kicks? This cannot be undone.')) {
      return
    }

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { error } = await supabase
        .from('kicks')
        .delete()
        .eq('user_id', user.id)

      if (error) {
        toast({
          title: 'Failed to clear data',
          description: error.message,
          variant: 'destructive',
        })
      } else {
        toast({
          title: 'Data cleared',
          description: 'All your kicks have been deleted',
        })
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to clear data',
        variant: 'destructive',
      })
    }
  }

  return (
    <div className="container max-w-2xl mx-auto px-4 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Manage your account and preferences
        </p>
      </div>

      {/* Account */}
      <Card>
        <CardHeader>
          <CardTitle>Account</CardTitle>
          <CardDescription>Your account information</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <div className="text-sm font-medium text-muted-foreground">Email</div>
            <div className="text-lg mt-1">{email}</div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="dueDate">Due date</Label>
            <Input
              id="dueDate"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Used to calculate pregnancy week for the AI insights tab.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="plannedBirthDate">Planned birth date (C-section)</Label>
            <Input
              id="plannedBirthDate"
              type="date"
              value={plannedBirthDate}
              onChange={(e) => setPlannedBirthDate(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Used for the “days till baby is here” countdown on the home screen.
            </p>
          </div>

          <Button
            onClick={handleSaveDueDate}
            variant="outline"
            disabled={savingDueDate}
            className="w-full"
          >
            {savingDueDate ? 'Saving…' : 'Save dates'}
          </Button>

          <Button
            onClick={handleLogout}
            variant="outline"
            disabled={loading}
            className="w-full"
          >
            <LogOut className="w-4 h-4 mr-2" />
            {loading ? 'Signing out...' : 'Sign out'}
          </Button>
        </CardContent>
      </Card>

      {/* Appearance */}
      <Card>
        <CardHeader>
          <CardTitle>Appearance</CardTitle>
          <CardDescription>Customize how the app looks</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium">Theme</div>
              <div className="text-sm text-muted-foreground">
                Choose your preferred theme
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                variant={theme === 'light' ? 'default' : 'outline'}
                size="icon"
                onClick={() => setTheme('light')}
              >
                <Sun className="w-4 h-4" />
              </Button>
              <Button
                variant={theme === 'dark' ? 'default' : 'outline'}
                size="icon"
                onClick={() => setTheme('dark')}
              >
                <Moon className="w-4 h-4" />
              </Button>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <div className="font-medium">Palette</div>
              <div className="text-sm text-muted-foreground">
                Pick a color style that feels right for you.
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {PALETTES.map((p) => {
                const selected = palette === p.id
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectPalette(p.id)}
                    className={
                      'text-left rounded-lg border px-4 py-3 transition-colors hover:bg-accent ' +
                      (selected ? 'border-primary ring-2 ring-primary/30' : 'border-border')
                    }
                    aria-pressed={selected}
                    disabled={savingPalette}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="font-medium">{p.name}</div>
                        <div className="text-xs text-muted-foreground mt-0.5">{p.description}</div>
                      </div>
                      <div className="flex gap-2">
                        <span
                          className="w-4 h-4 rounded-full ring-1 ring-border"
                          style={{ backgroundColor: p.swatches.primary }}
                        />
                        <span
                          className="w-4 h-4 rounded-full ring-1 ring-border"
                          style={{ backgroundColor: p.swatches.accent }}
                        />
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>

            {savingPalette && (
              <div className="text-xs text-muted-foreground">Saving palette…</div>
            )}
          </div>

          <div className="space-y-3">
            <div>
              <div className="font-medium">Baby Emoji Skin Tone</div>
              <div className="text-sm text-muted-foreground">
                Choose a skin tone for the baby emoji (DEI).
              </div>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
              {[
                { id: 'default' as const, label: 'Default', emoji: '👶' },
                { id: 'light' as const, label: 'Light', emoji: '👶🏻' },
                { id: 'medium-light' as const, label: 'Medium-Light', emoji: '👶🏼' },
                { id: 'medium' as const, label: 'Medium', emoji: '👶🏽' },
                { id: 'medium-dark' as const, label: 'Medium-Dark', emoji: '👶🏾' },
                { id: 'dark' as const, label: 'Dark', emoji: '👶🏿' },
              ].map((tone) => {
                const selected = skinTone === tone.id
                return (
                  <button
                    key={tone.id}
                    type="button"
                    onClick={() => handleSelectSkinTone(tone.id)}
                    className={
                      'flex flex-col items-center gap-2 rounded-lg border px-3 py-4 transition-colors hover:bg-accent ' +
                      (selected ? 'border-primary ring-2 ring-primary/30' : 'border-border')
                    }
                    aria-pressed={selected}
                    title={tone.label}
                  >
                    <div className="text-3xl">{tone.emoji}</div>
                    <div className="text-xs text-muted-foreground text-center">{tone.label}</div>
                  </button>
                )
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Data */}
      <Card>
        <CardHeader>
          <CardTitle>Data</CardTitle>
          <CardDescription>Export or delete your data</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button
            onClick={handleExportData}
            variant="outline"
            className="w-full"
          >
            <Download className="w-4 h-4 mr-2" />
            Export data to CSV
          </Button>

          <Button
            onClick={handleClearData}
            variant="destructive"
            className="w-full"
          >
            <Trash2 className="w-4 h-4 mr-2" />
            Clear all data
          </Button>
        </CardContent>
      </Card>

      {/* About */}
      <Card>
        <CardHeader>
          <CardTitle>About</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p><strong>Knock Knock</strong> - Baby Kick Tracker</p>
          <p>Version 1.0.0</p>
          <p>Built with Next.js, Supabase, and ❤️</p>
          <p className="text-xs pt-2">
            Built by Brian in Australia 🇦🇺
          </p>
        </CardContent>
      </Card>
    </div>
  )
}

