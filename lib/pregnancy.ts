const MS_PER_DAY = 1000 * 60 * 60 * 24

export function calculatePregnancyWeekFromDueDate(dueDate: string, now: Date = new Date()): number {
  // Due date is considered week 40.
  const due = new Date(dueDate)
  if (Number.isNaN(due.getTime())) return 0

  const daysUntilDue = Math.ceil((due.getTime() - now.getTime()) / MS_PER_DAY)
  const weeksUntilDue = Math.ceil(daysUntilDue / 7)
  const week = 40 - weeksUntilDue

  return clampInt(week, 0, 42)
}

export function getPregnancyLabel(week: number): string {
  const trimester =
    week < 14 ? '1st trimester' : week < 28 ? '2nd trimester' : '3rd trimester'
  return `Week ${week} • ${trimester}`
}

export function getTrimesterProgress(week: number): { trimester: 1 | 2 | 3; progress0to1: number } {
  const w = clampInt(week, 0, 42)
  const trimester: 1 | 2 | 3 = w < 14 ? 1 : w < 28 ? 2 : 3

  const start = trimester === 1 ? 0 : trimester === 2 ? 14 : 28
  const end = trimester === 1 ? 14 : trimester === 2 ? 28 : 40
  const progress0to1 = Math.max(0, Math.min(1, (w - start) / Math.max(1, end - start)))

  return { trimester, progress0to1 }
}

export function getTypicalNowCopy(week: number): { headline: string; bullets: string[]; sentence: string } {
  const w = clampInt(week, 0, 42)

  // Informational, non-prescriptive, non-alarming copy.
  if (w < 20) {
    return {
      headline: `What’s typical right now`,
      bullets: [
        'Movement can be subtle and may come and go.',
        'Patterns are still emerging and may be inconsistent.',
      ],
      sentence: 'As tracking continues, your baby’s rhythm often becomes easier to notice.',
    }
  }

  if (w < 28) {
    return {
      headline: `What’s typical right now`,
      bullets: [
        'Many babies start showing clearer daily rhythms.',
        'You may notice bursts of activity followed by quieter stretches.',
      ],
      sentence: 'Seeing a pattern begin to form can be a reassuring sign of routine.',
    }
  }

  if (w < 33) {
    return {
      headline: `What’s typical right now`,
      bullets: [
        `At ${w} weeks, many babies show stronger but more predictable movement patterns.`,
        'Longer quiet periods between bursts can be normal as space decreases.',
      ],
      sentence: 'It’s common for activity to cluster around a couple of daily windows.',
    }
  }

  if (w < 37) {
    return {
      headline: `What’s typical right now`,
      bullets: [
        'Movement often feels strong and more routine day-to-day.',
        'You may notice fewer “big” flips and more rolls, stretches, or pushes.',
      ],
      sentence: 'Consistency of timing can become more noticeable in late pregnancy.',
    }
  }

  return {
    headline: `What’s typical right now`,
    bullets: [
      'Many babies have an established daily routine by this stage.',
      'Activity may come in familiar bursts with quieter periods in between.',
    ],
    sentence: 'Tracking your personal baseline can help you notice what’s normal for you.',
  }
}

function clampInt(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(n)))
}

export function getBabyFruitSize(week: number): { name: string } | null {
  // Standard pregnancy fruit/vegetable size comparisons
  const fruitMap: Record<number, string> = {
    4: 'Poppy Seed',
    5: 'Sesame Seed',
    6: 'Sweet Pea',
    7: 'Blueberry',
    8: 'Raspberry',
    9: 'Cherry',
    10: 'Strawberry',
    11: 'Lime',
    12: 'Lemon',
    13: 'Peach',
    14: 'Orange',
    15: 'Apple',
    16: 'Avocado',
    17: 'Pear',
    18: 'Cucumber',
    19: 'Banana',
    20: 'Mango',
    21: 'Grapes',
    22: 'Coconut',
    23: 'Eggplant',
    24: 'Corn',
    25: 'Cauliflower',
    26: 'Lettuce',
    27: 'Cabbage',
    28: 'Pineapple',
    29: 'Butternut Squash',
    30: 'Zucchini',
    31: 'Coconut',
    32: 'Papaya',
    33: 'Pineapple',
    34: 'Cantaloupe',
    35: 'Honeydew',
    36: 'Papaya',
    37: 'Pumpkin',
    38: 'Watermelon',
    39: 'Watermelon',
    40: 'Watermelon',
  }
  
  const name = fruitMap[week]
  return name ? { name } : null
}


