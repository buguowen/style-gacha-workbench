import { useState } from 'react'
import { Bookmark, Copy, Dices, Layers, Search, Trash2, X } from 'lucide-react'
import { getCategory, getStyleCard } from '../engine/catalog'
import type { SavedStyleAnchor } from '../types/schema'

interface StyleLibraryDrawerProps {
  open: boolean
  styles: SavedStyleAnchor[]
  onClose: () => void
  onLoadToComposer: (anchor: SavedStyleAnchor) => void
  onLoadToGacha: (anchor: SavedStyleAnchor) => void
  onDelete: (id: string) => void
}

export function StyleLibraryDrawer({
  open,
  styles,
  onClose,
  onLoadToComposer,
  onLoadToGacha,
  onDelete,
}: StyleLibraryDrawerProps) {
  const [query, setQuery] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)

  if (!open) return null

  const filtered = styles.filter((s) => {
    const q = query.trim().toLowerCase()
    if (!q) return true
    return (
      s.name.toLowerCase().includes(q) ||
      s.testedModel.toLowerCase().includes(q) ||
      s.tags.some((t) => t.toLowerCase().includes(q)) ||
      s.corePrompt.toLowerCase().includes(q)
    )
  })

  const copyCorePrompt = async (anchor: SavedStyleAnchor) => {
    try {
      await navigator.clipboard.writeText(anchor.corePrompt)
      setCopiedId(anchor.id)
      window.setTimeout(() => setCopiedId(null), 1500)
    } catch {
      // ignore
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-lg flex-col border-l border-[#262a3a] bg-[#11131b] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#222636] px-5 py-4">
          <div className="flex items-center gap-2">
            <Bookmark className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-semibold text-white">
              个人风格锚点库（{styles.length} 套）
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-[#1f2332] px-5 py-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索风格名、标签（如 #高燃原画）、实测模型…"
              className="w-full rounded-xl border border-[#272b3b] bg-[#0b0d13] py-2 pl-8 pr-3 text-xs text-white outline-none focus:border-indigo-400"
            />
          </div>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#272b3b] py-12 text-center text-xs text-slate-500">
              未找到匹配的风格锚点
            </div>
          ) : (
            filtered.map((anchor) => {
              const cat = getCategory(anchor.categoryId)
              const pal = getStyleCard(anchor.slots.palette)
              return (
                <div
                  key={anchor.id}
                  className="overflow-hidden rounded-2xl border border-[#252938] bg-[#161923]"
                >
                  {anchor.coverImage ? (
                    <img
                      src={anchor.coverImage}
                      alt={anchor.name}
                      className="h-36 w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-2.5 w-full">
                      {(pal?.swatches ?? ['#312e81', '#4f46e5', '#6366f1', '#1e1b4b']).map(
                        (hex) => (
                          <div key={hex} className="flex-1" style={{ backgroundColor: hex }} />
                        ),
                      )}
                    </div>
                  )}

                  <div className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-semibold text-white">{anchor.name}</h4>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                          <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 text-indigo-300">
                            {cat.name}
                          </span>
                          <span className="rounded bg-white/5 px-1.5 py-0.5 text-slate-300">
                            实测：{anchor.testedModel}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onDelete(anchor.id)}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/15 hover:text-rose-300"
                        title="删除此风格"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="mt-2 flex flex-wrap gap-1">
                      {anchor.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded bg-[#0e1017] px-1.5 py-0.5 text-[10px] text-emerald-300/90"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>

                    {anchor.notes && (
                      <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
                        {anchor.notes}
                      </p>
                    )}

                    <div className="mt-2.5 rounded-lg bg-[#0d0f16] p-2 font-mono text-[10px] leading-relaxed text-slate-400 line-clamp-2">
                      {anchor.corePrompt}
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onLoadToComposer(anchor)
                          onClose()
                        }}
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-indigo-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-400"
                      >
                        <Layers className="h-3.5 w-3.5" />
                        载入积木出图
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onLoadToGacha(anchor)
                          onClose()
                        }}
                        className="flex items-center gap-1 rounded-lg border border-[#2c3144] bg-[#1a1e2c] px-2.5 py-1.5 text-xs text-slate-200 hover:border-indigo-400/50"
                      >
                        <Dices className="h-3.5 w-3.5" />
                        回抽卡洗练
                      </button>
                      <button
                        type="button"
                        onClick={() => void copyCorePrompt(anchor)}
                        className="rounded-lg border border-[#2c3144] p-1.5 text-slate-400 hover:text-white"
                        title="复制核心生效正向词"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {copiedId === anchor.id && (
                      <p className="mt-1.5 text-right text-[10px] text-emerald-400">
                        已复制核心正向词
                      </p>
                    )}
                  </div>
                </div>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}
