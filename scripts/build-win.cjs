const cp = require('node:child_process')
const path = require('node:path')

const projectRoot = path.resolve(__dirname, '..')
const env = {
  ...process.env,
  ELECTRON_MIRROR: process.env.ELECTRON_MIRROR || 'https://npmmirror.com/mirrors/electron/',
  ELECTRON_BUILDER_BINARIES_MIRROR:
    process.env.ELECTRON_BUILDER_BINARIES_MIRROR || 'https://npmmirror.com/mirrors/electron-builder-binaries/',
  CSC_IDENTITY_AUTO_DISCOVERY: 'false'
}
delete env.ELECTRON_RUN_AS_NODE
delete env.TB_SMOKE_TEST

const electronDist = path.join(path.dirname(require.resolve('electron/package.json', { paths: [projectRoot] })), 'dist')
const viteCli = path.join(projectRoot, 'node_modules', 'electron-vite', 'bin', 'electron-vite.js')
const builderCli = path.join(projectRoot, 'node_modules', 'electron-builder', 'cli.js')

console.log('[build-win] 1/2 Building production bundle...')
const r1 = cp.spawnSync(process.execPath, [viteCli, 'build'], { cwd: projectRoot, env, stdio: 'inherit' })
if (r1.status !== 0) process.exit(r1.status ?? 1)

console.log('[build-win] 2/2 Packaging Windows standalone Tutoring Buddy.exe...')
const r2 = cp.spawnSync(
  process.execPath,
  [builderCli, '--win', `-c.electronDist=${electronDist}`],
  { cwd: projectRoot, env, stdio: 'inherit' }
)
process.exit(r2.status ?? 1)
