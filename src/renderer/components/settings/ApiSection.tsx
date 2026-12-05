import React, { useEffect, useState } from 'react'
import type { ApiProfile } from '@shared/types'
import { useTutor } from '../../state/TutorContext'
import { AlertIcon, CheckIcon, EyeIcon, EyeOffIcon, PlusIcon, ShieldIcon, TrashIcon, ZapIcon } from '../common/Icons'
import { SettingRow } from './AppearanceSection'

const PRESETS: Array<{ label: string; name: string; base_url: string; model_name: string }> = [
  { label: 'DeepSeek', name: 'DeepSeek', base_url: 'https://api.deepseek.com/v1', model_name: 'deepseek-chat' },
  {
    label: 'Google Gemini (OpenAI Compatible)',
    name: 'Google Gemini',
    base_url: 'https://generativelanguage.googleapis.com/v1beta/openai',
    model_name: 'gemini-2.5-flash'
  },
  {
    label: 'Qwen (DashScope)',
    name: 'Qwen',
    base_url: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    model_name: 'qwen-plus'
  },
  { label: 'Moonshot Kimi', name: 'Moonshot Kimi', base_url: 'https://api.moonshot.cn/v1', model_name: 'moonshot-v1-8k' },
  { label: 'OpenAI / Custom Endpoint', name: 'OpenAI', base_url: 'https://api.openai.com/v1', model_name: 'gpt-4o-mini' }
]

interface Draft {
  id?: number
  name: string
  base_url: string
  model_name: string
  api_key: string
}

const EMPTY_DRAFT: Draft = { name: '', base_url: '', model_name: '', api_key: '' }

function toDraft(p: ApiProfile): Draft {
  return { id: p.id, name: p.name, base_url: p.base_url, model_name: p.model_name, api_key: p.api_key }
}

const errMsg = (e: unknown): string => (e instanceof Error ? e.message : String(e))

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '0.75rem',
  marginBottom: '0.25rem',
  color: 'var(--text-secondary)'
}

/**
 * OpenAI-compatible API profile management.
 * Rendered as a settings section (rows are divided by the parent container) and reused by ApiSettingsView.
 */
export function ApiSection(): React.ReactElement {
  const { t, apiProfiles, activeApiProfile, refreshApiProfiles, showToast } = useTutor()
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT)
  const [showKey, setShowKey] = useState(false)
  const [testing, setTesting] = useState(false)
  const [saving, setSaving] = useState(false)
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null)
  const [initialized, setInitialized] = useState(false)

  useEffect(() => {
    if (!initialized && activeApiProfile) {
      setDraft(toDraft(activeApiProfile))
      setInitialized(true)
    }
  }, [activeApiProfile, initialized])

  const patch = (p: Partial<Draft>): void => {
    setDraft((d) => ({ ...d, ...p }))
    setError(null)
  }

  const activate = async (p: ApiProfile): Promise<void> => {
    try {
      await window.tutorApi.setActiveApiProfile(p.id)
      await refreshApiProfiles()
      setDraft(toDraft(p))
      setTestResult(null)
      setError(null)
    } catch (e) {
      setError(`${t('切换失败', 'Switch failed')}: ${errMsg(e)}`)
    }
  }

  const remove = async (p: ApiProfile): Promise<void> => {
    try {
      await window.tutorApi.deleteApiProfile(p.id)
      await refreshApiProfiles()
      if (draft.id === p.id) setDraft(EMPTY_DRAFT)
      setConfirmDeleteId(null)
      setError(null)
      showToast(t('已删除配置', 'Profile deleted'))
    } catch (e) {
      setError(`${t('删除失败', 'Delete failed')}: ${errMsg(e)}`)
    }
  }

  const test = async (): Promise<void> => {
    if (!draft.base_url.trim() || !draft.model_name.trim()) {
      setError(t('请先填写 Base URL 与模型名称', 'Fill in Base URL and Model first'))
      return
    }
    setTesting(true)
    setTestResult(null)
    setError(null)
    try {
      const res = await window.tutorApi.testApiConnection({
        base_url: draft.base_url.trim(),
        model_name: draft.model_name.trim(),
        api_key: draft.api_key.trim()
      })
      setTestResult({
        ok: res.ok,
        message: res.ok
          ? `${t('连接成功', 'Connected')}${res.latencyMs != null ? ` · ${res.latencyMs} ms` : ''}`
          : res.message
      })
    } catch (e) {
      setTestResult({ ok: false, message: errMsg(e) })
    } finally {
      setTesting(false)
    }
  }

  const save = async (): Promise<void> => {
    if (!draft.name.trim() || !draft.base_url.trim() || !draft.model_name.trim()) {
      setError(t('请填写配置名称、Base URL 与模型名称', 'Please fill Name, Base URL, and Model'))
      return
    }
    setSaving(true)
    try {
      await window.tutorApi.saveApiProfile({
        id: draft.id,
        name: draft.name.trim(),
        base_url: draft.base_url.trim(),
        model_name: draft.model_name.trim(),
        api_key: draft.api_key.trim()
      })
      await refreshApiProfiles()
      setError(null)
      showToast(t('已保存本地配置', 'API profile saved locally'))
    } catch (e) {
      setError(`${t('保存失败', 'Save failed')}: ${errMsg(e)}`)
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <SettingRow
        title={t('OpenAI 兼容协议', 'OpenAI-compatible protocol')}
        desc={t(
          '支持 DeepSeek、GPT、Gemini、通义千问及各类自定义 OpenAI 兼容端点，密钥仅保存在本地。',
          'Works with DeepSeek, GPT, Gemini, Qwen and custom endpoints. Keys are stored locally only.'
        )}
      >
        <span className={`pill ${activeApiProfile ? 'pill-positive' : 'pill-neutral'}`}>
          {activeApiProfile
            ? `${t('使用中', 'Active')}: ${activeApiProfile.name}`
            : t('尚未配置', 'Not configured')}
        </span>
      </SettingRow>

      {/* Saved profiles */}
      <SettingRow stacked title={t('已保存配置', 'Saved Profiles')}>
        <div className="space-y-2">
          {apiProfiles.length === 0 && (
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              {t('暂无配置，请在下方填写并保存。', 'No profiles yet — fill in the form below and save.')}
            </div>
          )}
          {apiProfiles.map((p) => {
            const isActive = p.is_active === 1
            const confirming = confirmDeleteId === p.id
            return (
              <div
                key={p.id}
                className="card-inner flex items-center justify-between gap-3"
                style={{
                  padding: '0.5rem 0.75rem',
                  fontSize: '0.75rem',
                  borderColor: draft.id === p.id ? 'var(--accent)' : 'var(--border-subtle)'
                }}
              >
                <button
                  type="button"
                  className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
                  style={{ flex: 1 }}
                  onClick={() => void activate(p)}
                  title={t('点击启用并载入编辑', 'Click to activate and load for editing')}
                >
                  <span className={`pill ${isActive ? 'pill-positive' : 'pill-neutral'}`}>
                    {isActive ? t('使用中', 'Active') : t('点击启用', 'Activate')}
                  </span>
                  <span className="font-medium truncate">{p.name}</span>
                  <span className="truncate font-mono" style={{ color: 'var(--text-muted)' }}>
                    {p.model_name}
                  </span>
                </button>
                {confirming ? (
                  <span className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      className="btn-ghost inline-flex items-center gap-1"
                      style={{ color: 'var(--alert)', padding: '0.125rem 0.5rem' }}
                      onClick={() => void remove(p)}
                    >
                      <TrashIcon size={12} />
                      {t('确认删除', 'Confirm')}
                    </button>
                    <button
                      type="button"
                      className="btn-ghost"
                      style={{ padding: '0.125rem 0.5rem' }}
                      onClick={() => setConfirmDeleteId(null)}
                    >
                      {t('取消', 'Cancel')}
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    className="btn-ghost inline-flex items-center gap-1 shrink-0"
                    style={{ padding: '0.125rem 0.5rem' }}
                    aria-label={`${t('删除', 'Delete')} ${p.name}`}
                    onClick={() => setConfirmDeleteId(p.id)}
                  >
                    <TrashIcon size={12} />
                    {t('删除', 'Delete')}
                  </button>
                )}
              </div>
            )
          })}
          <button
            type="button"
            className="btn-ghost inline-flex items-center gap-1"
            onClick={() => {
              setDraft(EMPTY_DRAFT)
              setTestResult(null)
              setError(null)
            }}
          >
            <PlusIcon size={13} />
            {t('新增配置', 'New Profile')}
          </button>
        </div>
      </SettingRow>

      {/* Edit form */}
      <SettingRow
        stacked
        title={draft.id != null ? t('编辑配置', 'Edit Profile') : t('新建配置', 'New Profile')}
      >
        <div className="space-y-3">
          <div>
            <label htmlFor="apiProvider" style={labelStyle}>
              {t('预设服务商', 'Provider Preset')}
            </label>
            <select
              id="apiProvider"
              className="input-dark"
              value=""
              onChange={(e) => {
                const preset = PRESETS[Number(e.target.value)]
                if (preset) patch({ name: preset.name, base_url: preset.base_url, model_name: preset.model_name })
              }}
            >
              <option value="" disabled>
                {t('选择预设以自动填充…', 'Select a preset to prefill…')}
              </option>
              {PRESETS.map((p, i) => (
                <option key={p.label} value={i}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="apiName" style={labelStyle}>
              {t('配置名称', 'Profile Name')}
            </label>
            <input id="apiName" className="input-dark" value={draft.name} onChange={(e) => patch({ name: e.target.value })} />
          </div>
          <div>
            <label htmlFor="apiBaseUrl" style={labelStyle}>
              Base URL
            </label>
            <input
              id="apiBaseUrl"
              className="input-dark font-mono"
              style={{ fontSize: '0.75rem' }}
              value={draft.base_url}
              onChange={(e) => patch({ base_url: e.target.value })}
            />
          </div>
          <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(13rem, 1fr))' }}>
            <div>
              <label htmlFor="apiModel" style={labelStyle}>
                {t('模型名称（Model）', 'Model ID')}
              </label>
              <input
                id="apiModel"
                className="input-dark font-mono"
                style={{ fontSize: '0.75rem' }}
                value={draft.model_name}
                onChange={(e) => patch({ model_name: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="apiKeyInput" style={labelStyle}>
                API Key
              </label>
              <div className="flex gap-2">
                <input
                  id="apiKeyInput"
                  type={showKey ? 'text' : 'password'}
                  autoComplete="off"
                  className="input-dark font-mono flex-1"
                  style={{ fontSize: '0.75rem', minWidth: 0 }}
                  value={draft.api_key}
                  onChange={(e) => patch({ api_key: e.target.value })}
                />
                <button
                  type="button"
                  className="btn-ghost shrink-0 inline-flex items-center"
                  style={{ padding: '0.25rem 0.5rem' }}
                  aria-label={showKey ? t('隐藏密钥', 'Hide key') : t('显示密钥', 'Show key')}
                  title={showKey ? t('隐藏密钥', 'Hide key') : t('显示密钥', 'Show key')}
                  onClick={() => setShowKey((v) => !v)}
                >
                  {showKey ? <EyeOffIcon size={15} /> : <EyeIcon size={15} />}
                </button>
              </div>
            </div>
          </div>
          <p className="inline-flex items-start gap-1.5" style={{ fontSize: '0.6875rem', color: 'var(--text-muted)' }}>
            <ShieldIcon size={13} className="shrink-0" />
            <span>
              {t(
                '密钥仅保存在本机 TutorDesk/data/tutor.db 中，不会上传至任何第三方服务器。',
                'API keys are stored locally in TutorDesk/data/tutor.db and never uploaded.'
              )}
            </span>
          </p>

          {error && (
            <div className="pill pill-alert" role="alert" style={{ whiteSpace: 'normal' }}>
              <AlertIcon size={13} className="shrink-0" />
              {error}
            </div>
          )}
          {testResult && (
            <div
              className={`pill ${testResult.ok ? 'pill-positive' : 'pill-alert'} tabular-nums`}
              role="status"
              style={{ whiteSpace: 'normal' }}
            >
              {testResult.ok ? <CheckIcon size={13} className="shrink-0" /> : <AlertIcon size={13} className="shrink-0" />}
              {testResult.message}
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              className="btn-ghost inline-flex items-center gap-1.5"
              onClick={() => void test()}
              disabled={testing}
            >
              <ZapIcon size={14} />
              {testing ? t('测试中...', 'Testing...') : t('测试连接', 'Test Connection')}
            </button>
            <button
              type="button"
              className="btn-primary inline-flex items-center gap-1.5"
              onClick={() => void save()}
              disabled={saving}
            >
              <CheckIcon size={14} />
              {saving ? t('保存中...', 'Saving...') : t('保存本地配置', 'Save Locally')}
            </button>
          </div>
        </div>
      </SettingRow>
    </>
  )
}
