import type {
  CategoryId,
  StyleCard,
  StyleLockState,
  StyleSelection,
  StyleSlotId,
} from '../types/schema'
import {
  areCardsConflicting,
  getCardsForSlot,
  getSlotsForCategory,
  getStyleCard,
} from './catalog'

const DEPENDENCY_PRIORITY: StyleSlotId[] = [
  'medium',
  'lineart',
  'shader',
  'optics',
  'coloring',
  'tone_curve',
  'geometry',
  'detail',
  'palette',
  'texture',
  'fx',
]

export function createEmptySelection(): StyleSelection {
  return {}
}

export function createEmptyLocks(): StyleLockState {
  return {}
}

function pickRandom<T>(items: T[]): T | null {
  if (items.length === 0) return null
  return items[Math.floor(Math.random() * items.length)]
}

export interface RollResult {
  selection: StyleSelection
  filteredConflictsCount: number
}

/**
 * Domain-aware conflict-blocking orthogonal style roller.
 * Only rolls slots defined in the active Layer 0 domain's schemaSlots.
 */
export function rollStyleSlots(
  categoryId: CategoryId,
  current: StyleSelection,
  locks: StyleLockState,
  targetSlots?: StyleSlotId[],
): RollResult {
  const activeSlots = getSlotsForCategory(categoryId)
  const targetSet = new Set<StyleSlotId>(
    targetSlots ? targetSlots.filter((s) => activeSlots.includes(s)) : activeSlots,
  )

  const next: StyleSelection = {}
  for (const s of activeSlots) {
    next[s] = current[s] ?? null
  }

  let filteredConflictsCount = 0
  const fixedCards: StyleCard[] = []

  for (const slot of activeSlots) {
    const isLocked = Boolean(locks[slot]) || !targetSet.has(slot)
    if (isLocked) {
      const card = getStyleCard(current[slot])
      if (card) fixedCards.push(card)
    } else {
      next[slot] = null
    }
  }

  const chosenCards: StyleCard[] = [...fixedCards]
  const orderedToRoll = DEPENDENCY_PRIORITY.filter((s) => targetSet.has(s) && !locks[s])

  for (const slot of orderedToRoll) {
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
 * When switching Layer 0 domain (e.g. anime -> photography or render_3d),
 * drop slots outside the new domain schema, retain compatible shared slots,
 * and auto-roll new domain-native slots (like optics/tone_curve/shader).
 */
export function adaptSelectionToCategory(
  categoryId: CategoryId,
  current: StyleSelection,
  locks: StyleLockState,
): { selection: StyleSelection; locks: StyleLockState; rerolledSlots: StyleSlotId[] } {
  const activeSlots = getSlotsForCategory(categoryId)
  const prunedSelection: StyleSelection = {}
  const prunedLocks: StyleLockState = {}
  const slotsToRoll: StyleSlotId[] = []

  for (const slot of activeSlots) {
    const card = getStyleCard(current[slot])
    const locked = Boolean(locks[slot])
    prunedLocks[slot] = locked

    if (card && (card.categories.includes(categoryId) || locked)) {
      prunedSelection[slot] = card.id
    } else {
      prunedSelection[slot] = null
      slotsToRoll.push(slot)
    }
  }

  if (slotsToRoll.length === 0) {
    return { selection: prunedSelection, locks: prunedLocks, rerolledSlots: [] }
  }

  const { selection } = rollStyleSlots(categoryId, prunedSelection, prunedLocks, slotsToRoll)
  return { selection, locks: prunedLocks, rerolledSlots: slotsToRoll }
}
