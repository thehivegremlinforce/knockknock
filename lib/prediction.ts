import type { Kick, PredictionResult } from '@/lib/types'
import { parseISO, addHours, isAfter, isBefore, startOfHour } from '@/lib/date'
import { mean, median, standardDeviation } from 'simple-statistics'

/**
 * Predict next kick time using statistical time series analysis
 */
export function predictNextKick(kicks: Kick[]): PredictionResult {
  // Need at least 10 kicks for meaningful prediction
  if (kicks.length < 10) {
    return {
      nextKickTime: null,
      confidence: 'insufficient-data',
      probabilityNext30Min: 0,
      probabilityNext60Min: 0,
      topPeakHours: [],
    }
  }

  const now = new Date()
  
  // Build hourly distribution
  const hourlyData = buildHourlyDistribution(kicks)
  const topPeakHours = identifyPeakHours(hourlyData, 3)
  
  // Calculate inter-kick intervals for recent kicks (last 50)
  const recentKicks = kicks.slice(0, Math.min(50, kicks.length))
  const intervals = calculateInterKickIntervals(recentKicks)
  
  // Find next predicted time based on peak hours
  const nextKickTime = findNextPredictedTime(now, topPeakHours, intervals)
  
  // Calculate confidence based on data quality and pattern consistency
  const confidence = calculateConfidence(kicks, hourlyData, intervals)
  
  // Calculate probabilities for near-term windows
  const { prob30, prob60 } = calculateNearTermProbabilities(
    now,
    kicks,
    hourlyData,
    intervals
  )

  return {
    nextKickTime,
    confidence,
    probabilityNext30Min: Math.round(prob30),
    probabilityNext60Min: Math.round(prob60),
    topPeakHours,
  }
}

/**
 * Build hourly probability distribution
 */
function buildHourlyDistribution(kicks: Kick[]): Map<number, number> {
  const hourCounts = new Map<number, number>()
  
  for (let i = 0; i < 24; i++) {
    hourCounts.set(i, 0)
  }

  kicks.forEach(kick => {
    const hour = parseISO(kick.occurred_at).getHours()
    hourCounts.set(hour, (hourCounts.get(hour) || 0) + 1)
  })

  return hourCounts
}

/**
 * Identify top N peak hours
 */
function identifyPeakHours(
  hourlyData: Map<number, number>,
  topN: number = 3
): Array<{ hour: number; count: number; probability: number }> {
  const total = Array.from(hourlyData.values()).reduce((sum, count) => sum + count, 0)
  
  const hours = Array.from(hourlyData.entries())
    .map(([hour, count]) => ({
      hour,
      count,
      probability: total > 0 ? (count / total) * 100 : 0,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, topN)

  return hours
}

/**
 * Calculate inter-kick intervals in minutes
 */
function calculateInterKickIntervals(kicks: Kick[]): number[] {
  if (kicks.length < 2) return []

  const sortedKicks = [...kicks].sort((a, b) => 
    new Date(a.occurred_at).getTime() - new Date(b.occurred_at).getTime()
  )

  const intervals: number[] = []

  for (let i = 1; i < sortedKicks.length; i++) {
    const diff = (new Date(sortedKicks[i].occurred_at).getTime() - 
                  new Date(sortedKicks[i - 1].occurred_at).getTime()) / (1000 * 60)
    
    // Only include intervals less than 3 hours
    if (diff < 180) {
      intervals.push(diff)
    }
  }

  return intervals
}

/**
 * Find next predicted kick time
 */
function findNextPredictedTime(
  now: Date,
  peakHours: Array<{ hour: number; count: number; probability: number }>,
  intervals: number[]
): Date | null {
  if (peakHours.length === 0) return null

  const currentHour = now.getHours()
  
  // Check if we're currently in a peak hour
  const inPeakHour = peakHours.some(p => p.hour === currentHour)
  
  if (inPeakHour && intervals.length > 0) {
    // Use average interval to predict next kick
    const avgInterval = mean(intervals)
    return addHours(now, avgInterval / 60)
  }

  // Find next peak hour
  const todayPeaks = peakHours
    .map(p => {
      const peakTime = new Date(now)
      peakTime.setHours(p.hour, 0, 0, 0)
      return peakTime
    })
    .filter(time => isAfter(time, now))
    .sort((a, b) => a.getTime() - b.getTime())

  if (todayPeaks.length > 0) {
    return todayPeaks[0]
  }

  // Next peak is tomorrow
  const tomorrowPeak = new Date(now)
  tomorrowPeak.setDate(tomorrowPeak.getDate() + 1)
  tomorrowPeak.setHours(peakHours[0].hour, 0, 0, 0)
  return tomorrowPeak
}

/**
 * Calculate confidence level
 */
function calculateConfidence(
  kicks: Kick[],
  hourlyData: Map<number, number>,
  intervals: number[]
): 'high' | 'medium' | 'low' | 'insufficient-data' {
  if (kicks.length < 10) return 'insufficient-data'
  if (kicks.length < 20) return 'low'

  const total = kicks.length
  const maxHourCount = Math.max(...Array.from(hourlyData.values()))
  const topHourPercentage = (maxHourCount / total) * 100

  // Get top 3 hours to assess overall pattern strength
  const sortedHours = Array.from(hourlyData.values()).sort((a, b) => b - a)
  const top3Percentage = ((sortedHours[0] + sortedHours[1] + sortedHours[2]) / total) * 100

  // Check pattern consistency - much more lenient thresholds
  const hasStrongPattern = topHourPercentage > 10 // Single hour has 10%+ of kicks
  const hasModeratePattern = top3Percentage > 30 // Top 3 hours account for 30%+
  const hasIntervals = intervals.length > 5
  
  // With 100+ kicks, you have substantial data - high confidence with any pattern
  if (kicks.length >= 100) {
    if (hasModeratePattern) return 'high'
    if (topHourPercentage > 8) return 'high'
    return 'medium' // Even without strong patterns, 100+ kicks = at least medium
  }
  
  if (hasIntervals && intervals.length > 10) {
    const intervalStdDev = standardDeviation(intervals)
    const intervalMean = mean(intervals)
    const coefficientOfVariation = intervalStdDev / intervalMean

    // High confidence with 60+ kicks and reasonable patterns
    if (kicks.length >= 60 && coefficientOfVariation < 1.5 && hasModeratePattern) return 'high'
    if (kicks.length >= 70 && hasStrongPattern) return 'high'
    if (kicks.length >= 80 && hasModeratePattern) return 'high'
    
    // Medium confidence
    if (kicks.length >= 30 && coefficientOfVariation < 2.0 && hasModeratePattern) return 'medium'
    if (kicks.length >= 40 && topHourPercentage > 8) return 'medium'
    if (kicks.length >= 50) return 'medium' // 50+ kicks always at least medium
  }

  // Fallback to pattern-based confidence
  if (kicks.length >= 40 && hasModeratePattern) return 'medium'
  if (kicks.length >= 50) return 'medium'
  
  return 'low'
}

/**
 * Calculate near-term probabilities (next 30 min, next 60 min)
 */
function calculateNearTermProbabilities(
  now: Date,
  kicks: Kick[],
  hourlyData: Map<number, number>,
  intervals: number[]
): { prob30: number; prob60: number } {
  const currentHour = now.getHours()
  const nextHour = (currentHour + 1) % 24
  
  const total = kicks.length
  const currentHourCount = hourlyData.get(currentHour) || 0
  const nextHourCount = hourlyData.get(nextHour) || 0
  
  // Base probability on hourly distribution (stronger weight)
  const baseProb = Math.min(((currentHourCount + nextHourCount) / total) * 100, 60)

  // Adjust based on recent pattern
  if (intervals.length > 5) {
    const recentKick = kicks[0]
    const timeSinceLastKick = (now.getTime() - new Date(recentKick.occurred_at).getTime()) / (1000 * 60)
    const avgInterval = mean(intervals)
    const medianInterval = median(intervals)

    // If we're approaching average interval, increase probability
    const intervalRatio = timeSinceLastKick / avgInterval
    
    let prob30 = baseProb
    let prob60 = baseProb * 1.5

    if (intervalRatio > 0.6 && intervalRatio < 1.4) {
      // We're in the typical window - boost probability significantly
      prob30 = Math.min(baseProb * 3 + 20, 70)
      prob60 = Math.min(baseProb * 3.5 + 25, 85)
    } else if (intervalRatio >= 1.4 && intervalRatio < 2.0) {
      // Overdue - high probability
      prob30 = Math.min(baseProb * 2.5 + 30, 80)
      prob60 = Math.min(baseProb * 3 + 35, 90)
    } else if (intervalRatio < 0.4) {
      // Too soon
      prob30 = Math.min(baseProb * 0.3, 15)
      prob60 = Math.min(baseProb * 0.6, 30)
    } else {
      // Moderate timing
      prob30 = Math.min(baseProb * 1.5, 45)
      prob60 = Math.min(baseProb * 2, 60)
    }

    return {
      prob30: Math.max(0, Math.min(100, prob30)),
      prob60: Math.max(0, Math.min(100, prob60)),
    }
  }

  // Fallback to simple hourly probability (boosted for better UX)
  return {
    prob30: Math.max(0, Math.min(100, baseProb * 1.2)),
    prob60: Math.max(0, Math.min(100, baseProb * 1.8)),
  }
}

