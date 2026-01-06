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

export function getBabyFruitSize(week: number): { emoji: string; name: string } | null {
  // Standard pregnancy fruit/vegetable size comparisons
  const fruitMap: Record<number, { emoji: string; name: string }> = {
    // Tiny seeds don't have perfect emoji matches; use simple seed-like dots/sprout.
    4: { emoji: '⚫️', name: 'Poppy Seed' },
    5: { emoji: '⚪️', name: 'Sesame Seed' },
    6: { emoji: '🫛', name: 'Sweet Pea' },
    7: { emoji: '🫐', name: 'Blueberry' },
    8: { emoji: '🫐', name: 'Raspberry' }, // closest available berry emoji
    9: { emoji: '🍒', name: 'Cherry' },
    10: { emoji: '🍓', name: 'Strawberry' },
    11: { emoji: '🟢', name: 'Lime' }, // no lime emoji; use green dot
    12: { emoji: '🍋', name: 'Lemon' },
    13: { emoji: '🍑', name: 'Peach' },
    14: { emoji: '🍊', name: 'Orange' },
    15: { emoji: '🍎', name: 'Apple' },
    16: { emoji: '🥑', name: 'Avocado' },
    17: { emoji: '🍐', name: 'Pear' },
    18: { emoji: '🥒', name: 'Cucumber' },
    19: { emoji: '🍌', name: 'Banana' },
    20: { emoji: '🥭', name: 'Mango' },
    21: { emoji: '🍇', name: 'Grapes' },
    22: { emoji: '🥥', name: 'Coconut' },
    23: { emoji: '🍆', name: 'Eggplant' },
    24: { emoji: '🌽', name: 'Corn' },
    25: { emoji: '🥦', name: 'Cauliflower' }, // closest available crucifer emoji
    26: { emoji: '🥬', name: 'Lettuce' },
    27: { emoji: '🥬', name: 'Cabbage' },
    28: { emoji: '🍍', name: 'Pineapple' },
    29: { emoji: '🎃', name: 'Butternut Squash' }, // closest available squash emoji
    30: { emoji: '🥒', name: 'Zucchini' }, // closest available
    31: { emoji: '🥥', name: 'Coconut' },
    32: { emoji: '🥭', name: 'Papaya' }, // closest available tropical fruit emoji
    33: { emoji: '🍍', name: 'Pineapple' },
    34: { emoji: '🍈', name: 'Cantaloupe' },
    35: { emoji: '🍈', name: 'Honeydew' }, // no separate honeydew emoji
    36: { emoji: '🥭', name: 'Papaya' },
    37: { emoji: '🎃', name: 'Pumpkin' },
    38: { emoji: '🍉', name: 'Watermelon' },
    39: { emoji: '🍉', name: 'Watermelon' },
    40: { emoji: '🍉', name: 'Watermelon' },
  }
  
  return fruitMap[week] || null
}


