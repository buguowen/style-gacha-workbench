import { useEffect, useRef, useState } from 'react'
import {
  Bookmark,
  Dices,
  Download,
  Layers,
  Sparkles,
  Upload,
} from 'lucide-react'
import { BrickComposer } from './components/BrickComposer'
import { GachaWorkbench } from './components/GachaWorkbench'
import { StyleLibraryDrawer } from './components/StyleLibraryDrawer'
import { ALL_SLOT_IDS } from './engine/catalog'
import { createEmptyLocks, createEmptySelection, rollStyleSlots } from './engine/gacha'
import {
  buildWorkspaceBackup,
  loadSavedStyles,
  parseWorkspaceBackup,
  persistSavedStyles,
} from './engine/storage'
import type {
  CategoryId,
  ComposerState,
  SavedStyleAnchor,
  StyleLockState,
  StyleSelection,
} from './types/schema'

type ActiveMode = 'gacha' | 'composer'

export default function App() {
  const [mode, setMode] = useState<ActiveMode>('gacha')
  const [savedStyles, setSavedStyles] = useState<SavedStyleAnchor[]>(() => loadSavedStyles())
  const [libraryOpen, setLibraryOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const importInputRef = useRef<HTMLInputElement | null>(null)

  // Mode 1: Gacha state (initialized with a clean anime roll)
  const [gachaCategory, setGachaCategory] = useState<CategoryId>('anime')
  const [gachaLocks, setGachaLocks] = useState<StyleLockState>(() => createEmptyLocks())
  const [gachaSelection, setGachaSelection] = useState<StyleSelection>(() => {
    const { selection } = rollStyleSlots('anime', createEmptySelection(), createEmptyLocks(), ALL_SLOT_IDS)
    return selection
  })

  // Mode 2: Composer state (initialized with first saved style anchor if available)
  const [composerState, setComposerState] = useState<ComposerState>(() => {
    const initialAnchor = loadSavedStyles()[0]
    return {
      selectedStyleId: initialAnchor?.id ?? null,
      categoryId: initialAnchor?.categoryId ?? 'anime',
      styleSlots: initialAnchor ? { ...initialAnchor.slots } : { ...gachaSelection },
      reskinOverrides: {},
      subject:
        'a rebellious teenage girl with tousled asymmetrical hair, wearing an oversized worn leather jacket and holding an electric bass guitar',
      action:
        'leaning back fiercely while strumming hard with head tilted and mouth open in an electric raw shout',
      scene:
        'on a rain-slicked narrow Tokyo back-alley street lined with humming neon signs at night',
      compositionId: 'comp_dutch_angle',
      lightingId: 'light_rim_backlight',
      typography: {
        enabled: false,
        text: '',
        fontStyleId: 'typo_font_tech',
        positionId: 'typo_pos_top_center',
        materialId: 'typo_mat_clean_flat',
      },
      aspectRatioId: '16:9',
      avoidIds: ['avoid_no_text', 'avoid_no_watermark'],
      styleRef: {
        label: '画风锚点图',
        fileName: initialAnchor?.coverImage ? `${initialAnchor.name} 封面` : undefined,
        dataUrl: initialAnchor?.coverImage,
      },
      characterRef: {
        label: '角色设定图',
      },
      outputFormat: 'natural',
    }
  })

  const showToast = (msg: string) => {
    setToast(msg)
  }

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 2600)
    return () => window.clearTimeout(timer)
  }, [toast])

  const updateAndPersistStyles = (updater: (prev: SavedStyleAnchor[]) => SavedStyleAnchor[]) => {
    setSavedStyles((prev) => {
      const next = updater(prev)
      const res = persistSavedStyles(next)
      if (!res.ok && res.error) {
        showToast(res.error)
      }
      return next
    })
  }

  const handleSaveStyle = (anchor: SavedStyleAnchor) => {
    updateAndPersistStyles((prev) => [anchor, ...prev])
    showToast(`已保存风格锚点「${anchor.name}」，可前往积木复用模式调用`)
  }

  const handleDeleteStyle = (id: string) => {
    updateAndPersistStyles((prev) => prev.filter((s) => s.id !== id))
    setComposerState((prev) =>
      prev.selectedStyleId === id ? { ...prev, selectedStyleId: null } : prev,
    )
    showToast('已从个人风格库删除')
  }

  const handleSendGachaToComposer = () => {
    setComposerState((prev) => ({
      ...prev,
      selectedStyleId: null,
      categoryId: gachaCategory,
      styleSlots: { ...gachaSelection },
      reskinOverrides: {},
    }))
    setMode('composer')
    showToast('已将当前抽卡配方带入「积木复用模式」')
  }

  const handleLoadAnchorToComposer = (anchor: SavedStyleAnchor) => {
    setComposerState((prev) => ({
      ...prev,
      selectedStyleId: anchor.id,
      categoryId: anchor.categoryId,
      styleSlots: { ...anchor.slots },
      reskinOverrides: {},
      styleRef: anchor.coverImage
        ? {
            label: '画风锚点图',
            fileName: `${anchor.name} 封面`,
            dataUrl: anchor.coverImage,
          }
        : prev.styleRef,
    }))
    setMode('composer')
  }

  const handleLoadAnchorToGacha = (anchor: SavedStyleAnchor) => {
    setGachaCategory(anchor.categoryId)
    setGachaSelection({ ...anchor.slots })
    setGachaLocks(createEmptyLocks())
    setMode('gacha')
    showToast(`已将「${anchor.name}」载入抽卡台，可锁定部分槽位继续洗练`)
  }

  const handleExportJson = () => {
    const backup = buildWorkspaceBackup(savedStyles)
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `style-gacha-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    showToast(`已导出 ${savedStyles.length} 套风格锚点备份 JSON`)
  }

  const handleImportJson = async (file: File | null | undefined) => {
    if (!file) return
    try {
      const text = await file.text()
      const imported = parseWorkspaceBackup(text)
      if (imported.length === 0) {
        showToast('JSON 中没有可导入的风格记录')
        return
      }
      updateAndPersistStyles((prev) => {
        const existingIds = new Set(prev.map((s) => s.id))
        const fresh = imported.filter((item) => !existingIds.has(item.id))
        return [...fresh, ...prev]
      })
      showToast(`成功导入 ${imported.length} 套风格锚点`)
    } catch (err) {
      showToast(err instanceof Error ? err.message : '导入 JSON 失败')
    } finally {
      if (importInputRef.current) importInputRef.current.value = ''
    }
  }

  return (
    <div className="min-h-screen bg-[#0c0d11] text-[#e6e7ec]">
      {/* Top Studio Header */}
      <header className="sticky top-0 z-30 border-b border-[#1f2332] bg-[#0c0d11]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Brand */}
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/25">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-bold tracking-tight text-white">StyleGacha</h1>
                <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 text-[10px] font-medium text-indigo-300">
                  V1 闭源主力版
                </span>
              </div>
              <p className="hidden text-[11px] text-slate-400 sm:block">
                正交三桶 · 抽卡洗练探索画风 → 沉淀锚点 → 积木复用出图
              </p>
            </div>
          </div>

          {/* Primary Dual-Mode Switcher */}
          <nav className="flex items-center rounded-xl border border-[#252938] bg-[#131620] p-1">
            <button
              type="button"
              onClick={() => setMode('gacha')}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                mode === 'gacha'
                  ? 'bg-indigo-500 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Dices className="h-3.5 w-3.5" />
              模式一 · 随机抽卡洗练
            </button>
            <button
              type="button"
              onClick={() => setMode('composer')}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                mode === 'composer'
                  ? 'bg-indigo-500 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              模式二 · 积木复用出图
            </button>
          </nav>

          {/* Right Utilities */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLibraryOpen(true)}
              className="flex items-center gap-1.5 rounded-xl border border-[#282d3f] bg-[#151823] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-emerald-400/50 hover:text-emerald-200"
            >
              <Bookmark className="h-3.5 w-3.5 text-emerald-400" />
              风格库
              <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
                {savedStyles.length}
              </span>
            </button>

            <button
              type="button"
              onClick={handleExportJson}
              title="导出个人风格库 JSON 备份"
              className="rounded-xl border border-[#262a3a] bg-[#131620] p-2 text-slate-400 transition hover:border-slate-500 hover:text-white"
            >
              <Download className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              title="导入 JSON 备份"
              className="rounded-xl border border-[#262a3a] bg-[#131620] p-2 text-slate-400 transition hover:border-slate-500 hover:text-white"
            >
              <Upload className="h-3.5 w-3.5" />
            </button>
            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => void handleImportJson(e.target.files?.[0])}
            />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
        {mode === 'gacha' ? (
          <GachaWorkbench
            categoryId={gachaCategory}
            selection={gachaSelection}
            locks={gachaLocks}
            onCategoryChange={(cat, adapted) => {
              setGachaCategory(cat)
              setGachaSelection(adapted)
            }}
            onSelectionChange={setGachaSelection}
            onLocksChange={setGachaLocks}
            onSaveStyle={handleSaveStyle}
            onSendToComposer={handleSendGachaToComposer}
          />
        ) : (
          <BrickComposer
            state={composerState}
            savedStyles={savedStyles}
            onChange={setComposerState}
            onSelectSavedStyle={handleLoadAnchorToComposer}
            onOpenLibrary={() => setLibraryOpen(true)}
            onGoToGacha={() => setMode('gacha')}
          />
        )}
      </main>

      {/* Personal Style Library Drawer */}
      <StyleLibraryDrawer
        open={libraryOpen}
        styles={savedStyles}
        onClose={() => setLibraryOpen(false)}
        onLoadToComposer={handleLoadAnchorToComposer}
        onLoadToGacha={handleLoadAnchorToGacha}
        onDelete={handleDeleteStyle}
      />

      {/* Floating Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl border border-indigo-400/40 bg-[#171b29]/95 px-4 py-2.5 text-xs font-medium text-indigo-100 shadow-2xl backdrop-blur">
          {toast}
        </div>
      )}
    </div>
  )
}
