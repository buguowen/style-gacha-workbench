import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  BookmarkPlus,
  Box,
  Camera,
  Dices,
  FlaskConical,
  Grid2x2,
  Lock,
  LockOpen,
  Palette,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Unlock,
  Wand2,
  Zap,
} from 'lucide-react'
import {
  ASPECT_RATIOS,
  AVOID_CONSTRAINTS,
  CATEGORIES,
  findSelectionConflicts,
  getCardsForSlot,
  getLayerSlotsForCategory,
  getSlotMeta,
  getSlotsForCategory,
  getStyleCard,
  LAYER3_SLOT_IDS,
} from '../engine/catalog'
import { compileStyleGachaPrompt } from '../engine/compiler'
import { adaptSelectionToCategory, rollStyleSlots } from '../engine/gacha'
import type {
  CategoryId,
  CategoryInjectMode,
  ModelDialect,
  SavedStyleAnchor,
  StyleLockState,
  StyleSelection,
  StyleSlotId,
} from '../types/schema'
import { CardPickerModal } from './CardPickerModal'
import { PromptInspector } from './PromptInspector'
import { SaveStyleModal } from './SaveStyleModal'
import { XyzExperimentModal } from './XyzExperimentModal'

interface GachaWorkbenchProps {
  categoryId: CategoryId
  categoryInject: CategoryInjectMode
  selection: StyleSelection
  locks: StyleLockState
  dialect: ModelDialect
  onCategoryChange: (
    cat: CategoryId,
    nextSelection: StyleSelection,
    nextLocks: StyleLockState,
  ) => void
  onCategoryInjectChange: (mode: CategoryInjectMode) => void
  onSelectionChange: (nextSelection: StyleSelection) => void
  onLocksChange: (nextLocks: StyleLockState) => void
  onDialectChange: (d: ModelDialect) => void
  onSaveStyle: (anchor: SavedStyleAnchor) => void
  onSendToComposer: () => void
}

function CategoryIcon({ name, className }: { name: string; className?: string }) {
  switch (name) {
    case 'sparkles':
      return <Sparkles className={className} />
    case 'zap':
      return <Zap className={className} />
    case 'box':
      return <Box className={className} />
    case 'palette':
      return <Palette className={className} />
    case 'camera':
      return <Camera className={className} />
    case 'grid':
      return <Grid2x2 className={className} />
    default:
      return <Sparkles className={className} />
  }
}

export function GachaWorkbench({
  categoryId,
  categoryInject,
  selection,
  locks,
  dialect,
  onCategoryChange,
  onCategoryInjectChange,
  onSelectionChange,
  onLocksChange,
  onDialectChange,
  onSaveStyle,
  onSendToComposer,
}: GachaWorkbenchProps) {
  const [rollTick, setRollTick] = useState(0)
  const [lastFilteredCount, setLastFilteredCount] = useState(0)
  const [pickerSlot, setPickerSlot] = useState<StyleSlotId | null>(null)
  const [saveModalOpen, setSaveModalOpen] = useState(false)
  const [xyzSlot, setXyzSlot] = useState<StyleSlotId | null>(null)
  const [xyzOpen, setXyzOpen] = useState(false)

  // XYZ Whiteboard test controls in right rail
  const [useWhiteboard, setUseWhiteboard] = useState(true)
  const [customTestSubject, setCustomTestSubject] = useState('')
  const [aspectRatioId, setAspectRatioId] = useState('1:1')
  const [avoidIds, setAvoidIds] = useState<string[]>(['avoid_no_text', 'avoid_no_watermark'])

  const activeSlots = useMemo(() => getSlotsForCategory(categoryId), [categoryId])
  const layer1Slots = useMemo(() => getLayerSlotsForCategory(categoryId, 1), [categoryId])
  const layer2Slots = useMemo(() => getLayerSlotsForCategory(categoryId, 2), [categoryId])
  const layer3Slots = useMemo(() => getLayerSlotsForCategory(categoryId, 3), [categoryId])

  const conflicts = useMemo(
    () => findSelectionConflicts(selection, categoryId),
    [selection, categoryId],
  )

  const compiled = useMemo(
    () =>
      compileStyleGachaPrompt({
        categoryId,
        categoryInject,
        slots: selection,
        useWhiteboardSubject: useWhiteboard,
        customTestSubject,
        avoidIds,
        dialect,
      }),
    [categoryId, categoryInject, selection, useWhiteboard, customTestSubject, avoidIds, dialect],
  )

  const pureStyleCompiled = useMemo(
    () =>
      compileStyleGachaPrompt({
        categoryId,
        categoryInject,
        slots: selection,
        useWhiteboardSubject: false,
        customTestSubject: '',
        avoidIds: [],
        dialect,
      }),
    [categoryId, categoryInject, selection, dialect],
  )

  const lockedCount = activeSlots.filter((id) => Boolean(locks[id])).length

  const handleSelectCategory = (nextCat: CategoryId) => {
    const { selection: adapted, locks: nextLocks } = adaptSelectionToCategory(
      nextCat,
      selection,
      locks,
    )
    onCategoryChange(nextCat, adapted, nextLocks)
    setRollTick((t) => t + 1)
  }

  const handleRollAll = () => {
    const { selection: rolled, filteredConflictsCount } = rollStyleSlots(
      categoryId,
      selection,
      locks,
      activeSlots,
    )
    onSelectionChange(rolled)
    setLastFilteredCount(filteredConflictsCount)
    setRollTick((t) => t + 1)
  }

  const handleRollLayer3 = () => {
    const { selection: rolled, filteredConflictsCount } = rollStyleSlots(
      categoryId,
      selection,
      locks,
      LAYER3_SLOT_IDS,
    )
    onSelectionChange(rolled)
    setLastFilteredCount(filteredConflictsCount)
    setRollTick((t) => t + 1)
  }

  const handleRollSingle = (slotId: StyleSlotId) => {
    const tempLocks: StyleLockState = { ...locks, [slotId]: false }
    const { selection: rolled } = rollStyleSlots(categoryId, selection, tempLocks, [slotId])
    onSelectionChange(rolled)
    setRollTick((t) => t + 1)
  }

  const toggleLock = (slotId: StyleSlotId) => {
    onLocksChange({ ...locks, [slotId]: !locks[slotId] })
  }

  const lockCoreLayers = () => {
    const next: StyleLockState = {}
    for (const s of activeSlots) {
      next[s] = getSlotMeta(s).layer !== 3
    }
    onLocksChange(next)
  }

  const unlockAll = () => {
    onLocksChange({})
  }

  const handleAutoResolveConflicts = () => {
    if (conflicts.length === 0) return
    const conflictSlots = Array.from(
      new Set(conflicts.map((c) => (!locks[c.slotB] ? c.slotB : c.slotA))),
    )
    const tempLocks = { ...locks }
    for (const s of conflictSlots) tempLocks[s] = false
    const { selection: fixed } = rollStyleSlots(categoryId, selection, tempLocks, conflictSlots)
    onSelectionChange(fixed)
  }

  const openXyzForSlot = (slotId?: StyleSlotId) => {
    setXyzSlot(slotId ?? layer2Slots[0] ?? activeSlots[0])
    setXyzOpen(true)
  }

  const layer2Title =
    categoryId === 'photography'
      ? 'Layer 2 · 摄影光学与影调四维（专属正交槽）'
      : categoryId === 'render_3d'
        ? 'Layer 2 · 三维材质与造型四维（专属正交槽）'
        : 'Layer 2 · 画法四维（核心洗练区）'

  const renderSlotCard = (slotId: StyleSlotId, compact = false) => {
    const meta = getSlotMeta(slotId)
    const card = getStyleCard(selection[slotId])
    const isLocked = Boolean(locks[slotId])
    const poolCount = getCardsForSlot(slotId, categoryId).length
    const isConflicting = conflicts.some((c) => c.slotA === slotId || c.slotB === slotId)
    const isOutOfCategory = Boolean(card && !card.categories.includes(categoryId))
    const cardPhrase = card
      ? dialect === 'flux_klein'
        ? card.short
        : dialect === 'illustrious_tag'
          ? card.booru
          : card.natural
      : ''

    return (
      <div
        key={`${slotId}-${isLocked ? 'locked' : rollTick}`}
        className={`group relative flex flex-col justify-between rounded-2xl border p-4 transition-all ${
          !isLocked ? 'animate-gacha-pop' : ''
        } ${
          isConflicting
            ? 'border-amber-500/60 bg-amber-500/[0.06]'
            : isLocked
              ? 'border-amber-400/50 bg-[#171923] shadow-lg shadow-amber-500/5'
              : 'border-[#242838] bg-[#141720] hover:border-indigo-400/45 hover:bg-[#171b27]'
        }`}
      >
        {/* Top Row: Meta + Actions */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-200">{meta.name}</span>
              <span className="text-[10px] text-slate-500">{meta.nameEn}</span>
            </div>
            <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500" title={meta.boundary}>
              {meta.boundary}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => openXyzForSlot(slotId)}
              title={`对「${meta.name}」生成 XYZ 单变量对照测试`}
              className="rounded-lg border border-transparent p-1.5 text-slate-400 transition hover:border-emerald-500/40 hover:bg-emerald-500/10 hover:text-emerald-300"
            >
              <FlaskConical className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleRollSingle(slotId)}
              title="单独洗练这一张"
              className="rounded-lg border border-transparent p-1.5 text-slate-400 transition hover:border-[#2f3448] hover:bg-white/5 hover:text-indigo-300"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => toggleLock(slotId)}
              title={isLocked ? '已锁定（抽卡跳过）' : '点击锁定此槽位'}
              className={`rounded-lg border p-1.5 transition ${
                isLocked
                  ? 'border-amber-400/50 bg-amber-400/15 text-amber-300'
                  : 'border-transparent text-slate-400 hover:border-[#2f3448] hover:bg-white/5 hover:text-slate-200'
              }`}
            >
              {isLocked ? <Lock className="h-3.5 w-3.5" /> : <LockOpen className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        {/* Center: Card Content (clickable to open manual picker) */}
        <button
          type="button"
          onClick={() => setPickerSlot(slotId)}
          className="mt-3 flex flex-1 flex-col justify-between rounded-xl border border-[#222636] bg-[#0e1017] p-3 text-left transition hover:border-indigo-400/40 hover:bg-[#111420]"
        >
          {card ? (
            <>
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="text-sm font-bold text-white">{card.name}</div>
                  {isOutOfCategory && (
                    <span className="shrink-0 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                      跨界卡
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-400">{card.nameEn}</div>

                {card.swatches && card.swatches.length > 0 && (
                  <div className="mt-2.5 flex h-2.5 overflow-hidden rounded-full border border-white/10">
                    {card.swatches.map((hex) => (
                      <div key={hex} className="flex-1" style={{ backgroundColor: hex }} />
                    ))}
                  </div>
                )}

                {!compact && (
                  <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-slate-400">
                    {card.desc}
                  </p>
                )}
              </div>

              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#1c202e] pt-2">
                <span className="truncate font-mono text-[10px] text-indigo-300/85">
                  {cardPhrase}
                </span>
                <span className="shrink-0 text-[10px] text-slate-500 group-hover:text-indigo-300">
                  选卡({poolCount})
                </span>
              </div>
            </>
          ) : (
            <div className="flex h-20 flex-col items-center justify-center text-xs text-slate-500">
              <span>槽位为空 · 点击挑选或抽卡</span>
            </div>
          )}
        </button>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Left Main Area (8 cols) */}
      <div className="flex flex-col gap-5 xl:col-span-8">
        {/* Layer 0: Category Chassis Filter + Anti-Hijack Injection Control */}
        <section className="rounded-2xl border border-[#242838] bg-[#12141c] p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-indigo-500/20 px-2 py-0.5 text-[11px] font-semibold text-indigo-300">
                Layer 0 · 领域底盘（动态切槽 + 过滤）
              </span>
              <span className="text-xs text-slate-400">
                切换 3D / 摄影会自动启用该领域专属正交槽位
              </span>
            </div>

            {/* Worldview Injection Strength Toggle */}
            <div className="flex items-center gap-1.5 text-[11px]">
              <span className="text-slate-500" title="关闭可防止大类先验词（如 anime）强行拉出黑线覆盖 Layer 2 无线画法">
                大类词注入：
              </span>
              <div className="flex rounded-lg border border-[#282c3c] bg-[#0d0f15] p-0.5">
                {(
                  [
                    { id: 'off', label: '纯过滤(推荐)' },
                    { id: 'soft', label: '弱锚定' },
                    { id: 'strong', label: '强锚定' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onCategoryInjectChange(opt.id)}
                    className={`whitespace-nowrap rounded-md px-2 py-0.5 font-medium transition ${
                      categoryInject === opt.id
                        ? 'bg-indigo-500/25 text-indigo-200'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {CATEGORIES.map((cat) => {
              const active = cat.id === categoryId
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleSelectCategory(cat.id)}
                  className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                    active
                      ? 'border-indigo-400/80 bg-indigo-500/15 shadow-lg shadow-indigo-500/10'
                      : 'border-[#232736] bg-[#161923] hover:border-[#353b52] hover:bg-[#1a1e2b]'
                  }`}
                >
                  <div
                    className="mb-2 flex h-7 w-7 items-center justify-center rounded-lg"
                    style={{
                      backgroundColor: `${cat.accent}22`,
                      color: cat.accent,
                    }}
                  >
                    <CategoryIcon name={cat.icon} className="h-4 w-4" />
                  </div>
                  <div className="text-xs font-semibold text-white">{cat.name}</div>
                  <div className="mt-0.5 line-clamp-1 text-[10px] text-slate-400">{cat.nameEn}</div>
                </button>
              )
            })}
          </div>
        </section>

        {/* Action Toolbar */}
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#262b3d] bg-gradient-to-r from-[#161926] via-[#141722] to-[#131620] p-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRollAll}
              className="flex items-center gap-2 rounded-xl bg-indigo-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:bg-indigo-400 active:scale-[0.98]"
            >
              <Dices className="h-4 w-4" />
              抽卡洗练
              {lockedCount > 0 && (
                <span className="rounded-md bg-white/20 px-1.5 py-0.5 text-[11px]">
                  保留 {lockedCount} 锁
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={handleRollLayer3}
              className="flex items-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs font-medium text-amber-200 transition hover:bg-amber-500/20"
            >
              <Wand2 className="h-3.5 w-3.5" />
              只抽换皮 (L3)
            </button>

            <button
              type="button"
              onClick={() => openXyzForSlot()}
              className="flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-medium text-emerald-200 transition hover:bg-emerald-500/20"
              title="锁死其余 7 槽，对单一维度一键生成控制变量测试批次"
            >
              <FlaskConical className="h-3.5 w-3.5" />
              XYZ 单变量对照
            </button>

            <button
              type="button"
              onClick={lockCoreLayers}
              className="flex items-center gap-1.5 rounded-xl border border-[#2c3144] bg-[#191d2a] px-3 py-2.5 text-xs text-slate-300 transition hover:border-amber-400/40 hover:text-amber-200"
            >
              <Lock className="h-3.5 w-3.5" />
              锁死核心 (L1+L2)
            </button>

            {lockedCount > 0 && (
              <button
                type="button"
                onClick={unlockAll}
                className="flex items-center gap-1 rounded-xl border border-[#2c3144] px-3 py-2.5 text-xs text-slate-400 transition hover:bg-white/5 hover:text-white"
              >
                <Unlock className="h-3.5 w-3.5" />
                全部解锁
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSaveModalOpen(true)}
              className="flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
            >
              <BookmarkPlus className="h-4 w-4" />
              保存锚点
            </button>

            <button
              type="button"
              onClick={onSendToComposer}
              className="flex items-center gap-1.5 rounded-xl border border-[#31374d] bg-[#1b1f2e] px-3.5 py-2.5 text-xs font-medium text-slate-200 transition hover:border-indigo-400/50 hover:text-white"
            >
              去积木复用
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>

        {/* Conflict Warning Banner */}
        {conflicts.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
              <span>
                检测到手动组合存在互斥词：
                {conflicts.map((c) => `「${c.cardA.name}」×「${c.cardB.name}」`).join('；')}
              </span>
            </div>
            <button
              type="button"
              onClick={handleAutoResolveConflicts}
              className="rounded-lg bg-amber-400/20 px-3 py-1 font-medium text-amber-100 hover:bg-amber-400/30"
            >
              一键重抽冲突槽位
            </button>
          </div>
        )}

        {lastFilteredCount > 0 && conflicts.length === 0 && (
          <div className="flex items-center justify-between rounded-xl border border-[#222636] bg-[#11131b] px-3.5 py-2 text-[11px] text-slate-400">
            <span>
              互斥引擎生效：本次抽卡自动拦截{' '}
              <strong className="text-indigo-300">{lastFilteredCount}</strong> 个冲突候选词
            </span>
            <span className="text-slate-500">点击卡片右上角烧瓶图标可做单槽 XYZ 批量对照</span>
          </div>
        )}

        {/* Layer 1 */}
        <section>
          <div className="mb-2.5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-sky-400" />
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Layer 1 · 物理媒介 / 成像载体
              </h2>
            </div>
            <span className="text-[11px] text-slate-500">决定画材、渲染引擎或胶片机身的底层物理逻辑</span>
          </div>
          <div className="grid grid-cols-1">{layer1Slots.map((s) => renderSlotCard(s))}</div>
        </section>

        {/* Layer 2 (Dynamic per domain!) */}
        <section>
          <div className="mb-2.5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-indigo-400" />
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                {layer2Title}
              </h2>
            </div>
            <span className="text-[11px] text-slate-500">
              {layer2Slots.map((s) => getSlotMeta(s).name).join(' / ')} 严格正交
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {layer2Slots.map((s) => renderSlotCard(s))}
          </div>
        </section>

        {/* Layer 3 */}
        <section>
          <div className="mb-2.5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Layer 3 · 换皮模块（氛围与表面处理）
              </h2>
            </div>
            <span className="text-[11px] text-slate-500">
              画法锁死后只换这一层，秒切完全不同的情绪变体
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {layer3Slots.map((s) => renderSlotCard(s, true))}
          </div>
        </section>
      </div>

      {/* Right Sticky Prompt & XYZ Test Rail (4 cols) */}
      <div className="xl:col-span-4">
        <div className="xl:sticky xl:top-20">
          <PromptInspector
            title="抽卡试跑 · 多模型编译器"
            subtitle="切换下方模型方言，自动适配词量与负向对冲框"
            compiled={compiled}
            aspectRatioLabel={aspectRatioId}
            dialect={dialect}
            onDialectChange={onDialectChange}
            extraTopSlot={
              <div className="space-y-3 rounded-xl border border-[#232736] bg-[#0e1017] p-3">
                {/* XYZ Control Variable Switch */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <FlaskConical className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="text-xs font-medium text-slate-200">
                      附带 XYZ 标准白板主体
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setUseWhiteboard((v) => !v)}
                    className={`relative h-5 w-9 rounded-full transition ${
                      useWhiteboard ? 'bg-emerald-500' : 'bg-[#2a2e3f]'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition ${
                        useWhiteboard ? 'left-4.5' : 'left-0.5'
                      }`}
                    />
                  </button>
                </div>

                {useWhiteboard ? (
                  <p className="text-[11px] leading-relaxed text-slate-400">
                    已锁白板主体（Klein 模式下自动切短句），便于控制变量纯看画风增量。
                  </p>
                ) : (
                  <input
                    type="text"
                    value={customTestSubject}
                    onChange={(e) => setCustomTestSubject(e.target.value)}
                    placeholder="可选：填一句临时试跑主体（留空则仅输出纯画风词）"
                    className="w-full rounded-lg border border-[#272b3b] bg-[#141722] px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-indigo-400"
                  />
                )}

                {/* Quick Aspect Ratio & Avoid */}
                <div className="border-t border-[#1e2230] pt-2.5">
                  <div className="mb-1.5 flex items-center gap-1.5 text-[11px] text-slate-400">
                    <SlidersHorizontal className="h-3 w-3" />
                    试跑画幅与避坑护栏
                  </div>
                  <div className="mb-2 flex flex-wrap gap-1">
                    {ASPECT_RATIOS.slice(0, 4).map((ar) => (
                      <button
                        key={ar.id}
                        type="button"
                        onClick={() => setAspectRatioId(ar.id)}
                        className={`rounded-md border px-2 py-0.5 font-mono text-[11px] transition ${
                          aspectRatioId === ar.id
                            ? 'border-indigo-400 bg-indigo-500/20 text-indigo-200'
                            : 'border-[#262a3a] bg-[#141720] text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {ar.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {AVOID_CONSTRAINTS.slice(0, 3).map((item) => {
                      const active = avoidIds.includes(item.id)
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() =>
                            setAvoidIds((prev) =>
                              prev.includes(item.id)
                                ? prev.filter((id) => id !== item.id)
                                : [...prev, item.id],
                            )
                          }
                          className={`rounded-md border px-2 py-0.5 text-[11px] transition ${
                            active
                              ? 'border-rose-400/50 bg-rose-500/15 text-rose-200'
                              : 'border-[#262a3a] bg-[#141720] text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {item.name}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
            }
          />
        </div>
      </div>

      {/* Modals */}
      <CardPickerModal
        slotId={pickerSlot}
        categoryId={categoryId}
        selection={selection}
        dialect={dialect}
        onSelect={(slot, cardId) => onSelectionChange({ ...selection, [slot]: cardId })}
        onClose={() => setPickerSlot(null)}
      />

      <SaveStyleModal
        open={saveModalOpen}
        categoryId={categoryId}
        categoryInject={categoryInject}
        slots={selection}
        defaultCorePrompt={pureStyleCompiled.positivePrompt}
        onSave={onSaveStyle}
        onClose={() => setSaveModalOpen(false)}
      />

      <XyzExperimentModal
        open={xyzOpen}
        initialSlot={xyzSlot}
        categoryId={categoryId}
        categoryInject={categoryInject}
        baseSlots={selection}
        useWhiteboardSubject={useWhiteboard}
        customTestSubject={customTestSubject}
        avoidIds={avoidIds}
        dialect={dialect}
        onClose={() => setXyzOpen(false)}
      />
    </div>
  )
}
