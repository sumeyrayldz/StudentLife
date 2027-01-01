import { useMemo, useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { auth } from '../../firebase_auth';
import { updateUserRecord } from '../../services/firestore_service';
import { useUserRecords } from '../../hooks/useUserRecords';
import { transactionDescription } from '../budget/budget-data';
import AppLayout from '../../components/AppLayout';
import { formatStudyDuration } from '../../utils/formatStudyDuration';
import { taskDeadlineStatus } from '../../utils/taskDeadlineStatus';
import { foodDisplayName } from '../nutrition/foodDisplayName';
import { CategoryIcon } from '../budget/CategoryIcon';
import { categoryDefinitions, categoryIconForKey, categoryKeyForLimit } from '../budget/category-utils';
import './overview-dashboard.css';

type DataRecord = Record<string, unknown> & { id: string };
function ProgressRing({ value, tone }: { value: number; tone: string }) {
  return <span className={`overview-progress-ring ${tone}`} style={{ '--progress': `${value}%` } as CSSProperties}><b>{value}%</b></span>;
}

function MetricCard({ icon, tone, title, value, detail, progress }: { icon: string; tone: string; title: string; value: string; detail: string; progress: number }) {
  return <section className="overview-metric-card"><span className={`overview-metric-icon ${tone}`}>{icon}</span><div className="overview-metric-copy"><p>{title}</p><strong>{value}</strong><small>{detail}</small></div><ProgressRing value={progress} tone={tone} /></section>;
}

function PanelTitle({ icon, title, href }: { icon: string; title: string; href: string }) {
  const { t } = useTranslation();
  return <div className="overview-panel-heading"><h2><span>{icon === 'planned' ? <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3h9l4 4v14H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M14 3v5h5M8 12h8M8 16h8"/></svg> : icon}</span>{title}</h2><a href={href}>{t('seeAll')} <b>→</b></a></div>;
}

function asDate(value: unknown): Date | null {
  if (value && typeof value === 'object' && 'toDate' in value && typeof value.toDate === 'function') return (value.toDate as () => Date)();
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const result = new Date(value);
  return Number.isNaN(result.getTime()) ? null : result;
}

function recordDate(record: DataRecord, ...keys: string[]) {
  for (const key of keys) {
    const date = asDate(record[key]);
    if (date) return date;
  }
  return null;
}

function minutesFor(record: DataRecord) {
  const duration = Number(record.durationMinutes ?? record.duration ?? 0);
  if (duration > 0) return duration;
  const start = typeof record.startTime === 'string' ? record.startTime : '';
  const end = typeof record.endTime === 'string' ? record.endTime : '';
  const toMinutes = (time: string) => {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + (minutes || 0);
  };
  return start && end ? Math.max(0, toMinutes(end) - toMinutes(start)) : 0;
}

function textValue(record: DataRecord, ...keys: string[]) {
  for (const key of keys) if (typeof record[key] === 'string' && record[key]) return record[key] as string;
  return '';
}

export default function OverviewPage() {
  const [saveError, setSaveError] = useState(false);
  const { t, i18n } = useTranslation();
  const transactions = useUserRecords<DataRecord>('budgetTransactions');
  const budgetSettings = useUserRecords<DataRecord>('budgetSettings');
  const meals = useUserRecords<DataRecord>('meals');
  const sessions = useUserRecords<DataRecord>('studySessions');
  const tasksData = useUserRecords<DataRecord>('tasks');
  const plannedPurchasesData = useUserRecords<DataRecord>('plannedPurchases');
  const currentLanguage = i18n.resolvedLanguage?.startsWith('tr') ? 'tr' : 'en';
  const locale = currentLanguage === 'tr' ? 'tr-TR' : 'en-US';
  const now = new Date();
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const today = new Intl.DateTimeFormat(locale, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }).format(now);
  const userName = auth?.currentUser?.displayName || auth?.currentUser?.email || '';
  const settings = budgetSettings.records.find((item) => item.id === 'current');
  const monthlyBudget = Number(settings?.monthlyBudget ?? 0);
  const dailyCalorieGoal = Number(settings?.dailyCalorieGoal ?? 0);
  const dailyStudyGoal = Number(settings?.dailyStudyGoalMinutes ?? 0) || Math.round(Number(settings?.weeklyStudyGoalMinutes ?? 0) / 7);
  const currentMonthTransactions = transactions.records.filter((item) => typeof item.date === 'string' && item.date.startsWith(todayKey.slice(0, 7)));
  const monthExpenses = currentMonthTransactions.filter((item) => item.type === 'expense').reduce((sum, item) => sum + Math.abs(Number(item.amount) || 0), 0);
  const remaining = Math.max(0, monthlyBudget - monthExpenses);
  const monthBudgetProgress = monthlyBudget ? Math.min(100, Math.round(monthExpenses / monthlyBudget * 100)) : 0;
  const todaysMeals = meals.records.filter((item) => textValue(item, 'date', 'mealDate') === todayKey || recordDate(item, 'date', 'mealDate')?.toDateString() === now.toDateString());
  const todaysSessions = sessions.records.filter((item) => textValue(item, 'date', 'sessionDate') === todayKey || recordDate(item, 'date', 'sessionDate')?.toDateString() === now.toDateString());
  const calories = todaysMeals.reduce((sum, item) => sum + (Number(item.calories) || 0), 0);
  const completedTodaysSessions = todaysSessions.filter((item) => item.completed === true || item.source === 'timer');
  const studyMinutes = completedTodaysSessions.reduce((sum, item) => sum + minutesFor(item), 0);
  const plannedStudyMinutes = todaysSessions.reduce((sum, item) => sum + Number(item.plannedDurationMinutes || minutesFor(item)), 0);
  const effectiveStudyGoal = plannedStudyMinutes || dailyStudyGoal;
  const todaysTasks = useMemo(() => tasksData.records.filter((item) => {
    if (item.completed === true) return false;
    const due = recordDate(item, 'dueDate', 'due') ?? asDate(item.dueDate ?? item.due);
    return !due || due >= new Date(new Date().setHours(0, 0, 0, 0));
  }).sort((a, b) => (recordDate(a, 'dueDate', 'due')?.getTime() ?? Infinity) - (recordDate(b, 'dueDate', 'due')?.getTime() ?? Infinity)).slice(0, 3), [tasksData.records]);
  const completedTasks = tasksData.records.filter((task) => task.completed === true).length;
  const taskCompletionPercent = tasksData.records.length ? Math.round(completedTasks / tasksData.records.length * 100) : 0;
  const recentExpenses = [...transactions.records].filter((item) => item.type === 'expense').sort((a, b) => (recordDate(b, 'date')?.getTime() ?? 0) - (recordDate(a, 'date')?.getTime() ?? 0)).slice(0, 3);
  const recentMeals = [...meals.records].sort((a, b) => (recordDate(b, 'date', 'mealDate')?.getTime() ?? 0) - (recordDate(a, 'date', 'mealDate')?.getTime() ?? 0)).slice(0, 3);
  const plannedPurchases = plannedPurchasesData.records.filter(item => item.purchased !== true).slice(0, 3);
  const recentSessions = [...todaysSessions].sort((a, b) => textValue(a, 'startTime').localeCompare(textValue(b, 'startTime'))).slice(0, 3);
  const loading = transactions.loading || budgetSettings.loading || meals.loading || sessions.loading || tasksData.loading || plannedPurchasesData.loading;
  const error = transactions.error || budgetSettings.error || meals.error || sessions.error || tasksData.error || plannedPurchasesData.error;
  const currency = String(settings?.currency || localStorage.getItem('studentlife-currency') || 'TRY');
  const money = (amount: number) => new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);
  const dateLabel = (value: unknown) => {
    const date = asDate(value);
    return date ? new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' }).format(date) : '';
  };
  const handleTaskToggle = async (task: DataRecord) => {
    try {
      setSaveError(false);
      await updateUserRecord('tasks', task.id, { completed: task.completed !== true });
    } catch {
      setSaveError(true);
    }
  };

  return <AppLayout activePage="overview" pageTitle={t('overviewPageTitle')} mainClassName="overview-main">
    <div className="overview-dashboard">
<div className="overview-content">
        <section className="overview-welcome-banner"><div className="overview-welcome-copy"><h2>{t('greeting')}{userName ? `, ${userName}` : ''}! <span>👋</span></h2><p>{t('overviewWelcomeMessage')}</p><i /><div className="overview-date-line"><span>▦</span>{today}</div></div><img src="/images/studentlife-login-illustration.png" alt="" /></section>
        {error && <p className="app-data-error" role="alert">{t(error)}</p>}{saveError && <p className="app-data-error" role="alert">{t('firestoreSaveError')}</p>}
        {loading ? <p className="app-data-empty" role="status">{t('authSubmitting')}</p> : <>
          <div className="overview-summary-grid">
            <MetricCard icon="▣" tone="purple" title={t('remainingBudget')} value={money(remaining)} detail={`${t('of')} ${money(monthlyBudget)}`} progress={monthlyBudget ? Math.max(0, 100 - monthBudgetProgress) : 0} />
            <MetricCard icon="♡" tone="green" title={t('dailyCalories')} value={`${calories} kcal`} detail={dailyCalorieGoal ? `${t('of')} ${dailyCalorieGoal} kcal` : t('goalNotSet')} progress={dailyCalorieGoal ? Math.min(100, Math.round(calories / dailyCalorieGoal * 100)) : 0} />
            <MetricCard icon="♙" tone="blue" title={t('studyTimeToday')} value={formatStudyDuration(studyMinutes, currentLanguage === 'tr')} detail={effectiveStudyGoal ? `${t('completed')}: ${formatStudyDuration(studyMinutes, currentLanguage === 'tr')} / ${formatStudyDuration(effectiveStudyGoal, currentLanguage === 'tr')}` : `${completedTodaysSessions.length} ${t('studySessionsCount')}`} progress={effectiveStudyGoal ? Math.min(100, Math.round(studyMinutes / effectiveStudyGoal * 100)) : (completedTodaysSessions.length ? 100 : 0)} />
            <MetricCard icon="☑" tone="orange" title={t('tasksCompleted')} value={`${completedTasks} / ${tasksData.records.length}`} detail={t('tasksCompletionDetail', { percent: taskCompletionPercent })} progress={taskCompletionPercent} />
          </div>

          <div className="overview-feature-grid">
            <section className="overview-panel"><PanelTitle icon="▦" title={t('upcomingTasks')} href="/study-planner" /><div className="overview-task-list">{todaysTasks.map((task) => { const title = textValue(task, 'title', 'name', 'description'); const category = String(task.category ?? 'homework'); const dueStatus = taskDeadlineStatus(String(task.dueDate ?? task.due ?? ''), false); return <label className={`overview-task-row ${dueStatus}`} key={task.id}><span className="overview-list-icon">▤</span><span className="overview-task-copy"><b>{title}</b><small>{t('due')}: {dateLabel(task.dueDate ?? task.due)}</small></span><span className={`overview-task-tag ${category}`}>{t(category)}</span><input type="checkbox" checked={false} onChange={() => void handleTaskToggle(task)} aria-label={title} /></label>; })}{todaysTasks.length === 0 && <p className="app-data-empty">{t('noUpcomingTasks')}</p>}</div></section>
            <section className="overview-panel"><PanelTitle icon="▷" title={t('todaysStudySessions')} href="/study-planner" /><div className="overview-activity-list">{recentSessions.map((item) => <div key={item.id}><span className="overview-list-icon book">◫</span><p><b>{textValue(item, 'subject', 'course', 'title', 'name')}</b><small>{textValue(item, 'startTime')}{item.endTime ? ` – ${String(item.endTime)}` : ''}</small></p><strong>{formatStudyDuration(minutesFor(item), currentLanguage === 'tr')}</strong></div>)}{recentSessions.length === 0 && <p className="app-data-empty">{t('noStudySessions')}</p>}</div></section>
          </div>

          <div className="overview-activity-grid">
            <section className="overview-panel overview-planned-purchases"><PanelTitle icon="planned" title={currentLanguage === 'tr' ? 'Planlanan Alışverişler' : 'Planned Purchases'} href="/budget" /><div className="overview-activity-list">{plannedPurchases.map(item => { const key = String(item.category || 'other'); const color = categoryDefinitions.find(value => value.key === categoryKeyForLimit(key))?.color || '#7047d4'; return <div key={item.id}><span className="overview-planned-category-icon" style={{ color, backgroundColor: `${color}20` }}><CategoryIcon icon={categoryIconForKey(key)} /></span><p><b>{textValue(item, 'name', 'title')}</b><small>{key.startsWith('custom:') ? key.slice(7) : t(key)}{Number(item.estimatedPrice) > 0 ? ` · ${currentLanguage === 'tr' ? 'Tahmini' : 'Est.'}: ${money(Number(item.estimatedPrice))}` : ''}</small>{typeof item.priority === 'string' && item.priority && <span className={`overview-priority-tag priority-${item.priority}`}>{currentLanguage === 'tr' ? ({ low: 'Düşük', medium: 'Orta', high: 'Yüksek' }[item.priority] || item.priority) : item.priority[0].toUpperCase() + item.priority.slice(1)}</span>}</p></div>; })}{plannedPurchases.length === 0 && <p className="app-data-empty">{currentLanguage === 'tr' ? 'Planlanan alışveriş yok.' : 'No planned purchases.'}</p>}</div></section>
            <section className="overview-panel"><PanelTitle icon="▤" title={t('recentExpenses')} href="/budget" /><div className="overview-activity-list">{recentExpenses.map((item) => <div key={item.id}><span className="overview-list-icon">₺</span><p><b>{transactionDescription(textValue(item, 'description', 'title'), t)}</b><small>{dateLabel(item.date)}</small></p><strong className="expense-value">−{money(Math.abs(Number(item.amount) || 0))}</strong></div>)}{recentExpenses.length === 0 && <p className="app-data-empty">{t('noTransactions')}</p>}</div></section>
            <section className="overview-panel"><PanelTitle icon="♡" title={t('recentMeals')} href="/nutrition" /><div className="overview-activity-list">{recentMeals.map((item) => <div key={item.id}><span className="overview-meal-icon">{textValue(item, 'emoji') || '•'}</span><p><b>{foodDisplayName(item, currentLanguage === 'tr') || textValue(item, 'name', 'title', 'mealType')}</b><small>{dateLabel(item.date ?? item.mealDate)} {textValue(item, 'time')}</small></p><strong>{Number(item.calories) || 0} kcal</strong></div>)}</div></section>
          </div>
        </>}
      </div>
    </div>
  </AppLayout>;
}


