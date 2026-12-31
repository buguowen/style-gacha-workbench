import { useState } from 'react'
import { Check, Copy, Cpu, Image as ImageIcon, Layers, ShieldAlert, Sparkles } from 'lucide-react'
import { getDialectMeta, MODEL_DIALECTS } from '../engine/catalog'
import type { CompiledPromptResult, PromptSegmentBucket } from '../engine/compiler'
import type { ModelDialect } from '../types/schema'

interface PromptInspectorProps {
  title: string
  subtitle?: string
  compiled: CompiledPromptResult
  aspectRatioLabel: string
  dialect: ModelDialect
  onDialectChange: (d: ModelDialect) => void
  referenceReminders?: Array<{ label: string; fileName?: string; hasImage: boolean }>
  extraTopSlot?: React.ReactNode
}

const BUCKET_STYLES: Record<
  PromptSegmentBucket,
  { badge: string; border: string; dot: string }
> = {
  style_base: {
    badge: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
    border: 'border-l-indigo-400',
    dot: 'bg-indigo-400',
  },
  subject_action: {
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    border: 'border-l-emerald-400',
    dot: 'bg-emerald-400',
  },
  scene_comp: {
    badge: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    border: 'border-l-sky-400',
    dot: 'bg-sky-400',
  },
  lighting_mood: {
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    border: 'border-l-amber-400',
    dot: 'bg-amber-400',
  },
  typography: {
    badge: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30',
    border: 'border-l-fuchsia-400',
    dot: 'bg-fuchsia-400',
  },
  constraints: {
    badge: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    border: 'border-l-rose-400',
    dot: 'bg-rose-400',
  },
}

async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    const textarea = document.createElement('textarea')
    textarea.value = text
    document.body.appendChild(textarea)
    textarea.select()
    document.execCommand('copy')
    document.body.removeChild(textarea)
  }
}

export function PromptInspector({
  title,
  subtitle,
  compiled,
  aspectRatioLabel,
  dialect,
  onDialectChange,
  referenceReminders,
  extraTopSlot,
}: PromptInspectorProps) {
  const [copiedPos, setCopiedPos] = useState(false)
  const [copiedNeg, setCopiedNeg] = useState(false)
  const [showBreakdown, setShowBreakdown] = useState(true)

  const dialectMeta = getDialectMeta(dialect)

  const handleCopyPos = async () => {
    if (!compiled.positivePrompt) return
    await copyText(compiled.positivePrompt)
    setCopiedPos(true)
    window.setTimeout(() => setCopiedPos(false), 1800)
  }

  const handleCopyNeg = async () => {
    if (!compiled.negativePrompt) return
    await copyText(compiled.negativePrompt)
    setCopiedNeg(true)
    window.setTimeout(() => setCopiedNeg(false), 1800)
  }

  const wordCount = compiled.positivePrompt
    ? compiled.positivePrompt.trim().split(/\s+/).filter(Boolean).length
    : 0

  const activeRefs = (referenceReminders ?? []).filter((r) => r.hasImage)

  return (
    <aside className="flex flex-col gap-3 rounded-2xl border border-[#252836] bg-[#12141b] p-4 shadow-2xl shadow-black/30">
      <div>
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-indigo-400" />
          <h3 className="text-sm font-semibold text-white">{title}</h3>
        </div>
        {subtitle && <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>}
      </div>

      {/* 4-Dialect Model Target Switcher */}
      <div className="rounded-xl border border-[#242838] bg-[#0e1017] p-2.5">
        <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
          <Cpu className="h-3.5 w-3.5 text-indigo-400" />
          目标模型方言（自动适配词量与负向通道）
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {MODEL_DIALECTS.map((item) => {
            const active = item.id === dialect
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onDialectChange(item.id)}
                title={item.desc}
                className={`rounded-lg border px-2.5 py-1.5 text-left text-[11px] font-medium transition ${
                  active
                    ? 'border-indigo-400 bg-indigo-500/20 text-indigo-100'
                    : 'border-[#232736] bg-[#141722] text-slate-400 hover:border-[#343a50] hover:text-slate-200'
                }`}
              >
                <div className="truncate">{item.shortName}</div>
              </button>
            )
          })}
        </div>
        <p className="mt-1.5 text-[10px] leading-relaxed text-slate-400">{dialectMeta.hint}</p>
      </div>

      {extraTopSlot}

      {/* Positive Prompt Output Box */}
      <div className="relative rounded-xl border border-[#2a2e3f] bg-[#0b0c10] p-3.5">
        <div className="mb-2 flex items-center justify-between text-[11px] text-slate-400">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400" />
            正向 Prompt · 画幅 <strong className="font-mono text-slate-200">{aspectRatioLabel}</strong>
          </span>
          <span className="font-mono">
            {wordCount} words
            {dialect === 'flux_klein' && wordCount > 105 && (
              <span className="ml-1 text-amber-400" title="Klein 4B 建议控制在 80-100 词内">
                (偏长)
              </span>
            )}
          </span>
        </div>

        <p className="max-h-52 overflow-y-auto whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-slate-100">
          {compiled.positivePrompt || (
            <span className="text-slate-500">尚未选择卡片，点击左侧抽卡或选取积木生成 Prompt…</span>
          )}
        </p>

        <button
          type="button"
          onClick={() => void handleCopyPos()}
          disabled={!compiled.positivePrompt}
          className={`mt-3 flex w-full items-center justify-center gap-2 rounded-lg px-3.5 py-2.5 text-xs font-semibold transition ${
            copiedPos
              ? 'bg-emerald-500 text-slate-950'
              : 'bg-indigo-500 text-white hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-40'
          }`}
        >
          {copiedPos ? (
            <>
              <Check className="h-4 w-4" />
              已复制正向 Prompt
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" />
              一键复制正向 Prompt
            </>
          )}
        </button>
      </div>

      {/* Dedicated Negative Prompt Box (ONLY for CFG>1 dialects) */}
      {compiled.supportsNegative && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/[0.06] p-3">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-rose-300">
              <ShieldAlert className="h-3.5 w-3.5" />
              自动对冲 Negative Prompt（CFG&gt;1 生效）
            </span>
            <button
              type="button"
              onClick={() => void handleCopyNeg()}
              disabled={!compiled.negativePrompt}
              className={`flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-medium transition ${
                copiedNeg
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-rose-500/20 text-rose-200 hover:bg-rose-500/30 disabled:opacity-40'
              }`}
            >
              {copiedNeg ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copiedNeg ? '已复制' : '复制负向'}
            </button>
          </div>
          <p className="max-h-24 overflow-y-auto font-mono text-[11px] leading-relaxed text-rose-200/85">
            {compiled.negativePrompt || '当前组合暂无需要排除的对冲词'}
          </p>
        </div>
      )}

      {/* Reference Image Reminder */}
      {activeRefs.length > 0 && (
        <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3">
          <div className="flex items-center gap-1.5 text-xs font-medium text-amber-300">
            <ImageIcon className="h-3.5 w-3.5" />
            配套参考图提醒（{activeRefs.length} 张已挂载）
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-amber-200/80">
            去网页端生图时，记得一并拖入：
            {activeRefs.map((r) => `${r.label}${r.fileName ? `（${r.fileName}）` : ''}`).join('、')}
          </p>
        </div>
      )}

      {/* Segment Breakdown */}
      <div className="rounded-xl border border-[#222532] bg-[#0e1017] p-3">
        <button
          type="button"
          onClick={() => setShowBreakdown((v) => !v)}
          className="flex w-full items-center justify-between text-xs font-medium text-slate-300 hover:text-white"
        >
          <span className="flex items-center gap-1.5">
            <Layers className="h-3.5 w-3.5 text-slate-400" />
            词条归因拆解（一眼看清哪句在起作用）
          </span>
          <span className="text-[11px] text-slate-500">{showBreakdown ? '收起' : '展开'}</span>
        </button>

        {showBreakdown && (
          <div className="mt-2.5 flex flex-col gap-2">
            {compiled.segments.length === 0 ? (
              <p className="text-[11px] text-slate-500">暂无编译分段</p>
            ) : (
              compiled.segments.map((seg, idx) => {
                const style = BUCKET_STYLES[seg.bucket]
                return (
                  <div
                    key={`${seg.bucket}-${idx}`}
                    className={`rounded-lg border border-[#232735] border-l-2 bg-[#131620] px-2.5 py-2 ${style.border}`}
                  >
                    <div className="mb-1 flex items-center gap-1.5">
                      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${style.badge}`}
                      >
                        {seg.label}
                      </span>
                    </div>
                    <p className="font-mono text-[11px] leading-relaxed text-slate-300">
                      {seg.text}
                    </p>
                  </div>
                )
              })
            )}
          </div>
        )}
      </div>
    </aside>
  )
}
