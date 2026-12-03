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

  if (process.env['TB_SMOKE_TEST']) {
    // Deterministic start: persisted UI settings from earlier runs must not leak into the smoke run
    dbInstance?.updateSettings({
      locale: 'zh',
      sidebarCollapsed: false,
      theme: 'h09',
      uiScale: 1.0,
      slotOrder: ['profile', 'teaching', 'finance', 'reminders']
    })
  }

  const win = createWindow()

  if (process.env['TB_SMOKE_TEST']) {
    const errors: string[] = []
    win.webContents.on('console-message', (_event, level, message) => {
      if (level >= 3) {
        errors.push(message)
      }
    })
    win.webContents.on('render-process-gone', (_e, d) => errors.push('render-process-gone: ' + d.reason))
    win.webContents.on('did-fail-load', (_e, code, desc) => errors.push('did-fail-load: ' + code + ' ' + desc))
    win.webContents.on('did-finish-load', async () => {
      try {
        const summary = await win.webContents.executeJavaScript(`
          (async () => {
            const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
            const fail = (m) => { throw new Error('ASSERT: ' + m); };
            const clickBtn = (txt) => {
              const b = Array.from(document.querySelectorAll('button')).find((x) => x.textContent.trim() === txt);
              if (!b) fail('button not found: ' + txt);
              b.click();
            };
            const navClick = async (label) => {
              const item = Array.from(document.querySelectorAll('.sidebar .nav-item')).find((el) => (el.querySelector('.sidebar-label')?.textContent || '').trim() === label);
              if (!item) return false;
              item.click();
              await sleep(120);
              return true;
            };
            for (let i = 0; i < 40; i++) {
              if (document.querySelector('.titlebar')) break;
              await sleep(100);
            }
            const titlebarH = document.querySelector('.titlebar')?.getBoundingClientRect().height || 0;
            const boot = await window.tutorApi.getBootstrap();

            // Visit every view incl. Settings
            const navLabels = ['总控台', '排课与课消', '错题与组卷', '公共资料库', '备课编辑器', '个人简历', 'API 设置', '设置', '学生档案'];
            const visited = [];
            for (const label of navLabels) {
              if (await navClick(label)) visited.push(label);
            }
            if (visited.length !== navLabels.length) fail('nav views missing: ' + JSON.stringify(visited));

            // Quadrant geometry: collapsed cards are 218x218
            for (let i = 0; i < 30 && document.querySelectorAll('.quadrant-card').length !== 4; i++) await sleep(100);
            const cards = () => Array.from(document.querySelectorAll('.quadrant-card'));
            if (cards().length !== 4) fail('expected 4 quadrant cards, got ' + cards().length);
            clickBtn('全部收起');
            await sleep(200);
            for (const c of cards()) {
              const r = c.getBoundingClientRect();
              if (Math.round(r.width) !== 218 || Math.round(r.height) !== 218) fail('collapsed card size ' + r.width + 'x' + r.height);
            }
            const noteOpen = () => document.querySelector('.accordion-item')?.classList.contains('open');
            if (noteOpen()) fail('quick notes should be collapsed after 全部收起');
            if (!document.body.textContent.includes('发生什么想记下来的事了嘛，试着记录下来吧')) fail('quick notes subtitle missing');

            // Expand a single quadrant: collapsed siblings keep 218px width
            cards()[0].querySelector('.drag-handle')?.parentElement; // touch
            cards()[0].click();
            await sleep(250);
            const after = cards();
            if (!after[0].classList.contains('is-expanded')) fail('slot 0 not expanded');
            if (after[0].getBoundingClientRect().width <= 218) fail('expanded card not stretched');
            for (const c of after.slice(1)) {
              if (Math.round(c.getBoundingClientRect().width) !== 218) fail('sibling width changed: ' + c.getBoundingClientRect().width);
            }

            // Expand all / collapse all
            clickBtn('全部展开');
            await sleep(300);
            if (cards().some((c) => !c.classList.contains('is-expanded'))) fail('全部展开 did not open all 4');
            if (!noteOpen()) fail('全部展开 did not open quick notes');
            clickBtn('全部收起');
            await sleep(300);
            if (cards().some((c) => !c.classList.contains('is-collapsed'))) fail('全部收起 did not close all 4');
            if (noteOpen()) fail('全部收起 did not close quick notes');

            // Sidebar collapse via setting, then Ctrl+B toggle
            const sb = document.querySelector('.sidebar');
            const wasCollapsed = sb.classList.contains('collapsed');
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', ctrlKey: true, bubbles: true }));
            await sleep(500);
            const nowCollapsed = document.querySelector('.sidebar').classList.contains('collapsed');
            if (nowCollapsed === wasCollapsed) fail('Ctrl+B did not toggle sidebar');
            // Hidden smoke window does not advance CSS transitions: assert the declared transition, then measure the settled width
            const sbEl = document.querySelector('.sidebar');
            const tr = getComputedStyle(sbEl).transition;
            if (!tr.includes('width 0.22s cubic-bezier(0.22, 1, 0.36, 1)')) fail('sidebar width transition missing: ' + tr);
            sbEl.style.transition = 'none';
            await sleep(60);
            if (nowCollapsed && Math.round(sbEl.getBoundingClientRect().width) !== 64) fail('collapsed sidebar not 64px: ' + sbEl.getBoundingClientRect().width);
            if (nowCollapsed) {
              const labels = Array.from(sbEl.querySelectorAll('.sidebar-label'));
              if (labels.some((l) => getComputedStyle(l).display !== 'none')) fail('.sidebar-label visible while collapsed');
            }
            sbEl.style.transition = '';
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', ctrlKey: true, bubbles: true }));
            await sleep(500);

            // Settings view: cycle every theme chip, then switch to English and back (via real UI clicks)
            await navClick('设置');
            const chips = Array.from(document.querySelectorAll('.theme-chip'));
            if (chips.length !== 22) fail('expected 22 theme chips, got ' + chips.length);
            for (const chip of chips) { chip.click(); await sleep(40); }
            clickBtn('English');
            await sleep(400);
            if (!document.body.textContent.includes('Settings')) fail('English mode missing Settings');
            await navClick('Students');
            await sleep(250);
            if (!document.body.textContent.includes('Collapse All')) fail('English mode missing "Collapse All"');
            if (!document.body.textContent.includes('Quadrants')) fail('English mode missing quadrant status pill');
            await navClick('Settings');
            clickBtn('简体中文');
            await sleep(300);
            chips[0].click();
            await sleep(100);
            await navClick('学生档案');
            await sleep(250);
            if (!document.body.textContent.includes('全部收起')) fail('Chinese mode missing 全部收起');
            await window.tutorApi.updateSettings({ locale: 'zh', sidebarCollapsed: false, theme: 'h09', uiScale: 1.0 });

            return {
              titlebarH,
              quadrants: cards().length,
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
