import React from 'react'
import { useTutor } from '../state/TutorContext'
import { ApiSection } from '../components/settings/ApiSection'
import { SECTION_BODY_CLASS } from '../components/settings/AppearanceSection'

/**
 * Backwards-compatible standalone page for the `api` nav view.
 * All logic lives in <ApiSection />; the full settings center hosts the same section under "AI API".
 */
export function ApiSettingsView(): React.ReactElement {
  const { t } = useTutor()
  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div>
        <h1 className="text-xl font-semibold">{t('大模型 API 设置', 'AI Model API Settings')}</h1>
        <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
          {t(
            '采用 OpenAI 兼容协议，支持 DeepSeek、GPT、Gemini、通义千问及各类自定义 OpenAI 兼容端点（密钥仅保存在本地）',
            'OpenAI-compatible protocol supporting DeepSeek, GPT, Gemini, Qwen, and custom OpenAI-compatible endpoints (keys stored locally only)'
          )}
        </p>
      </div>
      <div className={`card-surface ${SECTION_BODY_CLASS}`} style={{ padding: '0 clamp(0.875rem, 2.5vw, 1.25rem)' }}>
        <ApiSection />
      </div>
    </div>
  )
}
