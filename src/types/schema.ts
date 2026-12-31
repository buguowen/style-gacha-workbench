export type CategoryId =
  | 'anime'
  | 'western_comic'
  | 'render_3d'
  | 'traditional'
  | 'photography'
  | 'pixel_retro'

export type StyleSlotId =
  | 'medium'
  | 'lineart'
  | 'shader'
  | 'optics'
  | 'geometry'
  | 'coloring'
  | 'tone_curve'
  | 'detail'
  | 'palette'
  | 'texture'
  | 'fx'

export type StyleLayer = 1 | 2 | 3

export type ModelDialect =
  | 'nano_banana'
  | 'flux_klein'
  | 'flux_base'
  | 'illustrious_tag'

export type CategoryInjectMode = 'off' | 'soft' | 'strong'

export interface CategoryPreset {
  id: CategoryId
  name: string
  nameEn: string
  desc: string
  /** Ordered domain-native slot IDs (Layer 1 + Layer 2 + Layer 3) */
  schemaSlots: StyleSlotId[]
  /** Optional style anchor wording when CategoryInjectMode !== 'off' */
  short: string
  natural: string
  booru: string
  accent: string
  icon: string
}

export interface StyleSlotMeta {
  id: StyleSlotId
  layer: StyleLayer
  layerLabel: string
  name: string
  nameEn: string
  boundary: string
}

export interface StyleCard {
  id: string
  slot: StyleSlotId
  layer: StyleLayer
  name: string
  nameEn: string
  desc: string
  /** Compact high-density pure-positive phrase for CFG=1 distilled models (FLUX.2 Klein / Turbo) */
  short: string
  /** Rich natural-language pure-positive phrase for Cloud Multimodal (Nano Banana) & Base models */
  natural: string
  /** Standard Booru tags for Illustrious-XL / Anima */
  booru: string
  /** Counter-terms emitted ONLY to models with a true Negative Prompt channel (Base / Illustrious) */
  negative?: string
  categories: CategoryId[]
  conflicts: string[]
  swatches?: string[]
  previewImage?: string
}

export type DirectorCardType = 'composition' | 'lighting'

export interface DirectorCard {
  id: string
  type: DirectorCardType
  name: string
  nameEn: string
  desc: string
  short: string
  natural: string
  booru: string
  accent?: string
}

export interface ContentTemplate {
  id: string
  kind: 'subject' | 'action' | 'scene'
  name: string
  prompt: string
  zhHint: string
}

export interface TypographyOption {
  id: string
  group: 'fontStyle' | 'position' | 'material'
  name: string
  prompt: string
}

export interface TypographyConfig {
  enabled: boolean
  text: string
  fontStyleId: string
  positionId: string
  materialId: string
}

export interface AspectRatioOption {
  id: string
  label: string
  hint: string
  ratioValue: string
}

export interface AvoidConstraintOption {
  id: string
  name: string
  desc: string
  /** Positive guardrail phrase for Cloud Multimodal (Nano Banana) */
  positiveGuardrail: string
  /** True negative keywords for CFG>1 models (FLUX Base / Illustrious) */
  negativeTerms: string
  defaultEnabled?: boolean
}

export type StyleSelection = Partial<Record<StyleSlotId, string | null>>
export type StyleLockState = Partial<Record<StyleSlotId, boolean>>

export interface SavedStyleAnchor {
  id: string
  name: string
  categoryId: CategoryId
  categoryInject: CategoryInjectMode
  slots: StyleSelection
  coverImage?: string
  /** 资产三件套元数据 */
  corePrompt: string
  testedModel: string
  tags: string[]
  notes?: string
  createdAt: string
  updatedAt: string
}

export interface ReferenceAnchorSlot {
  label: string
  fileName?: string
  dataUrl?: string
  note?: string
}

export type StyleDriveMode = 'text_only' | 'ref_image_lead'

export interface ComposerState {
  selectedStyleId: string | null
  styleDriveMode: StyleDriveMode
  categoryId: CategoryId
  categoryInject: CategoryInjectMode
  styleSlots: StyleSelection
  /** 单独覆盖 Layer 3 换皮，不改动基础风格锚点 */
  reskinOverrides: Partial<Record<'palette' | 'texture' | 'fx', string | null>>
  subject: string
  action: string
  scene: string
  compositionId: string | null
  lightingId: string | null
  typography: TypographyConfig
  aspectRatioId: string
  avoidIds: string[]
  styleRef: ReferenceAnchorSlot
  characterRef: ReferenceAnchorSlot
  dialect: ModelDialect
}

export interface WorkspaceBackup {
  version: 2
  exportedAt: string
  savedStyles: SavedStyleAnchor[]
}
