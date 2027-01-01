import { useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import AppLayout from '../../components/AppLayout';
import ConfirmDialog from '../../components/ConfirmDialog';
import { createUserRecord, deleteUserRecord, updateUserRecord } from '../../services/firestore_service';
import { useUserRecords } from '../../hooks/useUserRecords';
import '../data-page.css';
import './study-planner.css';
import StudyTabs from './study_tabs';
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
  const tasks = useUserRecords<StudyRecord>('tasks');
  const [taskTitle, setTaskTitle] = useState('');
  const [dueDate, setDueDate] = useState(todayValue());
  const [dueTime, setDueTime] = useState('');
  const [taskCategory, setTaskCategory] = useState('homework');
  const [taskFilter, setTaskFilter] = useState<'all' | 'pending' | 'completed'>('all');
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
  const sortedTasks = useMemo(() => tasks.records.slice().sort((a, b) => `${a.dueDate ?? ''} ${a.dueTime ?? ''}`.localeCompare(`${b.dueDate ?? ''} ${b.dueTime ?? ''}`)), [tasks.records]);
  const visibleTasks = sortedTasks.filter((task) => taskFilter === 'all' || (taskFilter === 'completed' ? task.completed === true : task.completed !== true));

  const addTask = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setSaving(true); setError('');
    try { await createUserRecord('tasks', { title: taskTitle.trim(), dueDate, dueTime, category: taskCategory, completed: false }); setTaskTitle(''); setDueDate(todayValue()); setDueTime(''); }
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
    {(tasks.error || error) && <p className="data-page-error" role="alert">{t(error || tasks.error)}</p>}
    <div className="data-page-grid tasks-completed-row"><section className="data-page-card data-page-stat"><span>{t('tasksCompleted')}</span><strong>{tasks.records.filter((item) => item.completed === true).length} / {tasks.records.length}</strong></section></div>
    <div className="data-page-grid tasks-only-grid">
      <section className="data-page-card"><h2>{t('addTask')}</h2><form className="data-page-form" onSubmit={(event) => void addTask(event)}><label>{t('taskTitle')}<input required value={taskTitle} onChange={(event) => setTaskTitle(event.target.value)} /></label><label>{t('dueDate')}<input required type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} /></label><label>{t('deadlineTime')}<input type="time" value={dueTime} onChange={(event) => setDueTime(event.target.value)} /></label><label>{t('taskCategory')}<select value={taskCategory} onChange={(event) => setTaskCategory(event.target.value)}><option value="homework">{t('homework')}</option><option value="exam">{t('exam')}</option><option value="other">{t('other')}</option></select></label><button className="budget-action-button" type="submit" disabled={saving}>{t(saving ? 'authSubmitting' : 'save')}</button></form></section>
      <section className="data-page-card task-list-card"><div className="task-list-heading"><h2>{t('tasks')}</h2><span className="task-count-badge">{tasks.records.length} {t('tasksCount')}</span><button className="data-page-clear-button" type="button" disabled={!tasks.records.length || clearingCollection !== null} onClick={() => void clearCollection('tasks', tasks.records)}>{isTurkish ? 'Temizle' : 'Clear'}</button></div><div className="task-filter-tabs" role="tablist" aria-label={t('tasks')}><button type="button" role="tab" aria-selected={taskFilter === 'all'} className={taskFilter === 'all' ? 'is-active' : ''} onClick={() => setTaskFilter('all')}>{t('allTasksFilter')}</button><button type="button" role="tab" aria-selected={taskFilter === 'pending'} className={taskFilter === 'pending' ? 'is-active' : ''} onClick={() => setTaskFilter('pending')}>{t('pendingTasksFilter')}</button><button type="button" role="tab" aria-selected={taskFilter === 'completed'} className={taskFilter === 'completed' ? 'is-active completed' : ''} onClick={() => setTaskFilter('completed')}>{t('completedTasksFilter')}</button></div>{tasks.loading ? <p className="data-page-empty">{t('authSubmitting')}</p> : visibleTasks.length ? <div className="data-page-list task-list">{visibleTasks.map((task) => { const category = String(task.category ?? 'other'); return <div className={`data-page-row study-task-deadline-row${task.completed === true ? ' is-complete' : ''} ${taskDeadlineStatus(task.dueDate, task.completed === true)}`} key={task.id}><input type="checkbox" checked={task.completed === true} onChange={() => void toggleTask(task)} aria-label={String(task.title ?? '')} /><div className="data-page-row-main"><strong>{task.title}</strong><small>{dateLabel(task.dueDate)}{task.dueTime ? ` · ${task.dueTime}` : ''}<span className={`task-category-tag ${category}`}>{t(category)}</span></small></div><button className="data-page-edit-button" type="button" aria-label={`${t('edit')} ${task.title || ''}`} title={t('edit')} onClick={() => openRecordEditor('task', task)}><EditIcon /></button><button className="data-page-delete-button" type="button" aria-label={`${t('delete')} ${task.title || ''}`} title={t('delete')} onClick={() => void remove('tasks', task.id)}><TrashIcon /></button></div>; })}</div> : <p className="data-page-empty">{t('noTasks')}</p>}</section>
    </div>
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


