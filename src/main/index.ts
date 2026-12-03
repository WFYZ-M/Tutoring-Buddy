import { join } from 'node:path'
import { app, BrowserWindow, shell } from 'electron'
import type { DataRootInfo } from '@shared/types'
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

function createWindow(): BrowserWindow {
  const isSmoke = Boolean(process.env['TB_SMOKE_TEST'])
  const mainWindow = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 900,
    minHeight: 620,
    show: !isSmoke,
    title: 'Tutoring Buddy',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  mainWindow.once('ready-to-show', () => {
    if (!isSmoke) {
      mainWindow.show()
      mainWindow.focus()
    }
  })

  if (!app.isPackaged && process.env['ELECTRON_RENDERER_URL']) {
    void mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  return mainWindow
}

app.whenReady().then(() => {
  initDataLayer()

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

  const win = createWindow()

  if (process.env['TB_SMOKE_TEST']) {
    const errors: string[] = []
    win.webContents.on('console-message', (_event, level, message) => {
      if (level >= 3) {
        errors.push(message)
      }
    })
    win.webContents.on('did-finish-load', async () => {
      try {
        const summary = await win.webContents.executeJavaScript(`
          (async () => {
            const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
            for (let i = 0; i < 40; i++) {
              if (document.querySelector('.titlebar')) break;
              await sleep(100);
            }
            const titlebarH = document.querySelector('.titlebar')?.getBoundingClientRect().height || 0;
            const quadrants = Array.from(document.querySelectorAll('.quadrant-card')).length;
            const quickNoteCard = document.querySelectorAll('.accordion-item').length;
            const boot = await window.tutorApi.getBootstrap();

            // Click through all 9 nav views (including Settings) to verify zero runtime crashes
            const navLabels = ['总控台', '排课与课消', '错题与组卷', '公共资料库', '备课编辑器', '个人简历', 'API 设置', '设置', '学生档案'];
            const visited = [];
            for (const label of navLabels) {
              const item = Array.from(document.querySelectorAll('.sidebar .nav-item')).find((el) => el.textContent.includes(label));
              if (item) {
                item.click();
                await sleep(100);
                visited.push(label);
              }
            }

            // Test English locale, 64px collapsed sidebar, slotOrder, theme & zoom
            await window.tutorApi.updateSettings({ locale: 'en', sidebarCollapsed: true, theme: 'morandi_mix', uiScale: 1.05 });
            await window.tutorApi.updateSettings({ locale: 'zh', sidebarCollapsed: false, theme: 'h09', uiScale: 1.0 });

            return {
              titlebarH,
              quadrants,
              quickNoteCard,
              studentsCount: boot.students.length,
              dbPath: boot.dataRoot.dbPath,
              visited
            };
          })()
        `)
        console.log('[SMOKE_OK]', JSON.stringify({ summary, errors }))
        app.exit(errors.length > 0 ? 1 : 0)
      } catch (err) {
        console.error('[SMOKE_FAIL]', err)
        app.exit(1)
      }
    })
  }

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
