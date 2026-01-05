import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import type { AIInsights, Kick } from '@/lib/types'
import { calculatePregnancyWeekFromDueDate, getPregnancyLabel, getTypicalNowCopy } from '@/lib/pregnancy'
import { predictNextKick } from '@/lib/prediction'
import {
  buildRhythmBins,
  computeBaseline,
  computeStability,
  computeTrend,
  countDaysWithActivityInWindow,
  getHourlyDistributionTZ,
  getMostActiveTimeWindowTZ,
  getSuggestedCheckinWindow,
} from '@/lib/analytics'
import { endOfWeek, format, startOfWeek } from '@/lib/date'

const OPENAI_URL = 'https://api.openai.com/v1/chat/completions'

function round1(n: number): number {
  return Math.round(n * 10) / 10
}

function safeIso(d: Date | null): string | null {
  return d ? d.toISOString() : null
}

function buildAverages(kicks: Kick[]) {
  if (kicks.length === 0) return { daysTracked: 0, avgPerDay: 0, avgPerWeek: 0, avgPerMonth: 0 }

  const daySet = new Set<string>()
  for (const k of kicks) daySet.add(k.occurred_at.slice(0, 10))
  const daysTracked = Math.max(1, daySet.size)
  const total = kicks.length

  const avgPerDay = total / daysTracked
  // These are derived from the tracked days (not calendar weeks/months).
  const avgPerWeek = avgPerDay * 7
  const avgPerMonth = avgPerDay * 30

  return {
    daysTracked,
    avgPerDay: round1(avgPerDay),
    avgPerWeek: round1(avgPerWeek),
    avgPerMonth: round1(avgPerMonth),
  }
}

function getConfidenceReasoning(
  confidence: AIInsights['nextActivity'] extends infer T
    ? T extends { confidence: infer C }
      ? C
      : any
    : any,
  totalKicks: number,
  daysTracked: number,
  peakWindowLabel: string | null,
  stability: { label: string; peakShiftMinutes: number | null }
): string {
  if (confidence === 'insufficient-data') {
    return 'Not enough kick history yet to estimate a reliable timing pattern.'
  }

  const parts: string[] = []
  if (daysTracked >= 5) parts.push(`based on ${daysTracked} tracked day(s)`)
  if (totalKicks >= 30) parts.push(`${totalKicks} total kicks`)
  if (peakWindowLabel) parts.push(`consistent activity around ${peakWindowLabel}`)
  if (stability.label === 'stable') parts.push('timing has been consistent recently')
  if (stability.label === 'slightly-variable') parts.push('some day-to-day variation is present')
  if (stability.label === 'highly-variable') parts.push('timing varies more across days')

  if (parts.length === 0) return 'Based on your recent kick timing and pattern.'
  return `Reason: ${parts.join(', ')}.`
}

function getZonedWeekRangeKeys(now: Date, timeZone: string): { weekStartKey: string; weekEndKey: string } {
  const weekday = (d: Date) =>
    new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short' }).format(d)

  const dayKey = (d: Date) => {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(d)
    const map: Record<string, string> = {}
    for (const p of parts) map[p.type] = p.value
    return `${map.year}-${map.month}-${map.day}`
  }

  // Find Monday in user's timezone by stepping back day-by-day
  let start = new Date(now)
  for (let i = 0; i < 7; i++) {
    if (weekday(start) === 'Mon') break
    start = new Date(start.getTime() - 24 * 60 * 60 * 1000)
  }

  const end = new Date(start.getTime() + 6 * 24 * 60 * 60 * 1000)
  return { weekStartKey: dayKey(start), weekEndKey: dayKey(end) }
}

export async function POST(request: Request) {
  try {
    const apiKey = process.env.OPENAI_API_KEY
    if (!apiKey) {
      return NextResponse.json(
        { error: 'Missing server configuration (OPENAI_API_KEY).' },
        { status: 500 }
      )
    }

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const body = await request.json().catch(() => null)

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('due_date,email,timezone,default_activity_state')
      .eq('id', user.id)
      .maybeSingle()

    if (profileError) {
      return NextResponse.json({ error: profileError.message }, { status: 500 })
    }

    // Prefer due date supplied by client (Generate button), otherwise fallback to stored profile
    const dueDateFromClient =
      typeof (body as any)?.dueDate === 'string' ? (body as any).dueDate : null
    const dueDate = (dueDateFromClient ?? (profile?.due_date as any)) as string | null | undefined
    if (!dueDate) {
      return NextResponse.json(
        { error: 'Please set a due date first.' },
        { status: 400 }
      )
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
      return NextResponse.json({ error: 'Invalid due date format.' }, { status: 400 })
    }

    // Persist due date if provided
    if (dueDateFromClient) {
      if (!user.email) {
        return NextResponse.json({ error: 'Missing user email.' }, { status: 400 })
      }
      const { error: upsertError } = await supabase
        .from('profiles')
        .upsert(
          {
            id: user.id,
            email: (profile as any)?.email ?? user.email,
            timezone: (profile as any)?.timezone ?? 'UTC',
            due_date: dueDateFromClient,
          },
          { onConflict: 'id' }
        )
      if (upsertError) {
        return NextResponse.json({ error: upsertError.message }, { status: 500 })
      }
    }

    const { data: kicks, error: kicksError } = await supabase
      .from('kicks')
      .select('*')
      .eq('user_id', user.id)
      .order('occurred_at', { ascending: false })
      .limit(5000)

    if (kicksError) {
      return NextResponse.json({ error: kicksError.message }, { status: 500 })
    }

    const kickList = (kicks ?? []) as Kick[]
    const pregnancyWeek = calculatePregnancyWeekFromDueDate(dueDate)
    const pregnancyLabel = getPregnancyLabel(pregnancyWeek)
    const typicalNow = getTypicalNowCopy(pregnancyWeek)

    const timeZone = (profile as any)?.timezone || 'UTC'
    const defaultActivityStateRaw = (profile as any)?.default_activity_state
    const defaultActivityState: 'resting' | 'standard' | 'active' =
      defaultActivityStateRaw === 'standard' || defaultActivityStateRaw === 'active' ? defaultActivityStateRaw : 'resting'

    const activityBreakdown: Record<'resting' | 'standard' | 'active', number> = {
      resting: 0,
      standard: 0,
      active: 0,
    }
    for (const k of kickList) {
      const s = (k as any).activity_state
      if (s === 'standard') activityBreakdown.standard++
      else if (s === 'active') activityBreakdown.active++
      else activityBreakdown.resting++ // includes null/unknown => resting (backfill behavior)
    }

    const prediction = predictNextKick(kickList)
    const hourly = getHourlyDistributionTZ(kickList, timeZone)
    const peakWindow = getMostActiveTimeWindowTZ(kickList, 14, timeZone)
    const averages = buildAverages(kickList)
    const rhythm = buildRhythmBins(kickList, 14, 60, new Date(), timeZone)
    const suggested = getSuggestedCheckinWindow(rhythm)
    const windowDays = suggested
      ? countDaysWithActivityInWindow(kickList, suggested, 7, new Date(), timeZone)
      : { daysWithActivity: 0, daysTotal: 0 }
    const stability = computeStability(kickList, 14, new Date(), timeZone)
    const baseline = computeBaseline(kickList, 14, new Date(), timeZone)
    const trend = computeTrend(kickList, 5, new Date(), timeZone)

    const topPeakHours = hourly
      .slice()
      .sort((a, b) => b.count - a.count)
      .slice(0, 3)
      .map((h) => ({ hour: h.hour, probability: h.percentage }))

    const baseStats: AIInsights['stats'] = {
      totalKicks: kickList.length,
      daysTracked: averages.daysTracked,
      avgPerDay: averages.avgPerDay,
      avgPerWeek: averages.avgPerWeek,
      avgPerMonth: averages.avgPerMonth,
      lastKickAt: kickList[0]?.occurred_at ?? null,
      probabilityNext30Min: prediction.probabilityNext30Min,
      probabilityNext60Min: prediction.probabilityNext60Min,
      topPeakHours,
    }

    // Weekly narrative cache (hybrid): store weekly summary if missing/stale.
    const now = new Date()
    const { weekStartKey, weekEndKey } = getZonedWeekRangeKeys(now, timeZone)

    let weeklySummary: AIInsights['weeklySummary'] | undefined = undefined
    try {
      const { data: existing } = await supabase
        .from('ai_weekly_summaries')
        .select('summary,created_at,pregnancy_week,week_start,week_end')
        .eq('user_id', user.id)
        .eq('week_start', weekStartKey)
        .maybeSingle()

      if (existing?.summary) {
        weeklySummary = {
          weekStart: existing.week_start,
          weekEnd: existing.week_end,
          pregnancyWeek: existing.pregnancy_week,
          summary: existing.summary,
          cached: true,
          generated_at: existing.created_at,
        }
      }
    } catch {
      // If table doesn't exist yet, ignore; app can still return on-demand insights.
    }

    const prompt = [
      `You are a supportive pregnancy kick-tracking assistant. You analyze patterns and provide friendly, actionable insights.`,
      ``,
      `IMPORTANT SAFETY RULES:`,
      `- Do NOT provide medical advice or diagnosis.`,
      `- Do NOT say anything alarming.`,
      `- If you mention caution, do it gently and suggest contacting a healthcare provider.`,
      `- Keep responses concise, reassuring, and practical.`,
      `- If enough data exists, you may compare movement patterns across user activity contexts (Resting/Standard/Active) in a gentle, observational way.`,
      ``,
      `PREGNANCY: ${pregnancyLabel} (due date: ${dueDate}).`,
      ``,
      `KICK DATA (most recent first):`,
      `- totalKicks: ${baseStats.totalKicks}`,
      `- daysTracked: ${baseStats.daysTracked}`,
      `- avgPerDay: ${baseStats.avgPerDay}`,
      `- avgPerWeek: ${baseStats.avgPerWeek}`,
      `- avgPerMonth: ${baseStats.avgPerMonth}`,
      `- lastKickAt: ${baseStats.lastKickAt ?? 'none'}`,
      `- peakHoursTop3: ${topPeakHours.map(p => `${p.hour}:00 (${p.probability}%)`).join(', ') || 'none'}`,
      `- mostActive2HourWindow: ${peakWindow ? peakWindow.label : 'unknown'}`,
      `- stability: ${stability.label} (peakShiftMinutes: ${stability.peakShiftMinutes ?? 'n/a'})`,
      `- trend: ${trend.deltaPct === null ? 'n/a' : `${trend.deltaPct}%`} (last 5 vs previous 5 days)`,
      `- baseline: ${baseline.label}`,
      `- activityContextDefault: ${defaultActivityState}`,
      `- activityContextBreakdown: resting=${activityBreakdown.resting}, standard=${activityBreakdown.standard}, active=${activityBreakdown.active}`,
      `- suggestedCheckInWindow: ${suggested?.label ?? 'n/a'} (seen ${windowDays.daysWithActivity}/${windowDays.daysTotal} recent tracked day(s))`,
      `- nextKickPrediction: ${safeIso(prediction.nextKickTime) ?? 'unknown'}`,
      `- probabilityNext30Min: ${baseStats.probabilityNext30Min}%`,
      `- probabilityNext60Min: ${baseStats.probabilityNext60Min}%`,
      ``,
      `Return ONLY valid JSON with this shape:`,
      `{`,
      `  "summary": string,`,
      `  "kickAnalysis": string,`,
      `  "activityPrediction": string,`,
      `  "recommendations": string[],`,
      `  "cautions": string[]`,
      `}`,
    ].join('\n')

    const aiRes = await fetch(OPENAI_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o',
        temperature: 0.4,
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

    let parsed: any = null
    try {
      parsed = JSON.parse(content)
    } catch {
      return NextResponse.json({ error: 'AI returned non-JSON output.' }, { status: 502 })
    }

    const response: AIInsights = {
      pregnancyWeek,
      pregnancyLabel,
      summary: String(parsed.summary ?? ''),
      kickAnalysis: String(parsed.kickAnalysis ?? ''),
      activityPrediction: String(parsed.activityPrediction ?? ''),
      stats: baseStats,
      recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations.map(String) : [],
      cautions: Array.isArray(parsed.cautions) ? parsed.cautions.map(String) : [],
      typicalNow,
      rhythm: {
        binMinutes: rhythm.binMinutes,
        bins: rhythm.bins,
        max: rhythm.max,
        windowLabel: suggested?.label ?? null,
        windowDaysWithActivity: suggested ? windowDays.daysWithActivity : null,
        windowDaysTotal: suggested ? windowDays.daysTotal : null,
      },
      stability: {
        label: stability.label,
        summary: stability.summary,
        dailyStdDev: stability.dailyStdDev,
        peakShiftMinutes: stability.peakShiftMinutes,
      },
      trend: {
        summary: trend.summary,
        deltaPct5d: trend.deltaPct,
        baseline: {
          label: baseline.label,
          summary: baseline.summary,
          zScore: baseline.zScore,
        },
      },
      nextActivity: {
        confidence: prediction.confidence,
        reasoning: getConfidenceReasoning(
          prediction.confidence,
          baseStats.totalKicks,
          baseStats.daysTracked,
          peakWindow?.label ?? null,
          { label: stability.label, peakShiftMinutes: stability.peakShiftMinutes }
        ),
      },
      suggestedCheckIn: {
        windowLabel: suggested?.label ?? null,
        reason: suggested
          ? `Suggested from your recent rhythm (seen on ${windowDays.daysWithActivity}/${windowDays.daysTotal} recent tracked day(s)).`
          : 'Track a few more kicks to unlock a personalized check-in window.',
      },
      activityContext: {
        defaultActivityState,
        breakdown: activityBreakdown,
      },
      explainability: {
        daysWindow: rhythm.daysWindow,
        kicksUsed: rhythm.kicksUsed,
        daysWithData: rhythm.daysWithData,
        ignored: [
          `Only kicks from the last ${rhythm.daysWindow} days are used for rhythm.`,
          'Days with no recorded kicks are not treated as “zero activity” (they may simply be untracked).',
          'AI text is informational and not medical advice.',
        ],
      },
      weeklySummary,
      generated_at: new Date().toISOString(),
    }

    // If weekly summary missing and the table exists, generate a weekly narrative and store it.
    if (!weeklySummary) {
      try {
        const weeklyPrompt = [
          `Write ONE calm paragraph titled “This week in movement” (no bullet points).`,
          `Keep it reassuring and observational. No medical advice.`,
          ``,
          `PREGNANCY: ${pregnancyLabel} (due date: ${dueDate}).`,
          `WEEK RANGE: ${weekStartKey} to ${weekEndKey}`,
          `STATS: avgPerDay=${baseStats.avgPerDay}, stability=${stability.label}, suggestedWindow=${suggested?.label ?? 'n/a'}, trend=${trend.summary}`,
        ].join('\n')

        const weeklyRes = await fetch(OPENAI_URL, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'gpt-4o',
            temperature: 0.4,
            response_format: { type: 'json_object' },
            messages: [
              { role: 'system', content: 'You are a helpful assistant.' },
              {
                role: 'user',
                content:
                  `${weeklyPrompt}\n\nReturn ONLY valid JSON: {\"weeklySummary\": \"...\"}`,
              },
            ],
          }),
        })

        const weeklyJson = await weeklyRes.json().catch(() => null)
        const weeklyContent = weeklyJson?.choices?.[0]?.message?.content
        if (weeklyRes.ok && typeof weeklyContent === 'string') {
          const parsedWeekly = JSON.parse(weeklyContent)
          const text = String(parsedWeekly.weeklySummary ?? '').trim()
          if (text) {
            await supabase
              .from('ai_weekly_summaries')
              .upsert(
                {
                  user_id: user.id,
                  week_start: weekStartKey,
                  week_end: weekEndKey,
                  pregnancy_week: pregnancyWeek,
                  summary: text,
                },
                { onConflict: 'user_id,week_start' }
              )

            response.weeklySummary = {
              weekStart: weekStartKey,
              weekEnd: weekEndKey,
              pregnancyWeek,
              summary: text,
              cached: false,
              generated_at: new Date().toISOString(),
            }
          }
        }
      } catch {
        // best-effort
      }
    }

    return NextResponse.json(response)
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message ?? 'Unexpected error' },
      { status: 500 }
    )
  }
}


