import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { writeBootSplashCache } from '@renderer/components/common/LaunchSplash'
import type {
  ApiProfile,
  AppLocale,
  BuddyEventInput,
  BuddyEventPriority,
  BuddyEventState,
  BuddyEventType,
  DataRootInfo,
  NavViewId,
  QuadrantId,
  Student,
  StudentDetailBundle,
  SettingsSectionId,
  TeachingTabId,
  ThemeId,
  TutorResumeDto,
  UiSettings
} from '@shared/types'
import { ensurePlatformApi } from '@shared/platform'

ensurePlatformApi()

export interface OpenPanelsState {
  basic: boolean
  persona: boolean
  scores: boolean
  calendar: boolean
  weakness: boolean
  materials: boolean
  ledger: boolean
  memo: boolean
}

// Inner panels stay open when rendered inside expanded quadrants/tabs
export const DEFAULT_OPEN_PANELS: OpenPanelsState = {
  basic: true,
  persona: true,
  scores: true,
  calendar: true,
  weakness: true,
  materials: true,
  ledger: true,
  memo: true
}

export type OpenQuadrantsState = Record<QuadrantId, boolean>

export const INITIAL_OPEN_QUADRANTS: OpenQuadrantsState = {
  profile: false,
  teaching: false,
  finance: false,
  reminders: false
}

export interface TutorContextValue {
  loading: boolean
  dataRoot: DataRootInfo | null
  settings: UiSettings
  locale: AppLocale
  t: (zh: string, en: string) => string
  activeView: NavViewId
  setActiveView: (view: NavViewId) => void
  settingsSection: SettingsSectionId
  setSettingsSection: (section: SettingsSectionId) => void
  openSettings: (section?: SettingsSectionId) => void
  teachingTab: TeachingTabId
  setTeachingTab: (tab: TeachingTabId) => void
  buddyEvent: BuddyEventState | null
  emitBuddyEvent: (event: BuddyEventType | BuddyEventInput) => void
  clearBuddyEvent: () => void
  searchQuery: string
  setSearchQuery: (q: string) => void
  students: Student[]
  activeStudentBundle: StudentDetailBundle | null
  selectStudent: (studentId: number) => Promise<void>
  refreshActiveStudent: () => Promise<void>
  refreshAll: () => Promise<void>
  updateUiSettings: (patch: Partial<UiSettings>) => Promise<void>
  setTheme: (theme: ThemeId) => Promise<void>
  setLocale: (locale: AppLocale) => Promise<void>
  toggleSidebarCollapsed: () => Promise<void>
  adjustZoom: (delta: number) => Promise<void>
  resetZoom: () => Promise<void>
  openPanels: OpenPanelsState
  togglePanel: (key: keyof OpenPanelsState) => void
  toggleAllPanels: () => void
  openQuadrants: OpenQuadrantsState
  toggleQuadrant: (id: QuadrantId) => void
  expandAllQuadrants: () => void
  collapseAllQuadrants: () => void
  swapQuadrantSlots: (fromIdx: number, toIdx: number) => Promise<void>
  quickNotesOpen: boolean
  setQuickNotesOpen: React.Dispatch<React.SetStateAction<boolean>>
  resume: TutorResumeDto | null
  setResumeState: React.Dispatch<React.SetStateAction<TutorResumeDto | null>>
  apiProfiles: ApiProfile[]
  refreshApiProfiles: () => Promise<void>
  activeApiProfile: ApiProfile | null
  toastMessage: string | null
  showToast: (msg: string) => void
  mobileSidebarOpen: boolean
  setMobileSidebarOpen: React.Dispatch<React.SetStateAction<boolean>>
  splashReplayNonce: number
  triggerSplashReplay: () => void
}

const TutorContext = createContext<TutorContextValue | null>(null)

const FALLBACK_SETTINGS: UiSettings = {
  theme: 'h09',
  uiScale: 1.0,
  sidebarWidth: 208,
  sidebarCollapsed: false,
  locale: 'zh',
  slotOrder: ['profile', 'teaching', 'finance', 'reminders'],
  showPaletteBar: false,
  hideMoney: false,
  activeStudentId: null,
  showOrnaments: true,
  splashStyle: 'folio',
  buddyMode: 'turtle',
  buddySize: 84,
  buddyAppearance: 'cutout',
  buddyOpacity: 0.96,
  buddyMotion: 'lively',
  buddyChattiness: 'balanced',
  buddyHoverStand: true,
  buddyPeekEnabled: true,
  buddySnapEnabled: false,
  buddyPositionLocked: false,
  buddyEventReaction: true,
  buddyNapEnabled: true,
  buddyStrollEnabled: true,
  buddySoundEnabled: true,
  buddyDoubleClickAction: 'pet',
  buddyAccessory: 'none',
  buddyNicknames: { turtle: '', piggy: '' },
  buddyAnchor: { edge: 'right', ratio: 0.85 },
  buddyFreePos: null,
  buddySnoozeUntil: null,
  buddyBondXp: 0,
  buddyPetCount: 0,
  syncMode: 'none',
  webdavConfig: { url: '', username: '', encryptedPassword: '', remotePath: '/TutorDeskSync' },
  supabaseConfig: { url: '', anonKey: '', bucketName: 'tutor-files' },
  lastSyncAt: null,
  lastSyncStatus: null,
  autoCheckUpdates: true,
  ignoredReleaseTag: null
}

export function TutorProvider({ children }: { children: React.ReactNode }): React.ReactElement {
  const [loading, setLoading] = useState(true)
  const [dataRoot, setDataRoot] = useState<DataRootInfo | null>(null)
  const [settings, setSettings] = useState<UiSettings>(FALLBACK_SETTINGS)
  const [activeView, setActiveView] = useState<NavViewId>('students')
  const [settingsSection, setSettingsSection] = useState<SettingsSectionId>('appearance')
  const [teachingTab, setTeachingTab] = useState<TeachingTabId>('scores')
  const [buddyEvent, setBuddyEvent] = useState<BuddyEventState | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [students, setStudents] = useState<Student[]>([])
  const [activeStudentBundle, setActiveStudentBundle] = useState<StudentDetailBundle | null>(null)
  const [openPanels, setOpenPanels] = useState<OpenPanelsState>(DEFAULT_OPEN_PANELS)
  const [openQuadrants, setOpenQuadrants] = useState<OpenQuadrantsState>(INITIAL_OPEN_QUADRANTS)
  const [quickNotesOpen, setQuickNotesOpen] = useState(false)
  const [resume, setResumeState] = useState<TutorResumeDto | null>(null)
  const [apiProfiles, setApiProfiles] = useState<ApiProfile[]>([])
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const [splashReplayNonce, setSplashReplayNonce] = useState(0)
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const buddyEventRef = useRef<BuddyEventState | null>(null)
  const buddyEventTimeRef = useRef(0)
  const buddyEventIdRef = useRef(0)
  const buddyEventTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearBuddyEvent = useCallback(() => {
    if (buddyEventTimerRef.current) clearTimeout(buddyEventTimerRef.current)
    buddyEventRef.current = null
    setBuddyEvent(null)
  }, [])

  useEffect(() => () => {
    if (buddyEventTimerRef.current) clearTimeout(buddyEventTimerRef.current)
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
  }, [])

  const emitBuddyEvent = useCallback((input: BuddyEventType | BuddyEventInput) => {
    const event: BuddyEventInput = typeof input === 'string' ? { type: input } : input
    const priority: BuddyEventPriority = event.priority ?? 'normal'
    const current = buddyEventRef.current
    const rank = (value: BuddyEventPriority): number => value === 'high' ? 2 : value === 'normal' ? 1 : 0
    const now = Date.now()
    if (current?.sticky && rank(priority) <= rank(current.priority ?? 'normal')) return
    if (current && rank(priority) < rank(current.priority ?? 'normal')) return
    if (current && rank(priority) <= rank(current.priority ?? 'normal') && now - buddyEventTimeRef.current < 2000) return
    if (buddyEventTimerRef.current) clearTimeout(buddyEventTimerRef.current)
    const next: BuddyEventState = { ...event, id: ++buddyEventIdRef.current, timestamp: now }
    buddyEventRef.current = next
    buddyEventTimeRef.current = now
    setBuddyEvent(next)
    if (!next.sticky) buddyEventTimerRef.current = setTimeout(() => {
      buddyEventRef.current = null
      setBuddyEvent(null)
    }, Math.max(0, next.durationMs ?? 2600))
  }, [])

  const setView = useCallback((view: NavViewId) => {
    setActiveView(view)
    if (view === 'api') setSettingsSection('api')
  }, [])

  const openSettings = useCallback((section: SettingsSectionId = 'appearance') => {
    setSettingsSection(section)
    setActiveView('settings')
  }, [])

  const locale: AppLocale = settings.locale === 'en' ? 'en' : 'zh'

  const t = useCallback(
    (zh: string, en: string): string => (locale === 'en' ? en : zh),
    [locale]
  )

  const triggerSplashReplay = useCallback(() => {
    setSplashReplayNonce((n) => n + 1)
  }, [])

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg)
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null)
    }, 2400)
  }, [])

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme)
    document.documentElement.setAttribute('lang', locale === 'en' ? 'en' : 'zh-CN')
    document.documentElement.style.setProperty('--ui-scale', String(settings.uiScale))
    document.documentElement.style.setProperty('--sidebar-width', `${settings.sidebarWidth}px`)
  }, [settings.theme, settings.uiScale, settings.sidebarWidth, locale])

  const refreshAll = useCallback(async () => {
    const boot = await window.tutorApi.getBootstrap()
    setDataRoot(boot.dataRoot)
    setSettings(boot.settings)
    writeBootSplashCache(boot.settings)
    setStudents(boot.students)
    setActiveStudentBundle(boot.activeStudentBundle)
    setResumeState(boot.resume)
    setApiProfiles(boot.apiProfiles)
  }, [])

  useEffect(() => {
    refreshAll()
      .catch((err) => {
        console.error('Bootstrap failed:', err)
      })
      .finally(() => setLoading(false))
  }, [refreshAll])

  const updateUiSettings = useCallback(async (patch: Partial<UiSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }))
    const saved = await window.tutorApi.updateSettings(patch)
    setSettings(saved)
    writeBootSplashCache(saved)
  }, [])

  const setTheme = useCallback(
    async (theme: ThemeId) => {
      await updateUiSettings({ theme })
    },
    [updateUiSettings]
  )

  const setLocale = useCallback(
    async (nextLocale: AppLocale) => {
      await updateUiSettings({ locale: nextLocale })
      showToast(nextLocale === 'en' ? 'Switched to English' : '已切换为简体中文')
    },
    [updateUiSettings, showToast]
  )

  const toggleSidebarCollapsed = useCallback(async () => {
    const next = !settings.sidebarCollapsed
    await updateUiSettings({ sidebarCollapsed: next })
  }, [settings.sidebarCollapsed, updateUiSettings])

  const adjustZoom = useCallback(
    async (delta: number) => {
      const next = Math.round(Math.min(1.25, Math.max(0.85, settings.uiScale + delta)) * 100) / 100
      await updateUiSettings({ uiScale: next })
      showToast(
        locale === 'en'
          ? `UI Scale: ${Math.round(next * 100)}%`
          : `界面缩放：${Math.round(next * 100)}%`
      )
    },
    [settings.uiScale, updateUiSettings, showToast, locale]
  )

  const resetZoom = useCallback(async () => {
    await updateUiSettings({ uiScale: 1.0 })
    showToast(locale === 'en' ? 'UI Scale: 100%' : '界面缩放：100%')
  }, [updateUiSettings, showToast, locale])

  const selectStudent = useCallback(async (studentId: number) => {
    const detail = await window.tutorApi.getStudentDetail(studentId)
    setActiveStudentBundle(detail)
    setView('students')
    setMobileSidebarOpen(false)
    const saved = await window.tutorApi.updateSettings({ activeStudentId: studentId })
    setSettings(saved)
  }, [setView])

  const refreshActiveStudent = useCallback(async () => {
    const list = await window.tutorApi.listStudents()
    setStudents(list)
    const currentId = activeStudentBundle?.student.id ?? settings.activeStudentId ?? list[0]?.id
    if (currentId && list.some((s) => s.id === currentId)) {
      const detail = await window.tutorApi.getStudentDetail(currentId)
      setActiveStudentBundle(detail)
    } else if (list[0]) {
      const detail = await window.tutorApi.getStudentDetail(list[0].id)
      setActiveStudentBundle(detail)
    } else {
      setActiveStudentBundle(null)
    }
  }, [activeStudentBundle?.student.id, settings.activeStudentId])

  const refreshApiProfiles = useCallback(async () => {
    const list = await window.tutorApi.listApiProfiles()
    setApiProfiles(list)
  }, [])

  const togglePanel = useCallback((key: keyof OpenPanelsState) => {
    setOpenPanels((prev) => ({ ...prev, [key]: !prev[key] }))
  }, [])

  const toggleQuadrant = useCallback((id: QuadrantId) => {
    setOpenQuadrants((prev) => ({ ...prev, [id]: !prev[id] }))
  }, [])

  const expandAllQuadrants = useCallback(() => {
    setOpenQuadrants({
      profile: true,
      teaching: true,
      finance: true,
      reminders: true
    })
  }, [])

  const collapseAllQuadrants = useCallback(() => {
    setOpenQuadrants({
      profile: false,
      teaching: false,
      finance: false,
      reminders: false
    })
  }, [])

  const toggleAllPanels = useCallback(() => {
    const allOpen = Object.values(openQuadrants).every(Boolean)
    if (allOpen) collapseAllQuadrants()
    else expandAllQuadrants()
  }, [openQuadrants, collapseAllQuadrants, expandAllQuadrants])

  const swapQuadrantSlots = useCallback(
    async (fromIdx: number, toIdx: number) => {
      if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx > 3 || toIdx > 3) return
      const nextOrder = [...settings.slotOrder]
      const temp = nextOrder[fromIdx]
      nextOrder[fromIdx] = nextOrder[toIdx]
      nextOrder[toIdx] = temp
      await updateUiSettings({ slotOrder: nextOrder })
    },
    [settings.slotOrder, updateUiSettings]
  )

  // Global keyboard shortcuts: Ctrl+K, Ctrl+B, Ctrl+= / Ctrl+-, Ctrl+0
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (!(e.ctrlKey || e.metaKey)) return
      const k = e.key.toLowerCase()
      if (k === 'k') {
        e.preventDefault()
        const input = document.getElementById('globalSearchInput') as HTMLInputElement | null
        input?.focus()
        input?.select()
      } else if (k === 'b') {
        e.preventDefault()
        void toggleSidebarCollapsed()
      } else if (e.key === '=' || e.key === '+') {
        e.preventDefault()
        void adjustZoom(0.05)
      } else if (e.key === '-') {
        e.preventDefault()
        void adjustZoom(-0.05)
      } else if (e.key === '0') {
        e.preventDefault()
        void resetZoom()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [adjustZoom, resetZoom, toggleSidebarCollapsed])

  const activeApiProfile =
    apiProfiles.find((p) => p.is_active === 1) || apiProfiles[0] || null

  return (
    <TutorContext.Provider
      value={{
        loading,
        dataRoot,
        settings,
        locale,
        t,
        activeView,
        setActiveView: setView,
        settingsSection,
        setSettingsSection,
        openSettings,
        teachingTab,
        setTeachingTab,
        buddyEvent,
        emitBuddyEvent,
        clearBuddyEvent,
        searchQuery,
        setSearchQuery,
        students,
        activeStudentBundle,
        selectStudent,
        refreshActiveStudent,
        refreshAll,
        updateUiSettings,
        setTheme,
        setLocale,
        toggleSidebarCollapsed,
        adjustZoom,
        resetZoom,
        openPanels,
        togglePanel,
        toggleAllPanels,
        openQuadrants,
        toggleQuadrant,
        expandAllQuadrants,
        collapseAllQuadrants,
        swapQuadrantSlots,
        quickNotesOpen,
        setQuickNotesOpen,
        resume,
        setResumeState,
        apiProfiles,
        refreshApiProfiles,
        activeApiProfile,
        toastMessage,
        showToast,
        mobileSidebarOpen,
        setMobileSidebarOpen,
        splashReplayNonce,
        triggerSplashReplay
      }}
    >
      {children}
    </TutorContext.Provider>
  )
}

export function useTutor(): TutorContextValue {
  const ctx = useContext(TutorContext)
  if (!ctx) throw new Error('useTutor must be used inside TutorProvider')
  return ctx
}
