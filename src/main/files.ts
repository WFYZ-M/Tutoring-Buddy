import { copyFileSync, existsSync, mkdirSync, readdirSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { basename, dirname, extname, join } from 'node:path'
import type { PublicLibraryFile, Student, UploadedFilePayload } from '@shared/types'
import { ensureStudentDir, resolveInsideDataRoot, toPortableRelativePath } from './paths'

function sanitizeFileName(fileName: string): string {
  const base = basename(fileName).replace(/[<>:"/\\|?*\x00-\x1F]/g, '_').trim()
  return base || `file_${Date.now()}`
}

function allocateUniqueDestPath(dirPath: string, rawFileName: string): { destPath: string; finalName: string } {
  mkdirSync(dirPath, { recursive: true })
  const cleanName = sanitizeFileName(rawFileName)
  const ext = extname(cleanName)
  const stem = cleanName.slice(0, cleanName.length - ext.length) || 'file'

  let candidate = cleanName
  let counter = 1
  while (existsSync(join(dirPath, candidate))) {
    candidate = `${stem}_${counter}${ext}`
    counter += 1
  }
  return { destPath: join(dirPath, candidate), finalName: candidate }
}

export function copyFilesToStudentFolder(
  dataRootPath: string,
  student: Pick<Student, 'student_code' | 'name'>,
  sourcePaths: string[]
): Array<{ title: string; relativePath: string }> {
  const studentDir = ensureStudentDir(dataRootPath, student.student_code, student.name)
  const results: Array<{ title: string; relativePath: string }> = []

  for (const src of sourcePaths) {
    if (!existsSync(src)) continue
    const { destPath, finalName } = allocateUniqueDestPath(studentDir, basename(src))
    copyFileSync(src, destPath)
    results.push({
      title: finalName,
      relativePath: toPortableRelativePath(dataRootPath, destPath)
    })
  }
  return results
}

export function writeUploadedFilesToStudentFolder(
  dataRootPath: string,
  student: Pick<Student, 'student_code' | 'name'>,
  files: UploadedFilePayload[]
): Array<{ title: string; relativePath: string }> {
  const studentDir = ensureStudentDir(dataRootPath, student.student_code, student.name)
  const results: Array<{ title: string; relativePath: string }> = []

  for (const file of files) {
    const { destPath, finalName } = allocateUniqueDestPath(studentDir, file.name)
    const cleanBase64 = file.base64.includes(',') ? file.base64.split(',')[1] : file.base64
    writeFileSync(destPath, Buffer.from(cleanBase64, 'base64'))
    results.push({
      title: finalName,
      relativePath: toPortableRelativePath(dataRootPath, destPath)
    })
  }
  return results
}

export function removeRelativeFileIfExists(dataRootPath: string, relativePath: string): void {
  try {
    const abs = resolveInsideDataRoot(dataRootPath, relativePath)
    if (existsSync(abs) && statSync(abs).isFile()) {
      unlinkSync(abs)
    }
  } catch {
    // ignore missing or locked file removal failure
  }
}

export function listPublicLibraryFiles(dataRootPath: string): PublicLibraryFile[] {
  const publicRoot = resolveInsideDataRoot(dataRootPath, 'files/公共资料库')
  mkdirSync(publicRoot, { recursive: true })
  const items: PublicLibraryFile[] = []

  const walk = (dir: string, categoryLabel: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name)
      if (entry.isDirectory()) {
        walk(full, entry.name)
      } else if (entry.isFile()) {
        const st = statSync(full)
        items.push({
          name: entry.name,
          relative_path: toPortableRelativePath(dataRootPath, full),
          category: categoryLabel,
          sizeBytes: st.size,
          updatedAt: st.mtime.toISOString().slice(0, 16).replace('T', ' ')
        })
      }
    }
  }

  walk(publicRoot, '通用资料')
  return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

export function copyFilesToPublicLibrary(
  dataRootPath: string,
  sourcePaths: string[],
  category = '通用资料'
): PublicLibraryFile[] {
  const safeCat = sanitizeFileName(category)
  const targetDir =
    safeCat === '通用资料'
      ? resolveInsideDataRoot(dataRootPath, 'files/公共资料库')
      : resolveInsideDataRoot(dataRootPath, `files/公共资料库/${safeCat}`)
  mkdirSync(targetDir, { recursive: true })

  for (const src of sourcePaths) {
    if (!existsSync(src)) continue
    const { destPath } = allocateUniqueDestPath(targetDir, basename(src))
    copyFileSync(src, destPath)
  }

  return listPublicLibraryFiles(dataRootPath)
}

export function renamePublicLibraryFile(
  dataRootPath: string,
  relativePath: string,
  newName: string
): PublicLibraryFile[] {
  const abs = resolveInsideDataRoot(dataRootPath, relativePath)
  if (!existsSync(abs) || !statSync(abs).isFile()) {
    throw new Error(`文件不存在：${relativePath}`)
  }
  const cleanName = sanitizeFileName(newName)
  const targetDir = dirname(abs)
  const dest = join(targetDir, cleanName)
  if (dest.toLowerCase() !== abs.toLowerCase()) {
    if (existsSync(dest)) {
      throw new Error(`目标文件名已存在：${cleanName}`)
    }
    renameSync(abs, dest)
  }
  return listPublicLibraryFiles(dataRootPath)
}

export function deletePublicLibraryFile(dataRootPath: string, relativePath: string): PublicLibraryFile[] {
  removeRelativeFileIfExists(dataRootPath, relativePath)
  return listPublicLibraryFiles(dataRootPath)
}
