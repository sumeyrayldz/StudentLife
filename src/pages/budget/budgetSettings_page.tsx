import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../../firebase_auth';
import { getUserRecord, saveUserRecord } from '../../services/firestore_service';
import './budgetSettings-page.css';

type CategoryLimit = { key: string; limit: number; amount: number; color: string; icon: string };
type Props = {
  monthlyBudget: number;
  categoryLimits: Record<string, number>;
  categories: CategoryLimit[];
  onSave: (monthlyBudget: number, categoryLimits: Record<string, number>) => void;
  totalSpent: number;
};

const iconFor = (key: string) => ({ foodAndBeverage: '🍴', transportation: '🚌', housing: '⌂', entertainment: '🎮', other: '▣' }[key] ?? '◈');

export default function BudgetSettingsPage({ monthlyBudget, categoryLimits, categories, onSave, totalSpent }: Props) {
  const { t } = useTranslation();
  const [monthlyDraft, setMonthlyDraft] = useState(monthlyBudget);
  const [categoryDrafts, setCategoryDrafts] = useState(categoryLimits);
  const [monthlyEditing, setMonthlyEditing] = useState(false);
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategory, setNewCategory] = useState('');
  const [newCategoryLimit, setNewCategoryLimit] = useState('');
  const [alerts, setAlerts] = useState({ category: false, threshold: false, newMonth: false });
  const [savedAlerts, setSavedAlerts] = useState({ category: false, threshold: false, newMonth: false });
  const [savedNotice, setSavedNotice] = useState(false);
  const [errorKey, setErrorKey] = useState('');

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, async (user) => {
      if (!user) return;
      try {
        const settings = await getUserRecord<{ monthlyBudget?: number; categoryLimits?: Record<string, number>; alerts?: typeof alerts }>('budgetSettings', 'current');
        if (settings) {
          setMonthlyDraft(settings.monthlyBudget ?? monthlyBudget);
          setCategoryDrafts(settings.categoryLimits ?? categoryLimits);
          const saved = settings.alerts ?? { category: false, threshold: false, newMonth: false };
          setAlerts(saved);
          setSavedAlerts(saved);
          onSave(settings.monthlyBudget ?? monthlyBudget, settings.categoryLimits ?? categoryLimits);
        }
      } catch {
        setErrorKey('firestoreLoadError');
      }
    });
  }, [onSave]);

  const rows = useMemo(() => {
    const builtIns = categories.filter((item) => categoryDrafts[item.key] !== -1).map((item) => ({ ...item, label: t(item.key) }));
    const customRows = Object.keys(categoryDrafts).filter((key) => key.startsWith('custom:') && categoryDrafts[key] >= 0 && !builtIns.some((item) => item.key === key)).map((key) => ({ key, label: key.slice('custom:'.length), limit: categoryDrafts[key], amount: 0, color: '#a65ce8', icon: '◈' }));
    return [...builtIns, ...customRows];
  }, [categories, categoryDrafts, t]);

  const currency = (value: number) => `₺${new Intl.NumberFormat(t('english') === 'English' ? 'en-US' : 'tr-TR', { maximumFractionDigits: 0 }).format(value)}`;
  const percentage = monthlyDraft > 0 ? Math.min(100, Math.round((totalSpent / monthlyDraft) * 100)) : 0;
  const hasChanges = monthlyDraft !== monthlyBudget || JSON.stringify(categoryDrafts) !== JSON.stringify(categoryLimits) || JSON.stringify(alerts) !== JSON.stringify(savedAlerts);

  const save = async () => {
    setErrorKey('');
    try {
      if (!auth?.currentUser) throw new Error('auth/not-signed-in');
      await saveUserRecord('budgetSettings', 'current', { monthlyBudget: monthlyDraft, categoryLimits: categoryDrafts, alerts });
      onSave(monthlyDraft, categoryDrafts);
      setSavedAlerts(alerts);
      setSavedNotice(true); window.setTimeout(() => setSavedNotice(false), 2500);
    } catch {
      setErrorKey('firestoreSaveError');
    }
  };
  const addCategory = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = newCategory.trim();
    if (!name) return;
    const key = `custom:${name}`;
    setCategoryDrafts((current) => ({ ...current, [key]: Math.max(0, Number(newCategoryLimit) || 0) }));
    setNewCategory(''); setNewCategoryLimit(''); setAddingCategory(false);
  };

  return <div className="budget-settings-layout">
    <div className="budget-settings-top-grid">
      <section className="budget-settings-card monthly-limit-card">
        <div className="settings-card-title"><span className="settings-big-icon">▣</span><div><h2>{t('monthlyBudgetLimit')}</h2><p>{t('monthlyBudgetDescription')}</p></div></div>
        <div className="monthly-limit-bottom">{monthlyEditing ? <input className="monthly-limit-edit" aria-label={t('monthlyBudget')} type="number" min="0" value={monthlyDraft} onChange={(event) => setMonthlyDraft(Number(event.target.value))} /> : <strong>{currency(monthlyDraft)}</strong>}<button className="settings-outline-button" type="button" onClick={() => setMonthlyEditing((value) => !value)}>{monthlyEditing ? '✓' : '✎'} {t(monthlyEditing ? 'done' : 'editLimit')}</button></div>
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
        <div className="category-limits-heading"><div className="settings-card-title"><span className="settings-big-icon">▱</span><div><h2>{t('categoryLimits')}</h2><p>{t('categoryLimitsDescription')}</p></div></div><button className="settings-outline-button" type="button" onClick={() => setAddingCategory((value) => !value)}>＋ {t('addCategory')}</button></div>
        {addingCategory && <form className="add-category-form" onSubmit={addCategory}><input autoFocus required value={newCategory} onChange={(event) => setNewCategory(event.target.value)} placeholder={t('categoryName')} /><input required type="number" min="0" value={newCategoryLimit} onChange={(event) => setNewCategoryLimit(event.target.value)} placeholder={t('monthlyLimit')} /><button className="budget-action-button" type="submit">{t('add')}</button><button className="budget-cancel-button" type="button" onClick={() => setAddingCategory(false)}>{t('cancel')}</button></form>}
        <div className="category-settings-table-wrap"><table className="category-settings-table"><thead><tr><th>{t('category')}</th><th>{t('monthlyLimit')}</th><th>{t('spent')}</th><th>{t('usage')}</th><th>{t('status')}</th><th>{t('actions')}</th></tr></thead><tbody>{rows.map((item) => { const limit = categoryDrafts[item.key] ?? item.limit; const used = item.amount; const useRate = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0; const warning = useRate >= 75; return <tr key={item.key}><td><span className="category-table-name"><i style={{ color: item.color, backgroundColor: `${item.color}20` }}>{iconFor(item.key)}</i>{item.label}</span></td><td><input className="category-limit-input" aria-label={`${t('monthlyLimit')} ${item.label}`} type="number" min="0" value={limit} onChange={(event) => setCategoryDrafts((current) => ({ ...current, [item.key]: Number(event.target.value) }))} disabled={editingCategory !== item.key} /></td><td>{currency(used)}</td><td><div className="category-usage-cell"><span><i style={{ width: `${useRate}%`, background: item.color }} /></span><b>%{useRate}</b></div></td><td><span className={`category-status ${warning ? 'warning' : ''}`}>{t(warning ? 'attention' : 'normal')}</span></td><td><div className="category-row-actions"><button type="button" aria-label={t('edit')} onClick={() => setEditingCategory((current) => current === item.key ? null : item.key)}>{editingCategory === item.key ? '✓' : '✎'}</button><button type="button" aria-label={t('delete')} onClick={() => setCategoryDrafts((current) => ({ ...current, [item.key]: -1 }))}>⌫</button></div></td></tr>; })}</tbody></table></div>
    <div className="budget-settings-save-row"><button className="budget-action-button" type="button" onClick={() => void save()}>{t('saveChanges')}</button>{hasChanges && <span className="budget-unsaved-note">{t('unsavedChanges')}</span>}{savedNotice && <span className="settings-saved-message">✓ {t('saved')}</span>}{errorKey && <span className="budget-settings-error" role="alert">{t(errorKey)}</span>}</div>
      </section>
    </div>
  </div>;
}
