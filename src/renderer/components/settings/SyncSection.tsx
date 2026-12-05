import React from 'react'
import { useTutor } from '../../state/TutorContext'
import { InfoIcon } from '../common/Icons'
import { PreviewBadge, SettingRow } from './AppearanceSection'

type SyncMode = 'local' | 'webdav' | 's3' | 'selfhost'

const MODES: Array<{ id: SyncMode; zh: string; en: string; descZh: string; descEn: string }> = [
  { id: 'local', zh: '本地仅本机', en: 'Local only', descZh: '数据只保存在这台电脑上', descEn: 'Data stays on this computer' },
  { id: 'webdav', zh: 'WebDAV', en: 'WebDAV', descZh: '坚果云、群晖、NAS 等', descEn: 'Nutstore, Synology, NAS…' },
  { id: 's3', zh: 'S3 兼容', en: 'S3-compatible', descZh: 'AWS S3、MinIO、对象存储', descEn: 'AWS S3, MinIO, object storage' },
  { id: 'selfhost', zh: '自托管同步', en: 'Self-hosted sync', descZh: '自建同步服务', descEn: 'Your own sync server' }
]

/**
 * Cloud sync slot — intentionally NOT functional in Round 1.
 * Self-contained so Round 2 can replace the body without touching SettingsView.
 */
export function SyncSection(): React.ReactElement {
  const { t } = useTutor()
  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: '0.75rem',
    marginBottom: '0.25rem',
    color: 'var(--text-secondary)'
  }

  return (
    <>
      <SettingRow stacked>
        <div
          className="card-inner flex items-start gap-2.5"
          role="note"
          style={{ padding: '0.75rem 0.875rem', borderColor: 'var(--info)', background: 'var(--info-soft)' }}
        >
          <span style={{ color: 'var(--info)', marginTop: '0.0625rem' }} className="shrink-0">
            <InfoIcon size={16} />
          </span>
          <div style={{ fontSize: '0.75rem', lineHeight: 1.6, color: 'var(--text-primary)' }}>
            <div className="flex flex-wrap items-center gap-2 font-medium" style={{ marginBottom: '0.125rem' }}>
              {t('云同步尚未启用', 'Cloud sync is not enabled yet')}
              <PreviewBadge />
            </div>
            {t(
              '当前版本所有数据 100% 保存在本机 TutorDesk 目录，不会上传到任何服务器。云同步将在下一版本开放，下方表单仅为界面预览，暂不可用。',
              'In this release all data stays 100% on this computer in your TutorDesk folder and is never uploaded. Cloud sync arrives in the next release; the form below is a non-functional preview.'
            )}
          </div>
        </div>
      </SettingRow>

      <SettingRow stacked title={t('同步方式', 'Sync Mode')}>
        <div
          role="radiogroup"
          aria-label={t('同步方式', 'Sync Mode')}
          className="grid gap-2"
          style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(11rem, 1fr))' }}
        >
          {MODES.map((m) => {
            const selected = m.id === 'local'
            return (
              <label
                key={m.id}
                className="card-inner flex items-start gap-2.5"
                style={{
                  padding: '0.625rem 0.75rem',
                  cursor: selected ? 'default' : 'not-allowed',
                  opacity: selected ? 1 : 0.6,
                  borderColor: selected ? 'var(--accent)' : 'var(--border-subtle)',
                  background: selected ? 'var(--accent-soft)' : 'var(--bg-card-inner)'
                }}
              >
                <input
                  type="radio"
                  name="syncMode"
                  value={m.id}
                  checked={selected}
                  disabled={!selected}
                  readOnly
                  style={{ accentColor: 'var(--accent)', marginTop: '0.1875rem' }}
                />
                <span className="min-w-0">
                  <span className="block font-medium" style={{ fontSize: '0.8125rem' }}>
                    {t(m.zh, m.en)}
                  </span>
                  <span className="block" style={{ fontSize: '0.6875rem', color: 'var(--text-muted)' }}>
                    {t(m.descZh, m.descEn)}
                  </span>
                </span>
              </label>
            )
          })}
        </div>
      </SettingRow>

      <SettingRow stacked title={t('同步配置', 'Sync Configuration')}>
        <fieldset disabled aria-disabled="true" className="space-y-3" style={{ opacity: 0.55, border: 0, padding: 0, margin: 0 }}>
          <div>
            <label htmlFor="syncEndpoint" style={labelStyle}>
              {t('服务地址（Endpoint）', 'Endpoint')}
            </label>
            <input id="syncEndpoint" className="input-dark font-mono" style={{ fontSize: '0.75rem' }} placeholder="https://dav.example.com/remote.php/webdav" />
          </div>
          <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(12rem, 1fr))' }}>
            <div>
              <label htmlFor="syncBucket" style={labelStyle}>
                {t('存储桶 / 路径', 'Bucket / Path')}
              </label>
              <input id="syncBucket" className="input-dark font-mono" style={{ fontSize: '0.75rem' }} placeholder="tutordesk-backup/" />
            </div>
            <div>
              <label htmlFor="syncInterval" style={labelStyle}>
                {t('同步间隔', 'Sync Interval')}
              </label>
              <select id="syncInterval" className="input-dark" defaultValue="15">
                <option value="5">{t('每 5 分钟', 'Every 5 min')}</option>
                <option value="15">{t('每 15 分钟', 'Every 15 min')}</option>
                <option value="60">{t('每小时', 'Hourly')}</option>
                <option value="manual">{t('仅手动', 'Manual only')}</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end">
            <button type="button" className="btn-primary" disabled style={{ cursor: 'not-allowed' }}>
              {t('保存并启用', 'Save & Enable')}
            </button>
          </div>
        </fieldset>
      </SettingRow>
    </>
  )
}
