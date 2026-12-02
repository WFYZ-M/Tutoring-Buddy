import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, normalize, relative, resolve } from 'node:path'
import type { DataRootInfo } from '@shared/types'

export interface PathResolverOptions {
  isPackaged: boolean
  exePath?: string
  userDataPath?: string
  cwd?: string
}

function sanitizeSegment(input: string): string {
  return input
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 64) || 'unnamed'
}

export function getPointerFilePath(userDataPath?: string): string | null {
  if (!userDataPath) return null
  return join(userDataPath, 'tutordesk-location.json')
}

export function resolveDataRootPath(opts: PathResolverOptions): string {
  if (process.env.TUTORDESK_ROOT) {
    return resolve(process.env.TUTORDESK_ROOT)
  }

  const pointerFile = getPointerFilePath(opts.userDataPath)
  if (pointerFile && existsSync(pointerFile)) {
    try {
      const parsed = JSON.parse(readFileSync(pointerFile, 'utf8')) as { dataRootPath?: string }
      if (parsed.dataRootPath && typeof parsed.dataRootPath === 'string') {
        return resolve(parsed.dataRootPath)
      }
    } catch {
      // ignore corrupted pointer file and fall back to default
    }
  }

  if (opts.isPackaged) {
    const portableDir = process.env.PORTABLE_EXECUTABLE_DIR
    const baseDir = portableDir || (opts.exePath ? dirname(opts.exePath) : opts.cwd || process.cwd())
    const preferred = join(baseDir, 'TutorDesk')
    try {
      mkdirSync(join(preferred, 'data'), { recursive: true })
      return preferred
    } catch {
      if (opts.userDataPath) {
        return join(opts.userDataPath, 'TutorDesk')
      }
      return preferred
    }
  }

  return join(opts.cwd || process.cwd(), 'TutorDesk')
}

export function saveCustomDataRootPath(userDataPath: string, nextRootPath: string): void {
  mkdirSync(userDataPath, { recursive: true })
  const pointerFile = join(userDataPath, 'tutordesk-location.json')
  writeFileSync(pointerFile, JSON.stringify({ dataRootPath: resolve(nextRootPath) }, null, 2), 'utf8')
}

export function ensureTutorDeskDirs(dataRootPath: string): DataRootInfo {
  const root = resolve(dataRootPath)
  const dataDir = join(root, 'data')
  const filesRootPath = join(root, 'files')
  const publicDir = join(filesRootPath, '公共资料库')

  mkdirSync(dataDir, { recursive: true })
  mkdirSync(filesRootPath, { recursive: true })
  mkdirSync(publicDir, { recursive: true })

  return {
    dataRootPath: root,
    dbPath: join(dataDir, 'tutor.db'),
    filesRootPath
  }
}

export function getStudentFolderRelative(studentCode: string, studentName: string): string {
  return `files/${sanitizeSegment(studentCode)}_${sanitizeSegment(studentName)}`
}

export function ensureStudentDir(dataRootPath: string, studentCode: string, studentName: string): string {
  const rel = getStudentFolderRelative(studentCode, studentName)
  const abs = resolveInsideDataRoot(dataRootPath, rel)
  mkdirSync(abs, { recursive: true })
  return abs
}

export function toPortableRelativePath(dataRootPath: string, targetAbsPath: string): string {
  const rel = relative(resolve(dataRootPath), resolve(targetAbsPath))
  return rel.split('\\').join('/')
}

export function resolveInsideDataRoot(dataRootPath: string, relativePath: string): string {
  const root = resolve(dataRootPath)
  const target = resolve(root, normalize(relativePath))
  const rootLower = process.platform === 'win32' ? root.toLowerCase() : root
  const targetLower = process.platform === 'win32' ? target.toLowerCase() : target
  const sep = process.platform === 'win32' ? '\\' : '/'
  if (targetLower !== rootLower && !targetLower.startsWith(rootLower + sep)) {
    throw new Error(`非法相对路径访问: ${relativePath}`)
  }
  return target
}
