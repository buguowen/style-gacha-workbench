import type {
  CategoryId,
  CategoryInjectMode,
  ComposerState,
  DirectorCard,
  ModelDialect,
  StyleCard,
  StyleSelection,
  StyleSlotId,
} from '../types/schema'
import {
  AVOID_CONSTRAINTS,
  getCategory,
  getDialectMeta,
  getDirectorCard,
  getLayerSlotsForCategory,
  getSlotsForCategory,
  getStyleCard,
  getTypographyOption,
  XYZ_WHITEBOARD_PROMPT,
  XYZ_WHITEBOARD_SHORT,
} from './catalog'

export type PromptSegmentBucket =
  | 'style_base'
  | 'subject_action'
  | 'scene_comp'
  | 'lighting_mood'
  | 'typography'
  | 'constraints'

export interface CompiledSegment {
  bucket: PromptSegmentBucket
  label: string
  text: string
}

export interface CompiledPromptResult {
  positivePrompt: string
  negativePrompt: string
  segments: CompiledSegment[]
  dialect: ModelDialect
  supportsNegative: boolean
  effectiveStyleSlots: StyleSelection
}

function cleanJoin(parts: Array<string | undefined | null>, sep = ', '): string {
  return parts
    .map((p) => (p ?? '').trim())
    .filter(Boolean)
    .join(sep)
}

function dedupeCommaTerms(chunks: Array<string | undefined | null>): string {
  const seen = new Set<string>()
  const out: string[] = []
  for (const chunk of chunks) {
    if (!chunk) continue
    for (const raw of chunk.split(',')) {
      const term = raw.trim()
      if (!term) continue
      const key = term.toLowerCase()
      if (!seen.has(key)) {
        seen.add(key)
        out.push(term)
      }
    }
  }
  return out.join(', ')
}

function pickCardPhrase(card: StyleCard, dialect: ModelDialect): string {
  switch (dialect) {
    case 'flux_klein':
      return card.short
    case 'illustrious_tag':
      return card.booru
    case 'nano_banana':
    case 'flux_base':
    default:
      return card.natural
  }
}

function pickDirectorPhrase(card: DirectorCard, dialect: ModelDialect): string {
  switch (dialect) {
    case 'flux_klein':
      return card.short
    case 'illustrious_tag':
      return card.booru
    case 'nano_banana':
    case 'flux_base':
    default:
      return card.natural
  }
}

function pickCategoryPhrase(categoryId: CategoryId, dialect: ModelDialect): string {
  const cat = getCategory(categoryId)
  switch (dialect) {
    case 'flux_klein':
      return cat.short
    case 'illustrious_tag':
      return cat.booru
    case 'nano_banana':
    case 'flux_base':
    default:
      return cat.natural
  }
}

function extractSlotPhrases(
  slots: StyleSelection,
  slotIds: StyleSlotId[],
  dialect: ModelDialect,
): string[] {
  const out: string[] = []
  for (const id of slotIds) {
    const card = getStyleCard(slots[id])
    if (!card) continue
    const val = pickCardPhrase(card, dialect).trim()
    if (val) out.push(val)
  }
  return out
}

function collectNegativeTerms(
  categoryId: CategoryId,
  slots: StyleSelection,
  avoidIds: string[],
  suppressNoText: boolean,
): string {
  const activeSlots = getSlotsForCategory(categoryId)
  const cardNegs: Array<string | undefined> = []
  for (const s of activeSlots) {
    const card = getStyleCard(slots[s])
    if (card?.negative) cardNegs.push(card.negative)
  }

  const avoidNegs = AVOID_CONSTRAINTS.filter((a) => {
    if (!avoidIds.includes(a.id)) return false
    if (suppressNoText && a.id === 'avoid_no_text') return false
    return true
  }).map((a) => a.negativeTerms)

  return dedupeCommaTerms([...cardNegs, ...avoidNegs])
}

function joinSegmentsByDialect(segments: CompiledSegment[], dialect: ModelDialect): string {
  if (segments.length === 0) return ''
  if (dialect === 'illustrious_tag') {
    return segments.map((s) => s.text).join(', ')
  }
  return segments.map((s) => s.text.replace(/[.,;]+$/, '')).join('. ') + '.'
}

function filterPositiveGuardrails(
  avoidIds: string[],
  dialect: ModelDialect,
  suppressNoText: boolean,
): string {
  // For CFG>1 models, avoidances go into the dedicated Negative Prompt channel!
  if (dialect === 'flux_base' || dialect === 'illustrious_tag') {
    return ''
  }
  const active = AVOID_CONSTRAINTS.filter((a) => {
    if (!avoidIds.includes(a.id)) return false
    if (suppressNoText && a.id === 'avoid_no_text') return false
    // For FLUX.2 Klein (CFG=1), strip literal "no ..." guardrails to prevent pink-elephant leakage
    if (dialect === 'flux_klein' && /\bno\b/i.test(a.positiveGuardrail)) return false
    return true
  })
  return cleanJoin(active.map((a) => a.positiveGuardrail))
}

function buildStyleFoundationText(
  categoryId: CategoryId,
  categoryInject: CategoryInjectMode,
  slots: StyleSelection,
  dialect: ModelDialect,
): string {
  const coreSlotIds = [
    ...getLayerSlotsForCategory(categoryId, 1),
    ...getLayerSlotsForCategory(categoryId, 2),
  ]
  const corePhrases = extractSlotPhrases(slots, coreSlotIds, dialect)
  if (categoryInject === 'off') {
    return cleanJoin(corePhrases)
  }
  const catPhrase = pickCategoryPhrase(categoryId, dialect)
  if (categoryInject === 'strong') {
    return cleanJoin([catPhrase, ...corePhrases])
  }
  // 'soft': place after core medium/line/shading so Layer 0 doesn't hijack lineless/medium choices
  return cleanJoin([...corePhrases, catPhrase])
}

/**
 * Mode 1 compiler: compiles active domain slots + optional XYZ Whiteboard Subject
 * across any of the 4 target model dialects.
 */
export function compileStyleGachaPrompt(options: {
  categoryId: CategoryId
  categoryInject: CategoryInjectMode
  slots: StyleSelection
  useWhiteboardSubject: boolean
  customTestSubject?: string
  avoidIds: string[]
  dialect: ModelDialect
}): CompiledPromptResult {
  const {
    categoryId,
    categoryInject,
    slots,
    useWhiteboardSubject,
    customTestSubject,
    avoidIds,
    dialect,
  } = options
  const dialectMeta = getDialectMeta(dialect)
  const segments: CompiledSegment[] = []

  const styleLead = buildStyleFoundationText(categoryId, categoryInject, slots, dialect)
  if (styleLead) {
    segments.push({
      bucket: 'style_base',
      label:
        categoryInject === 'off'
          ? '画风定调（L1-L2 · 无底盘绑架）'
          : `画风定调（L0[${categoryInject === 'strong' ? '强' : '弱'}]+L1-L2）`,
      text: styleLead,
    })
  }

  const testSubject = useWhiteboardSubject
    ? dialect === 'flux_klein'
      ? XYZ_WHITEBOARD_SHORT
      : XYZ_WHITEBOARD_PROMPT
    : (customTestSubject ?? '').trim()

  if (testSubject) {
    segments.push({
      bucket: 'subject_action',
      label: useWhiteboardSubject ? 'XYZ 白板主体' : '自定义试跑主体',
      text: testSubject,
    })
  }

  const layer3Ids = getLayerSlotsForCategory(categoryId, 3)
  const skinMood = cleanJoin(extractSlotPhrases(slots, layer3Ids, dialect))
  if (skinMood) {
    segments.push({
      bucket: 'lighting_mood',
      label: '换皮氛围（L3）',
      text: skinMood,
    })
  }

  const guardrails = filterPositiveGuardrails(avoidIds, dialect, false)
  if (guardrails) {
    segments.push({
      bucket: 'constraints',
      label: '正向护栏约束',
      text: guardrails,
    })
  }

  const negativePrompt = dialectMeta.supportsNegative
    ? collectNegativeTerms(categoryId, slots, avoidIds, false)
    : ''

  return {
    positivePrompt: joinSegmentsByDialect(segments, dialect),
    negativePrompt,
    segments,
    dialect,
    supportsNegative: dialectMeta.supportsNegative,
    effectiveStyleSlots: slots,
  }
}

/**
 * Mode 2 compiler:
 * [画风定调] + [主体与动作] + [场景与构图] + [光影与换皮氛围] + [文字专项] + [正向护栏/独立负向]
 */
export function compileComposerPrompt(state: ComposerState): CompiledPromptResult {
  const effectiveStyleSlots: StyleSelection = {
    ...state.styleSlots,
    palette:
      state.reskinOverrides.palette !== undefined
        ? state.reskinOverrides.palette
        : state.styleSlots.palette,
    texture:
      state.reskinOverrides.texture !== undefined
        ? state.reskinOverrides.texture
        : state.styleSlots.texture,
    fx:
      state.reskinOverrides.fx !== undefined
        ? state.reskinOverrides.fx
        : state.styleSlots.fx,
  }

  const dialect = state.dialect
  const dialectMeta = getDialectMeta(dialect)
  const segments: CompiledSegment[] = []
  const isRefLead = state.styleDriveMode === 'ref_image_lead'

  if (isRefLead) {
    const refDirective =
      dialect === 'flux_klein'
        ? 'Match the exact art style, brushwork, edge softness, lighting volume, and color rendering of the reference image'
        : dialect === 'illustrious_tag'
          ? 'consistent reference art style, same brushwork and rendering'
          : 'Strictly match the exact art style, painterly brushwork, edge softness, lighting volume, and color rendering quality of the attached style reference image, translating only the new subject and composition below into that identical visual style'
    segments.push({
      bucket: 'style_base',
      label: '参考图主控锁风（防文字与参考图打架）',
      text: refDirective,
    })
  } else {
    const styleFoundation = buildStyleFoundationText(
      state.categoryId,
      state.categoryInject,
      effectiveStyleSlots,
      dialect,
    )
    if (styleFoundation) {
      segments.push({
        bucket: 'style_base',
        label: '画风定调（核心骨架）',
        text: styleFoundation,
      })
    }
  }

  const subjectAction = cleanJoin([state.subject, state.action])
  if (subjectAction) {
    segments.push({
      bucket: 'subject_action',
      label: '主体与动作',
      text: subjectAction,
    })
  }

  const compCard = getDirectorCard(state.compositionId)
  const compText = compCard ? pickDirectorPhrase(compCard, dialect) : ''
  const sceneComp = cleanJoin([state.scene, compText])
  if (sceneComp) {
    segments.push({
      bucket: 'scene_comp',
      label: '场景与构图',
      text: sceneComp,
    })
  }

  const lightCard = getDirectorCard(state.lightingId)
  const lightText = lightCard ? pickDirectorPhrase(lightCard, dialect) : ''
  const layer3Ids = getLayerSlotsForCategory(state.categoryId, 3)
  // In ref_image_lead mode, only emit Layer 3 slots explicitly overridden by the user so we don't fight the reference image's native palette/texture
  const activeLayer3Ids = isRefLead
    ? layer3Ids.filter(
        (id) =>
          (id === 'palette' || id === 'texture' || id === 'fx') &&
          state.reskinOverrides[id] !== undefined,
      )
    : layer3Ids
  const lightingMood = cleanJoin([
    lightText,
    ...extractSlotPhrases(effectiveStyleSlots, activeLayer3Ids, dialect),
  ])
  if (lightingMood) {
    segments.push({
      bucket: 'lighting_mood',
      label: isRefLead ? '光影与增量换皮（L3 覆盖）' : '光影与换皮氛围',
      text: lightingMood,
    })
  }

  const hasTypo = state.typography.enabled && Boolean(state.typography.text.trim())
  if (hasTypo) {
    const font = getTypographyOption(state.typography.fontStyleId)?.prompt
    const pos = getTypographyOption(state.typography.positionId)?.prompt
    const mat = getTypographyOption(state.typography.materialId)?.prompt
    const typoPhrase = cleanJoin([
      `featuring the title text "${state.typography.text.trim()}"`,
      font,
      pos,
      mat,
    ])
    segments.push({
      bucket: 'typography',
      label: '文字专项排版',
      text: typoPhrase,
    })
  }

  const guardrails = filterPositiveGuardrails(state.avoidIds, dialect, hasTypo)
  if (guardrails) {
    segments.push({
      bucket: 'constraints',
      label: '正向护栏约束',
      text: guardrails,
    })
  }

  const negativePrompt = dialectMeta.supportsNegative
    ? collectNegativeTerms(state.categoryId, effectiveStyleSlots, state.avoidIds, hasTypo)
    : ''

  return {
    positivePrompt: joinSegmentsByDialect(segments, dialect),
    negativePrompt,
    segments,
    dialect,
    supportsNegative: dialectMeta.supportsNegative,
    effectiveStyleSlots,
  }
}

export interface XyzVariantItem {
  code: string
  card: StyleCard
  diffPhrase: string
  positivePrompt: string
  negativePrompt: string
}

/**
 * Generates an aligned single-variable XYZ experiment batch:
 * locks every other slot + subject + dialect, varying ONLY `variableSlot`.
 */
export function compileXyzBatch(options: {
  categoryId: CategoryId
  categoryInject: CategoryInjectMode
  baseSlots: StyleSelection
  variableSlot: StyleSlotId
  candidateCardIds: string[]
  useWhiteboardSubject: boolean
  customTestSubject?: string
  avoidIds: string[]
  dialect: ModelDialect
}): XyzVariantItem[] {
  const {
    categoryId,
    categoryInject,
    baseSlots,
    variableSlot,
    candidateCardIds,
    useWhiteboardSubject,
    customTestSubject,
    avoidIds,
    dialect,
  } = options

  const out: XyzVariantItem[] = []
  candidateCardIds.forEach((cid, idx) => {
    const card = getStyleCard(cid)
    if (!card) return
    const variantSlots: StyleSelection = { ...baseSlots, [variableSlot]: cid }
    const res = compileStyleGachaPrompt({
      categoryId,
      categoryInject,
      slots: variantSlots,
      useWhiteboardSubject,
      customTestSubject,
      avoidIds,
      dialect,
    })
    out.push({
      code: String.fromCharCode(65 + idx),
      card,
      diffPhrase: pickCardPhrase(card, dialect),
      positivePrompt: res.positivePrompt,
      negativePrompt: res.negativePrompt,
    })
  })
  return out
}
