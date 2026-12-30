import { useState } from 'react'
import { Check, Copy, Image as ImageIcon, Layers, Sparkles } from 'lucide-react'
import type { CompiledPromptResult, PromptSegmentBucket } from '../engine/compiler'

interface PromptInspectorProps {
  title: string
  subtitle?: string
  compiled: CompiledPromptResult
  aspectRatioLabel: string
  outputFormat: 'natural' | 'booru'
  onFormatChange: (fmt: 'natural' | 'booru') => void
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

export function PromptInspector({
  title,
  subtitle,
  compiled,
  aspectRatioLabel,
  outputFormat,
  onFormatChange,
  referenceReminders,
  extraTopSlot,
}: PromptInspectorProps) {
  const [copied, setCopied] = useState(false)
  const [showBreakdown, setShowBreakdown] = useState(true)

  const handleCopy = async () => {
    if (!compiled.fullPrompt) return
    try {
      await navigator.clipboard.writeText(compiled.fullPrompt)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      const textarea = document.createElement('textarea')
      textarea.value = compiled.fullPrompt
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    }
  }

  const wordCount = compiled.fullPrompt
    ? compiled.fullPrompt.trim().split(/\s+/).filter(Boolean).length
    : 0

  const activeRefs = (referenceReminders ?? []).filter((r) => r.hasImage)

  return (
    <aside className="flex flex-col gap-3 rounded-2xl border border-[#252836] bg-[#12141b] p-4 shadow-2xl shadow-black/30">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-indigo-400" />
            <h3 className="text-sm font-semibold text-white">{title}</h3>
          </div>
          {subtitle && <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>}
        </div>

        <div className="flex shrink-0 items-center rounded-lg border border-[#282c3c] bg-[#0d0f15] p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => onFormatChange('natural')}
            className={`whitespace-nowrap rounded-md px-2 py-1 font-medium transition ${
              outputFormat === 'natural'
                ? 'bg-indigo-500/25 text-indigo-200'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            自然语言
          </button>
          <button
            type="button"
            onClick={() => onFormatChange('booru')}
            className={`whitespace-nowrap rounded-md px-2 py-1 font-medium transition ${
              outputFormat === 'booru'
                ? 'bg-indigo-500/25 text-indigo-200'
                : 'text-slate-400 hover:text-slate-200'
            }`}
            title="兼容本地 Illustrious-XL / Anima 等 Tag 型底模"
          >
            Tag
          </button>
        </div>
      </div>

      {extraTopSlot}

      {/* Full Prompt Output Box */}
      <div className="relative rounded-xl border border-[#2a2e3f] bg-[#0b0c10] p-3.5">
        <div className="mb-2 flex items-center justify-between text-[11px] text-slate-400">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400" />
            画幅 <strong className="font-mono text-slate-200">{aspectRatioLabel}</strong>
          </span>
          <span className="font-mono">{wordCount} words</span>
        </div>

        <p className="max-h-56 overflow-y-auto whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-slate-100">
          {compiled.fullPrompt || (
            <span className="text-slate-500">尚未选择卡片，点击左侧抽卡或选取积木生成 Prompt…</span>
          )}
        </p>

        <button
          type="button"
          onClick={handleCopy}
          disabled={!compiled.fullPrompt}
          className={`mt-3 flex w-full items-center justify-center gap-2 rounded-lg px-3.5 py-2.5 text-xs font-semibold transition ${
            copied
              ? 'bg-emerald-500 text-slate-950'
              : 'bg-indigo-500 text-white hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-40'
          }`}
        >
          {copied ? (
            <>
              <Check className="h-4 w-4" />
              已复制到剪贴板，去生图模型粘贴即可
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" />
              一键复制完整 Prompt
            </>
          )}
        </button>
      </div>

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
