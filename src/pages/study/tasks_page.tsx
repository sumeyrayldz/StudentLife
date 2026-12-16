import { useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import AppLayout from '../../components/AppLayout';
import ConfirmDialog from '../../components/ConfirmDialog';
import { createUserRecord, deleteUserRecord, updateUserRecord } from '../../services/firestore_service';
import { useUserRecords } from '../../hooks/useUserRecords';
import '../data-page.css';
import './study-planner.css';
import StudyTabs from './study_tabs';
import { formatStudyDuration } from '../../utils/formatStudyDuration';
import { taskDeadlineStatus } from '../../utils/taskDeadlineStatus';

type StudyRecord = Record<string, unknown> & { id: string; date?: string; title?: string; subject?: string; startTime?: string; endTime?: string; durationMinutes?: number; completed?: boolean; dueDate?: string; dueTime?: string };
type EditableKind = 'session' | 'task' | 'goal';
type ClearableCollection = 'studySessions' | 'tasks' | 'goals';
function todayValue() { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`; }
function duration(record: StudyRecord) { if (Number(record.durationMinutes) > 0) return Number(record.durationMinutes); if (!record.startTime || !record.endTime) return 0; const minute = (value: string) => { const [hours, minutes] = value.split(':').map(Number); return hours * 60 + (minutes || 0); }; return Math.max(0, minute(record.endTime) - minute(record.startTime)); }
function EditIcon() { return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m16 4 4 4M4 20l4-.8L19.4 7.8a2.1 2.1 0 0 0-3-3L5 16.2 4 20Z" /></svg>; }
function TrashIcon() { return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6" /></svg>; }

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
  const [dueTime, setDueTime] = useState('');
  const [taskCategory, setTaskCategory] = useState('homework');
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [editingRecord, setEditingRecord] = useState<{ kind: EditableKind; record: StudyRecord } | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('');
  const [editStartTime, setEditStartTime] = useState('');
  const [editEndTime, setEditEndTime] = useState('');
  const [editCategory, setEditCategory] = useState('homework');
  const [editTarget, setEditTarget] = useState('');
  const [saving, setSaving] = useState(false);
  const [clearingCollection, setClearingCollection] = useState<ClearableCollection | null>(null);
  const [clearRequest, setClearRequest] = useState<{ collection: ClearableCollection; records: StudyRecord[] } | null>(null);
  const [error, setError] = useState('');
  const isTurkish = i18n.resolvedLanguage?.startsWith('tr') ?? false;
  const locale = isTurkish ? 'tr-TR' : 'en-US';
  const dateLabel = (value?: string) => value ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`)) : '';
  const totalMinutes = sessions.records.reduce((sum, item) => sum + duration(item), 0);
  const completedCount = tasks.records.filter((item) => item.completed === true).length;
  const sortedTasks = useMemo(() => tasks.records.slice().sort((a, b) => `${a.dueDate ?? ''} ${a.dueTime ?? ''}`.localeCompare(`${b.dueDate ?? ''} ${b.dueTime ?? ''}`)), [tasks.records]);

  const addSession = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError('');
    if (endTime <= startTime) { setError('invalidSessionTime'); return; }
    setSaving(true);
    try { await createUserRecord('studySessions', { subject: subject.trim(), title: subject.trim(), date: sessionDate, startTime, endTime, durationMinutes: duration({ id: '', startTime, endTime }) }); setSubject(''); setStartTime(''); setEndTime(''); setSessionDate(todayValue()); }
    catch { setError('firestoreSaveError'); } finally { setSaving(false); }
  };
  const addTask = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setSaving(true); setError('');
    try { await createUserRecord('tasks', { title: taskTitle.trim(), dueDate, dueTime, category: taskCategory, completed: false }); setTaskTitle(''); setDueDate(todayValue()); setDueTime(''); }
    catch { setError('firestoreSaveError'); } finally { setSaving(false); }
  };
  const addGoal = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setSaving(true); setError('');
    try { await createUserRecord('goals', { title: goalTitle.trim(), target: Number(goalTarget), current: 0, period: 'weekly', completed: false }); setGoalTitle(''); setGoalTarget(''); }
    catch { setError('firestoreSaveError'); } finally { setSaving(false); }
  };
  const openRecordEditor = (kind: EditableKind, record: StudyRecord) => {
    setEditingRecord({ kind, record });
    setEditTitle(String(kind === 'session' ? record.subject || record.title || '' : record.title || ''));
    setEditDate(String(kind === 'task' ? record.dueDate ?? todayValue() : record.date ?? todayValue()));
    setEditTime(String(record.dueTime ?? ''));
    setEditStartTime(String(record.startTime ?? '09:00'));
    setEditEndTime(String(record.endTime ?? '10:00'));
    setEditCategory(String(record.category ?? 'homework'));
    setEditTarget(String(record.target ?? '1'));
    setError('');
  };
  const saveRecordEdit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingRecord) return;
    if (editingRecord.kind === 'session' && editEndTime <= editStartTime) { setError('invalidSessionTime'); return; }
    if (!editTitle.trim()) return;
    if (editingRecord.kind === 'goal' && Number(editTarget) <= 0) { setError('invalidGoalTarget'); return; }
    setSaving(true); setError('');
    try {
      if (editingRecord.kind === 'session') {
        const sessionDurationMinutes = duration({ id: '', startTime: editStartTime, endTime: editEndTime });
        await updateUserRecord('studySessions', editingRecord.record.id, { subject: editTitle.trim(), title: editTitle.trim(), date: editDate, startTime: editStartTime, endTime: editEndTime, durationMinutes: sessionDurationMinutes });
      } else if (editingRecord.kind === 'task') {
        await updateUserRecord('tasks', editingRecord.record.id, { title: editTitle.trim(), dueDate: editDate, dueTime: editTime, category: editCategory });
      } else {
        const target = Number(editTarget);
        await updateUserRecord('goals', editingRecord.record.id, { title: editTitle.trim(), target, completed: Number(editingRecord.record.current ?? 0) >= target });
      }
      setEditingRecord(null);
    } catch { setError('firestoreSaveError'); } finally { setSaving(false); }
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
  const clearCollection = (collection: ClearableCollection, records: StudyRecord[]) => {
    if (records.length && !clearingCollection) setClearRequest({ collection, records });
  };
  const clearSectionName = (collection: ClearableCollection) => collection === 'studySessions' ? t('studySessions') : collection === 'tasks' ? t('tasks') : t('weeklyGoals');
  const confirmClearCollection = async () => {
    if (!clearRequest || clearingCollection) return;
    const { collection, records } = clearRequest;
    setClearRequest(null);
    setClearingCollection(collection); setError('');
    try {
      const results = await Promise.all(records.map(async (record) => { try { await deleteUserRecord(collection, record.id); return true; } catch { return false; } }));
      if (results.includes(false)) throw new Error('delete-failed');
    } catch { setError('firestoreSaveError'); }
    finally { setClearingCollection(null); }
  };
  return <AppLayout activePage="study" pageTitle={t('studyPageTitle')}><div className="data-page">
    <StudyTabs active="tasks" />
    {(sessions.error || tasks.error || goals.error || error) && <p className="data-page-error" role="alert">{t(error || sessions.error || tasks.error || goals.error)}</p>}
    <div className="data-page-grid"><section className="data-page-card data-page-stat"><span>{t('studyTimeTotal')}</span><strong>{formatStudyDuration(totalMinutes, isTurkish)}</strong></section><section className="data-page-card data-page-stat"><span>{t('tasksCompleted')}</span><strong>{completedCount} / {tasks.records.length}</strong></section></div>
    <div className="data-page-grid">
      <section className="data-page-card"><h2>{t('addStudySession')}</h2><form className="data-page-form" onSubmit={(event) => void addSession(event)}><label>{t('subject')}<input required value={subject} onChange={(event) => setSubject(event.target.value)} /></label><label>{t('date')}<input required type="date" value={sessionDate} onChange={(event) => setSessionDate(event.target.value)} /></label><label>{t('startTime')}<input required type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} /></label><label>{t('endTime')}<input required type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)} /></label><button className="budget-action-button" type="submit" disabled={saving}>{t(saving ? 'authSubmitting' : 'save')}</button></form></section>
      <section className="data-page-card"><h2>{t('addTask')}</h2><form className="data-page-form" onSubmit={(event) => void addTask(event)}><label>{t('taskTitle')}<input required value={taskTitle} onChange={(event) => setTaskTitle(event.target.value)} /></label><label>{t('dueDate')}<input required type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} /></label><label>{t('deadlineTime')}<input type="time" value={dueTime} onChange={(event) => setDueTime(event.target.value)} /></label><label>{t('taskCategory')}<select value={taskCategory} onChange={(event) => setTaskCategory(event.target.value)}><option value="homework">{t('homework')}</option><option value="exam">{t('exam')}</option><option value="other">{t('other')}</option></select></label><button className="budget-action-button" type="submit" disabled={saving}>{t(saving ? 'authSubmitting' : 'save')}</button></form></section>
      <section className="data-page-card"><h2>{t('addWeeklyGoal')}</h2><form className="data-page-form" onSubmit={(event) => void addGoal(event)}><label>{t('goalTitle')}<input required value={goalTitle} onChange={(event) => setGoalTitle(event.target.value)} /></label><label>{t('goalTarget')}<input required min="1" step="1" type="number" value={goalTarget} onChange={(event) => setGoalTarget(event.target.value)} /></label><button className="budget-action-button" type="submit" disabled={saving}>{t(saving ? 'authSubmitting' : 'save')}</button></form></section>
    </div>
    <div className="data-page-grid">
      <section className="data-page-card"><div className="data-page-card-heading"><h2>{t('studySessions')}</h2><button className="data-page-clear-button" type="button" disabled={!sessions.records.length || clearingCollection !== null} onClick={() => void clearCollection('studySessions', sessions.records)}>{isTurkish ? 'Temizle' : 'Clear'}</button></div>{sessions.loading ? <p className="data-page-empty">{t('authSubmitting')}</p> : sessions.records.length ? <div className="data-page-list">{sessions.records.slice().sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)).map((session) => <div className="data-page-row" key={session.id}><span className="overview-list-icon book">◫</span><div className="data-page-row-main"><strong>{String(session.subject || session.title || '')}</strong><small>{dateLabel(session.date)}{session.startTime ? ` · ${session.startTime} – ${session.endTime}` : ''}</small></div><strong>{formatStudyDuration(duration(session), isTurkish)}</strong><button className="data-page-edit-button" type="button" aria-label={`${t('edit')} ${session.subject || session.title || ''}`} title={t('edit')} onClick={() => openRecordEditor('session', session)}><EditIcon /></button><button className="data-page-delete-button" type="button" aria-label={`${t('delete')} ${session.subject || session.title || ''}`} title={t('delete')} onClick={() => void remove('studySessions', session.id)}><TrashIcon /></button></div>)}</div> : <p className="data-page-empty">{t('noStudySessions')}</p>}</section>
      <section className="data-page-card"><div className="data-page-card-heading"><h2>{t('tasks')}</h2><button className="data-page-clear-button" type="button" disabled={!tasks.records.length || clearingCollection !== null} onClick={() => void clearCollection('tasks', tasks.records)}>{isTurkish ? 'Temizle' : 'Clear'}</button></div>{tasks.loading ? <p className="data-page-empty">{t('authSubmitting')}</p> : sortedTasks.length ? <div className="data-page-list">{sortedTasks.map((task) => <div className={`data-page-row study-task-deadline-row ${taskDeadlineStatus(task.dueDate, task.completed === true)}`} key={task.id}><input type="checkbox" checked={task.completed === true} onChange={() => void toggleTask(task)} aria-label={String(task.title ?? '')} /><div className="data-page-row-main"><strong>{task.title}</strong><small>{t('due')}: {dateLabel(task.dueDate)}{task.dueTime ? ` at ${task.dueTime}` : ''} | {t(String(task.category ?? 'other'))}</small></div><button className="data-page-edit-button" type="button" aria-label={`${t('edit')} ${task.title || ''}`} title={t('edit')} onClick={() => openRecordEditor('task', task)}><EditIcon /></button><button className="data-page-delete-button" type="button" aria-label={`${t('delete')} ${task.title || ''}`} title={t('delete')} onClick={() => void remove('tasks', task.id)}><TrashIcon /></button></div>)}</div> : <p className="data-page-empty">{t('noTasks')}</p>}</section>
      <section className="data-page-card"><div className="data-page-card-heading"><h2>{t('weeklyGoals')}</h2><button className="data-page-clear-button" type="button" disabled={!goals.records.length || clearingCollection !== null} onClick={() => void clearCollection('goals', goals.records)}>{isTurkish ? 'Temizle' : 'Clear'}</button></div>{goals.loading ? <p className="data-page-empty">{t('authSubmitting')}</p> : goals.records.length ? <div className="data-page-list">{goals.records.map((goal) => { const percent = goal.target ? Math.min(100, Math.round(Number(goal.current ?? 0) / Number(goal.target) * 100)) : 0; return <div className="data-page-row" key={goal.id}><div className="data-page-row-main"><strong>{String(goal.title ?? '')}</strong><small>{Number(goal.current ?? 0)} / {String(goal.target ?? '')} | {percent}%</small></div><button type="button" disabled={percent >= 100} onClick={() => void advanceGoal(goal)} aria-label={t('advanceGoal')}>+1</button><button className="data-page-edit-button" type="button" aria-label={`${t('edit')} ${String(goal.title ?? '')}`} title={t('edit')} onClick={() => openRecordEditor('goal', goal)}><EditIcon /></button><button className="data-page-delete-button" type="button" aria-label={`${t('delete')} ${String(goal.title ?? '')}`} title={t('delete')} onClick={() => void remove('goals', goal.id)}><TrashIcon /></button></div>; })}</div> : <p className="data-page-empty">{t('noGoals')}</p>}</section>    </div>
    {editingRecord && <div className="study-record-editor-backdrop" onKeyDown={(event) => { if (event.key === 'Escape') setEditingRecord(null); }} onMouseDown={(event) => { if (event.target === event.currentTarget) setEditingRecord(null); }}><form className="study-record-editor" role="dialog" aria-modal="true" aria-labelledby="study-record-editor-title" onSubmit={(event) => void saveRecordEdit(event)}>
      <h2 id="study-record-editor-title">{t('edit')} {editingRecord.kind === 'session' ? t('subject') : editingRecord.kind === 'task' ? t('taskTitle') : t('goalTitle')}</h2>
      <label>{editingRecord.kind === 'session' ? t('subject') : editingRecord.kind === 'task' ? t('taskTitle') : t('goalTitle')}<input autoFocus required value={editTitle} onChange={(event) => setEditTitle(event.target.value)} /></label>
      {editingRecord.kind === 'session' && <><label>{t('date')}<input required type="date" value={editDate} onChange={(event) => setEditDate(event.target.value)} /></label><label>{t('startTime')}<input required type="time" value={editStartTime} onChange={(event) => setEditStartTime(event.target.value)} /></label><label>{t('endTime')}<input required type="time" value={editEndTime} onChange={(event) => setEditEndTime(event.target.value)} /></label></>}
      {editingRecord.kind === 'task' && <><label>{t('dueDate')}<input required type="date" value={editDate} onChange={(event) => setEditDate(event.target.value)} /></label><label>{t('deadlineTime')}<input type="time" value={editTime} onChange={(event) => setEditTime(event.target.value)} /></label><label>{t('taskCategory')}<select value={editCategory} onChange={(event) => setEditCategory(event.target.value)}><option value="homework">{t('homework')}</option><option value="exam">{t('exam')}</option><option value="other">{t('other')}</option></select></label></>}
      {editingRecord.kind === 'goal' && <label>{t('goalTarget')}<input required min="1" step="1" type="number" value={editTarget} onChange={(event) => setEditTarget(event.target.value)} /></label>}
      {error && <p className="data-page-error" role="alert">{t(error)}</p>}
      <div className="study-record-editor-actions"><button className="budget-action-button" type="submit" disabled={saving}>{t(saving ? 'authSubmitting' : 'save')}</button><button type="button" onClick={() => setEditingRecord(null)}>{t('cancel')}</button></div>
    </form></div>}
    <ConfirmDialog open={Boolean(clearRequest)} title={t('confirmClearTitle')} message={clearRequest ? t('confirmClearMessage', { section: clearSectionName(clearRequest.collection) }) : ''} confirmLabel={t('delete')} cancelLabel={t('cancel')} onCancel={() => setClearRequest(null)} onConfirm={() => void confirmClearCollection()} />
  </div></AppLayout>;
}
