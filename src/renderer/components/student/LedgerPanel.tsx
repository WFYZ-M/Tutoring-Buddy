import React, { useState } from 'react'
import type { LedgerEntryType } from '@shared/types'
import { useTutor } from '../../state/TutorContext'
import { ChevronIcon } from '../common/Icons'
import { formatMoney } from '../../utils/format'

const CATEGORIES = ['课时费', '交通费', '资料打印', '教材费', '其他']

function today(): string {
  const d = new Date()
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export function LedgerPanel(): React.ReactElement | null {
  const { activeStudentBundle, openPanels, togglePanel, settings, updateUiSettings, refreshActiveStudent, showToast } =
    useTutor()
  const [entryType, setEntryType] = useState<LedgerEntryType>('income')
  const [category, setCategory] = useState('课时费')
  const [note, setNote] = useState('')
  const [amount, setAmount] = useState('')
  const [entryDate, setEntryDate] = useState(today())
  const student = activeStudentBundle?.student
  if (!activeStudentBundle || !student) return null
  const { ledgerEntries, ledgerSummary } = activeStudentBundle
  const hide = settings.hideMoney

  const add = async (): Promise<void> => {
    const value = parseFloat(amount)
    if (!note.trim() || isNaN(value) || value <= 0) {
      showToast('请填写备注和有效金额')
      return
    }
    try {
      await window.tutorApi.createLedgerEntry({
        student_id: student.id,
        entry_date: entryDate,
        entry_type: entryType,
        category,
        amount: value,
        note: note.trim()
      })
      setNote('')
      setAmount('')
      await refreshActiveStudent()
      showToast('已记入该学生账本')
    } catch (e) {
      showToast(`记账失败：${e instanceof Error ? e.message : String(e)}`)
    }
  }

  const remove = async (id: number): Promise<void> => {
    try {
      await window.tutorApi.deleteLedgerEntry(id)
      await refreshActiveStudent()
    } catch (e) {
      showToast(`删除失败：${e instanceof Error ? e.message : String(e)}`)
    }
  }

  return (
    <section
      className={`card-surface accordion-item ${openPanels.ledger ? 'open' : ''}`}
      style={{ borderLeft: '3px solid var(--sec-ledger)' }}
    >
      <div className="accordion-header" onClick={() => togglePanel('ledger')}>
        <div className="flex items-center gap-2.5">
          <span>🐝</span>
          <span className="font-medium text-sm">收支记账</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold" style={{ color: 'var(--positive)' }}>
            净收益 {formatMoney(ledgerSummary.net, hide)}
          </span>
          <button
            type="button"
            className="btn-ghost py-0.5 px-2 text-xs"
            title="隐私遮罩"
            aria-label="切换金额隐私遮罩"
            onClick={(e) => {
              e.stopPropagation()
              void updateUiSettings({ hideMoney: !hide })
            }}
          >
            {hide ? '👁' : '🙈'}
          </button>
          <ChevronIcon />
        </div>
      </div>
      <div className="accordion-body pt-3.5 space-y-3">
        <div className="grid grid-cols-3 gap-2.5">
          <div className="card-inner p-3">
            <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>累计课时收入</div>
            <div className="text-base font-semibold mt-0.5" style={{ color: 'var(--positive)' }}>
              {formatMoney(ledgerSummary.income, hide)}
            </div>
          </div>
          <div className="card-inner p-3">
            <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>交通/资料支出</div>
            <div className="text-base font-semibold mt-0.5" style={{ color: 'var(--alert)' }}>
              {formatMoney(ledgerSummary.expense, hide)}
            </div>
          </div>
          <div className="card-inner p-3">
            <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>该学生净收益</div>
            <div className="text-base font-semibold mt-0.5" style={{ color: 'var(--accent)' }}>
              {formatMoney(ledgerSummary.net, hide)}
            </div>
          </div>
        </div>
        <div className="space-y-1.5">
          {ledgerEntries.map((item) => {
            const income = item.entry_type === 'income'
            return (
              <div key={item.id} className="card-inner px-3 py-2 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className={`pill ${income ? 'pill-positive' : 'pill-alert'}`}>{item.category}</span>
                  <span className="truncate">{item.note}</span>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span style={{ color: 'var(--text-muted)' }}>{item.entry_date}</span>
                  <span className="font-semibold" style={{ color: income ? 'var(--positive)' : 'var(--alert)' }}>
                    {income ? '+' : '-'}
                    {formatMoney(item.amount, hide)}
                  </span>
                  <button
                    type="button"
                    aria-label="删除该记录"
                    className="cursor-pointer"
                    style={{ color: 'var(--text-muted)' }}
                    onClick={() => remove(item.id)}
                  >
                    ×
                  </button>
                </div>
              </div>
            )
          })}
        </div>
        <div className="flex flex-wrap gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <select
            className="input-dark text-xs w-20"
            aria-label="收支类型"
            value={entryType}
            onChange={(e) => setEntryType(e.target.value as LedgerEntryType)}
          >
            <option value="income">收入</option>
            <option value="expense">支出</option>
          </select>
          <select
            className="input-dark text-xs w-24"
            aria-label="类别"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <input
            type="text"
            className="input-dark text-xs flex-1 min-w-[130px]"
            placeholder="备注（如：加课2h / 交通费）"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <input
            type="number"
            className="input-dark text-xs w-28"
            placeholder="金额"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <input
            type="date"
            className="input-dark text-xs w-36"
            aria-label="日期"
            value={entryDate}
            onChange={(e) => setEntryDate(e.target.value)}
          />
          <button type="button" className="btn-primary text-xs py-1.5" onClick={add}>
            + 记一笔
          </button>
        </div>
      </div>
    </section>
  )
}
