import React, { useState } from 'react'
import type { LedgerEntryType } from '@shared/types'
import { useTutor } from '../../state/TutorContext'
import { formatMoney } from '../../utils/format'
import { AlertIcon, CloseIcon, EyeIcon, EyeOffIcon, PlusIcon, WalletIcon } from '../common/Icons'

const CATEGORIES = [
  { zh: '课时费', en: 'Tuition' },
  { zh: '交通费', en: 'Transit' },
  { zh: '资料打印', en: 'Printing' },
  { zh: '教材费', en: 'Books' },
  { zh: '其他', en: 'Other' }
]

const MASKED_AMOUNT = '¥ ••••'

function today(): string {
  const d = new Date()
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export function LedgerPanel(): React.ReactElement | null {
  const {
    t,
    locale,
    activeStudentBundle,
    settings,
    updateUiSettings,
    refreshActiveStudent,
    showToast,
    emitBuddyEvent
  } = useTutor()
  const [entryType, setEntryType] = useState<LedgerEntryType>('income')
  const [category, setCategory] = useState('课时费')
  const [note, setNote] = useState('')
  const [amount, setAmount] = useState('')
  const [entryDate, setEntryDate] = useState(today())
  const [error, setError] = useState<{ message: string; retry: () => Promise<void> } | null>(null)
  const student = activeStudentBundle?.student
  if (!activeStudentBundle || !student) return null
  const { ledgerEntries, ledgerSummary } = activeStudentBundle
  const hide = settings.hideMoney

  const fmt = (value: number): string => (hide ? MASKED_AMOUNT : formatMoney(value))
  const netNegative = ledgerSummary.net < 0
  const netColor = netNegative
    ? 'var(--alert)'
    : ledgerSummary.net > 0
      ? 'var(--positive)'
      : 'var(--text-primary)'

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
    setError(null)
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
      emitBuddyEvent({ type: 'money' })
      showToast(t('已记入该学生账本', 'Ledger entry added'))
    } catch (e) {
      const message = `${t('记账失败', 'Failed')}: ${e instanceof Error ? e.message : String(e)}`
      setError({ message, retry: add })
      showToast(message)
    }
  }

  const remove = async (id: number): Promise<void> => {
    setError(null)
    try {
      await window.tutorApi.deleteLedgerEntry(id)
      await refreshActiveStudent()
    } catch (e) {
      const message = `${t('删除失败', 'Delete failed')}: ${e instanceof Error ? e.message : String(e)}`
      setError({ message, retry: () => remove(id) })
      showToast(message)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-xs font-medium inline-flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
          <WalletIcon size={14} />
          {t('净收益统计与明细', 'Net Income & Ledger')}
        </span>
        <div className="flex items-center gap-1.5">
          <span className={`pill ${hide ? 'pill-neutral' : netNegative ? 'pill-alert' : 'pill-positive'}`}>
            {hide
              ? t('已隐藏金额', 'Masked')
              : netNegative
                ? t('净支出', 'Net Loss')
                : t('净结余', 'Net Balance')}
          </span>
          <button
            type="button"
            className="btn-ghost py-0.5 px-2.5 text-xs inline-flex items-center gap-1"
            aria-label={hide ? t('显示金额', 'Show Amounts') : t('隐藏金额', 'Hide Amounts')}
            title={hide ? t('显示金额', 'Show Amounts') : t('隐藏金额', 'Hide Amounts')}
            onClick={() => void updateUiSettings({ hideMoney: !hide })}
          >
            {hide ? <EyeIcon size={14} /> : <EyeOffIcon size={14} />}
            <span>{hide ? t('显示金额', 'Show Amounts') : t('隐私遮罩', 'Hide Amounts')}</span>
          </button>
        </div>
      </div>

      {error ? (
        <div
          className="flex items-center justify-between gap-2 rounded-md px-3 py-2 text-xs"
          style={{ background: 'var(--alert-soft)', color: 'var(--alert)', border: '1px solid var(--alert)' }}
          role="alert"
        >
          <span className="flex items-center gap-1.5 min-w-0">
            <AlertIcon size={14} className="shrink-0" />
            <span className="truncate">{error.message}</span>
          </span>
          <button
            type="button"
            className="btn-ghost py-0.5 px-2 text-xs shrink-0"
            onClick={() => void error.retry()}
          >
            {t('重试', 'Retry')}
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-3 gap-2">
        <div className="card-inner p-3">
          <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {t('累计课时收入', 'Total Income')}
          </div>
          <div className="text-sm sm:text-base font-semibold mt-0.5 tabular-nums" style={{ color: 'var(--positive)' }}>
            {fmt(ledgerSummary.income)}
          </div>
        </div>
        <div className="card-inner p-3">
          <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {t('交通/资料支出', 'Expenses')}
          </div>
          <div className="text-sm sm:text-base font-semibold mt-0.5 tabular-nums" style={{ color: 'var(--alert)' }}>
            {fmt(ledgerSummary.expense)}
          </div>
        </div>
        <div className="card-inner p-3">
          <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {t('该学生净收益', 'Net Profit')}
          </div>
          <div className="text-sm sm:text-base font-semibold mt-0.5 tabular-nums" style={{ color: netColor }}>
            {fmt(ledgerSummary.net)}
          </div>
        </div>
      </div>

      {ledgerEntries.length === 0 ? (
        <div className="text-xs py-4 text-center" style={{ color: 'var(--text-muted)' }}>
          {t('暂无收支记录，可在下方快捷记一笔', 'No ledger entries yet. Add one below.')}
        </div>
      ) : (
        <div className="max-h-[22rem] overflow-y-auto pr-1 space-y-1.5">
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
                  <span className="tabular-nums" style={{ color: 'var(--text-muted)' }}>{item.entry_date}</span>
                  <span className="font-semibold tabular-nums" style={{ color: income ? 'var(--positive)' : 'var(--alert)' }}>
                    {income ? '+' : '-'}
                    {fmt(item.amount)}
                  </span>
                  <button
                    type="button"
                    className="cursor-pointer px-1 inline-flex items-center"
                    style={{ color: 'var(--text-muted)' }}
                    aria-label={t('删除该条记账', 'Delete entry')}
                    title={t('删除该条记账', 'Delete entry')}
                    onClick={() => void remove(item.id)}
                  >
                    <CloseIcon size={12} />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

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
          className="input-dark text-xs !w-24 tabular-nums"
          placeholder={t('金额', 'Amount')}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
        <input
          type="date"
          className="input-dark text-xs !w-36 tabular-nums"
          value={entryDate}
          onChange={(e) => setEntryDate(e.target.value)}
        />
        <button
          type="button"
          className="btn-primary text-xs py-1.5 inline-flex items-center gap-1"
          onClick={() => void add()}
        >
          <PlusIcon size={13} />
          {t('记一笔', 'Add')}
        </button>
      </div>
    </div>
  )
}
