import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { auth } from '../../firebase_auth';
import { createUserRecord, deleteUserRecord, updateUserRecord } from '../../services/firestore_service';
import { transactionDescription, type BudgetTransaction } from './budget-data';
import './transaction-page.css';

export type { BudgetTransaction } from './budget-data';

type Props = {
  rows: BudgetTransaction[];
  monthlyBudget: number;
  categories: string[];
  monthKey: string;
  currency: string;
};

type SortField = 'date' | 'description' | 'category' | 'type' | 'amount';

function CardIcon({ icon }: { icon: 'income' | 'expense' | 'coins' | 'calendar' }) {
  const paths = {
    income: <><path d="M7 17 17 7M8 7h9v9" /></>,
    expense: <><path d="m7 7 10 10m0-9v9H8" /></>,
    coins: <><ellipse cx="9" cy="7" rx="6" ry="3" /><path d="M3 7v8c0 2 3 3 6 3m6-11v4m0 5c0-1.5 2.2-2.5 5-2.5s5 1 5 2.5-2.2 2.5-5 2.5-5-1-5-2.5Zm0 0v3c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5v-3" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
  };
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[icon]}</svg>;
}

function SummaryCard({ title, amount, icon, tone }: { title: string; amount: string; icon: 'income' | 'expense' | 'coins' | 'calendar'; tone: string }) {
  return <section className="budget-summary-card"><span className={`budget-summary-icon ${tone}`}><CardIcon icon={icon} /></span><div><p>{title}</p><strong>{amount}</strong></div></section>;
}

function TrashIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6" /></svg>;
}

export default function TransactionPage({ rows, monthlyBudget, categories, monthKey, currency }: Props) {
  const { t, i18n } = useTranslation();
  const [search, setSearch] = useState('');
  const today = new Date();
  const todayValue = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const [dateFrom, setDateFrom] = useState(`${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`);
  const [dateTo, setDateTo] = useState(todayValue);
  const [typeFilter, setTypeFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sort, setSort] = useState<{ field: SortField; direction: 'asc' | 'desc' }>({ field: 'date', direction: 'desc' });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [formOpen, setFormOpen] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(categories[0]);
  const [type, setType] = useState<'income' | 'expense'>('expense');
  const [dateValue, setDateValue] = useState(todayValue);
  const [errorKey, setErrorKey] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    const [year, month] = monthKey.split('-').map(Number);
    const lastDay = new Date(year, month, 0).getDate();
    setDateFrom(`${monthKey}-01`);
    setDateTo(monthKey === todayValue.slice(0, 7) ? todayValue : `${monthKey}-${String(lastDay).padStart(2, '0')}`);
    setPage(1);
  }, [monthKey]);
  const locale = i18n.resolvedLanguage?.startsWith('tr') ? 'tr-TR' : 'en-US';
  const categoryLabel = (key: string) => key.startsWith('custom:') ? key.slice('custom:'.length) : t(key);
  const money = (value: number) => new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 }).format(Math.abs(value));
  const formatDate = (value: string) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`));
  const filteredRows = rows.map((row, index) => ({ row, index })).filter(({ row }) => `${row.description} ${categoryLabel(row.category)} ${t(row.type)}`.toLowerCase().includes(search.toLowerCase()) && (typeFilter === 'all' || row.type === typeFilter) && (categoryFilter === 'all' || row.category === categoryFilter) && (!dateFrom || row.date >= dateFrom) && (!dateTo || row.date <= dateTo)).sort((a, b) => {
    const left = a.row[sort.field]; const right = b.row[sort.field];
    const difference = sort.field === 'amount' ? Number(left) - Number(right) : String(left).localeCompare(String(right));
    return sort.direction === 'asc' ? difference : -difference;
  });
  const visibleRows = filteredRows.slice((page - 1) * pageSize, page * pageSize);
  const resetForm = () => { setFormOpen(false); setEditingIndex(null); setDescription(''); setAmount(''); setCategory(categories[0]); setType('expense'); setDateValue(todayValue); };
  const startEdit = (index: number) => { const row = rows[index]; setEditingIndex(index); setDescription(row.description); setAmount(String(Math.abs(row.amount))); setCategory(row.category); setType(row.type); setDateValue(row.date); setFormOpen(true); };
  const toggleSort = (field: SortField) => { setSort((current) => ({ field, direction: current.field === field && current.direction === 'asc' ? 'desc' : 'asc' })); setPage(1); };
  const monthRows = rows.filter((row) => row.date?.startsWith(monthKey));
  const totalIncome = monthRows.filter((row) => row.type === 'income').reduce((sum, row) => sum + Math.abs(Number(row.amount) || 0), 0);
  const totalExpenses = monthRows.filter((row) => row.type === 'expense').reduce((sum, row) => sum + Math.abs(Number(row.amount) || 0), 0);

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!Number(amount)) return;
    setSaving(true); setErrorKey('');
      const next: BudgetTransaction = { date: dateValue, description: description.trim(), category: type === 'income' ? 'income' : category, type, amount: Math.abs(Number(amount)) * (type === 'income' ? 1 : -1) };
    try {
      if (!auth?.currentUser) throw new Error('auth/not-signed-in');
      const current = editingIndex === null ? undefined : rows[editingIndex];
      if (current?.id) {
        await updateUserRecord('budgetTransactions', current.id, { date: next.date, description: next.description, category: next.category, type: next.type, amount: next.amount });
      } else {
        await createUserRecord('budgetTransactions', next as unknown as Record<string, unknown>);
      }
      resetForm();
    } catch {
      setErrorKey('firestoreSaveError');
    } finally {
      setSaving(false);
    }
  };

  const removeRow = async (index: number) => {
    const row = rows[index];
    setErrorKey('');
    try {
      if (!row.id || !auth?.currentUser) throw new Error('auth/not-signed-in');
      await deleteUserRecord('budgetTransactions', row.id);
    } catch {
      setErrorKey('firestoreSaveError');
    }
  };

  return <>
    <div className="budget-transaction-summary"><SummaryCard title={t('totalIncome')} amount={money(totalIncome)} icon="income" tone="green" /><SummaryCard title={t('totalExpenses')} amount={money(totalExpenses)} icon="expense" tone="rose" /><SummaryCard title={t('remainingBudget')} amount={money(Math.max(0, monthlyBudget - totalExpenses))} icon="coins" tone="purple" /><SummaryCard title={t('monthlyBudget')} amount={money(monthlyBudget)} icon="calendar" tone="purple" /></div>
    <section className="budget-panel budget-full-panel budget-transactions-full">
      {errorKey && <p className="budget-transaction-error" role="alert">{t(errorKey)}</p>}
      <div className="transaction-page-actions"><button className="budget-action-button budget-add-transaction-button" type="button" onClick={() => { setEditingIndex(null); setFormOpen(true); }}>{t('addTransaction')}</button></div>
      <div className="budget-filter-row"><input className="budget-search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder={t('searchTransactions')} /><select value={typeFilter} onChange={(event) => { setTypeFilter(event.target.value); setPage(1); }}><option value="all">{t('allTypes')}</option><option value="income">{t('income')}</option><option value="expense">{t('expense')}</option></select><select value={categoryFilter} onChange={(event) => { setCategoryFilter(event.target.value); setPage(1); }}><option value="all">{t('allCategories')}</option><option value="income">{t('income')}</option>{categories.map((item) => <option key={item} value={item}>{categoryLabel(item)}</option>)}</select><label className="budget-date-filter"><span>{t('dateFrom')}</span><input type="date" value={dateFrom} onChange={(event) => { setDateFrom(event.target.value); setPage(1); }} /></label><label className="budget-date-filter"><span>{t('dateTo')}</span><input type="date" value={dateTo} onChange={(event) => { setDateTo(event.target.value); setPage(1); }} /></label><button className="budget-text-link" type="button" onClick={() => { setSearch(''); setTypeFilter('all'); setCategoryFilter('all'); setDateFrom(''); setDateTo(''); setPage(1); }}>{t('clearFilters')}</button></div>
      <div className="budget-table-scroll"><table className="budget-transactions-table budget-transaction-list"><thead><tr>{(['date', 'description', 'category', 'type', 'amount'] as const).map((field) => <th key={field}><button type="button" onClick={() => toggleSort(field)}>{t(field)} <span>{sort.field === field ? (sort.direction === 'asc' ? '↑' : '↓') : '↕'}</span></button></th>)}<th>{t('actions')}</th></tr></thead><tbody>{visibleRows.map(({ row, index }) => <tr key={row.id ?? `${row.date}-${row.description}-${index}`}><td>{formatDate(row.date)}</td><td className="transaction-description">{transactionDescription(row.description, t)}</td><td>{categoryLabel(row.category)}</td><td><span className={`transaction-type ${row.type}`}>{t(row.type)}</span></td><td className={`transaction-amount ${row.type}`}>{row.amount > 0 ? '+' : '−'}{money(row.amount)}</td><td className="budget-row-actions"><button type="button" aria-label={t('edit')} onClick={() => startEdit(index)}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m16 4 4 4M4 20l4-.8L19.4 7.8a2.1 2.1 0 0 0-3-3L5 16.2 4 20Z"/></svg></button><button type="button" aria-label={t('delete')} onClick={() => void removeRow(index)}><TrashIcon /></button></td></tr>)}</tbody></table></div>
      {visibleRows.length === 0 && <p className="budget-empty-state">{t('noTransactions')}</p>}
      <div className="budget-pagination"><span>{t('totalTransactions', { count: filteredRows.length })}</span><div><button type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>‹</button><strong>{page}</strong><button type="button" disabled={page * pageSize >= filteredRows.length} onClick={() => setPage((current) => current + 1)}>›</button></div><label>{t('rowsPerPage')} <select value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setPage(1); }}><option>5</option><option>10</option><option>20</option></select></label></div>
    </section>
    {formOpen && <div className="budget-modal-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget && !saving) resetForm(); }}><form className="budget-modal" onSubmit={handleSave}><div className="budget-modal-title"><h2>{t(editingIndex === null ? 'addTransaction' : 'editTransaction')}</h2><button type="button" aria-label={t('close')} onClick={resetForm}>×</button></div><label>{t('type')}<div className="budget-type-choice"><button className={type === 'income' ? 'selected income' : ''} type="button" onClick={() => setType('income')}>{t('income')}</button><button className={type === 'expense' ? 'selected expense' : ''} type="button" onClick={() => setType('expense')}>{t('expense')}</button></div></label><label>{t('amount')}<input required min="0.01" step="0.01" type="number" value={amount} onChange={(event) => setAmount(event.target.value)} /></label><label>{t('category')}<select value={category} onChange={(event) => setCategory(event.target.value)} disabled={type === 'income'}>{categories.map((item) => <option key={item} value={item}>{t(item)}</option>)}</select></label><label>{t('date')}<input required type="date" value={dateValue} onChange={(event) => setDateValue(event.target.value)} /></label><label>{t('description')}<textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder={t('transactionNote')} /></label>{errorKey && <p className="budget-transaction-error" role="alert">{t(errorKey)}</p>}<div><button className="budget-cancel-button" type="button" onClick={resetForm}>{t('cancel')}</button><button className="budget-action-button" type="submit" disabled={saving}>{t(saving ? 'authSubmitting' : 'saveChanges')}</button></div></form></div>}
  </>;
}
