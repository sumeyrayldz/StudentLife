import { useMemo, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import AppLayout from '../../components/AppLayout';
import { useUserRecords } from '../../hooks/useUserRecords';
import StudyTabs from './study_tabs';
import { formatStudyDuration } from '../../utils/formatStudyDuration';
import { taskDeadlineStatus } from '../../utils/taskDeadlineStatus';
import './study-dashboard.css';

type StudyRecord = Record<string, unknown> & { id: string; date?: string; dueDate?: string; dueTime?: string; title?: string; subject?: string; startTime?: string; endTime?: string; durationMinutes?: number; completed?: boolean; target?: number; current?: number };
const dayValue = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const minutes = (record: StudyRecord) => Number(record.durationMinutes) || (record.startTime && record.endTime ? Math.max(0, Number(record.endTime.slice(0, 2)) * 60 + Number(record.endTime.slice(3, 5)) - Number(record.startTime.slice(0, 2)) * 60 - Number(record.startTime.slice(3, 5))) : 0);

export default function StudyOverviewPage() {
  const { t, i18n } = useTranslation();
  const sessions = useUserRecords<StudyRecord>('studySessions');
  const tasks = useUserRecords<StudyRecord>('tasks');
  const courses = useUserRecords<StudyRecord>('courses');
  const isTurkish = i18n.resolvedLanguage?.startsWith('tr');
  const locale = isTurkish ? 'tr-TR' : 'en-US';
  const today = new Date();
  const todayKey = dayValue(today);
  const weekStart = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() + 6) % 7));
  const weekEnd = new Date(weekStart); weekEnd.setDate(weekEnd.getDate() + 6);
  const weekStartKey = dayValue(weekStart), weekEndKey = dayValue(weekEnd);
  const todaySessions = sessions.records.filter((record) => record.date === todayKey);
  const weekSessions = sessions.records.filter((record) => String(record.date ?? '') >= weekStartKey && String(record.date ?? '') <= weekEndKey);
  const completedSessions = sessions.records.filter((record) => record.completed === true || record.source === 'timer');
  const completedTodaySessions = completedSessions.filter((record) => record.date === todayKey);
  const completedWeekSessions = completedSessions.filter((record) => String(record.date ?? '') >= weekStartKey && String(record.date ?? '') <= weekEndKey);
  const dailyCompletedMinutes = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(weekStart);
    day.setDate(day.getDate() + index);
    const key = dayValue(day);
    return completedWeekSessions.filter((record) => record.date === key).reduce((sum, record) => sum + minutes(record), 0);
  });
  const maxDailyMinutes = Math.max(60, ...dailyCompletedMinutes);
  const todayMinutes = completedTodaySessions.reduce((sum, record) => sum + minutes(record), 0);
  const weekMinutes = completedWeekSessions.reduce((sum, record) => sum + minutes(record), 0);
  const todayPlannedMinutes = todaySessions.reduce((sum, record) => sum + Number(record.plannedDurationMinutes || minutes(record)), 0);
  const weekPlannedMinutes = weekSessions.reduce((sum, record) => sum + Number(record.plannedDurationMinutes || minutes(record)), 0);
  const todayProgress = todayPlannedMinutes ? Math.min(100, Math.round(todayMinutes / todayPlannedMinutes * 100)) : 0;
  const weekProgress = weekPlannedMinutes ? Math.min(100, Math.round(weekMinutes / weekPlannedMinutes * 100)) : 0;
  const weekTasks = tasks.records.filter((task) => !task.dueDate || (String(task.dueDate) >= weekStartKey && String(task.dueDate) <= weekEndKey));
  const upcomingTasks = useMemo(() => tasks.records.filter((task) => task.completed !== true).slice().sort((a, b) => `${a.dueDate ?? ''} ${a.dueTime ?? ''}`.localeCompare(`${b.dueDate ?? ''} ${b.dueTime ?? ''}`)).slice(0, 5), [tasks.records]);
  const dateLabel = (value?: string) => value ? new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`)) : '';
  const error = sessions.error || tasks.error || courses.error;
  const formatTime = (total: number) => formatStudyDuration(total, Boolean(isTurkish));

  return <AppLayout activePage="study" pageTitle={t('studyPageTitle')}><div className="study-dashboard">
    <header className="study-dashboard-heading"><div><p>{new Intl.DateTimeFormat(locale, { dateStyle: 'full' }).format(today)}</p></div><a className="study-dashboard-cta" href="/study-planner/schedule">＋ {isTurkish ? 'Oturum planla' : 'Plan a session'}</a></header>
    <StudyTabs active="overview" />
    {error && <p className="data-page-error" role="alert">{t(error)}</p>}
    <div className="study-overview-metrics">
      <article><span className="study-overview-icon">◷</span><div><small>{isTurkish ? 'Bugünkü çalışma' : 'Study time today'}</small><strong>{formatTime(todayMinutes)} / {formatTime(todayPlannedMinutes)}</strong><em>{completedTodaySessions.length} {t('studySessionsCount')}</em></div><span className="study-overview-ring" style={{ '--progress': `${todayProgress}%` } as CSSProperties}><b>{todayProgress}%</b></span></article>
      <article><span className="study-overview-icon">▦</span><div><small>{isTurkish ? 'Bu haftaki çalışma' : 'Study time this week'}</small><strong>{formatTime(weekMinutes)} / {formatTime(weekPlannedMinutes)}</strong><em>{completedWeekSessions.length} {t('studySessionsCount')}</em></div><span className="study-overview-ring" style={{ '--progress': `${weekProgress}%` } as CSSProperties}><b>{weekProgress}%</b></span></article>
      <article><span className="study-overview-icon">☑</span><div><small>{isTurkish ? 'Bu haftaki görevler' : 'Tasks this week'}</small><strong>{weekTasks.filter((task) => task.completed === true).length} / {weekTasks.length}</strong><em>{t('tasksCompleted')}</em></div></article>
      <article><span className="study-overview-icon">▤</span><div><small>{isTurkish ? 'Dersler' : 'Courses'}</small><strong>{courses.records.length}</strong><em>{isTurkish ? 'Ders' : 'Courses'}</em></div></article>
    </div>
    <div className="study-overview-content">
      <section className="study-overview-panel"><div className="study-overview-panel-title"><div><h2>{isTurkish ? 'Haftalık çalışma' : 'Weekly study'}</h2><p>{new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(weekStart)} – {new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(weekEnd)}</p></div><a href="/study-planner/schedule">{isTurkish ? 'Çizelgeyi aç →' : 'Open schedule →'}</a></div><div className="study-week-bars">{Array.from({ length: 7 }, (_, index) => { const day = new Date(weekStart); day.setDate(day.getDate() + index); const key = dayValue(day); const value = dailyCompletedMinutes[index]; const labels = isTurkish ? ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'] : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']; return <div className="study-week-bar" key={key}><strong>{value ? `${Math.round(value / 60 * 10) / 10}${isTurkish ? 's' : 'h'}` : ''}</strong><span><i style={{ height: `${value ? Math.min(100, Math.max(3, value / maxDailyMinutes * 100)) : 3}%` }} /></span><small>{labels[index]}</small></div>; })}</div></section>
      <section className="study-overview-panel"><div className="study-overview-panel-title"><div><h2>{isTurkish ? 'Yaklaşan görevler' : 'Upcoming tasks'}</h2><p>{isTurkish ? 'Ödev ve sınavlarını takip et' : 'Keep track of assignments and exams'}</p></div><a href="/study-planner/tasks">{isTurkish ? 'Tümünü gör →' : 'View all →'}</a></div><div className="study-overview-task-list">{upcomingTasks.map((task) => { const category = String(task.category ?? 'homework'); return <div className={`study-overview-task-row ${taskDeadlineStatus(task.dueDate, task.completed === true)}`} key={task.id}><span className="study-overview-task-check">○</span><div><strong>{task.title}</strong><small>{task.dueDate ? `${t('due')}: ${dateLabel(task.dueDate)}${task.dueTime ? ` | ${task.dueTime}` : ''}` : ''}<span className={`study-task-category ${category}`}>{t(category)}</span></small></div></div>; })}{!upcomingTasks.length && <p className="data-page-empty">{t('noTasks')}</p>}</div></section>
    </div>
  </div></AppLayout>;
}

