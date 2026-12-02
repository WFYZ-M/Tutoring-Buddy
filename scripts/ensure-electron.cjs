const cp = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')

delete process.env.ELECTRON_SKIP_BINARY_DOWNLOAD
process.env.ELECTRON_MIRROR =
  process.env.ELECTRON_MIRROR || 'https://npmmirror.com/mirrors/electron/'

const projectRoot = path.resolve(__dirname, '..')
const electronPkgPath = require.resolve('electron/package.json', { paths: [projectRoot] })
const electronDir = path.dirname(electronPkgPath)
const electronPkg = JSON.parse(fs.readFileSync(electronPkgPath, 'utf8'))
const distDir = path.join(electronDir, 'dist')
const pathTxt = path.join(electronDir, 'path.txt')
const platformBin = process.platform === 'win32' ? 'electron.exe' : 'electron'

async function main() {
  if (fs.existsSync(pathTxt) && fs.existsSync(path.join(distDir, platformBin))) {
    return
  }

  const keepAlive = setInterval(() => {}, 250)
  try {
    const { downloadArtifact } = require(
      require.resolve('@electron/get', { paths: [electronDir] })
    )
    const checksumsPath = path.join(electronDir, 'checksums.json')
    const zipPath = await downloadArtifact({
      version: electronPkg.version,
      artifactName: 'electron',
      checksums: fs.existsSync(checksumsPath) ? require(checksumsPath) : undefined,
      platform: process.platform,
      arch: process.arch
    })

    fs.rmSync(distDir, { recursive: true, force: true })
    fs.mkdirSync(distDir, { recursive: true })

    cp.execFileSync('tar', ['-xf', zipPath, '-C', distDir], { stdio: 'inherit' })

    const dtsSrc = path.join(distDir, 'electron.d.ts')
    if (fs.existsSync(dtsSrc)) {
      fs.renameSync(dtsSrc, path.join(electronDir, 'electron.d.ts'))
    }
    fs.writeFileSync(pathTxt, platformBin, 'utf8')
    console.log('[ensure-electron] Ready:', path.join(distDir, platformBin))
  } finally {
    clearInterval(keepAlive)
  }
}

main().catch((err) => {
  console.error('[ensure-electron] Failed:', err)
  process.exit(1)
})
