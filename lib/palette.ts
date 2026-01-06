export type ThemePaletteId = 'sage' | 'classic' | 'rose' | 'lavender' | 'peach' | 'baby'

export const PALETTE_STORAGE_KEY = 'kk_theme_palette'

export const PALETTES: Array<{
  id: ThemePaletteId
  name: string
  description: string
  swatches: { primary: string; accent: string }
}> = [
  {
    id: 'sage',
    name: 'Sage + Blush',
    description: 'Soft, calm, and maternal.',
    swatches: { primary: '#10B981', accent: '#F9A8D4' },
  },
  {
    id: 'classic',
    name: 'Classic Blue',
    description: 'The original theme.',
    swatches: { primary: '#3B82F6', accent: '#FACC15' },
  },
  {
    id: 'rose',
    name: 'Soft Rose',
    description: 'Warm and gentle.',
    swatches: { primary: '#F472B6', accent: '#FDBA74' },
  },
  {
    id: 'lavender',
    name: 'Lavender Calm',
    description: 'Dreamy and modern.',
    swatches: { primary: '#A78BFA', accent: '#93C5FD' },
  },
  {
    id: 'peach',
    name: 'Peach + Coral',
    description: 'Friendly and bright.',
    swatches: { primary: '#FB7185', accent: '#FDBA74' },
  },
  {
    id: 'baby',
    name: 'Baby Blue + Pink',
    description: 'Classic baby colors, toned down.',
    swatches: { primary: '#60A5FA', accent: '#F9A8D4' },
  },
]

export function applyThemePalette(palette: ThemePaletteId) {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.palette = palette
}

export function readStoredPalette(): ThemePaletteId | null {
  if (typeof window === 'undefined') return null
  const v = window.localStorage.getItem(PALETTE_STORAGE_KEY)
  if (!v) return null
  if (PALETTES.some((p) => p.id === v)) return v as ThemePaletteId
  return null
}

export function storePalette(palette: ThemePaletteId) {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(PALETTE_STORAGE_KEY, palette)
}


