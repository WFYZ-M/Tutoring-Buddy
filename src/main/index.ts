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

function createWindow(): void {
  const mainWindow = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 900,
    minHeight: 620,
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

  if (!app.isPackaged && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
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
