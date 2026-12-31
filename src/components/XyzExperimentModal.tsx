import { useEffect, useMemo, useState } from 'react'
import { Check, Copy, Dices, Download, FlaskConical, X } from 'lucide-react'
import {
  getCardsForSlot,
  getDialectMeta,
  getSlotMeta,
  getSlotsForCategory,
} from '../engine/catalog'
import { compileXyzBatch } from '../engine/compiler'
import type {
  CategoryId,
  CategoryInjectMode,
  ModelDialect,
  StyleSelection,
  StyleSlotId,
} from '../types/schema'

interface XyzExperimentModalProps {
  open: boolean
  initialSlot: StyleSlotId | null
  categoryId: CategoryId
  categoryInject: CategoryInjectMode
  baseSlots: StyleSelection
  useWhiteboardSubject: boolean
  customTestSubject: string
  avoidIds: string[]
  dialect: ModelDialect
  onClose: () => void
}

async function copyToClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    const el = document.createElement('textarea')
    el.value = text
    document.body.appendChild(el)
    el.select()
    document.execCommand('copy')
    document.body.removeChild(el)
  }
}

function escapeCsvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`
}

export function XyzExperimentModal({
  open,
  initialSlot,
  categoryId,
  categoryInject,
  baseSlots,
  useWhiteboardSubject,
  customTestSubject,
  avoidIds,
  dialect,
  onClose,
}: XyzExperimentModalProps) {
  const activeSlots = useMemo(() => getSlotsForCategory(categoryId), [categoryId])
  const [variableSlot, setVariableSlot] = useState<StyleSlotId>(
    initialSlot && activeSlots.includes(initialSlot) ? initialSlot : activeSlots[0],
  )
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [copiedCode, setCopiedCode] = useState<string | null>(null)
  const [copiedAll, setCopiedAll] = useState(false)

  const candidatePool = useMemo(
    () => getCardsForSlot(variableSlot, categoryId),
    [variableSlot, categoryId],
  )

  useEffect(() => {
    if (!open) return
    const nextSlot =
      initialSlot && activeSlots.includes(initialSlot) ? initialSlot : activeSlots[1] ?? activeSlots[0]
    setVariableSlot(nextSlot)
  }, [open, initialSlot, activeSlots])

  useEffect(() => {
    if (!open) return
    const pool = getCardsForSlot(variableSlot, categoryId)
    const currentId = baseSlots[variableSlot]
    const picks: string[] = []
    if (currentId && pool.some((c) => c.id === currentId)) {
      picks.push(currentId)
    }
    for (const c of pool) {
      if (picks.length >= 4) break
      if (!picks.includes(c.id)) picks.push(c.id)
    }
    setSelectedIds(picks)
  }, [open, variableSlot, categoryId, baseSlots])

  const batch = useMemo(
    () =>
      compileXyzBatch({
        categoryId,
        categoryInject,
        baseSlots,
        variableSlot,
        candidateCardIds: selectedIds,
        useWhiteboardSubject,
        customTestSubject,
        avoidIds,
        dialect,
      }),
    [
      categoryId,
      categoryInject,
      baseSlots,
      variableSlot,
      selectedIds,
      useWhiteboardSubject,
      customTestSubject,
      avoidIds,
      dialect,
    ],
  )

  if (!open) return null

  const slotMeta = getSlotMeta(variableSlot)
  const dialectMeta = getDialectMeta(dialect)

  const toggleCard = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 8 ? [...prev, id] : prev,
    )
  }

  const pickRandomFive = () => {
    const shuffled = [...candidatePool].sort(() => Math.random() - 0.5)
    setSelectedIds(shuffled.slice(0, Math.min(5, shuffled.length)).map((c) => c.id))
  }

  const handleCopyAll = async () => {
    const md = batch
      .map(
        (item) =>
          `[${item.code}] ${item.card.name} (${item.diffPhrase})\nPOSITIVE: ${item.positivePrompt}${
            item.negativePrompt ? `\nNEGATIVE: ${item.negativePrompt}` : ''
          }`,
      )
      .join('\n\n')
    await copyToClipboard(md)
    setCopiedAll(true)
    window.setTimeout(() => setCopiedAll(false), 1800)
  }

  const handleExportCsv = () => {
    const header = ['code', 'variable_slot', 'card_id', 'card_name', 'diff_phrase', 'dialect', 'positive_prompt', 'negative_prompt']
    const rows = batch.map((item) =>
      [
        item.code,
        variableSlot,
        item.card.id,
        item.card.name,
        item.diffPhrase,
        dialect,
        item.positivePrompt,
        item.negativePrompt,
      ]
        .map(escapeCsvCell)
        .join(','),
    )
    // utf-8-sig BOM so Excel on Windows displays Chinese cleanly
    const csv = '\uFEFF' + [header.join(','), ...rows].join('\r\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `xyz-${variableSlot}-${dialect}-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#2c3145] bg-[#12141d] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[#232736] px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <FlaskConical className="h-5 w-5 text-emerald-400" />
              <h3 className="text-base font-semibold text-white">XYZ 单变量控制对照生成器</h3>
              <span className="rounded bg-indigo-500/20 px-2 py-0.5 text-[11px] text-indigo-200">
                方言：{dialectMeta.shortName}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              自动锁死其余 7 个槽位与白板主体，只替换 1 个目标维度——配合 ComfyUI 固定同一个 Seed（FLUX.2 Klein 用 steps=4）1 分钟淘汰废词卡
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid flex-1 grid-cols-1 overflow-hidden lg:grid-cols-12">
          {/* Left selector (5 cols) */}
          <div className="flex flex-col border-b border-[#222636] p-4 lg:col-span-5 lg:border-b-0 lg:border-r lg:overflow-y-auto">
            <div className="mb-3">
              <div className="mb-1.5 text-xs font-medium text-slate-300">① 选择要测试的唯一变量槽位</div>
              <div className="flex flex-wrap gap-1.5">
                {activeSlots.map((s) => {
                  const m = getSlotMeta(s)
                  const active = s === variableSlot
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setVariableSlot(s)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                        active
                          ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                          : 'border-[#262a3b] bg-[#161924] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {m.name}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-medium text-slate-300">
                ② 勾选「{slotMeta.name}」候选卡（{selectedIds.length}/8）
              </span>
              <button
                type="button"
                onClick={pickRandomFive}
                className="flex items-center gap-1 rounded-lg border border-indigo-400/40 bg-indigo-500/15 px-2.5 py-1 text-[11px] text-indigo-200 hover:bg-indigo-500/25"
              >
                <Dices className="h-3 w-3" />
                随机选 5 张
              </button>
            </div>

            <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1 lg:max-h-none lg:flex-1">
              {candidatePool.map((c) => {
                const checked = selectedIds.includes(c.id)
                const isCurrentBase = baseSlots[variableSlot] === c.id
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleCard(c.id)}
                    className={`flex w-full items-start justify-between gap-2 rounded-xl border p-2.5 text-left transition ${
                      checked
                        ? 'border-emerald-400/60 bg-emerald-500/10'
                        : 'border-[#232736] bg-[#161923] hover:border-[#343a52]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-white">{c.name}</span>
                        {isCurrentBase && (
                          <span className="rounded bg-indigo-500/20 px-1 py-0.5 text-[9px] text-indigo-300">
                            当前基准
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 truncate font-mono text-[10px] text-slate-400">
                        {dialect === 'flux_klein'
                          ? c.short
                          : dialect === 'illustrious_tag'
                            ? c.booru
                            : c.natural}
                      </div>
                    </div>
                    <span
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                        checked
                          ? 'border-emerald-400 bg-emerald-400 text-slate-950'
                          : 'border-slate-600'
                      }`}
                    >
                      {checked && <Check className="h-3 w-3" />}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Right generated batch (7 cols) */}
          <div className="flex flex-col overflow-hidden p-4 lg:col-span-7">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-200">
                已生成 {batch.length} 组单变量对照提示词
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyAll()}
                  disabled={batch.length === 0}
                  className="flex items-center gap-1.5 rounded-lg bg-indigo-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-400 disabled:opacity-40"
                >
                  {copiedAll ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedAll ? '已复制全部' : '复制全部对照组'}
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={batch.length === 0}
                  className="flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-40"
                >
                  <Download className="h-3.5 w-3.5" />
                  导出批处理 CSV
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
              {batch.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#272b3b] py-12 text-center text-xs text-slate-500">
                  请在左侧勾选至少 2 张候选卡生成对照队列
                </div>
              ) : (
                batch.map((item) => (
                  <div
                    key={item.card.id}
                    className="rounded-xl border border-[#252938] bg-[#0e1017] p-3"
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-5 w-5 items-center justify-center rounded-md bg-emerald-500/20 font-mono text-xs font-bold text-emerald-300">
                          {item.code}
                        </span>
                        <span className="text-xs font-semibold text-white">{item.card.name}</span>
                        <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 font-mono text-[10px] text-indigo-300">
                          Δ {item.diffPhrase}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await copyToClipboard(item.positivePrompt)
                          setCopiedCode(item.code)
                          window.setTimeout(() => setCopiedCode(null), 1500)
                        }}
                        className="flex items-center gap-1 rounded-md border border-[#2c3144] bg-[#161924] px-2 py-1 text-[10px] text-slate-200 hover:border-indigo-400"
                      >
                        {copiedCode === item.code ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-400" />
                            已复制
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            复制正向
                          </>
                        )}
                      </button>
                    </div>

                    <p className="font-mono text-[11px] leading-relaxed text-slate-300">
                      {item.positivePrompt}
                    </p>
                    {item.negativePrompt && (
                      <p className="mt-1.5 border-t border-[#1d2130] pt-1.5 font-mono text-[10px] text-rose-300/85">
                        NEG: {item.negativePrompt}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
