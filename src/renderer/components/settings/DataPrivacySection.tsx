import React from 'react'
import { useTutor } from '../../state/TutorContext'
import { ExternalLinkIcon, FolderIcon, ShieldIcon } from '../common/Icons'
import { SettingRow, SwitchControl } from './AppearanceSection'

export function DataPrivacySection(): React.ReactElement {
  const { t, settings, dataRoot, refreshAll, updateUiSettings, showToast } = useTutor()

  const openFolder = async (): Promise<void> => {
    try {
      const res = await window.tutorApi.openInExplorer()
      if (!res.ok) showToast(`${t('打开失败', 'Open failed')}: ${res.error ?? ''}`)
    } catch (e) {
      showToast(`${t('打开失败', 'Open failed')}: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  const chooseDir = async (): Promise<void> => {
    try {
      const res = await window.tutorApi.chooseDataRootDir()
      if (res.changed) {
        await refreshAll()
        showToast(t('本地数据目录已更新', 'Local data directory updated'))
      }
    } catch (e) {
      showToast(`${t('更改失败', 'Update failed')}: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  return (
    <>
      <SettingRow
        stacked
        title={t('本地数据目录（TutorDesk）', 'Local Data Directory (TutorDesk)')}
        desc={t(
          '学生档案、资料文件与数据库都保存在此目录，数据库仅记录相对路径。',
          'Student records, files and the database live here; the database stores relative paths only.'
        )}
      >
        <div className="card-inner space-y-1.5" style={{ padding: '0.625rem 0.75rem', fontSize: '0.75rem' }}>
          <div>
            <span style={{ color: 'var(--text-muted)' }}>{t('数据根目录：', 'Root Path: ')}</span>
            <span className="font-mono break-all">{dataRoot?.dataRootPath ?? '—'}</span>
          </div>
          <div>
            <span style={{ color: 'var(--text-muted)' }}>{t('数据库文件：', 'Database: ')}</span>
            <span className="font-mono break-all">{dataRoot?.dbPath ?? '—'}</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-ghost inline-flex items-center gap-1.5" onClick={() => void openFolder()}>
            <ExternalLinkIcon size={13} />
            {t('在资源管理器中打开', 'Open in Explorer')}
          </button>
          <button type="button" className="btn-ghost inline-flex items-center gap-1.5" onClick={() => void chooseDir()}>
            <FolderIcon size={13} />
            {t('切换数据目录', 'Change Data Folder')}
          </button>
        </div>
      </SettingRow>

      <SettingRow
        title={t('财务隐私遮罩', 'Financial Privacy')}
        desc={t(
          '开启后，记账与汇总中的金额显示为 ¥ ••••，方便在他人面前使用。',
          'When on, amounts in ledgers and summaries show as ¥ •••• so you can work in front of others.'
        )}
      >
        <SwitchControl
          checked={settings.hideMoney}
          label={t('财务隐私遮罩', 'Financial Privacy')}
          onChange={(v) => void updateUiSettings({ hideMoney: v })}
        />
      </SettingRow>

      <SettingRow
        title={t('快捷主题调色条', 'Quick Palette Bar')}
        desc={t('在界面顶部显示主题调色条，一键快速切换配色。', 'Show a theme palette bar for one-click theme switching.')}
      >
        <SwitchControl
          checked={settings.showPaletteBar}
          label={t('快捷主题调色条', 'Quick Palette Bar')}
          onChange={(v) => void updateUiSettings({ showPaletteBar: v })}
        />
      </SettingRow>

      <SettingRow>
        <p className="inline-flex items-start gap-1.5" style={{ fontSize: '0.75rem', lineHeight: 1.6, color: 'var(--text-secondary)' }}>
          <span className="shrink-0" style={{ color: 'var(--positive)', marginTop: '0.0625rem' }}>
            <ShieldIcon size={14} />
          </span>
          <span>
            {t(
              '本地优先：除你主动调用的 AI 接口外，应用不会向任何服务器上传你的数据。',
              'Local-first: apart from the AI endpoint you configure, the app never uploads your data to any server.'
            )}
          </span>
        </p>
      </SettingRow>
    </>
  )
}
