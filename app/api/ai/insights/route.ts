import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import type { AIInsights, Kick } from '@/lib/types'
import { calculatePregnancyWeekFromDueDate, getPregnancyLabel } from '@/lib/pregnancy'
import { predictNextKick } from '@/lib/prediction'
import { getHourlyDistribution, getMostActiveTimeWindow } from '@/lib/analytics'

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
      .select('due_date,email,timezone')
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

    const prediction = predictNextKick(kickList)
    const hourly = getHourlyDistribution(kickList)
    const peakWindow = getMostActiveTimeWindow(kickList)
    const averages = buildAverages(kickList)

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

    const prompt = [
      `You are a supportive pregnancy kick-tracking assistant. You analyze patterns and provide friendly, actionable insights.`,
      ``,
      `IMPORTANT SAFETY RULES:`,
      `- Do NOT provide medical advice or diagnosis.`,
      `- Do NOT say anything alarming.`,
      `- If you mention caution, do it gently and suggest contacting a healthcare provider.`,
      `- Keep responses concise, reassuring, and practical.`,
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
      generated_at: new Date().toISOString(),
    }

    return NextResponse.json(response)
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message ?? 'Unexpected error' },
      { status: 500 }
    )
  }
}


