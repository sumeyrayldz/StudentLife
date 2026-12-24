import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { auth } from '../../firebase_auth';
import { saveUserRecord } from '../../services/firestore_service';
import { CategoryIcon } from './CategoryIcon';
import { categoryDefinitions, categoryIconForKey, categoryKeyFromName, categoryKeyForLimit } from './category-utils';
import './budgetSettings-page.css';

type CategoryLimit = { key: string; limit: number; amount: number; color: string; icon: string };
type AlertSettings = { category: boolean; threshold: boolean; newMonth: boolean };
type Props = {
  monthlyBudget: number;
  categoryLimits: Record<string, number>;
  categories: CategoryLimit[];
  onSave: (monthlyBudget: number, categoryLimits: Record<string, number>) => void;
  totalSpent: number;
  savedAlerts: AlertSettings;
  monthKey: string;
  currencyCode: string;
};

function TrashIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6" /></svg>;
}

function BudgetGaugeIcon() {
  return <svg aria-hidden="true" viewBox="0 0 64 64" fill="none"><path d="M8 45a24 24 0 0 1 48 0" stroke="#d9d1f3" strokeWidth="9" strokeLinecap="round" /><path d="M8 45a24 24 0 0 1 48 0" stroke="#7954d6" strokeWidth="7" strokeLinecap="round" strokeDasharray="66 100" /><path d="m32 43 1-27" stroke="#5333b0" strokeWidth="4" strokeLinecap="round" /><circle cx="32" cy="44" r="6" fill="#5333b0" /><circle cx="32" cy="44" r="2.5" fill="#f7f7f7" /></svg>;
}

function CurrencyIcon() {
  return <svg className="category-total-money-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><ellipse cx="8" cy="6" rx="4.5" ry="2.3" /><path d="M3.5 6v9c0 1.3 2 2.3 4.5 2.3s4.5-1 4.5-2.3V6M3.5 10.5c0 1.3 2 2.3 4.5 2.3s4.5-1 4.5-2.3M3.5 15c0 1.3 2 2.3 4.5 2.3" /><ellipse cx="16.5" cy="13" rx="4" ry="2" /><path d="M12.5 13v5c0 1.1 1.8 2 4 2s4-.9 4-2v-5m-8 2.5c0 1.1 1.8 2 4 2s4-.9 4-2" /></svg>;
}


export default function BudgetSettingsPage({ monthlyBudget, categoryLimits, categories, onSave, totalSpent, savedAlerts: incomingAlerts, monthKey, currencyCode }: Props) {
  const { t } = useTranslation();
  const [monthlyDraft, setMonthlyDraft] = useState(monthlyBudget);
  const [categoryDrafts, setCategoryDrafts] = useState(categoryLimits);
  const [monthlyEditing, setMonthlyEditing] = useState(false);
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategory, setNewCategory] = useState('');
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryLimit, setNewCategoryLimit] = useState('');
  const [categoryError, setCategoryError] = useState('');
  const [showBudgetLimitAlert, setShowBudgetLimitAlert] = useState(false);
  const [alerts, setAlerts] = useState(incomingAlerts);
  const [savedAlerts, setSavedAlerts] = useState(incomingAlerts);
  const [savedNotice, setSavedNotice] = useState(false);
  const [errorKey, setErrorKey] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setMonthlyDraft(monthlyBudget);
    setCategoryDrafts(categoryLimits);
  }, [monthlyBudget, categoryLimits]);

  useEffect(() => {
    setAlerts(incomingAlerts);
    setSavedAlerts(incomingAlerts);
  }, [incomingAlerts]);

  const rows = useMemo(() => {
    const builtIns = categoryDefinitions.filter((item) => categoryDrafts[item.key] !== -1).map((item) => ({ ...item, limit: categoryDrafts[item.key] ?? 0, amount: categories.find((category) => category.key === item.key)?.amount ?? 0, label: t(item.key) }));
    const customRows = Object.keys(categoryDrafts).filter((key) => key.startsWith('custom:') && categoryDrafts[key] >= 0).map((key) => { const definition = categoryDefinitions.find((item) => item.key === categoryKeyForLimit(key)); return { key, label: key.slice('custom:'.length), limit: categoryDrafts[key], amount: categories.find((category) => category.key === key)?.amount ?? 0, color: definition?.color ?? '#a65ce8', icon: definition?.icon ?? 'coins' }; });
    return [...builtIns, ...customRows];
  }, [categories, categoryDrafts, t]);

  const categoryLimitTotal = rows.reduce((sum, item) => sum + Math.max(0, Number(item.limit) || 0), 0);
  const totalUsagePercent = categoryLimitTotal > 0 ? Math.round(totalSpent / categoryLimitTotal * 100) : 0;
  const totalStatus = totalUsagePercent >= 75 ? 'attention' : 'normal';
  const overLimitRows = rows.filter((item) => item.limit > 0 && item.amount > item.limit);
  const now = new Date();
  const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const showCurrentMonthWarning = monthKey === currentMonthKey && overLimitRows.length > 0;

  const currency = (value: number) => new Intl.NumberFormat(t('english') === 'English' ? 'en-US' : 'tr-TR', { style: 'currency', currency: currencyCode, maximumFractionDigits: 0 }).format(value);
  const percentage = monthlyDraft > 0 ? Math.min(100, Math.round((totalSpent / monthlyDraft) * 100)) : 0;
  const hasChanges = monthlyDraft !== monthlyBudget || JSON.stringify(categoryDrafts) !== JSON.stringify(categoryLimits) || JSON.stringify(alerts) !== JSON.stringify(savedAlerts);

  const save = async () => {
    if (saving) return;
    setErrorKey('');
    setSaving(true);
    try {
      if (!auth?.currentUser) throw new Error('auth/not-signed-in');
      if (!Number.isFinite(monthlyDraft) || monthlyDraft < 0) throw new Error('invalid-monthly-budget');
      if (categoryLimitTotal > monthlyDraft) {
        setShowBudgetLimitAlert(true);
        return;
      }
      await saveUserRecord('budgetSettings', 'current', { monthlyBudget: monthlyDraft, categoryLimits: categoryDrafts, alerts });
      onSave(monthlyDraft, categoryDrafts);
      setMonthlyEditing(false);
      setSavedAlerts(alerts);
      setSavedNotice(true); window.setTimeout(() => setSavedNotice(false), 2500);
    } catch {
      setErrorKey('firestoreSaveError');
    } finally {
      setSaving(false);
    }
  };
  const toggleMonthlyEditing = () => {
    if (monthlyEditing) {
      void save();
      return;
    }
    setMonthlyEditing(true);
  };
  const addCategory = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!newCategory) return;
    const customName = newCategory === 'other' ? newCategoryName.trim() : '';
    const recognizedKey = customName ? categoryKeyFromName(customName) : undefined;
    const key = recognizedKey ?? (customName ? `custom:${customName}` : newCategory);
    const requestedLimit = Math.max(0, Number(newCategoryLimit) || 0);
    const normalizedCustomName = customName.toLocaleLowerCase('tr-TR').normalize('NFKC');
    const alreadyHasLimit = Number(categoryDrafts[key]) > 0 || Object.entries(categoryDrafts).some(([existingKey, limit]) => {
      if (Number(limit) <= 0) return false;
      if (categoryKeyForLimit(existingKey) === key) return true;
      return key.startsWith('custom:') && existingKey.startsWith('custom:') && existingKey.slice('custom:'.length).toLocaleLowerCase('tr-TR').normalize('NFKC') === normalizedCustomName;
    });
    if (alreadyHasLimit) {
      setCategoryError('categoryAlreadyHasLimit');
      return;
    }
    if (categoryLimitTotal + requestedLimit > monthlyDraft) {
      setShowBudgetLimitAlert(true);
      return;
    }
    setCategoryError('');
    setCategoryDrafts((current) => ({ ...current, [key]: requestedLimit }));
    setNewCategory(''); setNewCategoryName(''); setNewCategoryLimit(''); setAddingCategory(false);
  };

  return <div className="budget-settings-layout">
    <div className="budget-settings-top-grid">
      <section className="budget-settings-card monthly-limit-card">
        <div className="settings-card-title"><span className="settings-big-icon">▣</span><div><h2>{t('monthlyBudgetLimit')}</h2><p>{t('monthlyBudgetDescription')}</p></div></div>
        <div className="monthly-limit-bottom">{monthlyEditing ? <input className="monthly-limit-edit" aria-label={t('monthlyBudget')} type="number" min="0" value={monthlyDraft} onChange={(event) => setMonthlyDraft(Number(event.target.value))} /> : <strong>{currency(monthlyDraft)}</strong>}<button className="settings-outline-button" type="button" onClick={toggleMonthlyEditing} disabled={saving}>{monthlyEditing ? '✓' : '✎'} {t(monthlyEditing ? 'done' : 'editLimit')}</button></div>
      </section>
      <section className="budget-settings-card budget-progress-card">
        <div className="budget-progress-copy"><h2>{t('budgetSummaryThisMonth')}</h2><div className="budget-progress-line"><div className="budget-progress-track"><i style={{ width: `${percentage}%` }} /></div><strong>%{percentage}</strong></div><div className="budget-progress-legend"><span><i className="spent-key" />{t('spent')}: <b>{currency(totalSpent)}</b></span><span><i className="remaining-key" />{t('left')}: <b>{currency(Math.max(0, monthlyDraft - totalSpent))}</b></span></div></div>
        <div className="settings-calendar-illustration" aria-hidden="true"><span>🌿</span><div>📅<small>✓　✓　✓</small></div><b>🪙</b></div>
      </section>
    </div>

    <div className="budget-settings-bottom-grid">
      <div className="budget-settings-side-column">
        <section className="budget-settings-card alerts-card"><div className="settings-card-title"><span className="settings-big-icon">♧</span><div><h2>{t('budgetNotifications')}</h2><p>{t('manageBudgetAlerts')}</p></div></div><div className="alert-options">
          {(['category', 'threshold', 'newMonth'] as const).map((key) => <label className="alert-option" key={key}><span className="alert-symbol">{key === 'category' ? '♧' : key === 'threshold' ? '▥' : '▦'}</span><span>{t(`alert_${key}`)}</span><input type="checkbox" checked={alerts[key]} onChange={(event) => setAlerts((current) => ({ ...current, [key]: event.target.checked }))} /></label>)}
        </div></section>
        <aside className="budget-settings-info"><strong>ⓘ　{t('information')}</strong><p>{t('categoryLimitInfo')}</p></aside>
      </div>

      <section className="budget-settings-card category-limits-card">
        <div className="category-limits-heading"><div className="settings-card-title"><span className="settings-big-icon budget-category-gauge"><BudgetGaugeIcon /></span><div><h2>{t('categoryLimits')}</h2><p>{t('categoryLimitsDescription')}</p></div></div><button className="settings-outline-button" type="button" onClick={() => setAddingCategory((value) => !value)}>＋ {t('addCategory')}</button></div>
        {addingCategory && <form className="add-category-form" onSubmit={addCategory}><select autoFocus required value={newCategory} onChange={(event) => { setNewCategory(event.target.value); setNewCategoryName(''); setCategoryError(''); }} aria-label={t('category')}><option value="" disabled>{t('category')}</option>{categoryDefinitions.map(({ key }) => <option key={key} value={key}>{t(key)}</option>)}</select>{newCategory === 'other' && <input value={newCategoryName} onChange={(event) => { setNewCategoryName(event.target.value); setCategoryError(''); }} placeholder={t('optionalCategoryName')} />}<input required type="number" min="0" value={newCategoryLimit} onChange={(event) => setNewCategoryLimit(event.target.value)} placeholder={t('monthlyLimit')} /><button className="budget-action-button" type="submit">{t('add')}</button><button className="budget-cancel-button" type="button" onClick={() => { setAddingCategory(false); setNewCategory(''); setNewCategoryName(''); setNewCategoryLimit(''); setCategoryError(''); }}>{t('cancel')}</button>{categoryError && <p className="category-limit-error" role="alert">{t(categoryError)}</p>}</form>}
        <div className="category-settings-table-wrap"><table className="category-settings-table"><thead><tr><th>{t('category')}</th><th>{t('monthlyLimit')}</th><th>{t('spent')}</th><th>{t('usage')}</th><th>{t('status')}</th><th>{t('actions')}</th></tr></thead><tbody>{rows.map((item) => { const limit = categoryDrafts[item.key] ?? item.limit; const used = item.amount; const useRate = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0; const warning = useRate >= 75; const overLimit = limit > 0 && used > limit; return <tr key={item.key} className={overLimit ? 'is-over-limit' : ''}><td><span className="category-table-name"><i style={{ color: item.color, backgroundColor: `${item.color}20` }}><CategoryIcon icon={categoryIconForKey(item.key)} /></i>{item.label}</span></td><td><input className="category-limit-input" aria-label={`${t('monthlyLimit')} ${item.label}`} type="number" min="0" value={limit} onChange={(event) => { const nextValue = Math.max(0, Number(event.target.value) || 0); const nextTotal = categoryLimitTotal - Math.max(0, Number(limit) || 0) + nextValue; if (nextTotal > monthlyDraft && nextTotal > categoryLimitTotal) { setShowBudgetLimitAlert(true); return; } setCategoryError(''); setCategoryDrafts((current) => ({ ...current, [item.key]: nextValue })); }} disabled={editingCategory !== item.key} /></td><td>{currency(used)}</td><td><div className="category-usage-cell"><span><i style={{ width: `${useRate}%`, background: item.color }} /></span><b>%{useRate}</b></div></td><td><span className={`category-status ${warning ? 'warning' : ''}`}>{t(warning ? 'attention' : 'normal')}</span></td><td><div className="category-row-actions"><button type="button" aria-label={t('edit')} onClick={() => setEditingCategory((current) => current === item.key ? null : item.key)}>{editingCategory === item.key ? '✓' : '✎'}</button><button type="button" aria-label={t('delete')} onClick={() => setCategoryDrafts((current) => ({ ...current, [item.key]: -1 }))}><TrashIcon /></button>{overLimit && <span className="category-overlimit-icon" title="Category spending is over its limit." aria-label="Category spending is over its limit." role="img">!</span>}</div></td></tr>; })}</tbody><tfoot><tr className="category-total-row"><th scope="row"><span className="category-total-label"><span className="category-total-icon"><CurrencyIcon /></span>{t('total')}</span></th><td><strong>{currency(categoryLimitTotal)}</strong></td><td><strong>{currency(totalSpent)}</strong></td><td><div className="category-usage-cell category-total-usage"><span><i style={{ width: `${Math.min(totalUsagePercent, 100)}%`, backgroundColor: '#7047d4' }} /></span><b>%{totalUsagePercent}</b></div></td><td><span className={`category-status ${totalUsagePercent >= 75 ? 'warning' : ''}`}>{t(totalStatus)}</span></td><td /></tr></tfoot></table></div>
        {showCurrentMonthWarning && <div className="category-spending-alert" role="alert"><strong>{t('categoryOverLimitNotice')}</strong><ul>{overLimitRows.map((item) => <li key={item.key}>{item.label}: {currency(item.amount)} / {currency(item.limit)}</li>)}</ul></div>}
    <div className="budget-settings-save-row"><button className="budget-action-button" type="button" onClick={() => void save()} disabled={saving}>{t('saveChanges')}</button>{hasChanges && <span className="budget-unsaved-note">{t('unsavedChanges')}</span>}{savedNotice && <span className="settings-saved-message">✓ {t('saved')}</span>}{errorKey && <span className="budget-settings-error" role="alert">{t(errorKey)}</span>}</div>
      </section>
    </div>
    {showBudgetLimitAlert && <div className="budget-alert-backdrop"><section className="budget-alert-dialog" role="alertdialog" aria-modal="true" aria-label="Category limits cannot exceed your monthly budget."><button className="budget-alert-close" type="button" aria-label={t('close')} onClick={() => setShowBudgetLimitAlert(false)}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18" /></svg></button><span className="budget-alert-icon" aria-hidden="true">!</span><p>Category limits cannot exceed your monthly budget.</p></section></div>}
  </div>;
}
