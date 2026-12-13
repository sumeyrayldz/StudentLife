import { useMemo, useState, type FormEvent, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import AppLayout from '../../components/AppLayout';
import { createUserRecord, deleteUserRecord, updateUserRecord } from '../../services/firestore_service';
import { useUserRecords } from '../../hooks/useUserRecords';
import StudyTabs from './study_tabs';
import './study-planner.css';

type StudyRecord = Record<string, unknown> & { id: string; date?: string; title?: string; subject?: string; startTime?: string; endTime?: string; durationMinutes?: number; completed?: boolean; dueDate?: string };
const today = () => { const now = new Date(); return new Date(now.getFullYear(), now.getMonth(), now.getDate()); };
const dateValue = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const minutes = (time?: string) => { if (!time) return 0; const [hour, minute] = time.split(':').map(Number); return hour * 60 + (minute || 0); };
const sessionDuration = (record: StudyRecord) => Number(record.durationMinutes) || Math.max(0, minutes(record.endTime) - minutes(record.startTime));

export default function StudyPlannerPage() {
  const { t, i18n } = useTranslation();
  const sessions = useUserRecords<StudyRecord>('studySessions');
  const tasks = useUserRecords<StudyRecord>('tasks');
  const [weekOffset, setWeekOffset] = useState(0);
  const [sessionFormOpen, setSessionFormOpen] = useState(false);
  const [taskFormOpen, setTaskFormOpen] = useState(false);
  const [subject, setSubject] = useState('');
  const [sessionDate, setSessionDate] = useState(dateValue(today()));
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [taskTitle, setTaskTitle] = useState('');
  const [dueDate, setDueDate] = useState(dateValue(today()));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const locale = i18n.resolvedLanguage?.startsWith('tr') ? 'tr-TR' : 'en-US';
  const weekStart = useMemo(() => { const date = today(); date.setDate(date.getDate() - ((date.getDay() + 6) % 7) + weekOffset * 7); return date; }, [weekOffset]);
  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, index) => { const date = new Date(weekStart); date.setDate(date.getDate() + index); return date; }), [weekStart]);
  const weekKeys = weekDays.map(dateValue);
  const visibleSessions = sessions.records.filter((record) => weekKeys.includes(String(record.date ?? '')));
  const timedSessions = visibleSessions.filter((record) => record.startTime && record.endTime && minutes(record.endTime) > minutes(record.startTime));
  const firstHour = Math.min(8, ...timedSessions.map((record) => Math.floor(minutes(record.startTime) / 60)));
  const lastHour = Math.max(20, ...timedSessions.map((record) => Math.ceil(minutes(record.endTime) / 60) - 1));
  const calendarHours = Array.from({ length: lastHour - firstHour + 1 }, (_, index) => firstHour + index);
  const visibleTasks = tasks.records.filter((record) => !record.dueDate || weekKeys.includes(String(record.dueDate)) || String(record.dueDate) < weekKeys[0]).sort((a, b) => String(a.dueDate ?? '').localeCompare(String(b.dueDate ?? '')));
  const totalMinutes = visibleSessions.reduce((sum, item) => sum + sessionDuration(item), 0);
  const completedCount = visibleTasks.filter((item) => item.completed === true).length;
  const weekLabel = `${new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(weekDays[0])} – ${new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' }).format(weekDays[6])}`;
  const dayLabels = i18n.resolvedLanguage?.startsWith('tr') ? ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'] : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  const addSession = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError('');
    if (endTime <= startTime) { setError('invalidSessionTime'); return; }
    setSaving(true);
    try { await createUserRecord('studySessions', { subject: subject.trim(), title: subject.trim(), date: sessionDate, startTime, endTime, durationMinutes: minutes(endTime) - minutes(startTime) }); setSubject(''); setSessionFormOpen(false); }
    catch { setError('firestoreSaveError'); } finally { setSaving(false); }
  };
  const addTask = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(''); setSaving(true);
    try { await createUserRecord('tasks', { title: taskTitle.trim(), dueDate, category: 'homework', completed: false }); setTaskTitle(''); setTaskFormOpen(false); }
    catch { setError('firestoreSaveError'); } finally { setSaving(false); }
  };
  const toggleTask = async (task: StudyRecord) => { try { await updateUserRecord('tasks', task.id, { completed: task.completed !== true }); } catch { setError('firestoreSaveError'); } };
  const remove = async (collection: 'tasks' | 'studySessions', id: string) => { try { await deleteUserRecord(collection, id); } catch { setError('firestoreSaveError'); } };

  return <AppLayout activePage="study" pageTitle={t('studyPageTitle')}><div className="study-planner-page">
    <header className="study-planner-heading"><div><p>{i18n.resolvedLanguage?.startsWith('tr') ? 'Haftanı planla, ilerlemeni takip et.' : 'Plan your week and keep track of your progress.'}</p></div></header>
    <StudyTabs active="schedule" />
    {(sessions.error || tasks.error || error) && <p className="study-planner-error" role="alert">{t(error || sessions.error || tasks.error)}</p>}
    <div className="study-stat-grid">
      <section className="study-stat-card"><span className="study-stat-icon">◷</span><div><small>{t('studyTimeTotal')}</small><strong>{Math.floor(totalMinutes / 60)} h {String(totalMinutes % 60).padStart(2, '0')} m</strong></div></section>
      <section className="study-stat-card"><span className="study-stat-icon">✓</span><div><small>{t('tasksCompleted')}</small><strong>{completedCount} / {visibleTasks.length}</strong></div></section>
      <section className="study-stat-card"><span className="study-stat-icon">▦</span><div><small>{i18n.resolvedLanguage?.startsWith('tr') ? 'Planlanan oturum' : 'Planned sessions'}</small><strong>{visibleSessions.length}</strong></div></section>
    </div>
    <div className="study-planner-columns">
      <section className="study-schedule-card">
        <div className="study-card-heading"><div><h2>{i18n.resolvedLanguage?.startsWith('tr') ? 'Haftalık Çalışma Çizelgesi' : 'Weekly Study Schedule'}</h2><p>{i18n.resolvedLanguage?.startsWith('tr') ? 'Oturum eklemek için bir zaman seçin.' : 'Add sessions to build your schedule.'}</p></div><button className="study-primary-button" type="button" onClick={() => { setSessionDate(weekKeys[0]); setSessionFormOpen((open) => !open); }}>{sessionFormOpen ? '×' : '+'} {i18n.resolvedLanguage?.startsWith('tr') ? 'Oturum Ekle' : 'Add session'}</button></div>
        <div className="study-week-controls"><button type="button" aria-label={i18n.resolvedLanguage?.startsWith('tr') ? 'Önceki hafta' : 'Previous week'} onClick={() => setWeekOffset((value) => value - 1)}>‹</button><strong>▦ &nbsp;{weekLabel}</strong><button type="button" aria-label={i18n.resolvedLanguage?.startsWith('tr') ? 'Sonraki hafta' : 'Next week'} onClick={() => setWeekOffset((value) => value + 1)}>›</button><button className="study-today-button" type="button" onClick={() => setWeekOffset(0)}>{i18n.resolvedLanguage?.startsWith('tr') ? 'Bu hafta' : 'This week'}</button></div>
        {sessionFormOpen && <form className="study-inline-form" onSubmit={(event) => void addSession(event)}><label>{t('subject')}<input required value={subject} onChange={(event) => setSubject(event.target.value)} /></label><label>{t('date')}<select value={sessionDate} onChange={(event) => setSessionDate(event.target.value)}>{weekDays.map((day, index) => <option key={weekKeys[index]} value={weekKeys[index]}>{dayLabels[index]} · {day.getDate()}</option>)}</select></label><label>{t('startTime')}<input required type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} /></label><label>{t('endTime')}<input required type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)} /></label><button className="study-primary-button" disabled={saving} type="submit">{t(saving ? 'authSubmitting' : 'save')}</button></form>}
        <div className="study-calendar-scroll"><div className="study-calendar" role="grid" aria-label={i18n.resolvedLanguage?.startsWith('tr') ? 'Haftalık çalışma çizelgesi' : 'Weekly study schedule'}>
          <div className="study-calendar-day study-calendar-time-head">{i18n.resolvedLanguage?.startsWith('tr') ? 'Saat' : 'Time'}</div>{weekDays.map((day, index) => <div className="study-calendar-day" key={weekKeys[index]}><strong>{dayLabels[index]}</strong><small>{day.getDate()}</small></div>)}
          {calendarHours.map((hour) => <div className="study-calendar-row" key={hour}><div className="study-calendar-time">{String(hour).padStart(2, '0')}:00</div>{weekDays.map((_, dayIndex) => <div className="study-calendar-cell" key={`${hour}-${dayIndex}`} />)}</div>)}
          {timedSessions.map((session) => { const dayIndex = weekKeys.indexOf(String(session.date)); const startMinute = minutes(session.startTime); const endMinute = minutes(session.endTime); const startHour = Math.floor(startMinute / 60); const span = Math.max(1, Math.ceil(endMinute / 60) - startHour); if (dayIndex < 0) return null; return <article className="study-session-block" key={session.id} style={{ gridColumn: dayIndex + 2, gridRow: `${startHour - firstHour + 2} / span ${span}` }}><strong>{session.subject || session.title}</strong><small>{session.startTime} – {session.endTime}</small><button type="button" onClick={() => void remove('studySessions', session.id)} aria-label={`${t('delete')} ${session.subject || session.title}`}>×</button></article>; })}
        </div></div>
        {!sessions.loading && visibleSessions.length === 0 && <p className="study-calendar-empty">{i18n.resolvedLanguage?.startsWith('tr') ? 'Bu hafta henüz çalışma oturumu yok. İlk oturumunu ekleyerek çizelgeni oluştur.' : 'No study sessions this week yet. Add one to start your schedule.'}</p>}
      </section>
      <aside className="study-side-column">
        <section className="study-tasks-card"><div className="study-card-heading"><div><h2>{i18n.resolvedLanguage?.startsWith('tr') ? 'Bu Haftanın Görevleri' : 'This Week’s Tasks'}</h2><p>{completedCount} / {visibleTasks.length} {t('tasksCompleted').toLocaleLowerCase(locale)}</p></div><a href="/study-planner/tasks">{i18n.resolvedLanguage?.startsWith('tr') ? 'Tümü →' : 'View all →'}</a></div>
          {tasks.loading ? <p className="study-task-empty">{t('authSubmitting')}</p> : visibleTasks.length ? <div className="study-task-list">{visibleTasks.slice(0, 6).map((task) => <div className={`study-task-row${task.completed ? ' is-complete' : ''}`} key={task.id}><input type="checkbox" checked={task.completed === true} onChange={() => void toggleTask(task)} aria-label={String(task.title ?? '')} /><span>{task.title}</span><small>{task.completed ? t('completed') : t(String(task.category ?? 'homework'))}</small><button type="button" onClick={() => void remove('tasks', task.id)} aria-label={`${t('delete')} ${task.title}`}>⋮</button></div>)}</div> : <p className="study-task-empty">{t('noTasks')}</p>}
          {taskFormOpen && <form className="study-task-form" onSubmit={(event) => void addTask(event)}><input required value={taskTitle} onChange={(event) => setTaskTitle(event.target.value)} placeholder={t('taskTitle')} aria-label={t('taskTitle')} /><input required type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} aria-label={t('dueDate')} /><button className="study-primary-button" type="submit" disabled={saving}>{t(saving ? 'authSubmitting' : 'save')}</button></form>}
          <button type="button" className="study-add-task-button" onClick={() => setTaskFormOpen((open) => !open)}>{taskFormOpen ? '×' : '+'} {t('addTask')}</button>
        </section>
        <section className="study-progress-card"><h2>{i18n.resolvedLanguage?.startsWith('tr') ? 'Haftalık İlerleme' : 'Weekly Progress'}</h2><div className="study-progress-content"><div className="study-progress-ring" style={{ '--progress': `${visibleTasks.length ? Math.round(completedCount / visibleTasks.length * 100) : 0}%` } as CSSProperties}><strong>%{visibleTasks.length ? Math.round(completedCount / visibleTasks.length * 100) : 0}</strong><small>{i18n.resolvedLanguage?.startsWith('tr') ? 'Tamamlandı' : 'Completed'}</small></div><div className="study-progress-legend"><span><i />{t('studyTimeTotal')}<b>{Math.floor(totalMinutes / 60)} h {String(totalMinutes % 60).padStart(2, '0')} m</b></span><span><i />{t('tasks')}<b>{completedCount} / {visibleTasks.length}</b></span><span><i />{i18n.resolvedLanguage?.startsWith('tr') ? 'Planlanan oturum' : 'Planned sessions'}<b>{visibleSessions.length}</b></span></div></div></section>
      </aside>
    </div>
  </div></AppLayout>;
}
