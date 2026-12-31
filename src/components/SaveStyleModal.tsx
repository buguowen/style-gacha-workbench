import { useEffect, useState } from 'react'
import { BookmarkCheck, ImagePlus, Trash2, X } from 'lucide-react'
import { COMMON_MODELS, getCategory, getStyleCard } from '../engine/catalog'
import { compressImageFile } from '../engine/storage'
import type {
  CategoryId,
  CategoryInjectMode,
  SavedStyleAnchor,
  StyleSelection,
} from '../types/schema'

interface SaveStyleModalProps {
  open: boolean
  categoryId: CategoryId
  categoryInject: CategoryInjectMode
  slots: StyleSelection
  defaultCorePrompt: string
  onSave: (anchor: SavedStyleAnchor) => void
  onClose: () => void
}

const PRESET_TAGS = [
  '#画风锚点',
  '#实测封神',
  '#角色立绘',
  '#PV分镜',
  '#封面海报',
  '#高燃原画',
  '#文艺治愈',
  '#暗黑悬疑',
]

export function SaveStyleModal({
  open,
  categoryId,
  categoryInject,
  slots,
  defaultCorePrompt,
  onSave,
  onClose,
}: SaveStyleModalProps) {
  const [name, setName] = useState('')
  const [testedModel, setTestedModel] = useState('Nano Banana 3')
  const [corePrompt, setCorePrompt] = useState(defaultCorePrompt)
  const [tags, setTags] = useState<string[]>(['#画风锚点'])
  const [customTag, setCustomTag] = useState('')
  const [notes, setNotes] = useState('')
  const [coverImage, setCoverImage] = useState<string | undefined>(undefined)
  const [isDragging, setIsDragging] = useState(false)
  const [imgError, setImgError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    const med = getStyleCard(slots.medium)?.name
    const second =
      getStyleCard(slots.coloring)?.name ??
      getStyleCard(slots.tone_curve)?.name ??
      getStyleCard(slots.shader)?.name
    const pal = getStyleCard(slots.palette)?.name
    const suggested = [pal?.slice(0, 4), med?.slice(0, 4), second?.slice(0, 4)]
      .filter(Boolean)
      .join(' · ')
    setName(suggested || `${getCategory(categoryId).name} 风格配方`)
    setCorePrompt(defaultCorePrompt)
    setNotes('')
    setCoverImage(undefined)
    setImgError(null)
    setTags(['#画风锚点'])
  }, [open, categoryId, slots, defaultCorePrompt])

  if (!open) return null

  const handleFile = async (file: File | null | undefined) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setImgError('请拖入图片文件（PNG / JPG / WebP）')
      return
    }
    try {
      setImgError(null)
      const dataUrl = await compressImageFile(file, 720, 0.82)
      setCoverImage(dataUrl)
    } catch (err) {
      setImgError(err instanceof Error ? err.message : '图片处理失败')
    }
  }

  const toggleTag = (tag: string) => {
    setTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]))
  }

  const addCustomTag = () => {
    const clean = customTag.trim()
    if (!clean) return
    const normalized = clean.startsWith('#') ? clean : `#${clean}`
    if (!tags.includes(normalized)) {
      setTags((prev) => [...prev, normalized])
    }
    setCustomTag('')
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    const now = new Date().toISOString()
    const anchor: SavedStyleAnchor = {
      id: `style_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: name.trim(),
      categoryId,
      categoryInject,
      slots: { ...slots },
      coverImage,
      corePrompt: corePrompt.trim() || defaultCorePrompt,
      testedModel: testedModel.trim() || 'Nano Banana 3',
      tags: tags.length > 0 ? tags : ['#画风锚点'],
      notes: notes.trim() || undefined,
      createdAt: now,
      updatedAt: now,
    }
    onSave(anchor)
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
      onPaste={(e) => {
        const item = Array.from(e.clipboardData.items).find((i) => i.type.startsWith('image/'))
        if (item) {
          void handleFile(item.getAsFile())
        }
      }}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#2c3042] bg-[#13151e] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#232635] px-5 py-4">
          <div className="flex items-center gap-2">
            <BookmarkCheck className="h-5 w-5 text-emerald-400" />
            <div>
              <h3 className="text-base font-semibold text-white">沉淀为个人「画风锚点」</h3>
              <p className="text-xs text-slate-400">
                记录资产三件套元数据（核心词 / 实测模型 / 用途标签），保存后可在积木复用模式随时调用
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Cover image dropzone */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              实测成图封面（可选 · 支持拖拽 / 点击上传 / Ctrl+V 直接粘贴截图）
            </label>
            {coverImage ? (
              <div className="relative overflow-hidden rounded-xl border border-[#2c3144] bg-[#0b0d12]">
                <img
                  src={coverImage}
                  alt="Style Cover Preview"
                  className="max-h-52 w-full object-contain"
                />
                <button
                  type="button"
                  onClick={() => setCoverImage(undefined)}
                  className="absolute right-2.5 top-2.5 flex items-center gap-1 rounded-lg bg-black/75 px-2.5 py-1.5 text-xs text-rose-300 hover:bg-rose-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  移除封面
                </button>
              </div>
            ) : (
              <label
                onDragOver={(e) => {
                  e.preventDefault()
                  setIsDragging(true)
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault()
                  setIsDragging(false)
                  void handleFile(e.dataTransfer.files?.[0])
                }}
                className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-4 py-6 text-center transition ${
                  isDragging
                    ? 'border-indigo-400 bg-indigo-500/15'
                    : 'border-[#303549] bg-[#0e1017] hover:border-indigo-400/60 hover:bg-[#141724]'
                }`}
              >
                <ImagePlus className="h-7 w-7 text-slate-400" />
                <span className="mt-2 text-xs font-medium text-slate-200">
                  把实测满意的成图拖进来，或直接 Ctrl+V 粘贴
                </span>
                <span className="mt-1 text-[11px] text-slate-500">
                  自动轻量压缩并保存到本地库，在积木复用模式自动作为画风参考图槽
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => void handleFile(e.target.files?.[0])}
                />
              </label>
            )}
            {imgError && <p className="mt-1 text-xs text-rose-400">{imgError}</p>}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">风格名称 *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例如：软萌无线喷枪柔光撞色"
              className="w-full rounded-xl border border-[#2a2e3f] bg-[#0d0f15] px-3.5 py-2.5 text-sm text-white outline-none focus:border-indigo-400"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              三件套 ① 实测模型名
            </label>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {COMMON_MODELS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setTestedModel(m)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] transition ${
                    testedModel === m
                      ? 'border-indigo-400 bg-indigo-500/20 text-indigo-200'
                      : 'border-[#272b3b] bg-[#161923] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={testedModel}
              onChange={(e) => setTestedModel(e.target.value)}
              className="w-full rounded-xl border border-[#2a2e3f] bg-[#0d0f15] px-3.5 py-2 text-xs text-white outline-none focus:border-indigo-400"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              三件套 ② 用途标签
            </label>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {PRESET_TAGS.map((tag) => {
                const active = tags.includes(tag)
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] transition ${
                      active
                        ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                        : 'border-[#272b3b] bg-[#161923] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {tag}
                  </button>
                )
              })}
              {tags
                .filter((t) => !PRESET_TAGS.includes(t))
                .map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    className="rounded-lg border border-emerald-400/60 bg-emerald-500/15 px-2.5 py-1 text-[11px] text-emerald-200"
                  >
                    {tag} ×
                  </button>
                ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={customTag}
                onChange={(e) => setCustomTag(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    addCustomTag()
                  }
                }}
                placeholder="输入自定义标签后回车"
                className="flex-1 rounded-xl border border-[#2a2e3f] bg-[#0d0f15] px-3 py-1.5 text-xs text-white outline-none focus:border-indigo-400"
              />
              <button
                type="button"
                onClick={addCustomTag}
                className="rounded-xl border border-[#2d3245] bg-[#191d2b] px-3 py-1.5 text-xs text-slate-200 hover:bg-[#23283b]"
              >
                添加
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              三件套 ③ 核心生效正向词
            </label>
            <textarea
              rows={3}
              value={corePrompt}
              onChange={(e) => setCorePrompt(e.target.value)}
              className="w-full rounded-xl border border-[#2a2e3f] bg-[#0d0f15] p-3 font-mono text-xs text-slate-200 outline-none focus:border-indigo-400"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              实测心得 / 备注（可选）
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="例如：FLUX.2 Klein 4B steps=4 极稳，适合柔光治愈主题…"
              className="w-full rounded-xl border border-[#2a2e3f] bg-[#0d0f15] px-3.5 py-2 text-xs text-white outline-none focus:border-indigo-400"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-[#232635] px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#2b3042] px-4 py-2 text-xs font-medium text-slate-300 hover:bg-white/5"
          >
            取消
          </button>
          <button
            type="submit"
            className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
          >
            <BookmarkCheck className="h-4 w-4" />
            保存到个人风格库
          </button>
        </div>
      </form>
    </div>
  )
}
