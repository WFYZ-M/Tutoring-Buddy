import React, { useState } from 'react'
import type { LedgerEntryType } from '@shared/types'
import { useTutor } from '../../state/TutorContext'
import { formatMoney } from '../../utils/format'

const CATEGORIES = [
  { zh: '课时费', en: 'Tuition' },
  { zh: '交通费', en: 'Transit' },
  { zh: '资料打印', en: 'Printing' },
  { zh: '教材费', en: 'Books' },
  { zh: '其他', en: 'Other' }
]

function today(): string {
  const d = new Date()
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export function LedgerPanel(): React.ReactElement | null {
  const { t, locale, activeStudentBundle, settings, updateUiSettings, refreshActiveStudent, showToast } =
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

  const renderCategory = (raw: string): string => {
    if (locale !== 'en') return raw
    const found = CATEGORIES.find((c) => c.zh === raw)
    return found ? found.en : raw
  }

  const add = async (): Promise<void> => {
    const value = parseFloat(amount)
    if (!note.trim() || Number.isNaN(value) || value <= 0) {
      showToast(t('请填写备注和有效金额', 'Please enter note and valid amount'))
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
      showToast(t('已记入该学生账本', 'Ledger entry added'))
    } catch (e) {
      showToast(`${t('记账失败', 'Failed')}: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  const remove = async (id: number): Promise<void> => {
    try {
      await window.tutorApi.deleteLedgerEntry(id)
      await refreshActiveStudent()
    } catch (e) {
      showToast(`${t('删除失败', 'Delete failed')}: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
          {t('净收益统计与明细', 'Net Income & Ledger')}
        </span>
        <button
          type="button"
          className="btn-ghost py-0.5 px-2.5 text-xs inline-flex items-center gap-1"
          onClick={() => void updateUiSettings({ hideMoney: !hide })}
        >
          <span>{hide ? '👁' : '🙈'}</span>
          <span>{hide ? t('显示金额', 'Show Amounts') : t('隐私遮罩', 'Hide Amounts')}</span>
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="card-inner p-3">
          <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {t('累计课时收入', 'Total Income')}
          </div>
          <div className="text-sm sm:text-base font-semibold mt-0.5" style={{ color: 'var(--positive)' }}>
            {formatMoney(ledgerSummary.income, hide)}
          </div>
        </div>
        <div className="card-inner p-3">
          <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {t('交通/资料支出', 'Expenses')}
          </div>
          <div className="text-sm sm:text-base font-semibold mt-0.5" style={{ color: 'var(--alert)' }}>
            {formatMoney(ledgerSummary.expense, hide)}
          </div>
        </div>
        <div className="card-inner p-3">
          <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {t('该学生净收益', 'Net Profit')}
          </div>
          <div className="text-sm sm:text-base font-semibold mt-0.5" style={{ color: 'var(--accent)' }}>
            {formatMoney(ledgerSummary.net, hide)}
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        {ledgerEntries.map((item) => {
          const income = item.entry_type === 'income'
          return (
            <div key={item.id} className="card-inner px-3 py-2 flex items-center justify-between text-xs gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className={`pill ${income ? 'pill-positive' : 'pill-alert'}`}>
                  {renderCategory(item.category)}
                </span>
                <span className="truncate">{item.note}</span>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <span style={{ color: 'var(--text-muted)' }}>{item.entry_date}</span>
                <span className="font-semibold" style={{ color: income ? 'var(--positive)' : 'var(--alert)' }}>
                  {income ? '+' : '-'}
                  {formatMoney(item.amount, hide)}
                </span>
                <button
                  type="button"
                  className="cursor-pointer px-1"
                  style={{ color: 'var(--text-muted)' }}
                  onClick={() => void remove(item.id)}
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
          className="input-dark text-xs !w-20"
          value={entryType}
          onChange={(e) => setEntryType(e.target.value as LedgerEntryType)}
        >
          <option value="income">{t('收入', 'Income')}</option>
          <option value="expense">{t('支出', 'Expense')}</option>
        </select>
        <select
          className="input-dark text-xs !w-24"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          {CATEGORIES.map((c) => (
            <option key={c.zh} value={c.zh}>
              {locale === 'en' ? c.en : c.zh}
            </option>
          ))}
        </select>
        <input
          type="text"
          className="input-dark text-xs flex-1 min-w-[120px]"
          placeholder={t('备注（如：加课2h / 交通费）', 'Note')}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <input
          type="number"
          className="input-dark text-xs !w-24"
          placeholder={t('金额', 'Amount')}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
        <input
          type="date"
          className="input-dark text-xs !w-36"
          value={entryDate}
          onChange={(e) => setEntryDate(e.target.value)}
        />
        <button type="button" className="btn-primary text-xs py-1.5" onClick={() => void add()}>
          {t('+ 记一笔', '+ Add')}
        </button>
      </div>
    </div>
  )
}
