import type {
  CategoryId,
  StyleCard,
  StyleLockState,
  StyleSelection,
  StyleSlotId,
} from '../types/schema'
import { ALL_SLOT_IDS, areCardsConflicting, getCardsForSlot, getStyleCard } from './catalog'

const ROLL_ORDER: StyleSlotId[] = [
  'medium',
  'lineart',
  'coloring',
  'geometry',
  'detail',
  'palette',
  'texture',
  'fx',
]

export function createEmptySelection(): StyleSelection {
  return {
    medium: null,
    lineart: null,
    geometry: null,
    coloring: null,
    detail: null,
    palette: null,
    texture: null,
    fx: null,
  }
}

export function createEmptyLocks(): StyleLockState {
  return {
    medium: false,
    lineart: false,
    geometry: false,
    coloring: false,
    detail: false,
    palette: false,
    texture: false,
    fx: false,
  }
}

function pickRandom<T>(items: T[]): T | null {
  if (items.length === 0) return null
  const idx = Math.floor(Math.random() * items.length)
  return items[idx]
}

export interface RollResult {
  selection: StyleSelection
  filteredConflictsCount: number
}

/**
 * Conflict-aware orthogonal style roller.
 * Respects locked slots, filters by Layer 0 category, and blocks mutually exclusive pairs.
 */
export function rollStyleSlots(
  categoryId: CategoryId,
  current: StyleSelection,
  locks: StyleLockState,
  targetSlots: StyleSlotId[] = ALL_SLOT_IDS,
): RollResult {
  const targetSet = new Set<StyleSlotId>(targetSlots)
  const next: StyleSelection = { ...current }
  let filteredConflictsCount = 0

  // Keep locked cards & untouched slots fixed as constraints first
  const fixedCards: StyleCard[] = []
  for (const slot of ALL_SLOT_IDS) {
    const isLocked = locks[slot] || !targetSet.has(slot)
    if (isLocked) {
      const card = getStyleCard(current[slot])
      if (card) fixedCards.push(card)
    } else {
      next[slot] = null
    }
  }

  const chosenCards: StyleCard[] = [...fixedCards]

  for (const slot of ROLL_ORDER) {
    if (!targetSet.has(slot) || locks[slot]) continue

    const pool = getCardsForSlot(slot, categoryId)
    if (pool.length === 0) {
      next[slot] = null
      continue
    }

    const compatible = pool.filter((candidate) => {
      const conflicts = chosenCards.some((picked) => areCardsConflicting(candidate, picked))
      if (conflicts) filteredConflictsCount++
      return !conflicts
    })

    const effectivePool = compatible.length > 0 ? compatible : pool
    // Prefer a different card from the previous roll when possible
    const withoutPrev = effectivePool.filter((c) => c.id !== current[slot])
    const picked = pickRandom(withoutPrev.length > 0 ? withoutPrev : effectivePool)

    if (picked) {
      next[slot] = picked.id
      chosenCards.push(picked)
    }
  }

  return { selection: next, filteredConflictsCount }
}

/**
 * When switching Layer 0 category, keep compatible cards (or locked cards),
 * and automatically re-roll incompatible unlocked slots.
 */
export function adaptSelectionToCategory(
  categoryId: CategoryId,
  current: StyleSelection,
  locks: StyleLockState,
): { selection: StyleSelection; rerolledSlots: StyleSlotId[] } {
  const incompatibleSlots: StyleSlotId[] = []

  for (const slot of ALL_SLOT_IDS) {
    const card = getStyleCard(current[slot])
    if (!card || !card.categories.includes(categoryId)) {
      if (!locks[slot]) {
        incompatibleSlots.push(slot)
      }
    }
  }

  if (incompatibleSlots.length === 0) {
    return { selection: current, rerolledSlots: [] }
  }

  const { selection } = rollStyleSlots(categoryId, current, locks, incompatibleSlots)
  return { selection, rerolledSlots: incompatibleSlots }
}
