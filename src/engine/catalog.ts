import styleData from '../data/styleCards.json'
import contentData from '../data/contentCards.json'
import engineData from '../data/enginePresets.json'
import type {
  AspectRatioOption,
  AvoidConstraintOption,
  CategoryId,
  CategoryPreset,
  ContentTemplate,
  DirectorCard,
  StyleCard,
  StyleSelection,
  StyleSlotId,
  StyleSlotMeta,
  TypographyOption,
} from '../types/schema'

export const CATEGORIES: CategoryPreset[] = styleData.categories as CategoryPreset[]
export const SLOT_META: StyleSlotMeta[] = styleData.slotMeta as StyleSlotMeta[]
export const STYLE_CARDS: StyleCard[] = styleData.cards as StyleCard[]

export const COMPOSITIONS: DirectorCard[] = contentData.compositions as DirectorCard[]
export const LIGHTINGS: DirectorCard[] = contentData.lightings as DirectorCard[]
export const CONTENT_TEMPLATES: ContentTemplate[] = contentData.templates as ContentTemplate[]
export const TYPOGRAPHY_OPTIONS: TypographyOption[] = contentData.typographyOptions as TypographyOption[]

export const ASPECT_RATIOS: AspectRatioOption[] = engineData.aspectRatios as AspectRatioOption[]
export const AVOID_CONSTRAINTS: AvoidConstraintOption[] = engineData.avoidConstraints as AvoidConstraintOption[]
export const XYZ_WHITEBOARD_PROMPT: string = engineData.xyzWhiteboardPrompt
export const COMMON_MODELS: string[] = engineData.commonModels

export const ALL_SLOT_IDS: StyleSlotId[] = [
  'medium',
  'lineart',
  'geometry',
  'coloring',
  'detail',
  'palette',
  'texture',
  'fx',
]

export const LAYER3_SLOT_IDS: Array<'palette' | 'texture' | 'fx'> = [
  'palette',
  'texture',
  'fx',
]

const categoryMap = new Map<CategoryId, CategoryPreset>(
  CATEGORIES.map((c) => [c.id, c]),
)

const styleCardMap = new Map<string, StyleCard>(
  STYLE_CARDS.map((c) => [c.id, c]),
)

const directorCardMap = new Map<string, DirectorCard>(
  [...COMPOSITIONS, ...LIGHTINGS].map((c) => [c.id, c]),
)

const typoOptionMap = new Map<string, TypographyOption>(
  TYPOGRAPHY_OPTIONS.map((o) => [o.id, o]),
)

export function getCategory(id: CategoryId): CategoryPreset {
  return categoryMap.get(id) ?? CATEGORIES[0]
}

export function getStyleCard(id: string | null | undefined): StyleCard | undefined {
  if (!id) return undefined
  return styleCardMap.get(id)
}

export function getDirectorCard(id: string | null | undefined): DirectorCard | undefined {
  if (!id) return undefined
  return directorCardMap.get(id)
}

export function getTypographyOption(id: string | null | undefined): TypographyOption | undefined {
  if (!id) return undefined
  return typoOptionMap.get(id)
}

export function getCardsForSlot(slot: StyleSlotId, categoryId?: CategoryId): StyleCard[] {
  return STYLE_CARDS.filter((card) => {
    if (card.slot !== slot) return false
    if (categoryId && !card.categories.includes(categoryId)) return false
    return true
  })
}

export function areCardsConflicting(cardA: StyleCard, cardB: StyleCard): boolean {
  if (cardA.id === cardB.id) return false
  return cardA.conflicts.includes(cardB.id) || cardB.conflicts.includes(cardA.id)
}

export interface ConflictPair {
  slotA: StyleSlotId
  cardA: StyleCard
  slotB: StyleSlotId
  cardB: StyleCard
}

export function findSelectionConflicts(selection: StyleSelection): ConflictPair[] {
  const conflicts: ConflictPair[] = []
  const active: Array<{ slot: StyleSlotId; card: StyleCard }> = []

  for (const slot of ALL_SLOT_IDS) {
    const card = getStyleCard(selection[slot])
    if (card) active.push({ slot, card })
  }

  for (let i = 0; i < active.length; i++) {
    for (let j = i + 1; j < active.length; j++) {
      if (areCardsConflicting(active[i].card, active[j].card)) {
        conflicts.push({
          slotA: active[i].slot,
          cardA: active[i].card,
          slotB: active[j].slot,
          cardB: active[j].card,
        })
      }
    }
  }

  return conflicts
}

export function getCardConflictsAgainstSelection(
  candidate: StyleCard,
  selection: StyleSelection,
): StyleCard[] {
  const hits: StyleCard[] = []
  for (const slot of ALL_SLOT_IDS) {
    if (slot === candidate.slot) continue
    const other = getStyleCard(selection[slot])
    if (other && areCardsConflicting(candidate, other)) {
      hits.push(other)
    }
  }
  return hits
}
