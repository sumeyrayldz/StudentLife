import { useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import AppLayout from '../../components/AppLayout';
import { createUserRecord, deleteUserRecord, updateUserRecord } from '../../services/firestore_service';
import { useUserRecords } from '../../hooks/useUserRecords';
import '../data-page.css';
import './study-planner.css';
import StudyTabs from './study_tabs';

type StudyRecord = Record<string, unknown> & { id: string; date?: string; title?: string; subject?: string; startTime?: string; endTime?: string; durationMinutes?: number; completed?: boolean; dueDate?: string };
function todayValue() { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`; }
function duration(record: StudyRecord) { if (Number(record.durationMinutes) > 0) return Number(record.durationMinutes); if (!record.startTime || !record.endTime) return 0; const minute = (value: string) => { const [hours, minutes] = value.split(':').map(Number); return hours * 60 + (minutes || 0); }; return Math.max(0, minute(record.endTime) - minute(record.startTime)); }

export default function TasksPage() {
  const { t, i18n } = useTranslation();
  const sessions = useUserRecords<StudyRecord>('studySessions');
  const tasks = useUserRecords<StudyRecord>('tasks');
  const goals = useUserRecords<StudyRecord>('goals');
  const [subject, setSubject] = useState('');
  const [sessionDate, setSessionDate] = useState(todayValue());
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [taskTitle, setTaskTitle] = useState('');
  const [dueDate, setDueDate] = useState(todayValue());
  const [taskCategory, setTaskCategory] = useState('homework');
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const locale = i18n.resolvedLanguage?.startsWith('tr') ? 'tr-TR' : 'en-US';
  const dateLabel = (value?: string) => value ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`)) : '';
  const totalMinutes = sessions.records.reduce((sum, item) => sum + duration(item), 0);
  const completedCount = tasks.records.filter((item) => item.completed === true).length;
  const sortedTasks = useMemo(() => tasks.records.slice().sort((a, b) => String(a.dueDate ?? '').localeCompare(String(b.dueDate ?? ''))), [tasks.records]);

  const addSession = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError('');
    if (endTime <= startTime) { setError('invalidSessionTime'); return; }
    setSaving(true);
    try { await createUserRecord('studySessions', { subject: subject.trim(), title: subject.trim(), date: sessionDate, startTime, endTime, durationMinutes: duration({ id: '', startTime, endTime }) }); setSubject(''); setStartTime(''); setEndTime(''); setSessionDate(todayValue()); }
    catch { setError('firestoreSaveError'); } finally { setSaving(false); }
  };
  const addTask = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setSaving(true); setError('');
    try { await createUserRecord('tasks', { title: taskTitle.trim(), dueDate, category: taskCategory, completed: false }); setTaskTitle(''); setDueDate(todayValue()); }
    catch { setError('firestoreSaveError'); } finally { setSaving(false); }
  };
  const addGoal = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setSaving(true); setError('');
    try { await createUserRecord('goals', { title: goalTitle.trim(), target: Number(goalTarget), current: 0, period: 'weekly', completed: false }); setGoalTitle(''); setGoalTarget(''); }
    catch { setError('firestoreSaveError'); } finally { setSaving(false); }
  };
  const toggleTask = async (task: StudyRecord) => {
    try { await updateUserRecord('tasks', task.id, { completed: task.completed !== true }); } catch { setError('firestoreSaveError'); }
  };
  const advanceGoal = async (goal: StudyRecord) => {
    const current = Number(goal.current ?? 0) + 1;
    try { await updateUserRecord('goals', goal.id, { current, completed: current >= Number(goal.target ?? 0) }); } catch { setError('firestoreSaveError'); }
  };
  const remove = async (collection: 'tasks' | 'studySessions' | 'goals', id: string) => {
    try { await deleteUserRecord(collection, id); } catch { setError('firestoreSaveError'); }
  };

  return <AppLayout activePage="study" pageTitle={t('studyPageTitle')}><div className="data-page">
    <StudyTabs active="tasks" />
    {(sessions.error || tasks.error || goals.error || error) && <p className="data-page-error" role="alert">{t(error || sessions.error || tasks.error || goals.error)}</p>}
    <div className="data-page-grid"><section className="data-page-card data-page-stat"><span>{t('studyTimeTotal')}</span><strong>{Math.floor(totalMinutes / 60)} h {String(totalMinutes % 60).padStart(2, '0')} m</strong></section><section className="data-page-card data-page-stat"><span>{t('tasksCompleted')}</span><strong>{completedCount} / {tasks.records.length}</strong></section></div>
    <div className="data-page-grid">
      <section className="data-page-card"><h2>{t('addStudySession')}</h2><form className="data-page-form" onSubmit={(event) => void addSession(event)}><label>{t('subject')}<input required value={subject} onChange={(event) => setSubject(event.target.value)} /></label><label>{t('date')}<input required type="date" value={sessionDate} onChange={(event) => setSessionDate(event.target.value)} /></label><label>{t('startTime')}<input required type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} /></label><label>{t('endTime')}<input required type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)} /></label><button className="budget-action-button" type="submit" disabled={saving}>{t(saving ? 'authSubmitting' : 'save')}</button></form></section>
      <section className="data-page-card"><h2>{t('addTask')}</h2><form className="data-page-form" onSubmit={(event) => void addTask(event)}><label>{t('taskTitle')}<input required value={taskTitle} onChange={(event) => setTaskTitle(event.target.value)} /></label><label>{t('dueDate')}<input required type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} /></label><label>{t('taskCategory')}<select value={taskCategory} onChange={(event) => setTaskCategory(event.target.value)}><option value="homework">{t('homework')}</option><option value="exam">{t('exam')}</option><option value="other">{t('other')}</option></select></label><button className="budget-action-button" type="submit" disabled={saving}>{t(saving ? 'authSubmitting' : 'save')}</button></form></section>
      <section className="data-page-card"><h2>{t('addWeeklyGoal')}</h2><form className="data-page-form" onSubmit={(event) => void addGoal(event)}><label>{t('goalTitle')}<input required value={goalTitle} onChange={(event) => setGoalTitle(event.target.value)} /></label><label>{t('goalTarget')}<input required min="1" step="1" type="number" value={goalTarget} onChange={(event) => setGoalTarget(event.target.value)} /></label><button className="budget-action-button" type="submit" disabled={saving}>{t(saving ? 'authSubmitting' : 'save')}</button></form><div className="data-page-list">{goals.records.map((goal) => { const percent = goal.target ? Math.min(100, Math.round(Number(goal.current ?? 0) / Number(goal.target) * 100)) : 0; return <div className="data-page-row" key={goal.id}><div className="data-page-row-main"><strong>{String(goal.title ?? '')}</strong><small>{Number(goal.current ?? 0)} / {String(goal.target ?? '')} · {percent}%</small></div><button type="button" disabled={percent >= 100} onClick={() => void advanceGoal(goal)} aria-label={t('advanceGoal')}>+1</button><button type="button" onClick={() => void remove('goals', goal.id)}>{t('delete')}</button></div>; })}{!goals.loading && goals.records.length === 0 && <p className="data-page-empty">{t('noGoals')}</p>}</div></section>
    </div>
    <div className="data-page-grid">
      <section className="data-page-card"><h2>{t('studySessions')}</h2>{sessions.loading ? <p className="data-page-empty">{t('authSubmitting')}</p> : sessions.records.length ? <div className="data-page-list">{sessions.records.slice().sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)).map((session) => <div className="data-page-row" key={session.id}><span className="overview-list-icon book">◫</span><div className="data-page-row-main"><strong>{String(session.subject || session.title || '')}</strong><small>{dateLabel(session.date)}{session.startTime ? ` · ${session.startTime} – ${session.endTime}` : ''}</small></div><strong>{Math.floor(duration(session) / 60)} h {String(duration(session) % 60).padStart(2, '0')} m</strong><button type="button" onClick={() => void remove('studySessions', session.id)}>{t('delete')}</button></div>)}</div> : <p className="data-page-empty">{t('noStudySessions')}</p>}</section>
      <section className="data-page-card"><h2>{t('tasks')}</h2>{tasks.loading ? <p className="data-page-empty">{t('authSubmitting')}</p> : sortedTasks.length ? <div className="data-page-list">{sortedTasks.map((task) => <div className="data-page-row" key={task.id}><input type="checkbox" checked={task.completed === true} onChange={() => void toggleTask(task)} aria-label={String(task.title ?? '')} /><div className="data-page-row-main"><strong>{task.title}</strong><small>{t('due')}: {dateLabel(task.dueDate)} · {t(String(task.category ?? 'other'))}</small></div><button type="button" onClick={() => void remove('tasks', task.id)}>{t('delete')}</button></div>)}</div> : <p className="data-page-empty">{t('noTasks')}</p>}</section>
    </div>
  </div></AppLayout>;
}
