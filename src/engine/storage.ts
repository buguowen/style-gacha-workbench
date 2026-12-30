import type { SavedStyleAnchor, WorkspaceBackup } from '../types/schema'

const STORAGE_KEY_STYLES = 'stylegacha.saved_styles.v1'

export const STARTER_STYLES: SavedStyleAnchor[] = [
  {
    id: 'starter_sakuga_rock',
    name: '高燃摇滚 Sakuga 原画风',
    categoryId: 'anime',
    slots: {
      medium: 'med_digital_cel',
      lineart: 'line_rough_sketch',
      geometry: 'geo_exaggerated_dynamic',
      coloring: 'col_cel_hard',
      detail: 'detail_sakuga_minimal',
      palette: 'pal_high_contrast_pop',
      texture: 'tex_halftone_print',
      fx: 'fx_chromatic_aberration',
    },
    corePrompt:
      'Japanese anime illustration style, drawn with crisp digital hard-edge brushes, raw sketchy animation-keyframe linework, exaggerated proportions, crisp two-tone hard-edge cel shading, deliberately simplified sakuga shapes, bold high-saturation pop-art palette',
    testedModel: 'Nano Banana 3',
    tags: ['#画风锚点', '#高燃原画', '#板机社张力'],
    notes: '参考笔记中的摇滚图拆解：刻意省略头发和衣褶细节，用强张力几何和粗糙草稿线换取速度与爆发力。',
    createdAt: '2026-12-30T10:00:00.000Z',
    updatedAt: '2026-12-30T10:00:00.000Z',
  },
  {
    id: 'starter_muted_watercolor',
    name: '清冷透明水彩轻小说',
    categoryId: 'anime',
    slots: {
      medium: 'med_watercolor',
      lineart: 'line_colored_soft',
      geometry: 'geo_soft_organic',
      coloring: 'col_watercolor_wash',
      detail: 'detail_balanced',
      palette: 'pal_desaturated_cool',
      texture: 'tex_watercolor_paper',
      fx: 'fx_bloom_glow',
    },
    corePrompt:
      'Japanese anime illustration style, transparent watercolor pigment washes, soft colored blended lineart, flowing organic curves, translucent wet-on-wet washes, muted cool slate-blue palette, cold-press watercolor paper grain, luminous bloom',
    testedModel: 'FLUX.2 Klein 4B',
    tags: ['#画风锚点', '#文艺治愈', '#水彩透明感'],
    notes: '适合抒情 PV 与角色立绘，锁死画法后可把 Layer 3 换成「夏日透明青空」或「复古暖黄」。',
    createdAt: '2026-12-30T10:05:00.000Z',
    updatedAt: '2026-12-30T10:05:00.000Z',
  },
  {
    id: 'starter_cyber_noir_comic',
    name: '黑白红赛博美漫墨影',
    categoryId: 'western_comic',
    slots: {
      medium: 'med_alcohol_marker',
      lineart: 'line_bold_comic',
      geometry: 'geo_sharp_angular',
      coloring: 'col_rough_brush_blocks',
      detail: 'detail_zen_negative_space',
      palette: 'pal_bw_red_accent',
      texture: 'tex_halftone_print',
      fx: 'fx_dry_none',
    },
    corePrompt:
      'stylized Western comic art style, alcohol marker strokes, heavy graphic ink outlines with solid black shadows, sharp angular facets, rough brush color-blocks, stark monochrome black-and-white palette with crimson red accent, vintage halftone print dots',
    testedModel: 'Nano Banana 3',
    tags: ['#画风锚点', '#高辨识度', '#封面海报'],
    notes: '极高辨识度的海报与分镜冲击风格，适合硬派悬疑或动作题材。',
    createdAt: '2026-12-30T10:10:00.000Z',
    updatedAt: '2026-12-30T10:10:00.000Z',
  },
]

export function loadSavedStyles(): SavedStyleAnchor[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_STYLES)
    if (!raw) {
      localStorage.setItem(STORAGE_KEY_STYLES, JSON.stringify(STARTER_STYLES))
      return STARTER_STYLES
    }
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) {
      return parsed as SavedStyleAnchor[]
    }
  } catch {
    // Fallback cleanly if storage is corrupted or unavailable
  }
  return STARTER_STYLES
}

export function persistSavedStyles(styles: SavedStyleAnchor[]): { ok: boolean; error?: string } {
  try {
    localStorage.setItem(STORAGE_KEY_STYLES, JSON.stringify(styles))
    return { ok: true }
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `本地存储空间不足，建议导出 JSON 备份或压缩封面图 (${err.message})`
          : '保存失败，请检查浏览器存储权限',
    }
  }
}

export function buildWorkspaceBackup(savedStyles: SavedStyleAnchor[]): WorkspaceBackup {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    savedStyles,
  }
}

export function parseWorkspaceBackup(jsonText: string): SavedStyleAnchor[] {
  const parsed = JSON.parse(jsonText) as Partial<WorkspaceBackup> | SavedStyleAnchor[]
  const list = Array.isArray(parsed) ? parsed : parsed?.savedStyles
  if (!Array.isArray(list)) {
    throw new Error('无效的备份 JSON：未找到 savedStyles 列表')
  }
  return list.filter(
    (item): item is SavedStyleAnchor =>
      Boolean(item && typeof item.id === 'string' && typeof item.name === 'string' && item.slots),
  )
}

/**
 * Compresses an uploaded/dropped image file into a lean WebP/JPEG Data URL
 * so multiple style covers fit comfortably in localStorage.
 */
export function compressImageFile(file: File, maxDimension = 720, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('读取图片文件失败'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('解析图片失败'))
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height))
        const w = Math.max(1, Math.round(img.width * scale))
        const h = Math.max(1, Math.round(img.height * scale))
        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(reader.result as string)
          return
        }
        ctx.drawImage(img, 0, 0, w, h)
        const webp = canvas.toDataURL('image/webp', quality)
        resolve(webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', quality))
      }
      img.src = reader.result as string
    }
    reader.readAsDataURL(file)
  })
}
