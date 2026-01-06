import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { calculatePregnancyWeekFromDueDate, getPregnancyLabel, getTypicalNowCopy } from '@/lib/pregnancy'
import type { Kick } from '@/lib/types'
import { buildRhythmBins, getMostActiveTimeWindowTZ } from '@/lib/analytics'

const OPENAI_URL = 'https://api.openai.com/v1/chat/completions'

function getZonedDayKey(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const map: Record<string, string> = {}
  for (const p of parts) map[p.type] = p.value
  return `${map.year}-${map.month}-${map.day}`
}

export async function GET() {
  try {
    const apiKey = process.env.OPENAI_API_KEY
    if (!apiKey) {
      return NextResponse.json({ error: 'Missing server configuration (OPENAI_API_KEY).' }, { status: 500 })
    }

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('due_date,timezone')
      .eq('id', user.id)
      .maybeSingle()

    if (profileError) return NextResponse.json({ error: profileError.message }, { status: 500 })

    const dueDate = profile?.due_date as string | null | undefined
    if (!dueDate) {
      return NextResponse.json({ error: 'Please set a due date first.' }, { status: 400 })
    }

    const timeZone = (profile as any)?.timezone || 'UTC'
    const now = new Date()
    const dayKey = getZonedDayKey(now, timeZone)
    const pregnancyWeek = calculatePregnancyWeekFromDueDate(dueDate)
    const pregnancyLabel = getPregnancyLabel(pregnancyWeek)

    // Try cache first (if table exists and within 4 hours)
    try {
      const { data: cached } = await supabase
        .from('ai_daily_typical')
        .select('headline,bullets,sentence,created_at,pregnancy_week,day_key')
        .eq('user_id', user.id)
        .eq('day_key', dayKey)
        .maybeSingle()

      if (cached?.headline && cached?.sentence && cached?.bullets && cached.created_at) {
        const cacheAge = Date.now() - new Date(cached.created_at).getTime()
        const fourHoursMs = 4 * 60 * 60 * 1000

        if (cacheAge < fourHoursMs) {
          return NextResponse.json({
            pregnancyWeek: cached.pregnancy_week,
            pregnancyLabel,
            headline: cached.headline,
            bullets: cached.bullets,
            sentence: cached.sentence,
            cached: true,
            generated_at: cached.created_at,
          })
        }
      }
    } catch {
      // ignore missing table; fall back to on-demand without caching
    }

    // Build small data context (not raw timestamps)
    const { data: kicks, error: kicksError } = await supabase
      .from('kicks')
      .select('occurred_at')
      .eq('user_id', user.id)
      .order('occurred_at', { ascending: false })
      .limit(2000)

    if (kicksError) return NextResponse.json({ error: kicksError.message }, { status: 500 })

    const kickList = (kicks ?? []) as Pick<Kick, 'occurred_at'>[]
    const rhythm = buildRhythmBins(kickList as any, 14, 60, now, timeZone)
    const peakWindow = getMostActiveTimeWindowTZ(kickList as any, 14, timeZone, now)

    // Calculate today + recent daily counts (timezone-aware)
    const todayKey = getZonedDayKey(now, timeZone)
    const yesterday = new Date(now)
    yesterday.setDate(yesterday.getDate() - 1)
    const yesterdayKey = getZonedDayKey(yesterday, timeZone)
    const dayBefore = new Date(now)
    dayBefore.setDate(dayBefore.getDate() - 2)
    const dayBeforeKey = getZonedDayKey(dayBefore, timeZone)

    const dailyCounts = new Map<string, number>()
    kickList.forEach((k) => {
      const key = getZonedDayKey(new Date(k.occurred_at), timeZone)
      dailyCounts.set(key, (dailyCounts.get(key) || 0) + 1)
    })

    const todayCount = dailyCounts.get(todayKey) || 0
    const yesterdayCount = dailyCounts.get(yesterdayKey) || 0
    const dayBeforeCount = dailyCounts.get(dayBeforeKey) || 0

    const baseline = getTypicalNowCopy(pregnancyWeek)

    const prompt = [
      `Write a short, reassuring "What's typical right now" context for ${pregnancyLabel}.`,
      `It must be informational only (no medical advice, no prescriptive language).`,
      `Make it feel fresh for today using the user's data context, but never alarming.`,
      `Weave in today's activity naturally if it's noteworthy (high, low, or steady).`,
      ``,
      `USER DATA CONTEXT:`,
      `- kicksToday: ${todayCount}`,
      `- kicksYesterday: ${yesterdayCount}`,
      `- kicksDayBefore: ${dayBeforeCount}`,
      `- daysWindow: ${rhythm.daysWindow}`,
      `- kicksUsed: ${rhythm.kicksUsed}`,
      `- daysWithData: ${rhythm.daysWithData}`,
      `- mostActive2hWindow: ${peakWindow?.label ?? 'unknown'}`,
      ``,
      `BASELINE COPY (you may paraphrase):`,
      `- bullets: ${baseline.bullets.join(' | ')}`,
      `- sentence: ${baseline.sentence}`,
      ``,
      `Return ONLY valid JSON with this shape:`,
      `{ "headline": string, "bullets": string[], "sentence": string }`,
    ].join('\n')

    const aiRes = await fetch(OPENAI_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o',
        temperature: 0.6,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: 'You are a helpful assistant.' },
          { role: 'user', content: prompt },
        ],
      }),
    })

    const aiJson = await aiRes.json().catch(() => null)
    if (!aiRes.ok) {
      const errMsg = aiJson?.error?.message ?? 'OpenAI request failed'
      return NextResponse.json({ error: errMsg }, { status: 502 })
    }

    const content = aiJson?.choices?.[0]?.message?.content
    if (typeof content !== 'string') {
      return NextResponse.json({ error: 'Invalid AI response.' }, { status: 502 })
    }

    let parsed: any
    try {
      parsed = JSON.parse(content)
    } catch {
      return NextResponse.json({ error: 'AI returned non-JSON output.' }, { status: 502 })
    }

    const response = {
      pregnancyWeek,
      pregnancyLabel,
      headline: String(parsed.headline ?? 'What’s typical right now'),
      bullets: Array.isArray(parsed.bullets) ? parsed.bullets.map(String).slice(0, 3) : baseline.bullets,
      sentence: String(parsed.sentence ?? baseline.sentence),
      cached: false,
      generated_at: new Date().toISOString(),
    }

    // Best-effort cache write
    try {
      await supabase
        .from('ai_daily_typical')
        .upsert(
          {
            user_id: user.id,
            day_key: dayKey,
            pregnancy_week: pregnancyWeek,
            headline: response.headline,
            bullets: response.bullets,
            sentence: response.sentence,
          },
          { onConflict: 'user_id,day_key' }
        )
    } catch {
      // ignore
    }

    return NextResponse.json(response)
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? 'Unexpected error' }, { status: 500 })
  }
}


