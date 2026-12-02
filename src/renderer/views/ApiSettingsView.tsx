import React, { useEffect, useState } from 'react'
import type { ApiProfile } from '@shared/types'
import { useTutor } from '../state/TutorContext'

const PRESETS: Array<{ label: string; name: string; base_url: string; model_name: string }> = [
  { label: 'DeepSeek', name: 'DeepSeek', base_url: 'https://api.deepseek.com/v1', model_name: 'deepseek-chat' },
  {
    label: 'Google Gemini (OpenAI 兼容端点)',
    name: 'Google Gemini',
    base_url: 'https://generativelanguage.googleapis.com/v1beta/openai',
    model_name: 'gemini-2.5-flash'
  },
  {
    label: '通义千问 Qwen',
    name: '通义千问 Qwen',
    base_url: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    model_name: 'qwen-plus'
  },
  { label: 'Moonshot Kimi', name: 'Moonshot Kimi', base_url: 'https://api.moonshot.cn/v1', model_name: 'moonshot-v1-8k' },
  { label: 'OpenAI / 自定义兼容接口', name: 'OpenAI', base_url: 'https://api.openai.com/v1', model_name: 'gpt-4o-mini' }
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

export function ApiSettingsView(): React.ReactElement {
  const { apiProfiles, activeApiProfile, refreshApiProfiles, dataRoot, refreshAll, showToast } = useTutor()
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT)
  const [showKey, setShowKey] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null)
  const [initialized, setInitialized] = useState(false)

  useEffect(() => {
    if (!initialized && activeApiProfile) {
      setDraft(toDraft(activeApiProfile))
      setInitialized(true)
    }
  }, [activeApiProfile, initialized])

  const patch = (p: Partial<Draft>): void => setDraft((d) => ({ ...d, ...p }))

  const errMsg = (e: unknown): string => (e instanceof Error ? e.message : String(e))

  const activate = async (p: ApiProfile): Promise<void> => {
    try {
      await window.tutorApi.setActiveApiProfile(p.id)
      await refreshApiProfiles()
      setDraft(toDraft(p))
      setTestResult(null)
    } catch (e) {
      showToast(`切换失败：${errMsg(e)}`)
    }
  }

  const remove = async (p: ApiProfile): Promise<void> => {
    try {
      await window.tutorApi.deleteApiProfile(p.id)
      await refreshApiProfiles()
      if (draft.id === p.id) setDraft(EMPTY_DRAFT)
      showToast('已删除配置')
    } catch (e) {
      showToast(`删除失败：${errMsg(e)}`)
    }
  }

  const test = async (): Promise<void> => {
    setTesting(true)
    setTestResult(null)
    try {
      const res = await window.tutorApi.testApiConnection({
        base_url: draft.base_url.trim(),
        model_name: draft.model_name.trim(),
        api_key: draft.api_key.trim()
      })
      setTestResult({
        ok: res.ok,
        message: res.ok ? `连接成功${res.latencyMs != null ? `（${res.latencyMs} ms）` : ''}` : res.message
      })
    } catch (e) {
      setTestResult({ ok: false, message: errMsg(e) })
    } finally {
      setTesting(false)
    }
  }

  const save = async (): Promise<void> => {
    if (!draft.name.trim() || !draft.base_url.trim() || !draft.model_name.trim()) {
      showToast('请填写配置名称、Base URL 与模型名称')
      return
    }
    try {
      await window.tutorApi.saveApiProfile({
        id: draft.id,
        name: draft.name.trim(),
        base_url: draft.base_url.trim(),
        model_name: draft.model_name.trim(),
        api_key: draft.api_key.trim()
      })
      await refreshApiProfiles()
      showToast('已保存本地配置')
    } catch (e) {
      showToast(`保存失败：${errMsg(e)}`)
    }
  }

  const chooseDir = async (): Promise<void> => {
    try {
      const res = await window.tutorApi.chooseDataRootDir()
      if (res.changed) {
        await refreshAll()
        showToast('本地数据目录已更改')
      }
    } catch (e) {
      showToast(`更改失败：${errMsg(e)}`)
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div>
        <h1 className="text-xl font-semibold">大模型 API 设置</h1>
        <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
          采用 OpenAI 兼容协议，支持 DeepSeek、GPT、Gemini、通义千问、Kimi 等主流模型（密钥仅保存在本地）
        </p>
      </div>

      <div className="card-surface p-5 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="text-sm font-medium">已保存配置</div>
          <button
            type="button"
            className="btn-ghost text-xs py-1"
            onClick={() => {
              setDraft(EMPTY_DRAFT)
              setTestResult(null)
            }}
          >
            + 新增配置
          </button>
        </div>
        {apiProfiles.length === 0 && (
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>暂无配置，请在下方填写并保存</div>
        )}
        {apiProfiles.map((p) => (
          <div key={p.id} className="card-inner px-3.5 py-2 flex items-center justify-between gap-3 text-xs">
            <button type="button" className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer" onClick={() => activate(p)}>
              <span className={`pill ${p.is_active === 1 ? 'pill-positive' : 'pill-neutral'}`}>
                {p.is_active === 1 ? '使用中' : '点击启用'}
              </span>
              <span className="font-medium truncate">{p.name}</span>
              <span className="truncate font-mono" style={{ color: 'var(--text-muted)' }}>{p.model_name}</span>
            </button>
            <button type="button" className="btn-ghost py-0.5 px-2 text-xs" onClick={() => remove(p)}>
              删除
            </button>
          </div>
        ))}
      </div>

      <div className="card-surface p-5 space-y-3.5">
        <div>
          <label htmlFor="apiProvider" className="block text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>
            预设服务商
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
            <option value="" disabled>选择预设以自动填充…</option>
            {PRESETS.map((p, i) => (
              <option key={p.label} value={i}>{p.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="apiName" className="block text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>配置名称</label>
          <input id="apiName" className="input-dark" value={draft.name} onChange={(e) => patch({ name: e.target.value })} />
        </div>
        <div>
          <label htmlFor="apiBaseUrl" className="block text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>Base URL</label>
          <input
            id="apiBaseUrl"
            className="input-dark font-mono text-xs"
            value={draft.base_url}
            onChange={(e) => patch({ base_url: e.target.value })}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="apiModel" className="block text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>模型名称（Model）</label>
            <input
              id="apiModel"
              className="input-dark font-mono text-xs"
              value={draft.model_name}
              onChange={(e) => patch({ model_name: e.target.value })}
            />
          </div>
          <div>
            <label htmlFor="apiKeyInput" className="block text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>API Key</label>
            <div className="flex gap-2">
              <input
                id="apiKeyInput"
                type={showKey ? 'text' : 'password'}
                autoComplete="off"
                className="input-dark font-mono text-xs flex-1"
                value={draft.api_key}
                onChange={(e) => patch({ api_key: e.target.value })}
              />
              <button type="button" className="btn-ghost text-xs px-2" onClick={() => setShowKey((v) => !v)}>
                {showKey ? '隐藏' : '显示'}
              </button>
            </div>
          </div>
        </div>
        <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
          密钥仅以明文保存在本机 TutorDesk/data/tutor.db 中，不会上传至任何服务器。
        </p>
        {testResult && (
          <div
            className={`pill ${testResult.ok ? 'pill-positive' : 'pill-alert'}`}
            role="status"
            style={{ whiteSpace: 'normal' }}
          >
            {testResult.message}
          </div>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn-ghost" onClick={test} disabled={testing}>
            {testing ? '测试中...' : '🔌 测试连接'}
          </button>
          <button type="button" className="btn-primary" onClick={save}>
            保存本地配置
          </button>
        </div>
      </div>

      <div className="card-surface p-5 space-y-3">
        <div className="text-sm font-medium">本地数据目录（TutorDesk 本地优先存储）</div>
        <div className="space-y-1.5 text-xs">
          <div>
            <span style={{ color: 'var(--text-muted)' }}>数据根目录：</span>
            <span className="font-mono break-all">{dataRoot?.dataRootPath ?? '—'}</span>
          </div>
          <div>
            <span style={{ color: 'var(--text-muted)' }}>数据库文件：</span>
            <span className="font-mono break-all">{dataRoot?.dbPath ?? '—'}</span>
          </div>
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn-ghost text-xs" onClick={() => window.tutorApi.openInExplorer()}>
            📂 打开数据目录
          </button>
          <button type="button" className="btn-ghost text-xs" onClick={chooseDir}>
            更改存储目录...
          </button>
        </div>
      </div>
    </div>
  )
}
