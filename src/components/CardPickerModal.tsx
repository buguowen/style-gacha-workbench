import { useEffect, useState } from 'react'
import { AlertTriangle, Check, Search, X } from 'lucide-react'
import {
  getCardConflictsAgainstSelection,
  getCardsForSlot,
  getCategory,
  getSlotMeta,
} from '../engine/catalog'
import type { CategoryId, ModelDialect, StyleSelection, StyleSlotId } from '../types/schema'

interface CardPickerModalProps {
  slotId: StyleSlotId | null
  categoryId: CategoryId
  selection: StyleSelection
  dialect: ModelDialect
  onSelect: (slotId: StyleSlotId, cardId: string | null) => void
  onClose: () => void
}

export function CardPickerModal({
  slotId,
  categoryId,
  selection,
  dialect,
  onSelect,
  onClose,
}: CardPickerModalProps) {
  const [query, setQuery] = useState('')

  useEffect(() => {
    setQuery('')
  }, [slotId])

  if (!slotId) return null

  const meta = getSlotMeta(slotId)
  const category = getCategory(categoryId)
  const q = query.trim().toLowerCase()
  const matchesQuery = (c: {
    name: string
    nameEn: string
    desc: string
    short: string
    natural: string
    booru: string
  }) =>
    !q ||
    c.name.toLowerCase().includes(q) ||
    c.nameEn.toLowerCase().includes(q) ||
    c.desc.toLowerCase().includes(q) ||
    c.short.toLowerCase().includes(q) ||
    c.natural.toLowerCase().includes(q) ||
    c.booru.toLowerCase().includes(q)

  const allCompatibleCards = getCardsForSlot(slotId, categoryId)
  const compatibleCards = allCompatibleCards.filter(matchesQuery)
  const allSlotCards = getCardsForSlot(slotId)
  const incompatibleCards = allSlotCards
    .filter((c) => !c.categories.includes(categoryId))
    .filter(matchesQuery)
  const currentId = selection[slotId]

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#2c3042] bg-[#13151e] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[#232635] px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded bg-indigo-500/15 px-2 py-0.5 text-[11px] font-medium text-indigo-300">
                {meta.layerLabel}
              </span>
              <h3 className="text-base font-semibold text-white">挑选「{meta.name}」卡片</h3>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              边界职责：{meta.boundary} · 当前底盘：
              <span className="text-slate-200">{category.name}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Search Filter */}
        <div className="border-b border-[#1f2332] px-5 py-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`搜索「${meta.name}」中英文名、效果描述或提示词（共 ${allSlotCards.length} 张）…`}
              className="w-full rounded-xl border border-[#272b3b] bg-[#0b0d13] py-2 pl-8 pr-3 text-xs text-white outline-none focus:border-indigo-400"
            />
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-medium text-slate-300">
              兼容当前底盘的卡片（{compatibleCards.length} / {allCompatibleCards.length} 张）
            </span>
            {currentId && (
              <button
                type="button"
                onClick={() => {
                  onSelect(slotId, null)
                  onClose()
                }}
                className="text-xs text-slate-400 underline-offset-4 hover:text-rose-300 hover:underline"
              >
                留空此槽位
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {compatibleCards.map((card) => {
              const isSelected = currentId === card.id
              const conflicts = getCardConflictsAgainstSelection(card, selection, categoryId)
              const hasConflict = conflicts.length > 0
              const previewPhrase =
                dialect === 'flux_klein'
                  ? card.short
                  : dialect === 'illustrious_tag'
                    ? card.booru
                    : card.natural

              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => {
                    onSelect(slotId, card.id)
                    onClose()
                  }}
                  className={`group flex flex-col justify-between rounded-xl border p-3.5 text-left transition ${
                    isSelected
                      ? 'border-indigo-400 bg-indigo-500/15 ring-1 ring-indigo-400/50'
                      : hasConflict
                        ? 'border-amber-500/35 bg-amber-500/5 hover:border-amber-400/60'
                        : 'border-[#252938] bg-[#181b26] hover:border-indigo-500/50 hover:bg-[#1c2030]'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-white">{card.name}</div>
                        <div className="text-[11px] text-slate-400">{card.nameEn}</div>
                      </div>
                      {isSelected && (
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-500 text-white">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </div>

                    {card.swatches && card.swatches.length > 0 && (
                      <div className="mt-2.5 flex h-2.5 overflow-hidden rounded-full border border-white/10">
                        {card.swatches.map((hex) => (
                          <div key={hex} className="flex-1" style={{ backgroundColor: hex }} />
                        ))}
                      </div>
                    )}

                    <p className="mt-2 text-xs leading-relaxed text-slate-300">{card.desc}</p>
                  </div>

                  <div className="mt-3 flex flex-col gap-1.5">
                    <div className="rounded-md bg-[#0e1017] px-2 py-1.5 font-mono text-[11px] text-indigo-200/85">
                      {previewPhrase}
                    </div>
                    {card.negative && (
                      <div className="rounded-md bg-rose-500/10 px-2 py-1 font-mono text-[10px] text-rose-300/85">
                        NEG 对冲: {card.negative}
                      </div>
                    )}
                    {hasConflict && (
                      <div className="flex items-center gap-1.5 text-[11px] text-amber-300">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        与当前「{conflicts.map((c) => c.name).join('、')}」互斥（仍可强选）
                      </div>
                    )}
                  </div>
                </button>
              )
            })}
          </div>

          {incompatibleCards.length > 0 && (
            <div className="mt-6 border-t border-[#232635] pt-4">
              <p className="mb-2.5 text-xs text-slate-500">
                已被 Layer 0（{category.name}）过滤的跨界卡片（{incompatibleCards.length} 张 · 点击可破界强选）
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {incompatibleCards.map((card) => (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => {
                      onSelect(slotId, card.id)
                      onClose()
                    }}
                    className="flex items-center justify-between rounded-lg border border-[#222532] bg-[#101219] px-3 py-2 text-left opacity-60 transition hover:opacity-100"
                  >
                    <div>
                      <div className="text-xs font-medium text-slate-300">{card.name}</div>
                      <div className="text-[10px] text-slate-500">{card.nameEn}</div>
                    </div>
                    <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-slate-400">
                      破界选用
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
