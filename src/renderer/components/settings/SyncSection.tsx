import React, { useEffect, useState } from 'react'
import type { SaveSyncCredentialsInput, SyncMode, SyncRunResult, SyncTestResult } from '@shared/types'
import { useTutor } from '../../state/TutorContext'
import { AlertIcon, CheckIcon, CloudIcon, InfoIcon, KeyIcon, RefreshIcon, ShieldIcon } from '../common/Icons'
import { SettingRow } from './AppearanceSection'

const MODES: Array<{ id: SyncMode; zh: string; en: string; descZh: string; descEn: string }> = [
  { id: 'none', zh: '仅本机', en: 'This device only', descZh: '数据只保存在这台电脑上，不上传云端', descEn: 'Data stays on this computer and is never uploaded' },
  { id: 'webdav', zh: '坚果云 / WebDAV', en: 'Nutstore / WebDAV', descZh: '坚果云、群晖、NAS 等标准 WebDAV 服务', descEn: 'Nutstore, Synology, NAS and other WebDAV services' },
  { id: 'supabase', zh: 'Supabase 云同步', en: 'Supabase cloud sync', descZh: '使用 Supabase 数据表与私有存储桶', descEn: 'Supabase tables plus a private storage bucket' }
]

const NUTSTORE_URL = 'https://dav.jianguoyun.com/dav/'
const SCHEMA_HINT = 'supabase/schema.sql'

function formatTime(value: string | null, locale: string): string {
  if (!value) return '—'
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value
  return parsed.toLocaleString(locale === 'en' ? 'en-US' : 'zh-CN')
}

export function SyncSection(): React.ReactElement {
  const { t, settings, locale, refreshAll, showToast } = useTutor()
  const [webdav, setWebdav] = useState({
    url: settings.webdavConfig.url,
    username: settings.webdavConfig.username,
    password: '',
    remotePath: settings.webdavConfig.remotePath || '/TutorDeskSync'
  })
  const [supabase, setSupabase] = useState({
    url: settings.supabaseConfig.url,
    anonKey: '',
    bucketName: settings.supabaseConfig.bucketName || 'tutor-files'
  })
  const [hasWebdavPassword, setHasWebdavPassword] = useState(false)
  const [hasSupabaseKey, setHasSupabaseKey] = useState(false)
  const [busy, setBusy] = useState<'save' | 'test' | 'sync' | null>(null)
  const [testResult, setTestResult] = useState<SyncTestResult | null>(null)
  const [runResult, setRunResult] = useState<SyncRunResult | null>(null)

  const mode = settings.syncMode

  useEffect(() => {
    setWebdav((current) => ({
      ...current,
      url: settings.webdavConfig.url,
      username: settings.webdavConfig.username,
      remotePath: settings.webdavConfig.remotePath || '/TutorDeskSync'
    }))
    setSupabase((current) => ({
      ...current,
      url: settings.supabaseConfig.url,
      bucketName: settings.supabaseConfig.bucketName || 'tutor-files'
    }))
  }, [settings.webdavConfig.url, settings.webdavConfig.username, settings.webdavConfig.remotePath, settings.supabaseConfig.url, settings.supabaseConfig.bucketName])

  const refreshCredentialStatus = async (): Promise<void> => {
    try {
      const status = await window.tutorApi.getSyncCredentialsStatus()
      setHasWebdavPassword(status.hasWebdavPassword)
      setHasSupabaseKey(status.hasSupabaseKey)
    } catch {
      // Credential hints are cosmetic; never block the form.
    }
  }

  useEffect(() => {
    void refreshCredentialStatus()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const buildInput = (): SaveSyncCredentialsInput => ({
    syncMode: mode,
    webdav: {
      url: webdav.url.trim(),
      username: webdav.username.trim(),
      password: webdav.password || undefined,
      remotePath: webdav.remotePath.trim() || '/TutorDeskSync'
    },
    supabase: {
      url: supabase.url.trim(),
      anonKey: supabase.anonKey || undefined,
      bucketName: supabase.bucketName.trim() || 'tutor-files'
    }
  })

  const switchMode = async (next: SyncMode): Promise<void> => {
    if (next === mode) return
    if (mode !== 'none') {
      const confirmed = window.confirm(
        t(
          `切换同步方式将停止当前的 ${mode === 'webdav' ? 'WebDAV' : 'Supabase'} 自动同步，并清除旧定时任务。确定继续吗？`,
          `Switching sync mode stops the current ${mode === 'webdav' ? 'WebDAV' : 'Supabase'} auto-sync and clears its timer. Continue?`
        )
      )
      if (!confirmed) return
    }
    setBusy('save')
    try {
      const updated = await window.tutorApi.saveSyncConfig({ syncMode: next })
      if (updated.syncMode !== next) throw new Error(t('同步方式保存失败', 'Failed to save sync mode'))
      await refreshAll()
      showToast(
        next === 'none'
          ? t('已切换为仅本机模式', 'Switched to this-device-only mode')
          : t('同步方式已更新', 'Sync mode updated')
      )
    } catch (error) {
      showToast(`${t('切换失败', 'Switch failed')}: ${error instanceof Error ? error.message : String(error)}`)
    } finally {
      setBusy(null)
    }
  }

  const saveConfig = async (): Promise<void> => {
    if (mode === 'webdav' && (!webdav.url.trim() || !webdav.username.trim())) {
      showToast(t('请填写 WebDAV 服务器地址与用户名', 'Please fill in the WebDAV URL and username'))
      return
    }
    if (mode === 'supabase' && !supabase.url.trim()) {
      showToast(t('请填写 Supabase Project URL', 'Please fill in the Supabase Project URL'))
      return
    }
    setBusy('save')
    try {
      await window.tutorApi.saveSyncConfig(buildInput())
      setWebdav((current) => ({ ...current, password: '' }))
      setSupabase((current) => ({ ...current, anonKey: '' }))
      await refreshAll()
      await refreshCredentialStatus()
      showToast(t('同步配置已保存（凭据已加密存储）', 'Sync configuration saved (credentials encrypted)'))
    } catch (error) {
      showToast(`${t('保存失败', 'Save failed')}: ${error instanceof Error ? error.message : String(error)}`)
    } finally {
      setBusy(null)
    }
  }

  const testConnection = async (): Promise<void> => {
    setBusy('test')
    setTestResult(null)
    try {
      const result = await window.tutorApi.testSyncConnection(buildInput())
      setTestResult(result)
    } catch (error) {
      setTestResult({ ok: false, message: error instanceof Error ? error.message : String(error) })
    } finally {
      setBusy(null)
    }
  }

  const runSync = async (): Promise<void> => {
    setBusy('sync')
    setRunResult(null)
    try {
      const result = await window.tutorApi.runSyncNow()
      setRunResult(result)
      await refreshAll()
      showToast(result.message)
    } catch (error) {
      setRunResult({
        ok: false,
        mode,
        syncedAt: new Date().toISOString(),
        inserted: 0,
        updated: 0,
        conflicts: 0,
        filesUploaded: 0,
        filesDownloaded: 0,
        message: error instanceof Error ? error.message : String(error)
      })
    } finally {
      setBusy(null)
    }
  }

  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: '0.75rem',
    marginBottom: '0.25rem',
    color: 'var(--text-secondary)'
  }
  const hintStyle: React.CSSProperties = {
    fontSize: '0.6875rem',
    lineHeight: 1.5,
    marginTop: '0.25rem',
    color: 'var(--text-muted)'
  }

  return (
    <>
      <SettingRow stacked title={t('同步方式', 'Sync Mode')} desc={t('同一时间仅启用一种同步方式。', 'Only one sync mode runs at a time.')}>
        <div
          role="radiogroup"
          aria-label={t('同步方式', 'Sync Mode')}
          className="grid gap-2"
          style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(11rem, 1fr))' }}
        >
          {MODES.map((item) => {
            const selected = item.id === mode
            return (
              <label
                key={item.id}
                className="card-inner flex items-start gap-2.5"
                style={{
                  padding: '0.625rem 0.75rem',
                  cursor: busy ? 'progress' : 'pointer',
                  borderColor: selected ? 'var(--accent)' : 'var(--border-subtle)',
                  background: selected ? 'var(--accent-soft)' : 'var(--bg-card-inner)'
                }}
              >
                <input
                  type="radio"
                  name="syncMode"
                  value={item.id}
                  checked={selected}
                  disabled={busy !== null}
                  onChange={() => void switchMode(item.id)}
                  style={{ accentColor: 'var(--accent)', marginTop: '0.1875rem' }}
                />
                <span className="min-w-0">
                  <span className="block font-medium" style={{ fontSize: '0.8125rem' }}>
                    {t(item.zh, item.en)}
                  </span>
                  <span className="block" style={{ fontSize: '0.6875rem', color: 'var(--text-muted)' }}>
                    {t(item.descZh, item.descEn)}
                  </span>
                </span>
              </label>
            )
          })}
        </div>
      </SettingRow>

      {mode === 'webdav' && (
        <SettingRow stacked title={t('WebDAV 配置', 'WebDAV Configuration')}>
          <div>
            <label htmlFor="webdavUrl" style={labelStyle}>
              {t('服务器地址', 'Server URL')}
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                id="webdavUrl"
                className="input-dark font-mono"
                style={{ fontSize: '0.75rem', flex: '1 1 14rem' }}
                placeholder={NUTSTORE_URL}
                value={webdav.url}
                onChange={(event) => setWebdav((current) => ({ ...current, url: event.target.value }))}
              />
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setWebdav((current) => ({ ...current, url: NUTSTORE_URL }))}
              >
                {t('填入坚果云地址', 'Use Nutstore URL')}
              </button>
            </div>
          </div>
          <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(12rem, 1fr))' }}>
            <div>
              <label htmlFor="webdavUser" style={labelStyle}>
                {t('用户名', 'Username')}
              </label>
              <input
                id="webdavUser"
                className="input-dark"
                style={{ fontSize: '0.75rem' }}
                autoComplete="username"
                value={webdav.username}
                onChange={(event) => setWebdav((current) => ({ ...current, username: event.target.value }))}
              />
            </div>
            <div>
              <label htmlFor="webdavPassword" style={labelStyle}>
                {t('密码 / 应用专用密码', 'Password / App password')}
              </label>
              <input
                id="webdavPassword"
                type="password"
                className="input-dark"
                style={{ fontSize: '0.75rem' }}
                autoComplete="new-password"
                placeholder={hasWebdavPassword ? t('已加密保存，留空则不覆盖', 'Saved and encrypted — leave blank to keep') : ''}
                value={webdav.password}
                onChange={(event) => setWebdav((current) => ({ ...current, password: event.target.value }))}
              />
              {hasWebdavPassword && (
                <div className="inline-flex items-center gap-1" style={hintStyle}>
                  <KeyIcon size={12} />
                  {t('密码已使用系统安全存储加密保存', 'Password is stored with the system secure storage')}
                </div>
              )}
            </div>
          </div>
          <div>
            <label htmlFor="webdavPath" style={labelStyle}>
              {t('远程目录', 'Remote folder')}
            </label>
            <input
              id="webdavPath"
              className="input-dark font-mono"
              style={{ fontSize: '0.75rem' }}
              placeholder="/TutorDeskSync"
              value={webdav.remotePath}
              onChange={(event) => setWebdav((current) => ({ ...current, remotePath: event.target.value }))}
            />
            <div style={hintStyle}>
              {t('首次同步会自动逐级创建该目录与 files/ 子目录。', 'The folder and its files/ subfolder are created automatically on first sync.')}
            </div>
          </div>
        </SettingRow>
      )}

      {mode === 'supabase' && (
        <SettingRow stacked title={t('Supabase 配置', 'Supabase Configuration')}>
          <div>
            <label htmlFor="supabaseUrl" style={labelStyle}>
              {t('Project URL', 'Project URL')}
            </label>
            <input
              id="supabaseUrl"
              className="input-dark font-mono"
              style={{ fontSize: '0.75rem' }}
              placeholder="https://<project>.supabase.co"
              value={supabase.url}
              onChange={(event) => setSupabase((current) => ({ ...current, url: event.target.value }))}
            />
          </div>
          <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(12rem, 1fr))' }}>
            <div>
              <label htmlFor="supabaseKey" style={labelStyle}>
                {t('Anon / Access Key', 'Anon / Access key')}
              </label>
              <input
                id="supabaseKey"
                type="password"
                className="input-dark font-mono"
                style={{ fontSize: '0.75rem' }}
                autoComplete="new-password"
                placeholder={hasSupabaseKey ? t('已加密保存，留空则不覆盖', 'Saved and encrypted — leave blank to keep') : ''}
                value={supabase.anonKey}
                onChange={(event) => setSupabase((current) => ({ ...current, anonKey: event.target.value }))}
              />
            </div>
            <div>
              <label htmlFor="supabaseBucket" style={labelStyle}>
                {t('私有存储桶名称', 'Private bucket name')}
              </label>
              <input
                id="supabaseBucket"
                className="input-dark font-mono"
                style={{ fontSize: '0.75rem' }}
                placeholder="tutor-files"
                value={supabase.bucketName}
                onChange={(event) => setSupabase((current) => ({ ...current, bucketName: event.target.value }))}
              />
            </div>
          </div>
          <div
            className="card-inner flex items-start gap-2"
            role="note"
            style={{ padding: '0.625rem 0.75rem', fontSize: '0.75rem', lineHeight: 1.6 }}
          >
            <span className="shrink-0" style={{ color: 'var(--info)', marginTop: '0.0625rem' }}>
              <InfoIcon size={14} />
            </span>
            <span>
              {t('首次使用前，请先在 Supabase SQL Editor 中执行仓库内的 ', 'Before first use, run the bundled ')}
              <span className="font-mono">{SCHEMA_HINT}</span>
              {t('（建表、RLS 策略与 tutor-files 私有存储桶）。', ' in the Supabase SQL Editor (tables, RLS policies and the private tutor-files bucket).')}
            </span>
          </div>
        </SettingRow>
      )}

      <SettingRow stacked title={t('同步操作', 'Sync Actions')}>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="btn-primary inline-flex items-center gap-1.5"
            disabled={busy !== null}
            onClick={() => void saveConfig()}
          >
            <CheckIcon size={13} />
            {t('保存配置', 'Save configuration')}
          </button>
          <button
            type="button"
            className="btn-ghost inline-flex items-center gap-1.5"
            disabled={busy !== null || mode === 'none'}
            onClick={() => void testConnection()}
          >
            <CloudIcon size={13} />
            {busy === 'test' ? t('测试中…', 'Testing…') : t('测试连接', 'Test connection')}
          </button>
          <button
            type="button"
            className="btn-ghost inline-flex items-center gap-1.5"
            disabled={busy !== null || mode === 'none'}
            onClick={() => void runSync()}
          >
            <RefreshIcon size={13} />
            {busy === 'sync' ? t('同步中…', 'Syncing…') : t('立即同步', 'Sync now')}
          </button>
        </div>

        {testResult && (
          <div
            className="card-inner flex items-start gap-2"
            role="status"
            style={{
              padding: '0.625rem 0.75rem',
              fontSize: '0.75rem',
              lineHeight: 1.6,
              borderColor: testResult.ok ? 'var(--positive)' : 'var(--alert)',
              background: testResult.ok ? 'var(--positive-soft)' : 'var(--alert-soft)'
            }}
          >
            <span className="shrink-0" style={{ color: testResult.ok ? 'var(--positive)' : 'var(--alert)', marginTop: '0.0625rem' }}>
              {testResult.ok ? <CheckIcon size={14} /> : <AlertIcon size={14} />}
            </span>
            <span>
              {testResult.message}
              {typeof testResult.latencyMs === 'number' ? ` · ${testResult.latencyMs} ms` : ''}
            </span>
          </div>
        )}

        <div className="card-inner space-y-1.5" style={{ padding: '0.625rem 0.75rem', fontSize: '0.75rem' }}>
          <div className="flex flex-wrap items-center gap-2">
            <span style={{ color: 'var(--text-muted)' }}>{t('上次同步：', 'Last sync: ')}</span>
            <span className="font-mono">{formatTime(runResult?.syncedAt ?? settings.lastSyncAt, locale)}</span>
            <span className={`pill ${runResult ? (runResult.ok ? 'pill-positive' : 'pill-alert') : settings.lastSyncStatus?.startsWith('同步成功') ? 'pill-positive' : settings.lastSyncStatus ? 'pill-alert' : 'pill-neutral'}`}>
              {runResult ? (runResult.ok ? t('成功', 'OK') : t('失败', 'Failed')) : settings.lastSyncStatus ? t('已记录', 'Recorded') : t('尚未同步', 'Never')}
            </span>
          </div>
          <div className="break-words" style={{ color: 'var(--text-secondary)' }}>
            {runResult?.message ?? settings.lastSyncStatus ?? t('尚未执行过同步。', 'No sync has run yet.')}
          </div>
          {runResult && (
            <div className="flex flex-wrap gap-x-3 gap-y-1" style={{ color: 'var(--text-muted)' }}>
              <span>{t('新增', 'Inserted')} {runResult.inserted}</span>
              <span>{t('更新', 'Updated')} {runResult.updated}</span>
              <span>{t('冲突', 'Conflicts')} {runResult.conflicts}</span>
              <span>{t('附件上传', 'Files up')} {runResult.filesUploaded}</span>
              <span>{t('附件下载', 'Files down')} {runResult.filesDownloaded}</span>
            </div>
          )}
          {runResult && !runResult.ok && (
            <button type="button" className="btn-ghost inline-flex items-center gap-1.5" disabled={busy !== null} onClick={() => void runSync()}>
              <RefreshIcon size={13} />
              {t('重试同步', 'Retry sync')}
            </button>
          )}
        </div>

        <p className="inline-flex items-start gap-1.5" style={{ fontSize: '0.75rem', lineHeight: 1.6, color: 'var(--text-secondary)' }}>
          <span className="shrink-0" style={{ color: 'var(--positive)', marginTop: '0.0625rem' }}>
            <ShieldIcon size={14} />
          </span>
          <span>
            {t(
              '上传快照会自动剔除 API 密钥与同步凭据；密码仅在本机解密使用。',
              'Uploaded snapshots exclude API keys and sync credentials; secrets are decrypted only on this machine.'
            )}
          </span>
        </p>
      </SettingRow>
    </>
  )
}
