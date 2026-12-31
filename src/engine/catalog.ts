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
  ModelDialect,
  StyleCard,
  StyleLayer,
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
export const AVOID_CONSTRAINTS: AvoidConstraintOption[] =
  engineData.avoidConstraints as AvoidConstraintOption[]
export const XYZ_WHITEBOARD_PROMPT: string = engineData.xyzWhiteboardPrompt
export const XYZ_WHITEBOARD_SHORT: string = engineData.xyzWhiteboardShort
export const COMMON_MODELS: string[] = engineData.commonModels

export const LAYER3_SLOT_IDS: Array<'palette' | 'texture' | 'fx'> = ['palette', 'texture', 'fx']

export interface ModelDialectMeta {
  id: ModelDialect
  name: string
  shortName: string
  desc: string
  supportsNegative: boolean
  hint: string
}

export const MODEL_DIALECTS: ModelDialectMeta[] = [
  {
    id: 'nano_banana',
    name: 'Nano Banana · 云端多模态',
    shortName: 'Nano Banana',
    desc: '自然语言长句 + 正向防翻车护栏（强语义理解，无独立负向框）',
    supportsNegative: false,
    hint: '适合云端闭源模型（Nano Banana / GPT Image），完整执行长句细节与排版指令',
  },
  {
    id: 'flux_klein',
    name: 'FLUX.2 Klein 4B · 蒸馏短句',
    shortName: 'Klein 短句',
    desc: '高密度纯正向短语（~60-80词甜点 · 零否定词 · CFG=1 / Steps=4）',
    supportsNegative: false,
    hint: '专为 CFG=1 蒸馏小模型优化：自动压缩字数、零粉红大象词、跳过无效负向框',
  },
  {
    id: 'flux_base',
    name: 'FLUX Base / Qwen · CFG>1',
    shortName: 'Base+负向',
    desc: '自然语言正向 + 自动生成独立 Negative Prompt 对冲框',
    supportsNegative: true,
    hint: '适合未蒸馏 Base 模型（CFG 3.5~5）：自动汇总各卡片反向对冲词至独立负向框',
  },
  {
    id: 'illustrious_tag',
    name: 'Illustrious / Anima · Tag',
    shortName: 'Tag+负向',
    desc: 'Booru 英文标签正向 + 自动生成独立 Negative Tags 对冲框',
    supportsNegative: true,
    hint: '适合 SDXL/二次元 Tag 底模：输出标准 Booru 词表并配套负向标签',
  },
]

const categoryMap = new Map<CategoryId, CategoryPreset>(CATEGORIES.map((c) => [c.id, c]))
const slotMetaMap = new Map<StyleSlotId, StyleSlotMeta>(SLOT_META.map((m) => [m.id, m]))
const styleCardMap = new Map<string, StyleCard>(STYLE_CARDS.map((c) => [c.id, c]))
const directorCardMap = new Map<string, DirectorCard>(
  [...COMPOSITIONS, ...LIGHTINGS].map((c) => [c.id, c]),
)
const typoOptionMap = new Map<string, TypographyOption>(TYPOGRAPHY_OPTIONS.map((o) => [o.id, o]))
const dialectMap = new Map<ModelDialect, ModelDialectMeta>(MODEL_DIALECTS.map((d) => [d.id, d]))

export function getCategory(id: CategoryId): CategoryPreset {
  return categoryMap.get(id) ?? CATEGORIES[0]
}

export function getSlotMeta(id: StyleSlotId): StyleSlotMeta {
  return slotMetaMap.get(id) ?? SLOT_META[0]
}

export function getDialectMeta(id: ModelDialect): ModelDialectMeta {
  return dialectMap.get(id) ?? MODEL_DIALECTS[0]
}

export function getSlotsForCategory(categoryId: CategoryId): StyleSlotId[] {
  return getCategory(categoryId).schemaSlots
}

export function getLayerSlotsForCategory(categoryId: CategoryId, layer: StyleLayer): StyleSlotId[] {
  return getSlotsForCategory(categoryId).filter((slotId) => getSlotMeta(slotId).layer === layer)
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

export function findSelectionConflicts(
  selection: StyleSelection,
  categoryId: CategoryId,
): ConflictPair[] {
  const conflicts: ConflictPair[] = []
  const activeSlots = getSlotsForCategory(categoryId)
  const active: Array<{ slot: StyleSlotId; card: StyleCard }> = []

  for (const slot of activeSlots) {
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
  categoryId: CategoryId,
): StyleCard[] {
  const hits: StyleCard[] = []
  const activeSlots = getSlotsForCategory(categoryId)
  for (const slot of activeSlots) {
    if (slot === candidate.slot) continue
    const other = getStyleCard(selection[slot])
    if (other && areCardsConflicting(candidate, other)) {
      hits.push(other)
    }
  }
  return hits
}
