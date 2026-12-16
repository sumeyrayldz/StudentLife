import { useTranslation } from 'react-i18next';
import AppLayout from '../../components/AppLayout';
import { useUserRecords } from '../../hooks/useUserRecords';
import { formatStudyDuration } from '../../utils/formatStudyDuration';
import '../data-page.css';

type ReportRecord = Record<string, unknown> & { id: string; date?: string; type?: string; amount?: number; calories?: number; durationMinutes?: number; startTime?: string; endTime?: string; completed?: boolean };

function sessionMinutes(session: ReportRecord) {
  if (Number(session.durationMinutes) > 0) return Number(session.durationMinutes);
  if (!session.startTime || !session.endTime) return 0;
  const minutes = (value: string) => { const [hours, mins] = value.split(':').map(Number); return hours * 60 + (mins || 0); };
  return Math.max(0, minutes(session.endTime) - minutes(session.startTime));
}

export default function ReportsPage() {
  const { t, i18n } = useTranslation();
  const transactions = useUserRecords<ReportRecord>('budgetTransactions');
  const meals = useUserRecords<ReportRecord>('meals');
  const sessions = useUserRecords<ReportRecord>('studySessions');
  const tasks = useUserRecords<ReportRecord>('tasks');
  const goals = useUserRecords<ReportRecord>('goals');
  const now = new Date();
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const monthTransactions = transactions.records.filter((item) => item.date?.startsWith(month));
  const expenses = monthTransactions.filter((item) => item.type === 'expense').reduce((sum, item) => sum + Math.abs(Number(item.amount) || 0), 0);
  const income = monthTransactions.filter((item) => item.type === 'income').reduce((sum, item) => sum + Math.abs(Number(item.amount) || 0), 0);
  const calories = meals.records.filter((item) => item.date?.startsWith(month)).reduce((sum, item) => sum + (Number(item.calories) || 0), 0);
  const studyMinutes = sessions.records.filter((item) => item.date?.startsWith(month)).reduce((sum, item) => sum + sessionMinutes(item), 0);
  const completeTasks = tasks.records.filter((item) => item.completed === true).length;
  const completeGoals = goals.records.filter((item) => item.completed === true).length;
  const loading = transactions.loading || meals.loading || sessions.loading || tasks.loading || goals.loading;
  const error = transactions.error || meals.error || sessions.error || tasks.error || goals.error;
  const isTurkish = i18n.resolvedLanguage?.startsWith('tr') ?? false;
  const locale = isTurkish ? 'tr-TR' : 'en-US';
  const money = new Intl.NumberFormat(locale, { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 });

  return <AppLayout activePage="reports" pageTitle={t('reportsPageTitle')}><div className="data-page">
    <div className="data-page-heading"><span>{new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(new Date())}</span></div>
    {error && <p className="data-page-error" role="alert">{t(error)}</p>}
    {loading ? <p className="data-page-empty" role="status">{t('authSubmitting')}</p> : <div className="data-page-grid">
      <section className="data-page-card data-page-stat"><span>{t('totalExpenses')}</span><strong>{money.format(expenses)}</strong><small>{t('monthlyReport')}</small></section>
      <section className="data-page-card data-page-stat"><span>{t('totalIncome')}</span><strong>{money.format(income)}</strong><small>{t('monthlyReport')}</small></section>
      <section className="data-page-card data-page-stat"><span>{t('netBalance')}</span><strong>{money.format(income - expenses)}</strong><small>{t('monthlyReport')}</small></section>
      <section className="data-page-card data-page-stat"><span>{t('caloriesLogged')}</span><strong>{calories} kcal</strong><small>{meals.records.filter((item) => item.date?.startsWith(month)).length} {t('mealEntries')}</small></section>
      <section className="data-page-card data-page-stat"><span>{t('studyTimeTotal')}</span><strong>{formatStudyDuration(studyMinutes, isTurkish)}</strong><small>{sessions.records.filter((item) => item.date?.startsWith(month)).length} {t('studySessionsCount')}</small></section>
      <section className="data-page-card data-page-stat"><span>{t('tasksCompleted')}</span><strong>{completeTasks} / {tasks.records.length}</strong><small>{completeGoals} / {goals.records.length} {t('goalsCompleted')}</small></section>
    </div>}
  </div></AppLayout>;
}
