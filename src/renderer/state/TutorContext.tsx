import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type {
  ApiProfile,
  DataRootInfo,
  NavViewId,
  Student,
  StudentDetailBundle,
  ThemeId,
  TutorResumeDto,
  UiSettings
} from '@shared/types'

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

export const DEFAULT_OPEN_PANELS: OpenPanelsState = {
  basic: true,
  persona: true,
  scores: false,
  calendar: false,
  weakness: false,
  materials: false,
  ledger: false,
  memo: true
}

export interface TutorContextValue {
  loading: boolean
  dataRoot: DataRootInfo | null
  settings: UiSettings
  activeView: NavViewId
  setActiveView: (view: NavViewId) => void
  searchQuery: string
  setSearchQuery: (q: string) => void
  students: Student[]
  activeStudentBundle: StudentDetailBundle | null
  selectStudent: (studentId: number) => Promise<void>
  refreshActiveStudent: () => Promise<void>
  refreshAll: () => Promise<void>
  updateUiSettings: (patch: Partial<UiSettings>) => Promise<void>
  setTheme: (theme: ThemeId) => Promise<void>
  adjustZoom: (delta: number) => Promise<void>
  resetZoom: () => Promise<void>
  openPanels: OpenPanelsState
  togglePanel: (key: keyof OpenPanelsState) => void
  toggleAllPanels: () => void
  resume: TutorResumeDto | null
  setResumeState: React.Dispatch<React.SetStateAction<TutorResumeDto | null>>
  apiProfiles: ApiProfile[]
  refreshApiProfiles: () => Promise<void>
  activeApiProfile: ApiProfile | null
  toastMessage: string | null
  showToast: (msg: string) => void
  mobileSidebarOpen: boolean
  setMobileSidebarOpen: React.Dispatch<React.SetStateAction<boolean>>
}

const TutorContext = createContext<TutorContextValue | null>(null)

const FALLBACK_SETTINGS: UiSettings = {
  theme: 'h09',
  uiScale: 1.0,
  sidebarWidth: 224,
  showPaletteBar: true,
  hideMoney: false,
  activeStudentId: null
}

export function TutorProvider({ children }: { children: React.ReactNode }): React.ReactElement {
  const [loading, setLoading] = useState(true)
  const [dataRoot, setDataRoot] = useState<DataRootInfo | null>(null)
  const [settings, setSettings] = useState<UiSettings>(FALLBACK_SETTINGS)
  const [activeView, setActiveView] = useState<NavViewId>('students')
  const [searchQuery, setSearchQuery] = useState('')
  const [students, setStudents] = useState<Student[]>([])
  const [activeStudentBundle, setActiveStudentBundle] = useState<StudentDetailBundle | null>(null)
  const [openPanels, setOpenPanels] = useState<OpenPanelsState>(DEFAULT_OPEN_PANELS)
  const [resume, setResumeState] = useState<TutorResumeDto | null>(null)
  const [apiProfiles, setApiProfiles] = useState<ApiProfile[]>([])
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg)
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null)
    }, 2400)
  }, [])

  // Sync CSS root variables when settings change
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme)
    document.documentElement.style.setProperty('--ui-scale', String(settings.uiScale))
    document.documentElement.style.setProperty('--sidebar-width', `${settings.sidebarWidth}px`)
  }, [settings.theme, settings.uiScale, settings.sidebarWidth])

  const refreshAll = useCallback(async () => {
    const boot = await window.tutorApi.getBootstrap()
    setDataRoot(boot.dataRoot)
    setSettings(boot.settings)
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
  }, [])

  const setTheme = useCallback(
    async (theme: ThemeId) => {
      await updateUiSettings({ theme })
    },
    [updateUiSettings]
  )

  const adjustZoom = useCallback(
    async (delta: number) => {
      const next = Math.round(Math.min(1.25, Math.max(0.85, settings.uiScale + delta)) * 100) / 100
      await updateUiSettings({ uiScale: next })
      showToast(`界面缩放：${Math.round(next * 100)}%`)
    },
    [settings.uiScale, updateUiSettings, showToast]
  )

  const resetZoom = useCallback(async () => {
    await updateUiSettings({ uiScale: 1.0 })
    showToast('界面缩放：100%')
  }, [updateUiSettings, showToast])

  const selectStudent = useCallback(async (studentId: number) => {
    const detail = await window.tutorApi.getStudentDetail(studentId)
    setActiveStudentBundle(detail)
    setActiveView('students')
    setMobileSidebarOpen(false)
    const saved = await window.tutorApi.updateSettings({ activeStudentId: studentId })
    setSettings(saved)
  }, [])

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

  const toggleAllPanels = useCallback(() => {
    setOpenPanels((prev) => {
      const allOpen = Object.values(prev).every(Boolean)
      const nextValue = !allOpen
      return {
        basic: nextValue,
        persona: nextValue,
        scores: nextValue,
        calendar: nextValue,
        weakness: nextValue,
        materials: nextValue,
        ledger: nextValue,
        memo: nextValue
      }
    })
  }, [])

  // Global keyboard shortcuts: Ctrl+K, Ctrl+= / Ctrl+-, Ctrl+0
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (!(e.ctrlKey || e.metaKey)) return
      const k = e.key.toLowerCase()
      if (k === 'k') {
        e.preventDefault()
        const input = document.getElementById('globalSearchInput') as HTMLInputElement | null
        input?.focus()
        input?.select()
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
  }, [adjustZoom, resetZoom])

  const activeApiProfile =
    apiProfiles.find((p) => p.is_active === 1) || apiProfiles[0] || null

  return (
    <TutorContext.Provider
      value={{
        loading,
        dataRoot,
        settings,
        activeView,
        setActiveView,
        searchQuery,
        setSearchQuery,
        students,
        activeStudentBundle,
        selectStudent,
        refreshActiveStudent,
        refreshAll,
        updateUiSettings,
        setTheme,
        adjustZoom,
        resetZoom,
        openPanels,
        togglePanel,
        toggleAllPanels,
        resume,
        setResumeState,
        apiProfiles,
        refreshApiProfiles,
        activeApiProfile,
        toastMessage,
        showToast,
        mobileSidebarOpen,
        setMobileSidebarOpen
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
