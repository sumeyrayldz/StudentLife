import { useEffect, useMemo, useRef, useState, type FormEvent, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { Group, Layer, Rect, Stage } from 'react-konva';
import { createPortal } from 'react-dom';
import AppLayout from '../../components/AppLayout';
import { createUserRecord, deleteUserRecord, updateUserRecord } from '../../services/firestore_service';
import { useUserRecords } from '../../hooks/useUserRecords';
import StudyTabs from './study_tabs';
import './study-planner.css';

type StudyRecord = Record<string, unknown> & { id: string; date?: string; title?: string; subject?: string; startTime?: string; endTime?: string; durationMinutes?: number; completed?: boolean; color?: string; dueDate?: string };
const today = () => { const now = new Date(); return new Date(now.getFullYear(), now.getMonth(), now.getDate()); };
const dateValue = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const minutes = (time?: string) => { if (!time) return 0; const [hour, minute] = time.split(':').map(Number); return hour * 60 + (minute || 0); };
const sessionDuration = (record: StudyRecord) => Number(record.durationMinutes) || Math.max(0, minutes(record.endTime) - minutes(record.startTime));
const formatTime = (value: number) => `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;

type DragPreview = { x: number; y: number; width: number; height: number; id: string; title: string; startTime: string; endTime: string; color: string };

function SessionDragLayer({ onDrop, onPreview }: { onDrop: (deltaX: number, deltaY: number) => void; onPreview: (point: { x: number; y: number; width: number; height: number } | null) => void }) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const observer = new ResizeObserver(([entry]) => setSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(wrapper);
    return () => observer.disconnect();
  }, []);
  return <div ref={wrapperRef} className="study-session-drag-layer" aria-hidden="true">
    {size.width > 0 && size.height > 0 && <Stage width={size.width} height={size.height}>
      <Layer>
        <Group draggable onDragStart={(event) => onPreview({ x: event.evt.clientX, y: event.evt.clientY, ...size })} onDragMove={(event) => onPreview({ x: event.evt.clientX, y: event.evt.clientY, ...size })} onDragEnd={(event) => {
          const node = event.target;
          onDrop(node.x(), node.y());
          onPreview(null);
          node.position({ x: 0, y: 0 });
        }}>
          <Rect width={size.width} height={size.height} fill="#000000" opacity={0.001} />
        </Group>
      </Layer>
    </Stage>}
  </div>;
}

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
  const [sessionColor, setSessionColor] = useState('#8b5cf6');
  const [editingSession, setEditingSession] = useState<StudyRecord | null>(null);
  const [editSubject, setEditSubject] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editStartTime, setEditStartTime] = useState('');
  const [editEndTime, setEditEndTime] = useState('');
  const [editColor, setEditColor] = useState('#8b5cf6');
  const [taskTitle, setTaskTitle] = useState('');
  const [dueDate, setDueDate] = useState(dateValue(today()));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [dragPreview, setDragPreview] = useState<DragPreview | null>(null);
  const calendarRef = useRef<HTMLDivElement>(null);
  const locale = i18n.resolvedLanguage?.startsWith('tr') ? 'tr-TR' : 'en-US';
  const weekStart = useMemo(() => { const date = today(); date.setDate(date.getDate() - ((date.getDay() + 6) % 7) + weekOffset * 7); return date; }, [weekOffset]);
  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, index) => { const date = new Date(weekStart); date.setDate(date.getDate() + index); return date; }), [weekStart]);
  const weekKeys = weekDays.map(dateValue);
  const visibleSessions = sessions.records.filter((record) => weekKeys.includes(String(record.date ?? '')));
  const timedSessions = visibleSessions.filter((record) => record.startTime && record.endTime && minutes(record.endTime) > minutes(record.startTime));
  const firstHour = timedSessions.length ? Math.min(...timedSessions.map((record) => Math.floor(minutes(record.startTime) / 60))) : 0;
  const lastHour = timedSessions.length ? Math.max(...timedSessions.map((record) => Math.ceil(minutes(record.endTime) / 60) - 1)) : -1;
  const calendarHours = timedSessions.length ? Array.from({ length: lastHour - firstHour + 1 }, (_, index) => firstHour + index) : [];
  const visibleTasks = tasks.records.filter((record) => !record.dueDate || weekKeys.includes(String(record.dueDate)) || String(record.dueDate) < weekKeys[0]).sort((a, b) => String(a.dueDate ?? '').localeCompare(String(b.dueDate ?? '')));
  const totalMinutes = visibleSessions.reduce((sum, item) => sum + sessionDuration(item), 0);
  const completedCount = visibleTasks.filter((item) => item.completed === true).length;
  const weekLabel = `${new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(weekDays[0])} – ${new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' }).format(weekDays[6])}`;
  const dayLabels = i18n.resolvedLanguage?.startsWith('tr') ? ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'] : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  const addSession = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError('');
    if (endTime <= startTime) { setError('invalidSessionTime'); return; }
    const newStart = minutes(startTime);
    const newEnd = minutes(endTime);
    const overlaps = sessions.records.some((record) => String(record.date ?? '') === sessionDate && record.startTime && record.endTime && minutes(record.startTime) < newEnd && minutes(record.endTime) > newStart);
    if (overlaps) { setError('sessionTimeConflict'); return; }
    setSaving(true);
    try { await createUserRecord('studySessions', { subject: subject.trim(), title: subject.trim(), date: sessionDate, startTime, endTime, durationMinutes: minutes(endTime) - minutes(startTime), color: sessionColor, completed: false }); setSubject(''); setSessionFormOpen(false); }
    catch { setError('firestoreSaveError'); } finally { setSaving(false); }
  };
  const hasSessionConflict = (date: string, start: string, end: string, excludeId?: string) => sessions.records.some((record) => record.id !== excludeId && String(record.date ?? '') === date && record.startTime && record.endTime && minutes(record.startTime) < minutes(end) && minutes(record.endTime) > minutes(start));
  const beginEditSession = (session: StudyRecord) => {
    setEditingSession(session); setEditSubject(String(session.subject || session.title || '')); setEditDate(String(session.date ?? ''));
    setEditStartTime(String(session.startTime ?? '09:00')); setEditEndTime(String(session.endTime ?? '10:00'));
    setEditColor(/^#[0-9a-f]{6}$/i.test(String(session.color ?? '')) ? String(session.color) : '#8b5cf6'); setError('');
  };
  const saveSessionEdit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError('');
    if (!editingSession) return;
    if (editEndTime <= editStartTime) { setError('invalidSessionTime'); return; }
    if (hasSessionConflict(editDate, editStartTime, editEndTime, editingSession.id)) { setError('sessionTimeConflict'); return; }
    setSaving(true);
    try {
      await updateUserRecord('studySessions', editingSession.id, { subject: editSubject.trim(), title: editSubject.trim(), date: editDate, startTime: editStartTime, endTime: editEndTime, durationMinutes: minutes(editEndTime) - minutes(editStartTime), color: editColor });
      setEditingSession(null);
    } catch { setError('firestoreSaveError'); } finally { setSaving(false); }
  };
  const moveSession = async (session: StudyRecord, deltaX: number, deltaY: number) => {
    const calendar = calendarRef.current;
    if (!calendar || !session.startTime || !session.endTime) return;
    const original = calendar.querySelector<HTMLElement>(`[data-session-id="${session.id}"]`)?.getBoundingClientRect();
    if (!original) return;
    const dropX = original.left + deltaX + original.width / 2;
    const dropY = original.top + deltaY + 3;
    const targetCell = Array.from(calendar.querySelectorAll<HTMLElement>('.study-calendar-cell[data-hour]')).find((cell) => {
      const rect = cell.getBoundingClientRect();
      return dropX >= rect.left && dropX < rect.right && dropY >= rect.top && dropY < rect.bottom;
    });
    if (!targetCell) return;
    const hour = Number(targetCell.dataset.hour);
    const dayIndex = Number(targetCell.dataset.dayIndex);
    const cellRect = targetCell.getBoundingClientRect();
    const minuteOffset = Math.round(Math.max(0, Math.min(59, (dropY - cellRect.top) / cellRect.height * 60)) / 15) * 15;
    const start = hour * 60 + minuteOffset;
    const duration = minutes(session.endTime) - minutes(session.startTime);
    const end = start + duration;
    if (end > 24 * 60 || dayIndex < 0 || dayIndex > 6) { setError('invalidSessionTime'); return; }
    const date = weekKeys[dayIndex];
    const newStart = formatTime(start);
    const newEnd = formatTime(end);
    if (hasSessionConflict(date, newStart, newEnd, session.id)) { setError('sessionTimeConflict'); return; }
    setError('');
    try { await updateUserRecord('studySessions', session.id, { date, startTime: newStart, endTime: newEnd, durationMinutes: duration }); }
    catch { setError('firestoreSaveError'); }
  };
  const addTask = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(''); setSaving(true);
    try { await createUserRecord('tasks', { title: taskTitle.trim(), dueDate, category: 'homework', completed: false }); setTaskTitle(''); setTaskFormOpen(false); }
    catch { setError('firestoreSaveError'); } finally { setSaving(false); }
  };
  const toggleTask = async (task: StudyRecord) => { try { await updateUserRecord('tasks', task.id, { completed: task.completed !== true }); } catch { setError('firestoreSaveError'); } };
  const toggleSession = async (session: StudyRecord) => { try { await updateUserRecord('studySessions', session.id, { completed: session.completed !== true }); } catch { setError('firestoreSaveError'); } };
  const remove = async (collection: 'tasks' | 'studySessions', id: string) => { try { await deleteUserRecord(collection, id); } catch { setError('firestoreSaveError'); } };

  return <AppLayout activePage="study" pageTitle={t('studyPageTitle')}><div className="study-planner-page">
    <header className="study-planner-heading"><div><p>{i18n.resolvedLanguage?.startsWith('tr') ? 'Haftanı planla, ilerlemeni takip et.' : 'Plan your week and keep track of your progress.'}</p></div></header>
    <StudyTabs active="schedule" />
    {(sessions.error || tasks.error || error) && <p className="study-planner-error" role="alert">{error === 'sessionTimeConflict' ? (i18n.resolvedLanguage?.startsWith('tr') ? 'Bu gün ve saat aralığında başka bir ders bulunuyor. Lütfen çakışmayan bir saat seçin.' : 'Another session already exists during this time on this day. Choose a time that does not overlap.') : t(error || sessions.error || tasks.error)}</p>}
    <div className="study-stat-grid">
      <section className="study-stat-card"><span className="study-stat-icon">◷</span><div><small>{t('studyTimeTotal')}</small><strong>{Math.floor(totalMinutes / 60)} h {String(totalMinutes % 60).padStart(2, '0')} m</strong></div></section>
      <section className="study-stat-card"><span className="study-stat-icon">✓</span><div><small>{t('tasksCompleted')}</small><strong>{completedCount} / {visibleTasks.length}</strong></div></section>
      <section className="study-stat-card"><span className="study-stat-icon">▦</span><div><small>{i18n.resolvedLanguage?.startsWith('tr') ? 'Planlanan oturum' : 'Planned sessions'}</small><strong>{visibleSessions.length}</strong></div></section>
    </div>
    <div className="study-planner-columns">
      <section className="study-schedule-card">
        <div className="study-card-heading"><div><h2>{i18n.resolvedLanguage?.startsWith('tr') ? 'Haftalık Çalışma Çizelgesi' : 'Weekly Study Schedule'}</h2><p>{i18n.resolvedLanguage?.startsWith('tr') ? 'Oturum eklemek için bir zaman seçin.' : 'Add sessions to build your schedule.'}</p></div><button className="study-primary-button" type="button" onClick={() => { setSessionDate(weekKeys[0]); setSessionFormOpen((open) => !open); }}>{sessionFormOpen ? '×' : '+'} {i18n.resolvedLanguage?.startsWith('tr') ? 'Oturum Ekle' : 'Add session'}</button></div>
        <div className="study-week-controls"><button type="button" aria-label={i18n.resolvedLanguage?.startsWith('tr') ? 'Önceki hafta' : 'Previous week'} onClick={() => setWeekOffset((value) => value - 1)}>‹</button><strong>▦ &nbsp;{weekLabel}</strong><button type="button" aria-label={i18n.resolvedLanguage?.startsWith('tr') ? 'Sonraki hafta' : 'Next week'} onClick={() => setWeekOffset((value) => value + 1)}>›</button><button className="study-today-button" type="button" onClick={() => setWeekOffset(0)}>{i18n.resolvedLanguage?.startsWith('tr') ? 'Bu hafta' : 'This week'}</button></div>
        {sessionFormOpen && <form className="study-inline-form" onSubmit={(event) => void addSession(event)}><label>{t('subject')}<input required value={subject} onChange={(event) => setSubject(event.target.value)} /></label><label>{t('date')}<select value={sessionDate} onChange={(event) => setSessionDate(event.target.value)}>{weekDays.map((day, index) => <option key={weekKeys[index]} value={weekKeys[index]}>{dayLabels[index]} · {day.getDate()}</option>)}</select></label><label>{t('startTime')}<input required type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} /></label><label>{t('endTime')}<input required type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)} /></label><label className="study-session-color-field">{i18n.resolvedLanguage?.startsWith('tr') ? 'Ders rengi' : 'Session color'}<span><input type="color" value={sessionColor} onChange={(event) => setSessionColor(event.target.value)} aria-label={i18n.resolvedLanguage?.startsWith('tr') ? 'Ders rengi seç' : 'Choose session color'} /><small>{sessionColor.toUpperCase()}</small></span></label><button className="study-primary-button" disabled={saving} type="submit">{t(saving ? 'authSubmitting' : 'save')}</button></form>}
        {editingSession && <form className="study-inline-form study-edit-session-form" onSubmit={(event) => void saveSessionEdit(event)}><strong>{i18n.resolvedLanguage?.startsWith('tr') ? 'Dersi düzenle' : 'Edit session'}</strong><label>{t('subject')}<input required value={editSubject} onChange={(event) => setEditSubject(event.target.value)} /></label><label>{t('date')}<select value={editDate} onChange={(event) => setEditDate(event.target.value)}>{weekDays.map((day, index) => <option key={weekKeys[index]} value={weekKeys[index]}>{dayLabels[index]} · {day.getDate()}</option>)}</select></label><label>{t('startTime')}<input required type="time" value={editStartTime} onChange={(event) => setEditStartTime(event.target.value)} /></label><label>{t('endTime')}<input required type="time" value={editEndTime} onChange={(event) => setEditEndTime(event.target.value)} /></label><label className="study-session-color-field">{i18n.resolvedLanguage?.startsWith('tr') ? 'Ders rengi' : 'Session color'}<span><input type="color" value={editColor} onChange={(event) => setEditColor(event.target.value)} /><small>{editColor.toUpperCase()}</small></span></label><div className="study-edit-session-actions"><button className="study-primary-button" disabled={saving} type="submit">{t(saving ? 'authSubmitting' : 'save')}</button><button type="button" onClick={() => setEditingSession(null)}>{t('cancel')}</button></div></form>}
        <div className="study-calendar-scroll"><div ref={calendarRef} className="study-calendar" role="grid" aria-label={i18n.resolvedLanguage?.startsWith('tr') ? 'Haftalık çalışma çizelgesi' : 'Weekly study schedule'}>
          <div className="study-calendar-day study-calendar-time-head" style={{ gridColumn: 1, gridRow: 1 }}>{i18n.resolvedLanguage?.startsWith('tr') ? 'Saat' : 'Time'}</div>{weekDays.map((day, index) => <div className="study-calendar-day" key={weekKeys[index]} style={{ gridColumn: index + 2, gridRow: 1 }}><strong>{dayLabels[index]}</strong><small>{day.getDate()}</small></div>)}
          {calendarHours.map((hour, hourIndex) => <div className="study-calendar-row" key={hour}><div className="study-calendar-time" style={{ gridColumn: 1, gridRow: hourIndex + 2 }}>{String(hour).padStart(2, '0')}:00</div>{weekDays.map((_, dayIndex) => <div className="study-calendar-cell" data-hour={hour} data-day-index={dayIndex} key={`${hour}-${dayIndex}`} style={{ gridColumn: dayIndex + 2, gridRow: hourIndex + 2 }} />)}</div>)}
          {timedSessions.map((session) => { const dayIndex = weekKeys.indexOf(String(session.date)); const startMinute = minutes(session.startTime); const endMinute = minutes(session.endTime); const startHour = Math.floor(startMinute / 60); const span = Math.max(1, Math.ceil(endMinute / 60) - startHour); if (dayIndex < 0) return null; const color = /^#[0-9a-f]{6}$/i.test(String(session.color ?? '')) ? String(session.color) : '#8b5cf6'; return <article data-session-id={session.id} className={`study-session-block${session.completed ? ' is-complete' : ''}${dragPreview?.id === session.id ? ' is-dragging' : ''}`} key={session.id} style={{ gridColumn: dayIndex + 2, gridRow: `${startHour - firstHour + 2} / span ${span}`, '--session-color': color, '--session-tint': `${color}22` } as CSSProperties}><SessionDragLayer onDrop={(deltaX, deltaY) => void moveSession(session, deltaX, deltaY)} onPreview={(point) => setDragPreview(point ? { ...point, id: session.id, title: String(session.subject || session.title || ""), startTime: String(session.startTime || ""), endTime: String(session.endTime || ""), color } : null)} /><div className="study-session-content"><strong>{session.subject || session.title}</strong><small>{session.startTime} – {session.endTime}</small></div><button className="study-session-edit" type="button" onClick={() => beginEditSession(session)} aria-label={`${i18n.resolvedLanguage?.startsWith('tr') ? 'Düzenle' : 'Edit'} ${session.subject || session.title}`}>✎</button><button className="study-session-complete" type="button" aria-pressed={session.completed === true} onClick={() => void toggleSession(session)}>{session.completed ? (i18n.resolvedLanguage?.startsWith('tr') ? '✓ Tamamlandı' : '✓ Done') : (i18n.resolvedLanguage?.startsWith('tr') ? 'Tamamlandı' : 'Done')}</button><button className="study-session-delete" type="button" onClick={() => void remove('studySessions', session.id)} aria-label={`${t('delete')} ${session.subject || session.title}`}>×</button></article>; })}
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
  </div>{dragPreview && createPortal(<div className="study-session-drag-preview" style={{ left: dragPreview.x + 12, top: dragPreview.y + 12, width: dragPreview.width, height: dragPreview.height, '--session-color': dragPreview.color, '--session-tint': `${dragPreview.color}22` } as CSSProperties}><strong>{dragPreview.title}</strong><small>{dragPreview.startTime} – {dragPreview.endTime}</small></div>, document.body)}</AppLayout>;
}
