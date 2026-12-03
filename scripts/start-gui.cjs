const cp = require('node:child_process')
const path = require('node:path')

const projectRoot = path.resolve(__dirname, '..')
const env = { ...process.env }
delete env.ELECTRON_RUN_AS_NODE
delete env.TB_SMOKE_TEST

const cliJs = path.join(projectRoot, 'node_modules', 'electron-vite', 'bin', 'electron-vite.js')
const child = cp.spawn(process.execPath, [cliJs, 'dev'], {
  cwd: projectRoot,
  env,
  stdio: 'inherit'
})

child.on('exit', (code) => {
  process.exit(code ?? 0)
})
