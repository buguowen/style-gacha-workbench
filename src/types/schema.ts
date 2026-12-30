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
  | 'geometry'
  | 'coloring'
  | 'detail'
  | 'palette'
  | 'texture'
  | 'fx'

export type StyleLayer = 1 | 2 | 3

export interface CategoryPreset {
  id: CategoryId
  name: string
  nameEn: string
  desc: string
  prompt: string
  booru_tags: string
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
  prompt: string
  booru_tags?: string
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
  prompt: string
  booru_tags?: string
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
  prompt: string
  defaultEnabled?: boolean
}

export type StyleSelection = Record<StyleSlotId, string | null>
export type StyleLockState = Record<StyleSlotId, boolean>

export interface SavedStyleAnchor {
  id: string
  name: string
  categoryId: CategoryId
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

export interface ComposerState {
  selectedStyleId: string | null
  categoryId: CategoryId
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
  outputFormat: 'natural' | 'booru'
}

export interface WorkspaceBackup {
  version: 1
  exportedAt: string
  savedStyles: SavedStyleAnchor[]
  customTemplates?: ContentTemplate[]
}
