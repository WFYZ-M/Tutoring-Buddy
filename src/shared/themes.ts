import type { ThemeId } from './types'

export interface ThemeOption {
  id: ThemeId
  name: string
  nameEn: string
  pair: string
  grad: string
  isDark?: boolean
}

export interface ThemeGroup {
  label: string
  labelZh?: string
  labelEn?: string
  items: ThemeOption[]
}

export const THEME_GROUPS: ThemeGroup[] = [
  {
    label: 'Mineral & Contrast',
    items: [
      { id: 'h09', name: '杉影香桃', nameEn: 'Cedar Peach', pair: '#0E5859 · #B77A63 · #E0E3DA', grad: 'linear-gradient(135deg, #0E5859 0%, #B77A63 55%, #E0E3DA 100%)' },
      { id: 'h01', name: '葡酒矿青', nameEn: 'Wine Mineral', pair: '#67404B · #7BACA4 · #E2D8BF', grad: 'linear-gradient(135deg, #67404B 0%, #7BACA4 55%, #E2D8BF 100%)' },
      { id: 'h02', name: '赭陶月蓝', nameEn: 'Terracotta Blue', pair: '#AD613F · #493741 · #91B4CD', grad: 'linear-gradient(135deg, #493741 0%, #AD613F 55%, #91B4CD 100%)' },
      { id: 'h03', name: '玄铁雾海', nameEn: 'Iron Mist', pair: '#30363A · #D5D9D5 · #63918A', grad: 'linear-gradient(135deg, #30363A 0%, #63918A 55%, #D5D9D5 100%)' },
      { id: 'h04', name: '墨晶青烟', nameEn: 'Quartz Smoke', pair: '#4D425C · #C7C3CC · #7D9B9C', grad: 'linear-gradient(135deg, #4D425C 0%, #7D9B9C 55%, #C7C3CC 100%)' },
      { id: 'h05', name: '赭茶胭脂', nameEn: 'Tea Rouge', pair: '#BBA688 · #4D6D76 · #854F5A', grad: 'linear-gradient(135deg, #4D6D76 0%, #854F5A 55%, #BBA688 100%)' },
      { id: 'h06', name: '橄榄麦金', nameEn: 'Olive Wheat', pair: '#333A2E · #A7B4AA · #B6A04F', grad: 'linear-gradient(135deg, #333A2E 0%, #B6A04F 55%, #A7B4AA 100%)' },
      { id: 'h07', name: '榛栗矿釉', nameEn: 'Chestnut Glaze', pair: '#5A433B · #A4C2BA · #668B9E', grad: 'linear-gradient(135deg, #5A433B 0%, #668B9E 55%, #A4C2BA 100%)' },
      { id: 'h08', name: '烟墨淡鸢', nameEn: 'Ink Iris', pair: '#25384A · #B6C1C8 · #A393B4', grad: 'linear-gradient(135deg, #25384A 0%, #A393B4 55%, #B6C1C8 100%)' },
      { id: 'k01', name: '克莱因×蒂芙尼', nameEn: 'Klein × Tiffany', pair: '#002CB0 · #66D4C8', grad: 'linear-gradient(135deg, #002CB0 0%, #66D4C8 100%)' }
    ]
  },
  {
    label: 'Morandi Frosted',
    items: [
      { id: 'morandi_mix', name: '✨ 综合融合版', nameEn: '✨ Morandi Harmony', pair: '01~09 全色系协同', grad: 'linear-gradient(135deg, #6FB4BC, #8379A8, #D17AAA, #7FBB8A)' },
      { id: 'm01', name: '01 青米', nameEn: '01 Teal Cream', pair: '#6FB4BC → #FFF0DE', grad: 'linear-gradient(135deg, #6FB4BC, #FFF0DE)' },
      { id: 'm02', name: '02 米紫', nameEn: '02 Lilac Blush', pair: '#8379A8 → #FFE6E3', grad: 'linear-gradient(135deg, #8379A8, #FFE6E3)' },
      { id: 'm03', name: '03 烟粉蓝', nameEn: '03 Rose Ice', pair: '#D17AAA → #E3FDFF', grad: 'linear-gradient(135deg, #D17AAA, #E3FDFF)' },
      { id: 'm04', name: '04 橄榄灰', nameEn: '04 Sage Slate', pair: '#9F9E6D → #74769B', grad: 'linear-gradient(135deg, #9F9E6D, #74769B)' },
      { id: 'm05', name: '05 砖红米', nameEn: '05 Brick Ivory', pair: '#8A3F3F → #FFF0DF', grad: 'linear-gradient(135deg, #8A3F3F, #FFF0DF)' },
      { id: 'm06', name: '06 雾紫绿', nameEn: '06 Mist Mint', pair: '#898CC7 → #E4F6DA', grad: 'linear-gradient(135deg, #898CC7, #E4F6DA)' },
      { id: 'm07', name: '07 天灰紫', nameEn: '07 Sky Orchid', pair: '#87AEBE → #FCE5FF', grad: 'linear-gradient(135deg, #87AEBE, #FCE5FF)' },
      { id: 'm08', name: '08 刚刚好绿', nameEn: '08 Soft Meadow', pair: '#7FBB8A → #FFE8DE', grad: 'linear-gradient(135deg, #7FBB8A, #FFE8DE)' },
      { id: 'm09', name: '09 薰衣草', nameEn: '09 Lavender', pair: '#BE87B9 → #E8E5FF', grad: 'linear-gradient(135deg, #BE87B9, #E8E5FF)' }
    ]
  },
  {
    label: 'Dark',
    items: [
      { id: 'warm', name: '暖灯夜间风', nameEn: 'Warm Lamp Dark', pair: '#1C1B19 → #D4A359', grad: 'linear-gradient(135deg, #1C1B19, #D4A359)', isDark: true },
      { id: 'prism', name: '光学黑曜石', nameEn: 'Obsidian Prism', pair: '#09090B → #8B5CF6', grad: 'linear-gradient(135deg, #09090B, #8B5CF6)', isDark: true }
    ]
  },
  {
    label: 'Guofeng & Contrast',
    labelZh: '国风与经典撞色',
    labelEn: 'Guofeng & Contrast',
    items: [
      { id: 'd01', name: '暗炭薄荷', nameEn: 'Charcoal Mint', pair: '#1C1C1E · #1EF5F0', grad: 'linear-gradient(135deg, #1C1C1E, #1EF5F0)', isDark: true },
      { id: 'd02', name: '甜酷粉×炭黑', nameEn: 'Sweet Pink Charcoal', pair: '#141414 · #E4397E', grad: 'linear-gradient(135deg, #141414, #E4397E)', isDark: true },
      { id: 'd03', name: '子夜炭黑×宵蓝', nameEn: 'Midnight Indigo', pair: '#0B0C10 · #636AFF', grad: 'linear-gradient(135deg, #0B0C10, #636AFF)', isDark: true },
      { id: 'c01', name: '山茶红×薄荷青', nameEn: 'Camellia Mint', pair: '#C92248 · #FD446A', grad: 'linear-gradient(135deg, #C92248, #FD446A)' },
      { id: 'c02', name: '榴红×蜜杏', nameEn: 'Pomegranate Apricot', pair: '#C11735 · #FED8B9', grad: 'linear-gradient(135deg, #C11735, #FED8B9)' },
      { id: 'c03', name: '星澜紫×桃绯', nameEn: 'Starlight Peach', pair: '#4C52D8 · #F08094', grad: 'linear-gradient(135deg, #4C52D8, #F08094)' },
      { id: 'c04', name: '落日橘×普鲁士蓝', nameEn: 'Sunset Prussian', pair: '#003155 · #FF5A1F', grad: 'linear-gradient(135deg, #003155, #FF5A1F)' },
      { id: 'c05', name: '胭脂红×卡其棕', nameEn: 'Rouge Khaki', pair: '#523B2B · #E03A20', grad: 'linear-gradient(135deg, #523B2B, #E03A20)' },
      { id: 'c06', name: '魏紫×康乃馨粉', nameEn: 'Peony Purple Pink', pair: '#7E1671 · #EC79A4', grad: 'linear-gradient(135deg, #7E1671, #EC79A4)' },
      { id: 'c07', name: '枸枢红×浅峰青', nameEn: 'Crimson Celadon', pair: '#2F5D53 · #C82B2B', grad: 'linear-gradient(135deg, #2F5D53, #C82B2B)' },
      { id: 'c08', name: '石榴红×薄纱粉', nameEn: 'Garnet Gossamer', pair: '#C42F38 · #F8B9C4', grad: 'linear-gradient(135deg, #C42F38, #F8B9C4)' },
      { id: 'c09', name: '葛巾紫×鹅黄', nameEn: 'Wisteria Goose-Yellow', pair: '#7E2065 · #FFF143', grad: 'linear-gradient(135deg, #7E2065, #FFF143)' }
    ]
  }
]

export const ALL_THEMES: ThemeOption[] = THEME_GROUPS.flatMap((g) => g.items)

export function getThemeById(id: string): ThemeOption {
  return ALL_THEMES.find((t) => t.id === id) || ALL_THEMES[0]
}
