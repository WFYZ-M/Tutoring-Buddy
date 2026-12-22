import { contextBridge, ipcRenderer } from 'electron'
import type { TutorBuddyApi } from '@shared/types'

const tutorApi: TutorBuddyApi = {
  getAppVersion: () => ipcRenderer.invoke('tb:getAppVersion'),
  checkForUpdates: (options) => ipcRenderer.invoke('tb:checkForUpdates', options),
  openExternalUrl: (url) => ipcRenderer.invoke('tb:openExternalUrl', url),
  getBootstrap: () => ipcRenderer.invoke('tb:getBootstrap'),
  updateSettings: (patch) => ipcRenderer.invoke('tb:updateSettings', patch),
  exportLocalBackup: () => ipcRenderer.invoke('tb:exportLocalBackup'),
  importLocalBackup: () => ipcRenderer.invoke('tb:importLocalBackup'),
  saveSyncConfig: (input) => ipcRenderer.invoke('tb:saveSyncConfig', input),
  getSyncCredentialsStatus: () => ipcRenderer.invoke('tb:getSyncCredentialsStatus'),
  testSyncConnection: (input) => ipcRenderer.invoke('tb:testSyncConnection', input),
  runSyncNow: () => ipcRenderer.invoke('tb:runSyncNow'),
  getDataRootInfo: () => ipcRenderer.invoke('tb:getDataRootInfo'),
  chooseDataRootDir: () => ipcRenderer.invoke('tb:chooseDataRootDir'),
  openInExplorer: (relativePath) => ipcRenderer.invoke('tb:openInExplorer', relativePath),

  listStudents: () => ipcRenderer.invoke('tb:listStudents'),
  getStudentDetail: (studentId) => ipcRenderer.invoke('tb:getStudentDetail', studentId),
  createStudent: (input) => ipcRenderer.invoke('tb:createStudent', input),
  updateStudent: (studentId, patch) => ipcRenderer.invoke('tb:updateStudent', studentId, patch),
  deleteStudent: (studentId) => ipcRenderer.invoke('tb:deleteStudent', studentId),

  listAllLessons: () => ipcRenderer.invoke('tb:listAllLessons'),
  createLesson: (input) => ipcRenderer.invoke('tb:createLesson', input),
  updateLesson: (lessonId, patch) => ipcRenderer.invoke('tb:updateLesson', lessonId, patch),
  deleteLesson: (lessonId) => ipcRenderer.invoke('tb:deleteLesson', lessonId),

  createAssessment: (input) => ipcRenderer.invoke('tb:createAssessment', input),
  deleteAssessment: (assessmentId) => ipcRenderer.invoke('tb:deleteAssessment', assessmentId),

  listAllMaterials: (categoryFilter) => ipcRenderer.invoke('tb:listAllMaterials', categoryFilter),
  pickAndArchiveStudentFiles: (input) => ipcRenderer.invoke('tb:pickAndArchiveStudentFiles', input),
  archiveUploadedStudentFiles: (input) => ipcRenderer.invoke('tb:archiveUploadedStudentFiles', input),
  updateMaterial: (materialId, patch) => ipcRenderer.invoke('tb:updateMaterial', materialId, patch),
  deleteMaterial: (materialId, removeDiskFile) =>
    ipcRenderer.invoke('tb:deleteMaterial', materialId, removeDiskFile),
  openRelativeFile: (relativePath) => ipcRenderer.invoke('tb:openRelativeFile', relativePath),

  saveWeaknessReport: (input) => ipcRenderer.invoke('tb:saveWeaknessReport', input),

  listAllLedgerEntries: () => ipcRenderer.invoke('tb:listAllLedgerEntries'),
  createLedgerEntry: (input) => ipcRenderer.invoke('tb:createLedgerEntry', input),
  deleteLedgerEntry: (entryId) => ipcRenderer.invoke('tb:deleteLedgerEntry', entryId),

  getResume: () => ipcRenderer.invoke('tb:getResume'),
  saveResume: (input) => ipcRenderer.invoke('tb:saveResume', input),

  listApiProfiles: () => ipcRenderer.invoke('tb:listApiProfiles'),
  saveApiProfile: (input) => ipcRenderer.invoke('tb:saveApiProfile', input),
  setActiveApiProfile: (profileId) => ipcRenderer.invoke('tb:setActiveApiProfile', profileId),
  deleteApiProfile: (profileId) => ipcRenderer.invoke('tb:deleteApiProfile', profileId),
  testApiConnection: (input) => ipcRenderer.invoke('tb:testApiConnection', input),

  generateAiPersona: (studentId) => ipcRenderer.invoke('tb:generateAiPersona', studentId),
  generateAiWeaknessReport: (studentId) => ipcRenderer.invoke('tb:generateAiWeaknessReport', studentId),
  chatWithBuddy: (input) => ipcRenderer.invoke('tb:chatWithBuddy', input),

  listPublicFiles: () => ipcRenderer.invoke('tb:listPublicFiles'),
  pickAndAddPublicFiles: (category) => ipcRenderer.invoke('tb:pickAndAddPublicFiles', category),
  renamePublicFile: (relativePath, newName) =>
    ipcRenderer.invoke('tb:renamePublicFile', relativePath, newName),
  deletePublicFile: (relativePath) => ipcRenderer.invoke('tb:deletePublicFile', relativePath),
  listPrepNotes: () => ipcRenderer.invoke('tb:listPrepNotes'),
  savePrepNote: (input) => ipcRenderer.invoke('tb:savePrepNote', input),
  deletePrepNote: (id) => ipcRenderer.invoke('tb:deletePrepNote', id),

  listQuickNotes: (studentId) => ipcRenderer.invoke('tb:listQuickNotes', studentId),
  createQuickNote: (input) => ipcRenderer.invoke('tb:createQuickNote', input),
  deleteQuickNote: (noteId) => ipcRenderer.invoke('tb:deleteQuickNote', noteId)
}

contextBridge.exposeInMainWorld('tutorApi', tutorApi)
