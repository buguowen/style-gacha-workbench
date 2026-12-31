import { useMemo, useState } from 'react'
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Dices,
  Eye,
  ImagePlus,
  Layers,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Type,
  Wand2,
  X,
} from 'lucide-react'
import {
  ASPECT_RATIOS,
  AVOID_CONSTRAINTS,
  COMPOSITIONS,
  CONTENT_TEMPLATES,
  getCardsForSlot,
  getCategory,
  getLayerSlotsForCategory,
  getStyleCard,
  LIGHTINGS,
  TYPOGRAPHY_OPTIONS,
} from '../engine/catalog'
import { compileComposerPrompt } from '../engine/compiler'
import { compressImageFile } from '../engine/storage'
import type { ComposerState, ModelDialect, SavedStyleAnchor } from '../types/schema'
import { PromptInspector } from './PromptInspector'

interface BrickComposerProps {
  state: ComposerState
  savedStyles: SavedStyleAnchor[]
  onChange: (updater: (prev: ComposerState) => ComposerState) => void
  onDialectChange: (d: ModelDialect) => void
  onSelectSavedStyle: (anchor: SavedStyleAnchor) => void
  onOpenLibrary: () => void
  onGoToGacha: () => void
}

export function BrickComposer({
  state,
  savedStyles,
  onChange,
  onDialectChange,
  onSelectSavedStyle,
  onOpenLibrary,
  onGoToGacha,
}: BrickComposerProps) {
  const [previewLightbox, setPreviewLightbox] = useState<{ src: string; label: string } | null>(
    null,
  )

  const compiled = useMemo(() => compileComposerPrompt(state), [state])
  const selectedStyle = useMemo(
    () => savedStyles.find((s) => s.id === state.selectedStyleId) ?? null,
    [savedStyles, state.selectedStyleId],
  )

  const hasReskinOverride =
    state.reskinOverrides.palette !== undefined ||
    state.reskinOverrides.texture !== undefined ||
    state.reskinOverrides.fx !== undefined

  const coreSlotIds = useMemo(
    () => [
      ...getLayerSlotsForCategory(state.categoryId, 1),
      ...getLayerSlotsForCategory(state.categoryId, 2),
    ],
    [state.categoryId],
  )

  const palettePool = useMemo(() => getCardsForSlot('palette', state.categoryId), [state.categoryId])
  const texturePool = useMemo(() => getCardsForSlot('texture', state.categoryId), [state.categoryId])
  const fxPool = useMemo(() => getCardsForSlot('fx', state.categoryId), [state.categoryId])

  const subjectTemplates = useMemo(
    () => CONTENT_TEMPLATES.filter((t) => t.kind === 'subject'),
    [],
  )
  const actionTemplates = useMemo(
    () => CONTENT_TEMPLATES.filter((t) => t.kind === 'action'),
    [],
  )
  const sceneTemplates = useMemo(
    () => CONTENT_TEMPLATES.filter((t) => t.kind === 'scene'),
    [],
  )

  const fontOptions = useMemo(
    () => TYPOGRAPHY_OPTIONS.filter((o) => o.group === 'fontStyle'),
    [],
  )
  const posOptions = useMemo(() => TYPOGRAPHY_OPTIONS.filter((o) => o.group === 'position'), [])
  const matOptions = useMemo(() => TYPOGRAPHY_OPTIONS.filter((o) => o.group === 'material'), [])

  const randomPickDirector = (type: 'composition' | 'lighting') => {
    const pool = type === 'composition' ? COMPOSITIONS : LIGHTINGS
    const currentId = type === 'composition' ? state.compositionId : state.lightingId
    const filtered = pool.filter((item) => item.id !== currentId)
    const next = filtered[Math.floor(Math.random() * filtered.length)] ?? pool[0]
    onChange((prev) => ({
      ...prev,
      [type === 'composition' ? 'compositionId' : 'lightingId']: next.id,
    }))
  }

  const randomReskinLayer3 = () => {
    const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)]
    onChange((prev) => ({
      ...prev,
      reskinOverrides: {
        palette: palettePool.length ? pick(palettePool).id : prev.styleSlots.palette,
        texture: texturePool.length ? pick(texturePool).id : prev.styleSlots.texture,
        fx: fxPool.length ? pick(fxPool).id : prev.styleSlots.fx,
      },
    }))
  }

  const handleUploadRef = async (slot: 'styleRef' | 'characterRef', file: File | null | undefined) => {
    if (!file || !file.type.startsWith('image/')) return
    const dataUrl = await compressImageFile(file, 720, 0.82)
    onChange((prev) => ({
      ...prev,
      ...(slot === 'styleRef' ? { styleDriveMode: 'ref_image_lead' as const } : {}),
      [slot]: {
        ...prev[slot],
        fileName: file.name,
        dataUrl,
      },
    }))
  }

  const effectiveSlots = compiled.effectiveStyleSlots
  const category = getCategory(state.categoryId)

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Left Workspace (8 cols) */}
      <div className="flex flex-col gap-5 xl:col-span-8">
        {/* STEP 1: Style Anchor Selection + Layer 3 Quick Reskin */}
        <section className="rounded-2xl border border-[#242838] bg-[#12141c] p-4 sm:p-5">
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-md bg-indigo-500/20 text-[11px] font-bold text-indigo-300">
                1
              </span>
              <h2 className="text-sm font-semibold text-white">选用风格锚点（可临时换皮）</h2>
              <span className="rounded border border-[#292d3e] bg-[#181b27] px-2 py-0.5 text-[10px] text-slate-400">
                当前底盘：{category.name}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenLibrary}
                className="text-xs text-indigo-300 hover:text-indigo-200"
              >
                管理风格库 ({savedStyles.length})
              </button>
              <span className="text-slate-700">|</span>
              <button
                type="button"
                onClick={onGoToGacha}
                className="text-xs text-slate-400 hover:text-slate-200"
              >
                去抽新画风
              </button>
            </div>
          </div>

          {/* Style Drive Mode Switch: Reference-Image Lead vs Pure Text */}
          <div className="mb-4 rounded-xl border border-[#282d40] bg-[#0e1018] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-slate-200">
                  画风驱动模式（纯文字探索方向 · 参考图精准锁死笔触）
                </div>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  {state.styleDriveMode === 'ref_image_lead'
                    ? '已开启「参考图主控」：自动收起冗余画风文字防止与参考图打架，仅在需要换皮时叠加 Layer 3 覆盖项。'
                    : '当前为「纯文字画风词驱动」：完整输出 L1+L2+L3 风格词条（适合无参考图探索）。'}
                </p>
              </div>
              <div className="flex shrink-0 rounded-lg border border-[#2b3044] bg-[#141722] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => onChange((prev) => ({ ...prev, styleDriveMode: 'ref_image_lead' }))}
                  className={`whitespace-nowrap rounded-md px-2.5 py-1 font-medium transition ${
                    state.styleDriveMode === 'ref_image_lead'
                      ? 'bg-emerald-500/20 text-emerald-200'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  参考图主控 (实战推荐)
                </button>
                <button
                  type="button"
                  onClick={() => onChange((prev) => ({ ...prev, styleDriveMode: 'text_only' }))}
                  className={`whitespace-nowrap rounded-md px-2.5 py-1 font-medium transition ${
                    state.styleDriveMode === 'text_only'
                      ? 'bg-indigo-500/25 text-indigo-200'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  纯文字驱动
                </button>
              </div>
            </div>

            {state.styleDriveMode === 'ref_image_lead' && !state.styleRef.dataUrl && (
              <label
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  void handleUploadRef('styleRef', e.dataTransfer.files?.[0])
                }}
                className="mt-2.5 flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-dashed border-emerald-500/40 bg-emerald-500/[0.05] px-3 py-2 text-xs text-emerald-200 hover:bg-emerald-500/10"
              >
                <span className="flex items-center gap-2">
                  <ImagePlus className="h-4 w-4 text-emerald-400" />
                  拖入或点击挂载你的「原图画风参考锚点」（出图时一并传给 Nano Banana / FLUX）
                </span>
                <span className="shrink-0 rounded bg-emerald-500/20 px-2 py-0.5 text-[10px]">
                  上传原图
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => void handleUploadRef('styleRef', e.target.files?.[0])}
                />
              </label>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {savedStyles.slice(0, 8).map((anchor) => {
              const active = state.selectedStyleId === anchor.id
              const palCard = getStyleCard(anchor.slots.palette)
              return (
                <button
                  key={anchor.id}
                  type="button"
                  onClick={() => onSelectSavedStyle(anchor)}
                  className={`group flex flex-col overflow-hidden rounded-xl border text-left transition ${
                    active
                      ? 'border-indigo-400 bg-indigo-500/15 ring-1 ring-indigo-400/40'
                      : 'border-[#252938] bg-[#161923] hover:border-indigo-500/45 hover:bg-[#1a1e2b]'
                  }`}
                >
                  {anchor.coverImage ? (
                    <div className="h-24 w-full overflow-hidden bg-[#0c0d12]">
                      <img
                        src={anchor.coverImage}
                        alt={anchor.name}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    </div>
                  ) : (
                    <div className="flex h-3 w-full">
                      {(palCard?.swatches ?? ['#312e81', '#4f46e5', '#6366f1', '#1e1b4b']).map(
                        (hex) => (
                          <div key={hex} className="flex-1" style={{ backgroundColor: hex }} />
                        ),
                      )}
                    </div>
                  )}

                  <div className="p-3">
                    <div className="truncate text-xs font-semibold text-white">{anchor.name}</div>
                    <div className="mt-1 truncate text-[10px] text-slate-400">
                      {anchor.testedModel}
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {anchor.tags.slice(0, 2).map((tag) => (
                        <span
                          key={tag}
                          className="rounded bg-[#0e1017] px-1.5 py-0.5 text-[10px] text-slate-400"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                </button>
              )
            })}
          </div>

          {/* Active Anchor Summary + Layer 3 Quick Reskin */}
          <div className="mt-4 rounded-xl border border-[#232736] bg-[#0e1017] p-3.5">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="font-medium text-slate-300">
                {selectedStyle ? `已锁锚点「${selectedStyle.name}」` : '当前画法组合（未入库草稿）'}：
              </span>
              {coreSlotIds.map((slot) => {
                const card = getStyleCard(effectiveSlots[slot])
                if (!card) return null
                return (
                  <span
                    key={slot}
                    className="rounded-md border border-indigo-500/25 bg-indigo-500/10 px-2 py-0.5 text-indigo-200"
                  >
                    {card.name}
                  </span>
                )
              })}
            </div>

            {/* Layer 3 Quick Reskin Overrides */}
            <div className="mt-3 border-t border-[#1e2230] pt-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-medium text-amber-200">
                  <Wand2 className="h-3.5 w-3.5 text-amber-400" />
                  Layer 3 临时换皮（核心骨架全锁死，只换情绪与表面质感）
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={randomReskinLayer3}
                    className="flex items-center gap-1 rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-[11px] text-amber-200 hover:bg-amber-500/20"
                  >
                    <Dices className="h-3 w-3" />
                    随机换皮
                  </button>
                  {hasReskinOverride && (
                    <button
                      type="button"
                      onClick={() => onChange((prev) => ({ ...prev, reskinOverrides: {} }))}
                      className="flex items-center gap-1 rounded-lg border border-[#2b3042] px-2 py-1 text-[11px] text-slate-400 hover:text-white"
                    >
                      <RotateCcw className="h-3 w-3" />
                      恢复锚点原皮
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {(
                  [
                    { key: 'palette', label: '配色规则', pool: palettePool },
                    { key: 'texture', label: '表面纹理', pool: texturePool },
                    { key: 'fx', label: '氛围特效', pool: fxPool },
                  ] as const
                ).map(({ key, label, pool }) => {
                  const val = effectiveSlots[key] ?? ''
                  const isOverridden = state.reskinOverrides[key] !== undefined
                  return (
                    <label key={key} className="block">
                      <span className="mb-1 flex items-center justify-between text-[11px] text-slate-400">
                        <span>{label}</span>
                        {isOverridden && (
                          <span className="text-[10px] text-amber-300">已临时覆盖</span>
                        )}
                      </span>
                      <select
                        value={val}
                        onChange={(e) =>
                          onChange((prev) => ({
                            ...prev,
                            reskinOverrides: {
                              ...prev.reskinOverrides,
                              [key]: e.target.value || null,
                            },
                          }))
                        }
                        className={`w-full rounded-lg border bg-[#151822] px-2.5 py-2 text-xs text-slate-100 outline-none focus:border-amber-400 ${
                          isOverridden ? 'border-amber-400/50' : 'border-[#272b3b]'
                        }`}
                      >
                        <option value="">（留空）</option>
                        {pool.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )
                })}
              </div>
            </div>
          </div>
        </section>

        {/* STEP 2: Director & Content Bricks */}
        <section className="rounded-2xl border border-[#242838] bg-[#12141c] p-4 sm:p-5">
          <div className="mb-4 flex items-center gap-2">
            <span className="flex h-5 w-5 items-center justify-center rounded-md bg-emerald-500/20 text-[11px] font-bold text-emerald-300">
              2
            </span>
            <h2 className="text-sm font-semibold text-white">拼装导演与内容积木（跨项目通用）</h2>
          </div>

          <div className="space-y-4">
            {/* Subject */}
            <div>
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5">
                <label className="text-xs font-medium text-emerald-300">
                  主体（Subject · 角色外貌 / 服装 / 道具）
                </label>
                <div className="flex flex-wrap gap-1">
                  {subjectTemplates.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => onChange((prev) => ({ ...prev, subject: tpl.prompt }))}
                      title={tpl.zhHint}
                      className="rounded-md border border-[#282c3d] bg-[#171a26] px-2 py-0.5 text-[10px] text-slate-300 transition hover:border-emerald-400/50 hover:text-emerald-200"
                    >
                      {tpl.name}
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="text"
                value={state.subject}
                onChange={(e) => onChange((prev) => ({ ...prev, subject: e.target.value }))}
                placeholder="输入主体英文描述或点右上角快捷模板…"
                className="w-full rounded-xl border border-[#272b3b] bg-[#0e1017] px-3.5 py-2.5 text-xs text-white outline-none focus:border-emerald-400"
              />
            </div>

            {/* Action & Scene */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1">
                  <label className="text-xs font-medium text-emerald-300">动作与情绪（Action）</label>
                  <div className="flex flex-wrap gap-1">
                    {actionTemplates.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => onChange((prev) => ({ ...prev, action: tpl.prompt }))}
                        className="rounded-md border border-[#282c3d] bg-[#171a26] px-2 py-0.5 text-[10px] text-slate-300 hover:border-emerald-400/50 hover:text-emerald-200"
                      >
                        {tpl.name}
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  rows={2}
                  value={state.action}
                  onChange={(e) => onChange((prev) => ({ ...prev, action: e.target.value }))}
                  placeholder="例如：glancing sharply back over the shoulder..."
                  className="w-full rounded-xl border border-[#272b3b] bg-[#0e1017] p-3 text-xs text-white outline-none focus:border-emerald-400"
                />
              </div>

              <div>
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1">
                  <label className="text-xs font-medium text-sky-300">场景与环境（Scene）</label>
                  <div className="flex flex-wrap gap-1">
                    {sceneTemplates.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => onChange((prev) => ({ ...prev, scene: tpl.prompt }))}
                        className="rounded-md border border-[#282c3d] bg-[#171a26] px-2 py-0.5 text-[10px] text-slate-300 hover:border-sky-400/50 hover:text-sky-200"
                      >
                        {tpl.name}
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  rows={2}
                  value={state.scene}
                  onChange={(e) => onChange((prev) => ({ ...prev, scene: e.target.value }))}
                  placeholder="例如：inside a quiet empty Japanese classroom at sunset..."
                  className="w-full rounded-xl border border-[#272b3b] bg-[#0e1017] p-3 text-xs text-white outline-none focus:border-sky-400"
                />
              </div>
            </div>

            {/* Composition Cards */}
            <div className="border-t border-[#1e2230] pt-4">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Camera className="h-3.5 w-3.5 text-sky-400" />
                  <span className="text-xs font-semibold text-slate-200">
                    构图与镜头王牌卡（Composition · {COMPOSITIONS.length} 张）
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => randomPickDirector('composition')}
                    className="flex items-center gap-1 rounded-lg border border-sky-500/35 bg-sky-500/10 px-2.5 py-1 text-[11px] text-sky-200 hover:bg-sky-500/20"
                  >
                    <Dices className="h-3 w-3" />
                    随机一张镜头
                  </button>
                  {state.compositionId && (
                    <button
                      type="button"
                      onClick={() => onChange((prev) => ({ ...prev, compositionId: null }))}
                      className="text-[11px] text-slate-500 hover:text-slate-200"
                    >
                      清空
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {COMPOSITIONS.map((card) => {
                  const active = state.compositionId === card.id
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          compositionId: prev.compositionId === card.id ? null : card.id,
                        }))
                      }
                      title={card.natural}
                      className={`rounded-xl border p-2.5 text-left transition ${
                        active
                          ? 'border-sky-400 bg-sky-500/15 ring-1 ring-sky-400/40'
                          : 'border-[#232736] bg-[#161923] hover:border-sky-400/40 hover:bg-[#1a1e2b]'
                      }`}
                    >
                      <div className="text-xs font-semibold text-white">{card.name}</div>
                      <div className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-slate-400">
                        {card.desc}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Lighting Cards */}
            <div className="border-t border-[#1e2230] pt-4">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Sun className="h-3.5 w-3.5 text-amber-400" />
                  <span className="text-xs font-semibold text-slate-200">
                    光影王牌卡（Lighting · {LIGHTINGS.length} 张）
                  </span>
                  <span className="text-[10px] text-slate-500">
                    只管光源方向与性质，与 L2 上色方式严格正交
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => randomPickDirector('lighting')}
                    className="flex items-center gap-1 rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-[11px] text-amber-200 hover:bg-amber-500/20"
                  >
                    <Dices className="h-3 w-3" />
                    随机一张光影
                  </button>
                  {state.lightingId && (
                    <button
                      type="button"
                      onClick={() => onChange((prev) => ({ ...prev, lightingId: null }))}
                      className="text-[11px] text-slate-500 hover:text-slate-200"
                    >
                      清空
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {LIGHTINGS.map((card) => {
                  const active = state.lightingId === card.id
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          lightingId: prev.lightingId === card.id ? null : card.id,
                        }))
                      }
                      title={card.natural}
                      className={`rounded-xl border p-2.5 text-left transition ${
                        active
                          ? 'border-amber-400 bg-amber-500/15 ring-1 ring-amber-400/40'
                          : 'border-[#232736] bg-[#161923] hover:border-amber-400/40 hover:bg-[#1a1e2b]'
                      }`}
                    >
                      <div className="text-xs font-semibold text-white">{card.name}</div>
                      <div className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-slate-400">
                        {card.desc}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Optional Typography Accordion */}
            <div className="rounded-xl border border-[#252939] bg-[#0e1017]">
              <button
                type="button"
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    typography: { ...prev.typography, enabled: !prev.typography.enabled },
                  }))
                }
                className="flex w-full items-center justify-between px-3.5 py-3 text-left"
              >
                <div className="flex items-center gap-2">
                  <Type className="h-4 w-4 text-fuchsia-400" />
                  <span className="text-xs font-semibold text-slate-200">
                    文字专项排版卡（Typography · 做封面 / UI / PV 标题卡时展开）
                  </span>
                  {state.typography.enabled && (
                    <span className="rounded bg-fuchsia-500/20 px-1.5 py-0.5 text-[10px] text-fuchsia-300">
                      已启用
                    </span>
                  )}
                </div>
                {state.typography.enabled ? (
                  <ChevronUp className="h-4 w-4 text-slate-400" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-slate-400" />
                )}
              </button>

              {state.typography.enabled && (
                <div className="space-y-3 border-t border-[#1e2230] p-3.5">
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">
                      画面内要渲染的文字内容（启用后将自动暂停「无文字」约束）
                    </label>
                    <input
                      type="text"
                      value={state.typography.text}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          typography: { ...prev.typography, text: e.target.value },
                        }))
                      }
                      placeholder="例如：MIDNIGHT ECHO 或 2027 LIVE TOUR"
                      className="w-full rounded-lg border border-[#2a2e3f] bg-[#141720] px-3 py-2 text-xs text-white outline-none focus:border-fuchsia-400"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    <div>
                      <span className="mb-1 block text-[11px] text-slate-400">字体风格</span>
                      <select
                        value={state.typography.fontStyleId}
                        onChange={(e) =>
                          onChange((prev) => ({
                            ...prev,
                            typography: { ...prev.typography, fontStyleId: e.target.value },
                          }))
                        }
                        className="w-full rounded-lg border border-[#2a2e3f] bg-[#141720] px-2.5 py-2 text-xs text-slate-100 outline-none"
                      >
                        {fontOptions.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <span className="mb-1 block text-[11px] text-slate-400">排版位置</span>
                      <select
                        value={state.typography.positionId}
                        onChange={(e) =>
                          onChange((prev) => ({
                            ...prev,
                            typography: { ...prev.typography, positionId: e.target.value },
                          }))
                        }
                        className="w-full rounded-lg border border-[#2a2e3f] bg-[#141720] px-2.5 py-2 text-xs text-slate-100 outline-none"
                      >
                        {posOptions.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <span className="mb-1 block text-[11px] text-slate-400">材质特效</span>
                      <select
                        value={state.typography.materialId}
                        onChange={(e) =>
                          onChange((prev) => ({
                            ...prev,
                            typography: { ...prev.typography, materialId: e.target.value },
                          }))
                        }
                        className="w-full rounded-lg border border-[#2a2e3f] bg-[#141720] px-2.5 py-2 text-xs text-slate-100 outline-none"
                      >
                        {matOptions.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* STEP 3: Minimal Engine Controls */}
        <section className="rounded-2xl border border-[#242838] bg-[#12141c] p-4 sm:p-5">
          <div className="mb-4 flex items-center gap-2">
            <span className="flex h-5 w-5 items-center justify-center rounded-md bg-rose-500/20 text-[11px] font-bold text-rose-300">
              3
            </span>
            <h2 className="text-sm font-semibold text-white">画幅、护栏与参考图锚点槽</h2>
          </div>

          <div className="space-y-4">
            {/* Aspect Ratio */}
            <div>
              <div className="mb-2 text-xs font-medium text-slate-300">画幅比例（Aspect Ratio）</div>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {ASPECT_RATIOS.map((ar) => {
                  const active = state.aspectRatioId === ar.id
                  return (
                    <button
                      key={ar.id}
                      type="button"
                      onClick={() => onChange((prev) => ({ ...prev, aspectRatioId: ar.id }))}
                      className={`flex flex-col items-center rounded-xl border p-2.5 text-center transition ${
                        active
                          ? 'border-indigo-400 bg-indigo-500/15 text-white'
                          : 'border-[#242838] bg-[#161923] text-slate-300 hover:border-indigo-500/40'
                      }`}
                    >
                      <span className="font-mono text-xs font-bold">{ar.label}</span>
                      <span className="mt-0.5 text-[10px] text-slate-400">{ar.hint}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Guardrails / Negative routing */}
            <div>
              <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-300">
                <ShieldCheck className="h-3.5 w-3.5 text-rose-400" />
                避坑护栏（Nano Banana 拼正向护栏 · Base/Tag 自动路由至 Negative 框 · Klein 跳过粉红大象）
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {AVOID_CONSTRAINTS.map((item) => {
                  const active = state.avoidIds.includes(item.id)
                  const suppressedByTypo =
                    item.id === 'avoid_no_text' &&
                    state.typography.enabled &&
                    Boolean(state.typography.text.trim())
                  const previewTerm = compiled.supportsNegative
                    ? `NEG: ${item.negativeTerms}`
                    : item.positiveGuardrail
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          avoidIds: prev.avoidIds.includes(item.id)
                            ? prev.avoidIds.filter((id) => id !== item.id)
                            : [...prev.avoidIds, item.id],
                        }))
                      }
                      className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition ${
                        suppressedByTypo
                          ? 'border-[#262a38] bg-[#12141c] opacity-45'
                          : active
                            ? 'border-rose-400/50 bg-rose-500/10'
                            : 'border-[#242838] bg-[#161923] hover:border-[#343a50]'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="text-xs font-medium text-slate-100">{item.name}</span>
                        <span
                          className={`h-3.5 w-3.5 rounded border ${
                            active && !suppressedByTypo
                              ? 'border-rose-400 bg-rose-400'
                              : 'border-slate-600'
                          }`}
                        />
                      </div>
                      <span className="mt-1 line-clamp-1 font-mono text-[10px] text-slate-400">
                        {suppressedByTypo ? '（因启用文字排版已自动暂停）' : previewTerm}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Anchor Reference Image Slots */}
            <div>
              <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-300">
                <Layers className="h-3.5 w-3.5 text-amber-400" />
                参考图挂载槽（1 张高质量标准锚点图顶 200 字提示词）
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(
                  [
                    {
                      key: 'styleRef',
                      title: '画风锚点图',
                      hint: '选用带封面风格时自动挂载，也可手动拖入',
                    },
                    {
                      key: 'characterRef',
                      title: '角色设定图',
                      hint: '拖入主角三视图 / 正脸标准立绘',
                    },
                  ] as const
                ).map(({ key, title, hint }) => {
                  const slot = state[key]
                  return (
                    <div key={key} className="rounded-xl border border-[#252938] bg-[#0e1017] p-3">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-200">{title}</span>
                        {slot.dataUrl && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewLightbox({ src: slot.dataUrl!, label: title })
                              }
                              className="flex items-center gap-1 rounded bg-white/5 px-2 py-0.5 text-[10px] text-slate-300 hover:bg-white/10"
                            >
                              <Eye className="h-3 w-3" />
                              放大查看
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onChange((prev) => ({
                                  ...prev,
                                  [key]: { label: title },
                                }))
                              }
                              className="rounded p-1 text-slate-500 hover:text-rose-400"
                              title="清空参考图"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      {slot.dataUrl ? (
                        <div className="flex items-center gap-3">
                          <img
                            src={slot.dataUrl}
                            alt={title}
                            onClick={() =>
                              setPreviewLightbox({ src: slot.dataUrl!, label: title })
                            }
                            className="h-16 w-16 cursor-zoom-in rounded-lg border border-white/10 object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-medium text-emerald-300">
                              {slot.fileName || '已挂载参考图'}
                            </div>
                            <p className="mt-0.5 text-[11px] text-slate-400">
                              复制 Prompt 后，记得将参考图一并喂给生图模型。
                            </p>
                          </div>
                        </div>
                      ) : (
                        <label
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) => {
                            e.preventDefault()
                            void handleUploadRef(key, e.dataTransfer.files?.[0])
                          }}
                          className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-[#2f3448] px-3 py-3 transition hover:border-indigo-400/50 hover:bg-[#141723]"
                        >
                          <ImagePlus className="h-5 w-5 shrink-0 text-slate-500" />
                          <div className="min-w-0">
                            <div className="text-xs text-slate-300">拖拽或点击挂载{title}</div>
                            <div className="text-[10px] text-slate-500">{hint}</div>
                          </div>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => void handleUploadRef(key, e.target.files?.[0])}
                          />
                        </label>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Right Sticky Compiler Rail (4 cols) */}
      <div className="xl:col-span-4">
        <div className="xl:sticky xl:top-20">
          <PromptInspector
            title="实战积木 · 多模型编译器"
            subtitle="自动按目标模型方言翻译画风、内容与对冲负向词"
            compiled={compiled}
            aspectRatioLabel={state.aspectRatioId}
            dialect={state.dialect}
            onDialectChange={onDialectChange}
            referenceReminders={[
              {
                label: '画风锚点图',
                fileName: state.styleRef.fileName,
                hasImage: Boolean(state.styleRef.dataUrl),
              },
              {
                label: '角色设定图',
                fileName: state.characterRef.fileName,
                hasImage: Boolean(state.characterRef.dataUrl),
              },
            ]}
            extraTopSlot={
              <div className="flex items-center justify-between rounded-xl border border-[#232736] bg-[#0e1017] px-3 py-2 text-[11px] text-slate-400">
                <span className="flex items-center gap-1.5 truncate">
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-indigo-400" />
                  <span className="truncate">
                    {selectedStyle ? selectedStyle.name : '临时自定义风格'}
                  </span>
                </span>
                {hasReskinOverride && (
                  <span className="shrink-0 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-300">
                    已临时换皮
                  </span>
                )}
              </div>
            }
          />
        </div>
      </div>

      {/* Lightbox Preview */}
      {previewLightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-6 backdrop-blur-sm"
          onClick={() => setPreviewLightbox(null)}
        >
          <div className="relative max-h-[90vh] max-w-4xl" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setPreviewLightbox(null)}
              className="absolute -right-3 -top-3 rounded-full bg-[#1b1f2e] p-2 text-white shadow-lg hover:bg-[#2a3047]"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={previewLightbox.src}
              alt={previewLightbox.label}
              className="max-h-[82vh] rounded-2xl border border-white/15 object-contain"
            />
            <div className="mt-2 text-center text-xs text-slate-300">{previewLightbox.label}</div>
          </div>
        </div>
      )}
    </div>
  )
}
