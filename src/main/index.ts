import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { app, BrowserWindow, nativeImage, shell } from 'electron'
import type { DataRootInfo, ThemeId, UiSettings } from '@shared/types'
import { TutorDatabase } from './db'
import { registerTutorIpc } from './ipc'
import { ensureTutorDeskDirs, resolveDataRootPath } from './paths'

let dbInstance: TutorDatabase | null = null
let currentDataRoot: DataRootInfo | null = null

function initDataLayer(explicitRoot?: string): DataRootInfo {
  const rootPath =
    explicitRoot ||
    resolveDataRootPath({
      isPackaged: app.isPackaged,
      exePath: app.getPath('exe'),
      userDataPath: app.getPath('userData'),
      cwd: process.cwd()
    })

  const info = ensureTutorDeskDirs(rootPath)
  if (dbInstance) {
    dbInstance.close()
  }
  dbInstance = new TutorDatabase(info.dbPath, info.dataRootPath)
  currentDataRoot = info
  return info
}

const smoke = Boolean(process.env['TB_SMOKE_TEST'])
const auditDir = smoke ? undefined : process.env['TB_AUDIT_SHOTS_DIR']
const defaults: Partial<UiSettings> = {
  locale: 'zh', sidebarCollapsed: false, theme: 'h09', uiScale: 1,
  slotOrder: ['profile', 'teaching', 'finance', 'reminders'],
  showOrnaments: true, splashStyle: 'off', buddyMode: 'turtle', buddySnoozeUntil: null
}

if (process.platform === 'win32') app.setAppUserModelId('com.tutordesk.tutoringbuddy')
if (auditDir) app.commandLine.appendSwitch('force-device-scale-factor', '1')

function resolveAppIconPath(): string | undefined {
  const roots = [process.resourcesPath, app.getAppPath(), join(__dirname, '../..'), process.cwd()]
  return roots.flatMap(root => ['icon.ico', 'icon_512.png'].map(name => join(root, 'build', name))).find(existsSync)
}

function loadRenderer(win: BrowserWindow): Promise<void> {
  const automated = smoke || Boolean(auditDir)
  const url = process.env['ELECTRON_RENDERER_URL']
  if (!app.isPackaged && url) {
    const target = automated ? `${url}${url.includes('?') ? '&' : '?'}nosplash=1` : url
    return win.loadURL(target)
  }
  return win.loadFile(
    join(__dirname, '../renderer/index.html'),
    automated ? { query: { nosplash: '1' } } : undefined
  )
}

function createWindow(): BrowserWindow {
  const automated = smoke || Boolean(auditDir)
  const iconPath = resolveAppIconPath()
  const appIcon = iconPath ? nativeImage.createFromPath(iconPath) : undefined
  const mainWindow = new BrowserWindow({
    width: 1320,
    height: 860,
    useContentSize: Boolean(auditDir),
    minWidth: auditDir ? 680 : 900,
    minHeight: 620,
    show: !automated,
    icon: appIcon && !appIcon.isEmpty() ? appIcon : undefined,
    title: 'Tutoring Buddy',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      backgroundThrottling: !automated,
      offscreen: Boolean(auditDir),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })
  if (process.platform === 'win32' && appIcon && !appIcon.isEmpty()) mainWindow.setIcon(appIcon)

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (!automated) {
    mainWindow.once('ready-to-show', () => {
      mainWindow.show()
      mainWindow.focus()
    })
    void loadRenderer(mainWindow)
  }
  return mainWindow
}

const MOBILE_VIEWPORT = { width: 390, height: 844 }

interface AuditShot {
  mode: 'overview' | 'focus'
  theme: ThemeId
  scale: number
  width: number
}

// Serialized into the renderer. Keep its DOM helpers local so this runs against the real UI.
async function checkRenderer(shot?: AuditShot) {
  const all = (selector: string) => Array.from(document.querySelectorAll<HTMLElement>(selector))
  const get = (selector: string) => {
    const el = document.querySelector<HTMLElement>(selector)
    if (!el) throw new Error('Missing ' + selector)
    return el
  }
  const check = (ok: boolean, message: string) => { if (!ok) throw new Error(message) }
  const wait = async (predicate: () => unknown, description: string) => {
    const deadline = performance.now() + 5000
    while (!predicate()) {
      if (performance.now() >= deadline) throw new Error('Timed out waiting for ' + description)
      await new Promise(resolve => setTimeout(resolve, 30))
    }
  }
  const images = async () => {
    await wait(() => Array.from(document.images).every(img => img.complete), 'images to finish loading')
    for (const img of document.images) check(img.naturalWidth > 0, 'Broken image: ' + img.src)
    check(get('.titlebar img') instanceof HTMLImageElement, 'Missing titlebar brand image')
  }
  const stage = async (mode: string, expanded: number) => {
    await wait(() => document.querySelector('.tb-ws')?.getAttribute('data-stage-mode') === mode &&
      all('.quadrant-card.is-expanded').length === expanded, mode + ' ' + expanded + '/4')
    get('.tb-ws > [data-quick-notes] [data-quick-notes-bar]')
    if (mode === 'overview') {
      check(all('.quadrant-card.is-collapsed').length === 4 && !all('[data-dock-strip]').length, 'Invalid overview')
    } else if (mode === 'focus') {
      const dock = get('[data-dock-strip]')
      check(dock.getBoundingClientRect().height > 0 && dock.querySelectorAll('button.tb-dock-item').length === 3, 'Invalid focus dock')
      check(!dock.querySelector('.theme-ornament, .drag-handle'), 'Focus dock contains an ornament or drag handle')
      get('.tb-stage .quadrant-card.is-expanded')
    }
  }
  await wait(() => document.querySelector('[data-workspace-header]'), 'student workspace')
  if (shot) {
    await wait(() => document.documentElement.dataset.theme === shot.theme &&
      Number(getComputedStyle(document.documentElement).getPropertyValue('--ui-scale')) === shot.scale, 'audit theme and scale')
    check(innerWidth === shot.width && innerHeight === 860, 'Unexpected audit viewport: ' + innerWidth + 'x' + innerHeight)
    if (shot.width === 680) {
      get('.sidebar.collapsed')
      check(get('.tb-ws').clientWidth < 44 * parseFloat(getComputedStyle(document.documentElement).fontSize), 'Workspace exceeds 44rem')
    }
    get('[data-workspace-header] button[title="全部收起"]').click()
    await stage('overview', 0)
    if (shot.mode === 'focus') {
      get('.quadrant-card').click()
      await stage('focus', 1)
    }
    await images()
    await document.fonts.ready
    const animations = document.getAnimations().filter(a => a.effect?.getTiming().iterations !== Infinity)
    await Promise.allSettled(animations.map(a => a.finished))
    return
  }

  const nav = async (label: string) => {
    const item = get('.sidebar .nav-item[aria-label="' + label + '"]')
    item.click()
    await wait(() => item.classList.contains('active'), label)
    await images()
  }
  const key = (name: string, ctrlKey = false) =>
    window.dispatchEvent(new KeyboardEvent('keydown', { key: name, ctrlKey, bubbles: true }))
  const navLabels = ['总控台', '排课与课消', '错题与组卷', '公共资料库', '备课编辑器', '个人简历', '设置', '学生档案']
  const labels = all('.sidebar .nav-item .sidebar-label').map(el => el.textContent?.trim())
  check(!labels.includes('API 设置') && labels.filter(label => label === '设置').length === 1, 'Invalid Settings navigation')
  for (const label of navLabels) await nav(label)

  get('.titlebar button[aria-label="打开模型 API 设置"]').click()
  await wait(() => document.querySelector('[data-section="api"][aria-current="page"]') &&
    get('#apiName').getBoundingClientRect().width > 0, 'API profile form')
  await nav('学生档案')
  const layout = (label: string) => get('[data-workspace-header] button[title="' + label + '"]').click()
  const notes = (open: boolean) => check(get('[data-quick-notes]').dataset.open === String(open), 'Quick notes expected open=' + open)
  const toggleNotes = () => get('button[aria-controls="quick-notes-drawer"]').click()
  layout('全部收起')
  await stage('overview', 0)
  notes(false)
  get('.quadrant-card').click()
  await stage('focus', 1)
  layout('全部展开')
  await stage('bento', 4)
  notes(false)
  for (const remaining of [3, 2]) {
    get('.quadrant-card button[aria-label="收起"]').click()
    await stage('bento', remaining)
  }
  key('Escape')
  await stage('focus', 1)
  key('Escape')
  await stage('overview', 0)
  toggleNotes()
  await wait(() => get('[data-quick-notes]').dataset.open === 'true', 'open quick notes')
  layout('全部展开')
  await stage('bento', 4)
  notes(true)
  layout('全部收起')
  await stage('overview', 0)
  notes(true)
  toggleNotes()
  await wait(() => get('[data-quick-notes]').dataset.open === 'false', 'close quick notes')

  const sidebar = get('.sidebar')
  check(getComputedStyle(sidebar).transition.includes('width 0.22s cubic-bezier(0.22, 1, 0.36, 1)'), 'Sidebar width transition missing')
  key('b', true)
  await wait(() => sidebar.classList.contains('collapsed'), 'collapsed sidebar')
  // Hidden Electron windows can pause the compositor's transition clock.
  sidebar.getAnimations().forEach(animation => animation.finish())
  check(sidebar.getBoundingClientRect().width === 64, 'Collapsed sidebar must be 64px wide')
  check(all('.sidebar .sidebar-label').every(el => getComputedStyle(el).display === 'none'), 'Sidebar label still visible')
  key('b', true)
  await wait(() => !sidebar.classList.contains('collapsed'), 'expanded sidebar')

  await nav('设置')
  const chips = all('.settings-view .theme-chip')
  check(chips.length === 34 && new Set(chips.map(el => el.dataset.themeId)).size === 34, 'Expected 34 distinct themes')
  for (const chip of chips) {
    chip.click()
    await wait(() => document.documentElement.dataset.theme === chip.dataset.themeId, 'theme ' + chip.dataset.themeId)
  }
  for (const enabled of [false, true]) {
    const ornaments = get('[role="switch"][aria-label="主题装饰纹样"]')
    ornaments.click()
    await wait(() => ornaments.getAttribute('aria-checked') === String(enabled), 'ornaments toggle')
    check((await window.tutorApi.getBootstrap()).settings.showOrnaments === enabled, 'Ornaments setting did not persist')
  }
  for (const style of ['tiles', 'buddy', 'aperture', 'off', 'folio']) {
    const btn = get('[data-splash-style="' + style + '"]')
    btn.click()
    await wait(() => btn.getAttribute('aria-pressed') === 'true', 'splash style ' + style)
    check((await window.tutorApi.getBootstrap()).settings.splashStyle === style, 'Splash style did not persist: ' + style)
  }
  get('[data-theme-id="h09"]').click()
  await wait(() => document.documentElement.dataset.theme === 'h09', 'default theme')
  get('[data-section="buddy"]').click()
  await wait(() => document.querySelector('[role="radiogroup"]'), 'buddy settings')
  for (const mode of ['turtle', 'piggy', 'off', 'turtle']) {
    get('[role="radio"][data-buddy-mode="' + mode + '"]').click()
    await wait(() => {
      const buddy = document.querySelector<HTMLElement>('[data-buddy-companion]')
      return mode === 'off' ? !buddy : buddy?.dataset.buddyMode === mode
    }, 'buddy ' + mode)
    await images()
  }
  get('[data-section="appearance"]').click()
  await wait(() => document.querySelector('.settings-view .theme-chip'), 'appearance settings')
  const language = (label: string) => {
    const button = all('.settings-view button').find(el => el.textContent?.trim() === label)
    if (!button) throw new Error('Language button missing: ' + label)
    button.click()
  }
  language('English')
  await wait(() => document.querySelector('.settings-view h1')?.textContent === 'Settings', 'English Settings')
  await nav('Students')
  get('[data-workspace-header] button[title="Collapse All"]')
  await nav('Settings')
  language('简体中文')
  await wait(() => document.querySelector('.settings-view h1')?.textContent === '设置', 'Chinese Settings')

  // Settings › Sync: exactly one of none / webdav / supabase, persisted and mutually exclusive.
  const section = async (id: string, ready: () => unknown) => {
    get('[data-section="' + id + '"]').click()
    await wait(() => document.querySelector('[data-section="' + id + '"][aria-current="page"]') && ready(), id + ' settings')
  }
  const syncRadios = () => all('[role="radiogroup"][aria-label="同步方式"] input[type="radio"][name="syncMode"]') as HTMLInputElement[]
  await section('sync', () => syncRadios().length === 3)
  check(syncRadios().map(radio => radio.value).join() === 'none,webdav,supabase', 'Unexpected sync modes')
  const originalConfirm = window.confirm
  window.confirm = () => true // Switching away from an active mode asks first; auto-accept in automation.
  try {
    for (const mode of ['webdav', 'supabase', 'none', 'supabase', 'webdav', 'none']) {
      const radio = syncRadios().find(input => input.value === mode)
      if (!radio) throw new Error('Missing sync radio ' + mode)
      radio.click()
      await wait(() => {
        const radios = syncRadios()
        return radios.filter(input => input.checked).length === 1 && radios.find(input => input.checked)?.value === mode &&
          radios.every(input => !input.disabled)
      }, 'sync mode ' + mode)
      check((await window.tutorApi.getBootstrap()).settings.syncMode === mode, 'Sync mode did not persist: ' + mode)
      const webdavForm = Boolean(document.getElementById('webdavUrl'))
      check(webdavForm === (mode === 'webdav'), 'WebDAV form visibility mismatch for ' + mode)
    }
  } finally {
    window.confirm = originalConfirm
  }

  // Settings › Data & Privacy: local backup export / import entry points render.
  const buttonByText = (text: string) => all('.settings-view button').find(el => el.textContent?.trim() === text)
  await section('data', () => buttonByText('导出本地备份') && buttonByText('导入并智能合并'))
  for (const text of ['导出本地备份', '导入并智能合并']) {
    const button = buttonByText(text)!
    const box = button.getBoundingClientRect()
    check(box.width > 0 && box.height > 0 && !(button as HTMLButtonElement).disabled, 'Backup button not usable: ' + text)
  }

  // Settings › About: auto-check switch persists; manual check resolves quietly (smoke runs are forced offline).
  await section('about', () => document.querySelector('[data-testid="app-version"]') && buttonByText('立即检查更新'))
  // The About pill must show the 4-segment build version (package.json build.buildVersion), never the 3-segment semver.
  await wait(() => /^v\d+\.\d+\.\d+\.\d+$/.test(document.querySelector('[data-testid="app-version"]')?.textContent?.trim() ?? ''), 'four-segment app version')
  const autoCheck = get('[role="switch"][aria-label="启动时自动检查更新"]')
  const autoCheckInitial = autoCheck.getAttribute('aria-checked') === 'true'
  for (const enabled of [!autoCheckInitial, autoCheckInitial]) {
    autoCheck.click()
    await wait(() => autoCheck.getAttribute('aria-checked') === String(enabled), 'auto update switch')
    check((await window.tutorApi.getBootstrap()).settings.autoCheckUpdates === enabled, 'autoCheckUpdates did not persist')
  }
  for (let attempt = 0; attempt < 2; attempt++) {
    const checkNow = buttonByText('立即检查更新')
    if (!checkNow) throw new Error('Missing manual update button (attempt ' + attempt + ')')
    checkNow.click()
    await new Promise(resolve => setTimeout(resolve, 0)) // React flushes the click's state update in a microtask.
    await wait(() => {
      const button = buttonByText('立即检查更新') as HTMLButtonElement | undefined
      return button && !button.disabled &&
        document.querySelector('.settings-view .pill-alert, .settings-view .pill-positive, .settings-view .card-inner .pill-accent.tabular-nums')
    }, 'manual update check result')
  }

  await nav('学生档案')
  get('[data-workspace-header] button[title="全部收起"]')

  // PWA: the service worker must only register on http(s); Electron's file:// renderer stays SW-free.
  let serviceWorkers = 0
  if (location.protocol === 'file:' && 'serviceWorker' in navigator) {
    check(!navigator.serviceWorker.controller, 'A service worker controls the Electron renderer')
    try {
      serviceWorkers = (await navigator.serviceWorker.getRegistrations()).length
    } catch {
      serviceWorkers = 0 // file:// rejects the API outright, which is equally SW-free.
    }
  }
  check(serviceWorkers === 0, 'Service worker registered under ' + location.protocol)
  return { views: navLabels.length, themes: chips.length, syncModes: 3, protocol: location.protocol, serviceWorkers }
}

// Serialized into the renderer: phone viewport must not scroll horizontally on any bottom-nav destination.
async function checkMobileViewport(expected: { width: number; height: number }) {
  const check = (ok: boolean, message: string) => { if (!ok) throw new Error(message) }
  const wait = async (predicate: () => unknown, description: string) => {
    const deadline = performance.now() + 5000
    while (!predicate()) {
      if (performance.now() >= deadline) throw new Error('Timed out waiting for ' + description)
      await new Promise(resolve => setTimeout(resolve, 30))
    }
  }
  await wait(() => innerWidth === expected.width && innerHeight === expected.height, 'mobile viewport ' + expected.width + 'x' + expected.height +
    ' (got ' + innerWidth + 'x' + innerHeight + ')')
  const nav = () => document.querySelector<HTMLElement>('.mobile-bottom-nav')
  await wait(() => nav() && getComputedStyle(nav()!).display !== 'none' && nav()!.getBoundingClientRect().height > 0, 'mobile bottom nav')
  const overflow = (where: string) => {
    const root = document.documentElement
    check(root.scrollWidth <= innerWidth, 'Horizontal overflow on ' + where + ': ' + root.scrollWidth + ' > ' + innerWidth)
    const box = nav()!.getBoundingClientRect()
    check(box.height >= 44, 'Mobile bottom nav shorter than 44px on ' + where + ': ' + box.height)
    check(box.bottom <= innerHeight + 1 && box.left >= -1 && box.right <= innerWidth + 1, 'Mobile bottom nav off-screen on ' + where)
  }
  overflow('initial view')
  const items = Array.from(nav()!.querySelectorAll<HTMLElement>('.mobile-nav-item'))
  check(items.length === 5, 'Expected 5 mobile nav items, got ' + items.length)
  for (const item of [...items.slice(1), items[0], items[1]]) {
    item.click()
    await wait(() => item.classList.contains('is-active'), 'mobile nav ' + item.textContent?.trim())
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    overflow(item.textContent?.trim() || 'mobile view')
  }
  return { width: innerWidth, height: innerHeight, scrollWidth: document.documentElement.scrollWidth, navHeight: nav()!.getBoundingClientRect().height }
}

async function checkDesktopRestored(minWidth: number) {
  const deadline = performance.now() + 5000
  while (innerWidth < minWidth) {
    if (performance.now() >= deadline) throw new Error('Desktop viewport not restored: ' + innerWidth)
    await new Promise(resolve => setTimeout(resolve, 30))
  }
  const nav = document.querySelector<HTMLElement>('.mobile-bottom-nav')
  if (nav && getComputedStyle(nav).display !== 'none') throw new Error('Mobile bottom nav visible on desktop')
  return innerWidth
}

/** Static PWA artifacts must ship next to the renderer bundle for the iPhone home-screen build. */
function checkPwaArtifacts(): string[] {
  const rendererDir = join(__dirname, '../renderer')
  const required = ['manifest.webmanifest', 'sw.js', join('icons', 'apple-touch-icon.png')]
  const missing = required.filter(file => !existsSync(join(rendererDir, file)))
  if (missing.length) throw new Error('Missing PWA artifacts in ' + rendererDir + ': ' + missing.join(', '))
  return required
}

async function runSmoke(win: BrowserWindow): Promise<void> {
  const errors: string[] = []
  const assetFailures: string[] = []
  const wc = win.webContents
  wc.on('console-message', (_event, level, message) => { if (level >= 3) errors.push(message) })
  wc.on('render-process-gone', (_event, details) => errors.push('render-process-gone: ' + details.reason))
  wc.on('did-fail-load', (_event, code, desc, url) => errors.push('did-fail-load: ' + [code, desc, url].join(' ')))
  const rendererUrl = process.env['ELECTRON_RENDERER_URL']
  const rendererOrigin = rendererUrl ? new URL(rendererUrl).origin : undefined
  const local = (url: string) => {
    const resource = new URL(url)
    return resource.protocol === 'file:' || ['localhost', '127.0.0.1', '[::1]'].includes(resource.hostname) ||
      resource.origin === rendererOrigin
  }
  const requests = wc.session.webRequest
  requests.onCompleted(details => {
    if (details.statusCode >= 400 && local(details.url)) assetFailures.push(details.statusCode + ' ' + details.url)
  })
  requests.onErrorOccurred(details => {
    if (local(details.url)) assetFailures.push(details.error + ' ' + details.url)
  })
  let summary
  try {
    const pwaArtifacts = checkPwaArtifacts()
    await loadRenderer(win)
    const desktop = await wc.executeJavaScript(`(${checkRenderer})()`)
    const runningWorkers = Object.keys(wc.session.serviceWorkers.getAllRunning()).length
    if (runningWorkers > 0) throw new Error('Service worker running inside Electron: ' + runningWorkers)

    // Phone viewport: drop the desktop minimum, emulate an iPhone-sized window, then restore.
    const [minWidth, minHeight] = win.getMinimumSize()
    const [desktopWidth, desktopHeight] = win.getContentSize()
    let mobile
    try {
      win.setMinimumSize(320, 480)
      win.setContentSize(MOBILE_VIEWPORT.width, MOBILE_VIEWPORT.height)
      mobile = await wc.executeJavaScript(`(${checkMobileViewport})(${JSON.stringify(MOBILE_VIEWPORT)})`)
    } finally {
      win.setContentSize(desktopWidth, desktopHeight)
      win.setMinimumSize(minWidth, minHeight)
    }
    const restoredWidth = await wc.executeJavaScript(`(${checkDesktopRestored})(768)`)
    summary = { ...desktop, pwaArtifacts: pwaArtifacts.length, runningWorkers, mobile, restoredWidth }
  } catch (err) {
    errors.push(String(err))
  }
  if (errors.length || assetFailures.length) throw new Error(JSON.stringify({ errors, assetFailures }))
  console.log('[SMOKE_OK]', JSON.stringify({ summary, errors, assetFailures }))
}

async function captureAudit(win: BrowserWindow, dir: string): Promise<void> {
  mkdirSync(dir, { recursive: true })
  const sets: { themes: ThemeId[], scale: number, width: number }[] = [
    { themes: ['m08', 'k01', 'c01', 'c07', 'c09', 'd01', 'd03', 'warm'], scale: 1, width: 1320 },
    { themes: ['c09', 'd01', 'm08'], scale: 1.25, width: 1320 },
    { themes: ['c01', 'd03'], scale: 1, width: 680 }
  ]
  for (const { themes, scale, width } of sets) {
    win.setContentSize(width, 860)
    for (const theme of themes) {
      dbInstance!.updateSettings({ theme, uiScale: scale, sidebarCollapsed: width === 680 })
      await loadRenderer(win)
      for (const mode of ['overview', 'focus'] as const) {
        const state: AuditShot = { theme, scale, width, mode }
        await win.webContents.executeJavaScript(`(${checkRenderer})(${JSON.stringify(state)})`)
        const shot = await win.webContents.capturePage()
        if (shot.isEmpty()) throw new Error('Empty capture for ' + theme)
        writeFileSync(join(dir, `${theme}-${scale * 100}-${width}-${mode}.png`), shot.toPNG())
      }
    }
  }
}

app.whenReady().then(async () => {
  const testRoot = smoke || auditDir ? mkdtempSync(join(tmpdir(), 'tutoring-buddy-')) : undefined
  initDataLayer(testRoot)

  registerTutorIpc({
    getDb: () => {
      if (!dbInstance) initDataLayer()
      return dbInstance!
    },
    getDataRoot: () => {
      if (!currentDataRoot) initDataLayer()
      return currentDataRoot!
    },
    switchDataRoot: (nextRootPath: string) => initDataLayer(nextRootPath)
  })

  if (smoke || auditDir) {
    let status = 0
    try {
      dbInstance!.updateSettings(defaults)
      const win = createWindow()
      if (auditDir) await captureAudit(win, auditDir)
      else await runSmoke(win)
    } catch (err) {
      console.error(auditDir ? '[AUDIT_FAIL]' : '[SMOKE_FAIL]', err)
      status = 1
    } finally {
      dbInstance!.updateSettings(defaults)
      dbInstance!.close()
      dbInstance = null
      if (testRoot) rmSync(testRoot, { recursive: true, force: true })
      app.exit(status)
    }
    return
  }

  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('before-quit', () => {
  if (dbInstance) {
    dbInstance.close()
    dbInstance = null
  }
})
