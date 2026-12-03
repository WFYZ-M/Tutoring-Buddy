const cp = require('node:child_process')
const path = require('node:path')

const projectRoot = path.resolve(__dirname, '..')
const electronBin = require(require.resolve('electron', { paths: [projectRoot] }))

const env = { ...process.env, TB_SMOKE_TEST: '1' }
delete env.ELECTRON_RUN_AS_NODE

const res = cp.spawnSync(electronBin, ['.'], {
  cwd: projectRoot,
  env,
  encoding: 'utf8',
  timeout: 45000
})

console.log(res.stdout)
if (res.stderr) console.error(res.stderr)
process.exit(res.status ?? 1)
