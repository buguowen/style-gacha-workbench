import type {
  CategoryId,
  ComposerState,
  StyleSelection,
  StyleSlotId,
} from '../types/schema'
import {
  AVOID_CONSTRAINTS,
  getCategory,
  getDirectorCard,
  getStyleCard,
  getTypographyOption,
  XYZ_WHITEBOARD_PROMPT,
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
  fullPrompt: string
  segments: CompiledSegment[]
  effectiveStyleSlots: StyleSelection
}

function cleanJoin(parts: Array<string | undefined | null>, sep = ', '): string {
  return parts
    .map((p) => (p ?? '').trim())
    .filter(Boolean)
    .join(sep)
}

function extractSlotPrompts(
  slots: StyleSelection,
  slotIds: StyleSlotId[],
  format: 'natural' | 'booru',
): string[] {
  const out: string[] = []
  for (const id of slotIds) {
    const card = getStyleCard(slots[id])
    if (!card) continue
    const val = format === 'booru' ? card.booru_tags || card.prompt : card.prompt
    if (val) out.push(val.trim())
  }
  return out
}

/**
 * Mode 1 compiler: focuses on the 4-layer Style recipe, optionally paired with
 * the standardized XYZ whiteboard subject for pure control-variable testing.
 */
export function compileStyleGachaPrompt(options: {
  categoryId: CategoryId
  slots: StyleSelection
  useWhiteboardSubject: boolean
  customTestSubject?: string
  avoidIds: string[]
  aspectRatioId: string
  format: 'natural' | 'booru'
}): CompiledPromptResult {
  const { categoryId, slots, useWhiteboardSubject, customTestSubject, avoidIds, format } = options
  const category = getCategory(categoryId)
  const segments: CompiledSegment[] = []

  const styleLead = cleanJoin([
    format === 'booru' ? category.booru_tags : category.prompt,
    ...extractSlotPrompts(slots, ['medium', 'lineart', 'geometry', 'coloring', 'detail'], format),
  ])
  if (styleLead) {
    segments.push({
      bucket: 'style_base',
      label: '画风定调（L0-L2）',
      text: styleLead,
    })
  }

  const testSubject = useWhiteboardSubject
    ? XYZ_WHITEBOARD_PROMPT
    : (customTestSubject ?? '').trim()

  if (testSubject) {
    segments.push({
      bucket: 'subject_action',
      label: useWhiteboardSubject ? 'XYZ 白板主体' : '自定义试跑主体',
      text: testSubject,
    })
  }

  const skinMood = cleanJoin(extractSlotPrompts(slots, ['palette', 'texture', 'fx'], format))
  if (skinMood) {
    segments.push({
      bucket: 'lighting_mood',
      label: '换皮氛围（L3）',
      text: skinMood,
    })
  }

  const avoidText = cleanJoin(
    AVOID_CONSTRAINTS.filter((a) => avoidIds.includes(a.id)).map((a) => a.prompt),
  )
  if (avoidText) {
    segments.push({
      bucket: 'constraints',
      label: '避坑约束',
      text: avoidText,
    })
  }

  const fullPrompt =
    format === 'natural'
      ? segments.map((s) => s.text.replace(/[.,;]+$/, '')).join('. ') + (segments.length ? '.' : '')
      : segments.map((s) => s.text).join(', ')

  return {
    fullPrompt,
    segments,
    effectiveStyleSlots: slots,
  }
}

/**
 * Mode 2 compiler: strictly follows the closed-source optimal ordering:
 * [画风定调（工具+画法）] + [主体与动作] + [场景与构图] + [光影与换皮氛围] + [文字专项] + [避坑约束]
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

  const format = state.outputFormat
  const category = getCategory(state.categoryId)
  const segments: CompiledSegment[] = []

  // 1. Style Foundation (L0 + L1 + L2)
  const styleFoundation = cleanJoin([
    format === 'booru' ? category.booru_tags : category.prompt,
    ...extractSlotPrompts(
      effectiveStyleSlots,
      ['medium', 'lineart', 'geometry', 'coloring', 'detail'],
      format,
    ),
  ])
  if (styleFoundation) {
    segments.push({
      bucket: 'style_base',
      label: '画风定调（工具+画法）',
      text: styleFoundation,
    })
  }

  // 2. Subject + Action
  const subjectAction = cleanJoin([state.subject, state.action])
  if (subjectAction) {
    segments.push({
      bucket: 'subject_action',
      label: '主体与动作',
      text: subjectAction,
    })
  }

  // 3. Scene + Composition
  const compCard = getDirectorCard(state.compositionId)
  const compText = compCard
    ? format === 'booru'
      ? compCard.booru_tags || compCard.prompt
      : compCard.prompt
    : ''
  const sceneComp = cleanJoin([state.scene, compText])
  if (sceneComp) {
    segments.push({
      bucket: 'scene_comp',
      label: '场景与构图',
      text: sceneComp,
    })
  }

  // 4. Lighting + Layer 3 Reskin Mood
  const lightCard = getDirectorCard(state.lightingId)
  const lightText = lightCard
    ? format === 'booru'
      ? lightCard.booru_tags || lightCard.prompt
      : lightCard.prompt
    : ''
  const lightingMood = cleanJoin([
    lightText,
    ...extractSlotPrompts(effectiveStyleSlots, ['palette', 'texture', 'fx'], format),
  ])
  if (lightingMood) {
    segments.push({
      bucket: 'lighting_mood',
      label: '光影与换皮氛围',
      text: lightingMood,
    })
  }

  // 5. Typography (Optional)
  if (state.typography.enabled && state.typography.text.trim()) {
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

  // 6. Positive Avoid Constraints (filter out "no text" automatically if typography is enabled!)
  const activeAvoids = AVOID_CONSTRAINTS.filter((a) => {
    if (!state.avoidIds.includes(a.id)) return false
    if (state.typography.enabled && state.typography.text.trim() && a.id === 'avoid_no_text') {
      return false
    }
    return true
  })
  const avoidText = cleanJoin(activeAvoids.map((a) => a.prompt))
  if (avoidText) {
    segments.push({
      bucket: 'constraints',
      label: '避坑约束',
      text: avoidText,
    })
  }

  const fullPrompt =
    format === 'natural'
      ? segments.map((s) => s.text.replace(/[.,;]+$/, '')).join('. ') + (segments.length ? '.' : '')
      : segments.map((s) => s.text).join(', ')

  return {
    fullPrompt,
    segments,
    effectiveStyleSlots,
  }
}
