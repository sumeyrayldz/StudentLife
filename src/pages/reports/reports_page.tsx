import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import AppLayout from '../../components/AppLayout';
import { useUserRecords } from '../../hooks/useUserRecords';
import { formatStudyDuration } from '../../utils/formatStudyDuration';
import './reports-page.css';

type ReportRecord = Record<string, unknown> & { id: string; date?: string; type?: string; amount?: number; category?: string; calories?: number; protein?: number; carbohydrates?: number; fat?: number; durationMinutes?: number; startTime?: string; endTime?: string; subject?: string; title?: string; name?: string; completed?: boolean; target?: number; targetMinutes?: number; weeklyTarget?: number };
function ReportModuleIcon({ name }: { name: 'budget' | 'nutrition' | 'study' }) {
  const drawing = name === 'budget'
    ? <><rect x="3" y="6" width="18" height="14" rx="2" /><path d="M7 6V4h10v2M3 11h18M15 14h3" /></>
    : name === 'nutrition'
      ? <><path d="M12 21s-8-4.6-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6.4-8 11-8 11Z" /><path d="M12 7c0-2 1.2-3.5 3.5-4" /></>
      : <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18M8 14h2M14 14h2M8 18h2" /></>;
  return <svg aria-hidden="true" className="reports-card-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{drawing}</svg>;
}
const dateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const shiftDate = (date: Date, days: number) => { const next = new Date(date); next.setDate(next.getDate() + days); return next; };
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
  const goals = useUserRecords<ReportRecord>('goals');
  const courses = useUserRecords<ReportRecord>('courses');
  const appSettings = useUserRecords<ReportRecord>('budgetSettings');
  const savedSettings = appSettings.records.find((item) => item.id === 'current');
  const tr = i18n.resolvedLanguage?.startsWith('tr') ?? false;
  const locale = tr ? 'tr-TR' : 'en-US';
  const today = dateKey(new Date());
  const [period, setPeriod] = useState<'weekly' | 'monthly'>('weekly');
  const [dateFrom, setDateFrom] = useState(() => dateKey(shiftDate(new Date(), -6)));
  const [dateTo, setDateTo] = useState(today);
  const dailyCalorieTarget = Number(savedSettings?.dailyCalorieGoal) || Number(localStorage.getItem('nutritionDailyTarget')) || 0;
  const from = dateFrom <= dateTo ? dateFrom : dateTo;
  const to = dateFrom <= dateTo ? dateTo : dateFrom;
  const dayCount = Math.max(1, Math.round((new Date(`${to}T12:00:00`).getTime() - new Date(`${from}T12:00:00`).getTime()) / 86400000) + 1);
  const previousFrom = dateKey(shiftDate(new Date(`${from}T12:00:00`), -dayCount));
  const previousTo = dateKey(shiftDate(new Date(`${from}T12:00:00`), -1));
  const inRange = (item: ReportRecord, start = from, end = to) => Boolean(item.date && item.date >= start && item.date <= end);
  const currentTransactions = transactions.records.filter((item) => inRange(item));
  const previousTransactions = transactions.records.filter((item) => inRange(item, previousFrom, previousTo));
  const currentMeals = meals.records.filter((item) => inRange(item));
  const previousMeals = meals.records.filter((item) => inRange(item, previousFrom, previousTo));
  const currentSessions = sessions.records.filter((item) => inRange(item) && (item.completed === true || item.source === 'timer'));
  const previousSessions = sessions.records.filter((item) => inRange(item, previousFrom, previousTo) && (item.completed === true || item.source === 'timer'));
  const expensesOf = (rows: ReportRecord[]) => rows.filter((item) => item.type === 'expense').reduce((sum, item) => sum + Math.abs(Number(item.amount) || 0), 0);
  const studyOf = (rows: ReportRecord[]) => rows.reduce((sum, item) => sum + sessionMinutes(item), 0);
  const expense = expensesOf(currentTransactions), previousExpense = expensesOf(previousTransactions);
  const studyMinutes = studyOf(currentSessions), previousStudyMinutes = studyOf(previousSessions);
  const calories = currentMeals.reduce((sum, item) => sum + (Number(item.calories) || 0), 0);
  const macros = [
    { label: tr ? 'Protein' : 'Protein', value: currentMeals.reduce((sum, item) => sum + (Number(item.protein) || 0), 0), color: '#7958d6' },
    { label: tr ? 'Karbonhidrat' : 'Carbs', value: currentMeals.reduce((sum, item) => sum + (Number(item.carbohydrates) || 0), 0), color: '#e9a23b' },
    { label: tr ? 'Yağ' : 'Fat', value: currentMeals.reduce((sum, item) => sum + (Number(item.fat) || 0), 0), color: '#42a78a' },
  ];
  const macroTotal = macros.reduce((sum, item) => sum + item.value, 0);
  const days = useMemo(() => Array.from({ length: dayCount }, (_, index) => dateKey(shiftDate(new Date(`${from}T12:00:00`), index))), [from, dayCount]);
  const dailyCalories = days.map((day) => currentMeals.filter((item) => item.date === day).reduce((sum, item) => sum + (Number(item.calories) || 0), 0));
  const dailyStudy = days.map((day) => currentSessions.filter((item) => item.date === day).reduce((sum, item) => sum + sessionMinutes(item), 0));
  const peakDailyStudy = Math.max(1, ...dailyStudy);
  const categories = Object.entries(currentTransactions.filter((item) => item.type === 'expense').reduce<Record<string, number>>((result, item) => { const key = item.category || (tr ? 'Diğer' : 'Other'); result[key] = (result[key] || 0) + Math.abs(Number(item.amount) || 0); return result; }, {})).sort((a, b) => b[1] - a[1]);
  const subjects = Object.entries(currentSessions.reduce<Record<string, number>>((result, item) => { const key = String(item.subject || item.title || (tr ? 'Diğer' : 'Other')); result[key] = (result[key] || 0) + sessionMinutes(item); return result; }, {})).sort((a, b) => b[1] - a[1]);
  const completedGoals = goals.records.filter((goal) => goal.completed === true && inRange(goal)).length;
  const goalCount = goals.records.filter((goal) => inRange(goal)).length;
  const courseTargetMinutes = courses.records.reduce((sum, course) => sum + (Number(course.weeklyTarget) || 0) * 60, 0);
  const weeklyTargetMinutes = Number(savedSettings?.weeklyStudyGoalMinutes) || courseTargetMinutes;
  const weeklyTargets = weeklyTargetMinutes * (dayCount / 7);
  const goalPercent = weeklyTargets ? Math.min(100, Math.round(studyMinutes / weeklyTargets * 100)) : goalCount ? Math.round(completedGoals / goalCount * 100) : 0;
  const loading = transactions.loading || meals.loading || sessions.loading || goals.loading || courses.loading || appSettings.loading;
  const error = transactions.error || meals.error || sessions.error || goals.error || courses.error || appSettings.error;
  const money = new Intl.NumberFormat(locale, { style: 'currency', currency: String(savedSettings?.currency || localStorage.getItem('studentlife-currency') || 'TRY'), maximumFractionDigits: 0 });
  const dateLabel = (value: string) => new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' }).format(new Date(`${value}T12:00:00`));
  const delta = (now: number, before: number) => before === 0 ? (now > 0 ? 100 : 0) : Math.round((now - before) / before * 100);
  const changeLabel = (value: number) => `${value > 0 ? '+' : ''}${value}%`;
  const labels = tr ? { range: 'Tarih aralığı', budget: 'Bütçe raporu', nutrition: 'Beslenme raporu', study: 'Çalışma raporu', compare: 'Önceki dönem karşılaştırması', insights: 'Akıllı içgörüler', totalSpent: 'Toplam harcama', byCategory: 'Kategori bazında harcama', trend: 'Harcama trendi', avgCalories: 'Günlük ortalama kalori', weeklyCalories: 'Günlük kalori', macro: 'Makro besin dağılımı', totalStudy: 'Toplam çalışma süresi', bySubject: 'Ders bazında çalışma', goalProgress: 'Çalışma hedefi ilerlemesi', current: 'Bu dönem', previous: 'Önceki dönem', noTransactions: 'Bu dönem için işlem bulunamadı.', noMeals: 'Bu dönem için beslenme kaydı bulunamadı.', noSessions: 'Henüz çalışma oturumu kaydedilmedi.', calorieTarget: 'Günlük kalori hedefi', actualCalories: 'Gerçekleşen kalori', remainingCalories: 'Kalan kalori', weeklyGoal: 'Haftalık çalışma hedefi', actualStudy: 'Gerçekleşen çalışma', noTarget: 'Hedef belirlenmemiş', studyUp: 'Çalışma süreniz önceki döneme göre arttı.', foodSpend: 'Gıda harcamanız önceki döneme göre daha yüksek.' } : { range: 'Date range', budget: 'Budget report', nutrition: 'Nutrition report', study: 'Study report', compare: 'Previous period comparison', insights: 'Smart insights', totalSpent: 'Total spending', byCategory: 'Spending by category', trend: 'Spending trend', avgCalories: 'Daily average calories', weeklyCalories: 'Daily calories', macro: 'Macro distribution', totalStudy: 'Total study time', bySubject: 'Study time by subject', goalProgress: 'Study goal progress', current: 'Current period', previous: 'Previous period', noTransactions: 'No transactions found for this period.', noMeals: 'No nutrition records found for this period.', noSessions: 'No study sessions recorded yet.', calorieTarget: 'Daily calorie target', actualCalories: 'Actual calorie consumption', remainingCalories: 'Remaining calories', weeklyGoal: 'Weekly study goal', actualStudy: 'Actual study time', noTarget: 'No target set', studyUp: 'Your study time increased compared with the previous period.', foodSpend: 'Your food expenses are higher than the previous period.' };
  const foodCategorySpend = currentTransactions.filter((item) => item.type === 'expense' && ['foodAndBeverage', 'food', 'groceries'].includes(String(item.category))).reduce((sum, item) => sum + Math.abs(Number(item.amount) || 0), 0);
  const previousFoodSpend = previousTransactions.filter((item) => item.type === 'expense' && ['foodAndBeverage', 'food', 'groceries'].includes(String(item.category))).reduce((sum, item) => sum + Math.abs(Number(item.amount) || 0), 0);
  const calorieTargetForRange = dailyCalorieTarget * dayCount;
  const averageCalories = Math.round(calories / dayCount);
  const previousCalories = previousMeals.reduce((sum, item) => sum + (Number(item.calories) || 0), 0);
  const trendClass = (change: number, favorableWhenUp: boolean) => change === 0 ? 'steady' : (change > 0) === favorableWhenUp ? 'favorable' : 'unfavorable';
  const exportReport = () => window.print();

  return <AppLayout activePage="reports" pageTitle={t('reportsPageTitle')}><div className="reports-page">
    <header className="reports-heading"><div><p>{tr ? 'Bütçe, beslenme ve çalışma ilerlemen tek yerde.' : 'Your budget, nutrition, and study progress in one place.'}</p></div><button className="reports-export" type="button" onClick={exportReport}>⇩ {tr ? 'Raporu dışa aktar' : 'Export report'}</button></header>
    <section className="reports-toolbar"><div className="reports-period-toggle"><button className={period === 'weekly' ? 'active' : ''} type="button" onClick={() => { setPeriod('weekly'); setDateFrom(dateKey(shiftDate(new Date(), -6))); setDateTo(today); }}>{t('weekly')}</button><button className={period === 'monthly' ? 'active' : ''} type="button" onClick={() => { setPeriod('monthly'); const start = new Date(); start.setDate(start.getDate() - 29); setDateFrom(dateKey(start)); setDateTo(today); }}>{t('monthly')}</button></div><section className="reports-filter"><div><span className="reports-filter-icon">▦</span><div><strong>{labels.range}</strong><small>{dateLabel(from)} – {dateLabel(to)}</small></div></div><label>{t('dateFrom')}<input aria-label={t('dateFrom')} type="date" value={dateFrom} max={dateTo} onChange={(event) => { setDateFrom(event.target.value); setPeriod('weekly'); }} /></label><label>{t('dateTo')}<input aria-label={t('dateTo')} type="date" value={dateTo} min={dateFrom} onChange={(event) => { setDateTo(event.target.value); setPeriod('weekly'); }} /></label></section></section>
    {error && <p className="data-page-error" role="alert">{t(error)}</p>}
    {loading ? <p className="data-page-empty" role="status">{t('authSubmitting')}</p> : <>
      <div className="reports-summary"><article><span>↗</span><small>{labels.totalSpent}</small><strong>{currentTransactions.length ? money.format(expense) : '—'}</strong>{currentTransactions.length > 0 && <em className={trendClass(delta(expense, previousExpense), false)}>{changeLabel(delta(expense, previousExpense))} {tr ? 'önceki döneme göre' : 'vs previous period'}</em>}</article><article><span>◉</span><small>{labels.avgCalories}</small><strong>{currentMeals.length ? <>{averageCalories} <i>kcal</i></> : '—'}</strong>{currentMeals.length > 0 && <em className={trendClass(delta(calories, previousCalories), calorieTargetForRange > calories)}>{changeLabel(delta(calories, previousCalories))} {tr ? 'önceki döneme göre' : 'vs previous period'}</em>}</article><article><span>◷</span><small>{labels.totalStudy}</small><strong>{currentSessions.length ? formatStudyDuration(studyMinutes, tr) : '—'}</strong>{currentSessions.length > 0 && <em className={trendClass(delta(studyMinutes, previousStudyMinutes), true)}>{changeLabel(delta(studyMinutes, previousStudyMinutes))} {tr ? 'önceki döneme göre' : 'vs previous period'}</em>}</article></div>
      <div className="reports-section-grid">
        <section className="reports-card"><header><span className="reports-card-icon purple"><ReportModuleIcon name="budget" /></span><div><h2>{labels.budget}</h2><p>{dateLabel(from)} – {dateLabel(to)}</p></div></header><h3>{labels.byCategory}</h3>{currentTransactions.length ? categories.length ? <div className="reports-bars">{categories.map(([name, value], index) => <div className="reports-bar-row" key={name}><div><span>{name.startsWith('custom:') ? name.slice(7) : t(name)}</span><b>{money.format(value)}</b></div><span className="reports-bar-track"><i style={{ width: `${Math.max(4, value / (categories[0]?.[1] || 1) * 100)}%`, background: ['#7257d5', '#43a88d', '#e9a23b', '#e16a7a'][index % 4] }} /></span></div>)}</div> : <p className="reports-empty">{tr ? 'Bu dönemde harcama kaydı yok.' : 'No expenses recorded for this period.'}</p> : <p className="reports-empty">{labels.noTransactions}</p>}<h3>{labels.trend}</h3>{currentTransactions.some((item) => item.type === 'expense') ? <div className="reports-calorie-chart reports-spend-chart">{days.map((day) => { const total = currentTransactions.filter((item) => item.date === day && item.type === 'expense').reduce((sum, item) => sum + Math.abs(Number(item.amount) || 0), 0); const peak = Math.max(1, ...days.map((value) => currentTransactions.filter((item) => item.date === value && item.type === 'expense').reduce((sum, item) => sum + Math.abs(Number(item.amount) || 0), 0))); return <div className="reports-calorie-day" key={day}><div className="reports-calorie-track"><i style={{ height: `${Math.max(total ? 5 : 0, total / peak * 100)}%`, background: 'linear-gradient(#9b87ed,#6752c5)' }} /></div><small>{dateLabel(day)}</small><b>{total ? money.format(total) : '—'}</b></div>; })}</div> : <p className="reports-empty">{labels.noTransactions}</p>}</section>
        <section className="reports-card"><header><span className="reports-card-icon green"><ReportModuleIcon name="nutrition" /></span><div><h2>{labels.nutrition}</h2><p>{dateLabel(from)} – {dateLabel(to)}</p></div></header>{currentMeals.length ? <><div className="reports-nutrition-goal"><div className="reports-goal-metric"><span>{labels.calorieTarget}</span><strong>{dailyCalorieTarget ? `${dailyCalorieTarget} kcal` : labels.noTarget}</strong></div><div className="reports-goal-metric"><span>{labels.actualCalories}</span><strong>{averageCalories} kcal</strong></div><div className="reports-goal-metric"><span>{labels.remainingCalories}</span><strong>{dailyCalorieTarget ? `${Math.max(0, dailyCalorieTarget - averageCalories)} kcal` : '—'}</strong></div></div>{dailyCalorieTarget > 0 && <div className="reports-goal"><div><span>{labels.avgCalories}</span><strong>{Math.round(averageCalories / dailyCalorieTarget * 100)}%</strong></div><i><b style={{ width: `${Math.min(100, averageCalories / dailyCalorieTarget * 100)}%` }} /></i></div>}<h3>{labels.weeklyCalories}</h3><div className="reports-calorie-chart">{days.map((day, index) => <div className="reports-calorie-day" key={day}><div className="reports-calorie-track"><i style={{ height: `${Math.max(3, dailyCalories[index] / Math.max(...dailyCalories, 1) * 100)}%` }} /></div><small>{dateLabel(day)}</small><b>{dailyCalories[index]}</b></div>)}</div><h3>{labels.macro}</h3><div className="reports-macros">{macros.map((item) => <div key={item.label}><span><i style={{ background: item.color }} />{item.label}</span><strong>{Math.round(item.value)} g</strong><small>{macroTotal ? Math.round(item.value / macroTotal * 100) : 0}%</small></div>)}</div></> : <div className="reports-empty-state"><span><ReportModuleIcon name="nutrition" /></span><strong>{labels.noMeals}</strong><small>{dateLabel(from)} – {dateLabel(to)}</small></div>}</section>
        <section className="reports-card reports-study-card">
          <header><span className="reports-card-icon blue"><ReportModuleIcon name="study" /></span><div><h2>{labels.study}</h2><p>{dateLabel(from)} – {dateLabel(to)}</p></div></header>
          <div className="reports-study-overview">
            <div className="reports-study-metrics">
              <div className="reports-study-metric"><span>{labels.weeklyGoal}</span><strong>{weeklyTargetMinutes ? formatStudyDuration(weeklyTargetMinutes, tr) : labels.noTarget}</strong></div>
              <div className="reports-study-metric"><span>{labels.actualStudy}</span><strong>{formatStudyDuration(studyMinutes, tr)}</strong></div>
              <div className="reports-study-metric"><span>{labels.goalProgress}</span><strong>{weeklyTargetMinutes ? `${goalPercent}%` : '—'}</strong></div>
            </div>
            {weeklyTargetMinutes > 0 && <div className="reports-goal"><i><b style={{ width: `${goalPercent}%` }} /></i></div>}
          </div>
          {currentSessions.length ? <div className="reports-study-subjects"><h3>{labels.bySubject}</h3><div className="reports-bars">{subjects.map(([name, value]) => <div className="reports-bar-row" key={name}><div><span>{name}</span><b>{formatStudyDuration(value, tr)}</b></div><span className="reports-bar-track"><i style={{ width: `${Math.max(4, value / (subjects[0]?.[1] || 1) * 100)}%` }} /></span></div>)}</div></div> : <div className="reports-empty-state"><span><ReportModuleIcon name="study" /></span><strong>{labels.noSessions}</strong><small>{dateLabel(from)} – {dateLabel(to)}</small></div>}
          {currentSessions.length ? <div className="reports-study-subjects"><h3>{labels.bySubject}</h3><div className="reports-bars">{subjects.map(([name, value]) => <div className="reports-bar-row" key={name}><div><span>{name}</span><b>{formatStudyDuration(value, tr)}</b></div><span className="reports-bar-track"><i style={{ width: `${Math.max(4, value / (subjects[0]?.[1] || 1) * 100)}%` }} /></span></div>)}</div></div> : <div className="reports-empty-state"><span><ReportModuleIcon name="study" /></span><strong>{labels.noSessions}</strong><small>{dateLabel(from)} – {dateLabel(to)}</small></div>}
          <h3>{period === 'weekly' ? (tr ? 'Haftalık çalışma saatleri' : 'Weekly study hours') : (tr ? 'Aylık çalışma saatleri' : 'Monthly study hours')}</h3>
          <div className={`reports-calorie-chart reports-study-chart${period === 'monthly' ? ' is-monthly' : ''}`}>
            {days.map((day, index) => <div className="reports-calorie-day" key={day}><div className="reports-calorie-track"><i style={{ height: `${dailyStudy[index] ? Math.max(5, dailyStudy[index] / peakDailyStudy * 100) : 0}%`, background: 'linear-gradient(#77a9f5,#477bd4)' }} /></div><small>{dateLabel(day)}</small><b>{dailyStudy[index] ? formatStudyDuration(dailyStudy[index], tr) : '—'}</b></div>)}
          </div>
        </section>
        <section className="reports-card reports-comparison"><header><span className="reports-card-icon amber">⇄</span><div><h2>{labels.compare}</h2><p>{dateLabel(previousFrom)} – {dateLabel(previousTo)} · {dateLabel(from)} – {dateLabel(to)}</p></div></header><div className="reports-comparison-table"><div className="reports-comparison-head"><span></span><b>{labels.current}</b><b>{labels.previous}</b><b>{tr ? 'Değişim' : 'Change'}</b></div>{[[labels.totalSpent, money.format(expense), money.format(previousExpense), delta(expense, previousExpense), false, currentTransactions.length > 0 || previousTransactions.length > 0], [labels.avgCalories, `${Math.round(calories / dayCount)} kcal`, `${Math.round(previousCalories / dayCount)} kcal`, delta(calories, previousCalories), calorieTargetForRange > calories, currentMeals.length > 0 || previousMeals.length > 0], [labels.totalStudy, formatStudyDuration(studyMinutes, tr), formatStudyDuration(previousStudyMinutes, tr), delta(studyMinutes, previousStudyMinutes), true, currentSessions.length > 0 || previousSessions.length > 0]].map(([label, nowValue, prevValue, change, favorableWhenUp, hasData]) => <div className="reports-comparison-row" key={String(label)}><span>{label}</span><strong>{hasData ? nowValue : '—'}</strong><strong>{hasData ? prevValue : '—'}</strong>{hasData ? <em className={trendClass(Number(change), Boolean(favorableWhenUp))}>{changeLabel(Number(change))}</em> : <em>—</em>}</div>)}</div></section>
      </div>
      <section className="reports-insights"><header><span>✦</span><div><h2>{labels.insights}</h2><p>{tr ? 'Kayıtlı verilerine dayalı kısa özetler' : 'Quick notes based on your recorded data'}</p></div></header><div className="reports-insight-list">{studyMinutes > previousStudyMinutes && <p><i>↗</i>{labels.studyUp} <strong>{formatStudyDuration(studyMinutes - previousStudyMinutes, tr)} · {changeLabel(delta(studyMinutes, previousStudyMinutes))}</strong></p>}{foodCategorySpend > previousFoodSpend && <p><i>⌁</i>{labels.foodSpend} <strong>{money.format(foodCategorySpend - previousFoodSpend)} · {changeLabel(delta(foodCategorySpend, previousFoodSpend))}</strong></p>}{weeklyTargetMinutes > 0 && currentSessions.length > 0 && <p><i>✓</i>{tr ? 'Haftalık çalışma hedefinizin' : 'You completed'} <strong>{goalPercent}%</strong> {tr ? 'kısmını tamamladınız.' : 'of your weekly study goal.'}</p>}{studyMinutes <= previousStudyMinutes && foodCategorySpend <= previousFoodSpend && !(weeklyTargets || goalCount) && <p><i>✦</i>{tr ? 'Daha fazla kayıt girdikçe kişisel içgörüler burada görünür.' : 'Personal insights will appear here as you add more records.'}</p>}</div></section>
    </>}
  </div></AppLayout>;
}

