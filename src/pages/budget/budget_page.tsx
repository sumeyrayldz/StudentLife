import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { changeAppLanguage } from '../../i18n';
import AppLayout from '../../components/AppLayout';
import { auth } from '../../firebase_auth';
import { useUserRecords } from '../../hooks/useUserRecords';
import type { BudgetTransaction } from './budget-data';
import './budget-page.css';

type IconName = 'wallet' | 'income' | 'expense' | 'coins' | 'calendar' | 'distribution' | 'chart' | 'list' | 'target' | 'food' | 'bus' | 'home' | 'game' | 'bell' | 'user' | 'chevron' | 'arrow';
type Category = { key: string; amount: number; color: string; icon: 'food' | 'bus' | 'home' | 'game' | 'coins'; limit: number };
const BudgetSettingsPage = lazy(() => import('./budgetSettings_page'));
const TransactionPage = lazy(() => import('./transaction_page'));
const categoryDefaults = [
  { key: 'foodAndBeverage', color: '#7653d5', icon: 'food' as const },
  { key: 'transportation', color: '#4e9cf4', icon: 'bus' as const },
  { key: 'housing', color: '#58c68c', icon: 'home' as const },
  { key: 'entertainment', color: '#ffcc48', icon: 'game' as const },
  { key: 'other', color: '#f17aa8', icon: 'coins' as const },
];
const categoryLabel = (key: string, t: (value: string) => string) => key.startsWith('custom:') ? key.slice('custom:'.length) : t(key);

function Icon({ name }: { name: IconName }) {
  const drawings = {
    wallet: <><rect x="3" y="6" width="18" height="14" rx="2" /><path d="M7 6V4h10v2M3 11h18M15 14h3" /></>, income: <><path d="M7 17 17 7M8 7h9v9" /></>, expense: <><path d="M7 7 17 17M8 17h9V8" /></>,
    coins: <><ellipse cx="9" cy="7" rx="6" ry="3" /><path d="M3 7v4c0 1.7 2.7 3 6 3s6-1.3 6-3V7M3 11v4c0 1.7 2.7 3 6 3 1.1 0 2.1-.1 3-.4" /><ellipse cx="16" cy="16" rx="5" ry="2.5" /><path d="M11 16v3c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5v-3" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>, distribution: <><path d="M12 3a9 9 0 1 0 9 9h-9z" /><path d="M15 3.5V9h5.5A9 9 0 0 0 15 3.5Z" /></>,
    chart: <path d="M4 20h16M6 17v-6h3v6M11 17V5h3v12M16 17V9h3v8" />, list: <><path d="M9 6h12M9 12h12M9 18h12" /><circle cx="4" cy="6" r="1" /><circle cx="4" cy="12" r="1" /><circle cx="4" cy="18" r="1" /></>, target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /><path d="m13 11 7-7" /></>,
    food: <><path d="M4 3v7M7 3v7M10 3v7M7 10v11M17 3v18M17 3c3 2 3 6 0 8" /></>, bus: <><rect x="4" y="3" width="16" height="16" rx="3" /><path d="M4 11h16M8 19l-2 2M16 19l2 2M8 7h.01M16 7h.01" /><circle cx="8" cy="15" r="1" /><circle cx="16" cy="15" r="1" /></>, home: <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-6v-7h-4v7H4a1 1 0 0 1-1-1z" />, game: <><path d="M6 9h12a4 4 0 0 1 3.8 5.2l-1 3.2a2.5 2.5 0 0 1-4.1 1.1L14 16h-4l-2.7 2.5a2.5 2.5 0 0 1-4.1-1.1l-1-3.2A4 4 0 0 1 6 9Z" /><path d="M7 12v4M5 14h4M16 13h.01M18 15h.01" /></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></>, user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>, chevron: <path d="m6 9 6 6 6-6" />, arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
  };
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{drawings[name]}</svg>;
}

function SummaryCard({ title, amount, icon, tone }: { title: string; amount: string; icon: IconName; tone: string }) {
  return <section className="budget-summary-card"><span className={`budget-summary-icon ${tone}`}><Icon name={icon} /></span><div><p>{title}</p><strong>{amount}</strong></div></section>;
}

function CategoryDonut({ categories, total, t, money }: { categories: Category[]; total: number; t: (key: string) => string; money: (value: number) => string }) {
  let offset = 0;
  const segments = categories.filter((item) => item.amount > 0).map((item) => {
    const start = offset;
    const share = item.amount / total * 100;
    offset += share;
    return `${item.color} ${start}% ${offset}%`;
  }).join(', ');
  return total > 0 ? <div className="budget-donut-layout">
    <div className="budget-category-donut" style={{ background: `conic-gradient(${segments})` }}><div className="budget-donut-hole"><strong>{money(total)}</strong><span>{t('totalExpenses')}</span></div></div>
    <div className="budget-category-legend">{categories.filter((item) => item.amount > 0).map((item) => <div className="budget-legend-row" key={item.key}><i style={{ backgroundColor: item.color }} /><span>{categoryLabel(item.key, t)}</span><strong>{money(item.amount)}</strong><small>({Math.round(item.amount / total * 100)}%)</small></div>)}</div>
  </div> : <p className="app-data-empty">{t('noTransactions')}</p>;
}

function ExpensesChart({ rows, period, t, money, locale, displayedMonth }: { rows: BudgetTransaction[]; period: 'weekly' | 'monthly'; t: (key: string) => string; money: (value: number) => string; locale: string; displayedMonth: Date }) {
  const now = new Date();
  const count = period === 'weekly' ? 7 : 5;
  const anchor = period === 'weekly' && displayedMonth.getMonth() === now.getMonth() && displayedMonth.getFullYear() === now.getFullYear()
    ? now
    : new Date(displayedMonth.getFullYear(), displayedMonth.getMonth() + 1, 0);
  const bins = Array.from({ length: count }, (_, index) => {
    const start = period === 'weekly' ? new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - (6 - index)) : new Date(displayedMonth.getFullYear(), displayedMonth.getMonth(), 1 + index * 7);
    const end = period === 'weekly' ? new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1) : new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7);
    const key = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
    const value = rows.filter((row) => row.type === 'expense' && row.date >= key && new Date(`${row.date}T12:00:00`) < end).reduce((sum, row) => sum + Math.abs(Number(row.amount) || 0), 0);
    return { start, value };
  });
  const maximum = Math.max(100, ...bins.map((bin) => bin.value));
  const axisMax = Math.ceil(maximum / 100) * 100;
  const bottom = 174; const height = 158; const left = 48; const width = 345 / count;
  return bins.some((bin) => bin.value > 0) ? <svg className="budget-expenses-svg" viewBox="0 0 410 220" role="img" aria-label={t(period === 'weekly' ? 'weeklyExpenses' : 'monthlyExpenses')}>
    {[0, 1, 2, 3, 4].map((tick) => { const value = axisMax * tick / 4; const y = bottom - tick / 4 * height; return <g key={tick}><line x1="42" y1={y} x2="397" y2={y} className="budget-chart-gridline" /><text x="34" y={y + 4} textAnchor="end" className="budget-chart-axis-label">{Math.round(value).toLocaleString(locale)}</text></g>; })}
    {bins.map((bin, index) => { const barHeight = bin.value / axisMax * height; const x = left + index * width + width * 0.2; const dateText = period === 'weekly' ? new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(bin.start) : t('weekNumber', { number: index + 1 }); return <g key={bin.start.toISOString()}><text x={x + width * .3} y={bottom - barHeight - 7} textAnchor="middle" className="budget-chart-value">{money(bin.value)}</text><rect x={x} y={bottom - barHeight} width={width * .6} height={Math.max(0, barHeight)} rx="5" className="budget-chart-bar" /><text x={x + width * .3} y="198" textAnchor="middle" className="budget-chart-axis-label">{dateText}</text></g>; })}
  </svg> : <p className="app-data-empty">{t('noTransactions')}</p>;
}

export default function BudgetPage() {
  const { t, i18n } = useTranslation();
  const [languageOpen, setLanguageOpen] = useState(false);
  const [period, setPeriod] = useState<'weekly' | 'monthly'>('weekly');
  const [section, setSection] = useState<'overview' | 'transactions' | 'settings'>('overview');
  const [monthOffset, setMonthOffset] = useState(0);
  const [menu, setMenu] = useState<'notifications' | 'profile' | null>(null);
  const transactionData = useUserRecords<BudgetTransaction & Record<string, unknown>>('budgetTransactions');
  const settingsData = useUserRecords<Record<string, unknown>>('budgetSettings');
  const notifications = useUserRecords<Record<string, unknown>>('notifications');
  const [savedLimit, setSavedLimit] = useState(0);
  const [savedLimits, setSavedLimits] = useState<Record<string, number>>({});
  const lang = i18n.resolvedLanguage?.startsWith('tr') ? 'tr' : 'en';
  const locale = lang === 'tr' ? 'tr-TR' : 'en-US';
  const money = (value: number) => `${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(Math.abs(value))} ₺`;
  const date = (value: string) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`));
  const currentMonth = new Date();
  const displayedMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + monthOffset, 1);
  const monthKey = `${displayedMonth.getFullYear()}-${String(displayedMonth.getMonth() + 1).padStart(2, '0')}`;
  const monthLabel = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(displayedMonth);
  const rows = transactionData.records;
  const monthRows = rows.filter((row) => row.date?.startsWith(monthKey));
  const expenses = monthRows.filter((item) => item.type === 'expense').reduce((sum, item) => sum + Math.abs(Number(item.amount) || 0), 0);
  const income = monthRows.filter((item) => item.type === 'income').reduce((sum, item) => sum + Math.abs(Number(item.amount) || 0), 0);
  const remaining = Math.max(0, savedLimit - expenses);
  const spentPercent = savedLimit ? Math.min(100, Math.round(expenses / savedLimit * 100)) : 0;
  const categories = useMemo<Category[]>(() => {
    const totals = new Map<string, number>();
    monthRows.filter((item) => item.type === 'expense').forEach((item) => totals.set(item.category, (totals.get(item.category) ?? 0) + Math.abs(Number(item.amount) || 0)));
    const keys = new Set([...categoryDefaults.map((item) => item.key), ...Object.keys(savedLimits), ...totals.keys()]);
    return [...keys].filter((key) => savedLimits[key] !== -1).map((key) => {
      const base = categoryDefaults.find((item) => item.key === key) ?? { color: '#a65ce8', icon: 'coins' as const };
      return { key, amount: totals.get(key) ?? 0, limit: savedLimits[key] ?? 0, ...base };
    });
  }, [monthRows, savedLimits]);
  const saveBudgetSettings = useCallback((monthlyBudget: number, categoryLimits: Record<string, number>) => {
    setSavedLimit(monthlyBudget);
    setSavedLimits(categoryLimits);
  }, []);

  useEffect(() => {
    const settings = settingsData.records.find((item) => item.id === 'current');
    setSavedLimit(Number(settings?.monthlyBudget) || 0);
    setSavedLimits((settings?.categoryLimits as Record<string, number> | undefined) ?? {});
  }, [settingsData.records]);

  return <AppLayout activePage="budget" mainClassName="budget-main"><div className="budget-page">
    <header className="budget-topbar"><h1>{t('budgetPageTitle')}</h1><div className="budget-toolbar">
      <div className="budget-language-wrap"><button className="budget-language-button" type="button" onClick={() => setLanguageOpen((open) => !open)} aria-expanded={languageOpen}><span>{lang === 'en' ? '🇬🇧' : '🇹🇷'}</span><span>{lang.toUpperCase()}</span><Icon name="chevron" /></button>{languageOpen && <div className="budget-language-menu"><button type="button" onClick={() => { changeAppLanguage('en'); setLanguageOpen(false); }}>🇬🇧 {t('english')}</button><button type="button" onClick={() => { changeAppLanguage('tr'); setLanguageOpen(false); }}>🇹🇷 {t('turkish')}</button></div>}</div>
      <span className="budget-toolbar-separator" /><div className="budget-popover-wrap"><button className="budget-top-icon" type="button" aria-label={t('notifications')} onClick={() => setMenu(menu === 'notifications' ? null : 'notifications')}><Icon name="bell" />{notifications.records.some((item) => item.read !== true) && <i />}</button>{menu === 'notifications' && <div className="budget-popover"><strong>{t('notifications')}</strong>{notifications.records.length ? notifications.records.slice(0, 5).map((item) => <p key={item.id}>{String(item.message ?? item.title ?? '')}</p>) : <p>{t('noNotifications')}</p>}</div>}</div>
      <div className="budget-popover-wrap"><button className="budget-profile" type="button" aria-label={t('profile')} onClick={() => setMenu(menu === 'profile' ? null : 'profile')}><span><Icon name="user" /></span><b>{auth?.currentUser?.displayName || auth?.currentUser?.email}</b><Icon name="chevron" /></button>{menu === 'profile' && <div className="budget-popover"><strong>{auth?.currentUser?.displayName || auth?.currentUser?.email}</strong><button type="button" onClick={async () => { const { logoutFromApp } = await import('../../services/auth_service'); await logoutFromApp(); window.location.assign('/login'); }}>{t('signOut')}</button></div>}</div>
    </div></header>

    <div className="budget-content">
      <div className="budget-subnav-row"><nav className="budget-subnav" aria-label={t('budgetPageTitle')}><button className={section === 'overview' ? 'is-active' : ''} type="button" onClick={() => setSection('overview')}><Icon name="chart" />{t('budgetOverview')}</button><button className={section === 'transactions' ? 'is-active' : ''} type="button" onClick={() => setSection('transactions')}><Icon name="list" />{t('transactions')}</button><button className={section === 'settings' ? 'is-active' : ''} type="button" onClick={() => setSection('settings')}><Icon name="target" />{t('budgetSettings')}</button></nav><div className="budget-subnav-actions"><div className="budget-month-selector"><button type="button" aria-label={t('previousMonth')} onClick={() => setMonthOffset((offset) => offset - 1)}>‹</button><span><Icon name="calendar" />{monthLabel}</span><button type="button" aria-label={t('nextMonth')} disabled={monthOffset >= 0} onClick={() => setMonthOffset((offset) => Math.min(0, offset + 1))}>›</button></div></div></div>

      {section === 'overview' && <>
        {(transactionData.error || settingsData.error) && <p className="app-data-error" role="alert">{t(transactionData.error || settingsData.error)}</p>}
        {(transactionData.loading || settingsData.loading) ? <p className="app-data-empty" role="status">{t('authSubmitting')}</p> : <>
          <div className="budget-summary-grid"><SummaryCard title={t('monthlyBudget')} amount={money(savedLimit)} icon="wallet" tone="purple" /><SummaryCard title={t('totalIncome')} amount={money(income)} icon="income" tone="green" /><SummaryCard title={t('totalExpenses')} amount={money(expenses)} icon="expense" tone="rose" /><SummaryCard title={t('remainingBudget')} amount={money(remaining)} icon="coins" tone="purple" /></div>
          <div className="budget-charts-grid">
            <section className="budget-panel budget-usage-panel"><h2><Icon name="calendar" />{t('budgetUsage')}</h2><div className="budget-usage-content"><div className="budget-usage-ring" style={{ background: `conic-gradient(#7653d5 ${spentPercent}%, #e2dcff ${spentPercent}% 100%)` }}><span>{spentPercent}%</span></div><div className="budget-usage-details"><strong>{money(remaining)} <small>/ {money(savedLimit)}</small></strong><span>{t('remainingBudget')}</span><p><i className="spent-dot" />{t('spent')}: {money(expenses)} <small>({spentPercent}%)</small></p><p><i className="left-dot" />{t('left')}: {money(remaining)} <small>({100 - spentPercent}%)</small></p></div></div></section>
            <section className="budget-panel budget-distribution-panel"><h2><Icon name="distribution" />{t('categoryExpenseDistribution')}</h2><CategoryDonut categories={categories} total={expenses} t={t} money={money} /></section>
            <section className="budget-panel budget-weekly-panel"><div className="budget-panel-heading"><h2><Icon name="chart" />{t(period === 'weekly' ? 'weeklyExpenses' : 'monthlyExpenses')}</h2><div className="budget-period-toggle"><button className={period === 'weekly' ? 'is-active' : ''} type="button" onClick={() => setPeriod('weekly')}>{t('weekly')}</button><button className={period === 'monthly' ? 'is-active' : ''} type="button" onClick={() => setPeriod('monthly')}>{t('monthly')}</button></div></div><ExpensesChart rows={rows} t={t} money={money} period={period} locale={locale} displayedMonth={displayedMonth} /></section>
          </div>
          <div className="budget-details-grid">
            <section className="budget-panel budget-transactions-panel"><div className="budget-panel-heading"><h2><Icon name="list" />{t('recentTransactions')}</h2><button className="budget-text-link" type="button" onClick={() => setSection('transactions')}>{t('seeAll')} <Icon name="arrow" /></button></div><div className="budget-table-scroll"><table className="budget-transactions-table"><thead><tr><th>{t('date')}</th><th>{t('description')}</th><th>{t('category')}</th><th>{t('type')}</th><th>{t('amount')}</th></tr></thead><tbody>{monthRows.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4).map((item) => <tr key={item.id}><td>{date(item.date)}</td><td className="transaction-description">{item.description}</td><td>{categoryLabel(item.category, t)}</td><td><span className={`transaction-type ${item.type}`}>{t(item.type)}</span></td><td className={`transaction-amount ${item.type}`}>{item.amount > 0 ? '+' : '−'}{money(item.amount)}</td></tr>)}</tbody></table>{monthRows.length === 0 && <p className="app-data-empty">{t('noTransactions')}</p>}</div></section>
            <section className="budget-panel budget-limits-panel"><div className="budget-panel-heading"><h2><Icon name="target" />{t('categoryLimits')}</h2><button className="budget-text-link" type="button" onClick={() => setSection('settings')}>{t('adjust')} <Icon name="arrow" /></button></div><div className="budget-limit-list">{categories.filter((item) => item.limit > 0).slice(0, 4).map((item) => { const percent = Math.min(100, Math.round(item.amount / item.limit * 100)); return <div className="budget-limit-row" key={item.key}><span className={`budget-limit-icon ${item.key}`}><Icon name={item.icon} /></span><span className="budget-limit-name">{categoryLabel(item.key, t)}</span><div className="budget-limit-progress-group"><span>{money(item.amount)} / {money(item.limit)}</span><div className="budget-limit-track"><i style={{ width: `${percent}%`, backgroundColor: item.color }} /></div></div><strong className="budget-limit-percent">{percent}%</strong></div>; })}{categories.every((item) => item.limit <= 0) && <p className="app-data-empty">{t('noCategoryLimits')}</p>}</div></section>
          </div>
        </>}
      </>}
      {section === 'transactions' && <Suspense fallback={<p>{t('authSubmitting')}</p>}><TransactionPage rows={rows} monthlyBudget={savedLimit} categories={categories.map((item) => item.key)} monthKey={monthKey} /></Suspense>}
      {section === 'settings' && <Suspense fallback={<p>{t('authSubmitting')}</p>}><BudgetSettingsPage monthlyBudget={savedLimit} categoryLimits={savedLimits} categories={categories} onSave={saveBudgetSettings} totalSpent={expenses} /></Suspense>}
    </div>
  </div></AppLayout>;
}
