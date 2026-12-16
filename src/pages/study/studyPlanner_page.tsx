import { useEffect, useMemo, useRef, useState, type FormEvent, type CSSProperties, type MouseEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Group, Layer, Rect, Stage } from 'react-konva';
import { createPortal } from 'react-dom';
import AppLayout from '../../components/AppLayout';
import { createUserRecord, deleteUserRecord, saveUserRecord, updateUserRecord } from '../../services/firestore_service';
import { useUserRecords } from '../../hooks/useUserRecords';
import StudyTabs from './study_tabs';
import { formatStudyDuration } from '../../utils/formatStudyDuration';
import './study-planner.css';

type StudyRecord = Record<string, unknown> & { id: string; date?: string; title?: string; subject?: string; startTime?: string; endTime?: string; durationMinutes?: number; completed?: boolean; color?: string; dueDate?: string };
const today = () => { const now = new Date(); return new Date(now.getFullYear(), now.getMonth(), now.getDate()); };
const dateValue = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const minutes = (time?: string) => { if (!time) return 0; const [hour, minute] = time.split(':').map(Number); return hour * 60 + (minute || 0); };
const sessionDuration = (record: StudyRecord) => Number(record.durationMinutes) || Math.max(0, minutes(record.endTime) - minutes(record.startTime));
const formatTime = (value: number) => `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;

type DragPreview = { x: number; y: number; width: number; height: number; id: string; title: string; startTime: string; endTime: string; color: string };
type ContextTarget = { kind: 'session'; session: StudyRecord } | { kind: 'cell'; date: string; hour: number };
type SessionClipboard = { subject: string; duration: number; color: string };
type HistoryEntry = { undo: () => Promise<void>; redo: () => Promise<void> };

function SessionDragLayer({ onDrop, onPreview }: { onDrop: (left: number, top: number) => void; onPreview: (point: { x: number; y: number; width: number; height: number } | null) => void }) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const grabOffset = useRef({ x: 0, y: 0 });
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
        <Group draggable onDragStart={(event) => {
          const rect = wrapperRef.current?.getBoundingClientRect();
          if (rect) grabOffset.current = { x: event.evt.clientX - rect.left, y: event.evt.clientY - rect.top };
          onPreview({ x: event.evt.clientX - grabOffset.current.x, y: event.evt.clientY - grabOffset.current.y, ...size });
        }} onDragMove={(event) => onPreview({ x: event.evt.clientX - grabOffset.current.x, y: event.evt.clientY - grabOffset.current.y, ...size })} onDragEnd={(event) => {
          const node = event.target;
          onDrop(event.evt.clientX - grabOffset.current.x, event.evt.clientY - grabOffset.current.y);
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
  const [weekOffset, setWeekOffset] = useState(0);
  const [sessionFormOpen, setSessionFormOpen] = useState(false);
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
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [dragPreview, setDragPreview] = useState<DragPreview | null>(null);
  const [sessionClipboard, setSessionClipboard] = useState<SessionClipboard | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; target: ContextTarget } | null>(null);
  const [selectedSession, setSelectedSession] = useState<StudyRecord | null>(null);
  const [pasteTarget, setPasteTarget] = useState<{ date: string; hour: number } | null>(null);
  const historyRef = useRef<HistoryEntry[]>([]);
  const redoHistoryRef = useRef<HistoryEntry[]>([]);
  const historyBusyRef = useRef(false);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [historyBusy, setHistoryBusy] = useState(false);
  const calendarRef = useRef<HTMLDivElement>(null);
  const locale = i18n.resolvedLanguage?.startsWith('tr') ? 'tr-TR' : 'en-US';
  const weekStart = useMemo(() => { const date = today(); date.setDate(date.getDate() - ((date.getDay() + 6) % 7) + weekOffset * 7); return date; }, [weekOffset]);
  useEffect(() => { setPasteTarget(null); setSelectedSession(null); setContextMenu(null); }, [weekOffset]);
  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, index) => { const date = new Date(weekStart); date.setDate(date.getDate() + index); return date; }), [weekStart]);
  const weekKeys = weekDays.map(dateValue);
  const visibleSessions = sessions.records.filter((record) => weekKeys.includes(String(record.date ?? '')));
  const timedSessions = visibleSessions.filter((record) => record.startTime && record.endTime && minutes(record.endTime) > minutes(record.startTime));
  const planBySubject = new Map<string, { subject: string; plannedMinutes: number; completedMinutes: number; color: string }>();
  timedSessions.forEach((session) => {
    const subjectName = String(session.subject || session.title || '').trim();
    const duration = sessionDuration(session);
    if (!subjectName || duration <= 0) return;
    const key = subjectName.toLocaleLowerCase(locale);
    const sessionColor = /^#[0-9a-f]{6}$/i.test(String(session.color ?? '')) ? String(session.color) : '#8353df';
    const entry = planBySubject.get(key) ?? { subject: subjectName, plannedMinutes: 0, completedMinutes: 0, color: sessionColor };
    entry.plannedMinutes += duration;
    if (session.completed === true) entry.completedMinutes += duration;
    planBySubject.set(key, entry);
  });
  const studyPlan = Array.from(planBySubject.values()).sort((a, b) => {
    const aCompleted = a.plannedMinutes > 0 && a.completedMinutes >= a.plannedMinutes;
    const bCompleted = b.plannedMinutes > 0 && b.completedMinutes >= b.plannedMinutes;
    return Number(bCompleted) - Number(aCompleted);
  });
  const weeklyPlannedMinutes = studyPlan.reduce((sum, entry) => sum + entry.plannedMinutes, 0);
  const weeklyCompletedMinutes = studyPlan.reduce((sum, entry) => sum + entry.completedMinutes, 0);
  const isTurkish = i18n.resolvedLanguage?.startsWith('tr') ?? false;
  const formatHours = (value: number) => formatStudyDuration(value, isTurkish);
  const firstHour = timedSessions.length ? Math.min(...timedSessions.map((record) => Math.floor(minutes(record.startTime) / 60))) : 0;
  const lastHour = timedSessions.length ? Math.max(...timedSessions.map((record) => Math.ceil(minutes(record.endTime) / 60) - 1)) : -1;
  const calendarHours = timedSessions.length ? Array.from({ length: lastHour - firstHour + 1 }, (_, index) => firstHour + index) : [];
  const totalMinutes = visibleSessions.reduce((sum, item) => sum + sessionDuration(item), 0);
  const weekLabel = `${new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(weekDays[0])} – ${new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' }).format(weekDays[6])}`;
  const dayLabels = i18n.resolvedLanguage?.startsWith('tr') ? ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'] : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  const recordHistory = (entry: HistoryEntry) => {
    historyRef.current.push(entry);
    redoHistoryRef.current = [];
    setCanUndo(true);
    setCanRedo(false);
  };
  const historyForCreate = (recordId: string, data: Record<string, unknown>): HistoryEntry => {
    return { undo: async () => { await deleteUserRecord('studySessions', recordId); }, redo: async () => { await saveUserRecord('studySessions', recordId, data); } };
  };
  const historyForUpdate = (recordId: string, before: Record<string, unknown>, after: Record<string, unknown>): HistoryEntry => ({
    undo: () => updateUserRecord('studySessions', recordId, before),
    redo: () => updateUserRecord('studySessions', recordId, after),
  });
  const historyForDelete = (record: StudyRecord): HistoryEntry => {
    const currentData = Object.fromEntries(Object.entries(record).filter(([key]) => key !== 'id' && key !== 'updatedAt'));
    return { undo: async () => { await saveUserRecord('studySessions', record.id, currentData); }, redo: async () => { await deleteUserRecord('studySessions', record.id); } };
  };
  const runHistory = async (direction: 'undo' | 'redo') => {
    if (historyBusyRef.current) return;
    const source = direction === 'undo' ? historyRef.current : redoHistoryRef.current;
    const entry = source.pop();
    if (!entry) return;
    historyBusyRef.current = true;
    setHistoryBusy(true);
    try {
      await entry[direction]();
      (direction === 'undo' ? redoHistoryRef.current : historyRef.current).push(entry);
      setCanUndo(historyRef.current.length > 0);
      setCanRedo(redoHistoryRef.current.length > 0);
    } catch {
      source.push(entry);
      setError('firestoreSaveError');
    } finally {
      historyBusyRef.current = false;
      setHistoryBusy(false);
    }
  };
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select, [contenteditable="true"]'))) return;
      const key = event.key.toLowerCase();
      if (key === 'z' && (event.shiftKey ? canRedo : canUndo)) { event.preventDefault(); void runHistory(event.shiftKey ? 'redo' : 'undo'); }
      else if (key === 'y' && canRedo) { event.preventDefault(); void runHistory('redo'); }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canRedo, canUndo, runHistory]);

  const addSession = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError('');
    if (endTime <= startTime) { setError('invalidSessionTime'); return; }
    const newStart = minutes(startTime);
    const newEnd = minutes(endTime);
    const overlaps = sessions.records.some((record) => String(record.date ?? '') === sessionDate && record.startTime && record.endTime && minutes(record.startTime) < newEnd && minutes(record.endTime) > newStart);
    if (overlaps) { setError('sessionTimeConflict'); return; }
    setSaving(true);
    try { const data = { subject: subject.trim(), title: subject.trim(), date: sessionDate, startTime, endTime, durationMinutes: minutes(endTime) - minutes(startTime), color: sessionColor, completed: false }; const id = await createUserRecord('studySessions', data); recordHistory(historyForCreate(id, data)); setSubject(''); setSessionFormOpen(false); }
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
      const previousSubject = String(editingSession.subject || editingSession.title || '');
      const before = { subject: previousSubject, title: previousSubject, date: String(editingSession.date ?? editDate), startTime: String(editingSession.startTime ?? editStartTime), endTime: String(editingSession.endTime ?? editEndTime), durationMinutes: sessionDuration(editingSession), color: /^#[0-9a-f]{6}$/i.test(String(editingSession.color ?? '')) ? String(editingSession.color) : '#8b5cf6' };
      const after = { subject: editSubject.trim(), title: editSubject.trim(), date: editDate, startTime: editStartTime, endTime: editEndTime, durationMinutes: minutes(editEndTime) - minutes(editStartTime), color: editColor };
      await updateUserRecord('studySessions', editingSession.id, after);
      recordHistory(historyForUpdate(editingSession.id, before, after));
      setEditingSession(null);
    } catch { setError('firestoreSaveError'); } finally { setSaving(false); }
  };
  const moveSession = async (session: StudyRecord, dropLeft: number, dropTop: number) => {
    const calendar = calendarRef.current;
    if (!calendar || !session.startTime || !session.endTime) return;
    const block = calendar.querySelector<HTMLElement>(`[data-session-id="${session.id}"]`);
    if (!block) return;
    const dropX = dropLeft + block.getBoundingClientRect().width / 2;
    const dropY = dropTop;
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
    try {
      const before = { date: session.date, startTime: session.startTime, endTime: session.endTime, durationMinutes: session.durationMinutes };
      const after = { date, startTime: newStart, endTime: newEnd, durationMinutes: duration };
      await updateUserRecord('studySessions', session.id, after);
      recordHistory(historyForUpdate(session.id, before, after));
    }
    catch { setError('firestoreSaveError'); }
  };
  const toggleSession = async (session: StudyRecord) => {
    const before = { completed: session.completed === true };
    const after = { completed: session.completed !== true };
    try { await updateUserRecord('studySessions', session.id, after); recordHistory(historyForUpdate(session.id, before, after)); }
    catch { setError('firestoreSaveError'); }
  };
  const remove = async (collection: 'studySessions', id: string) => {
    const session = sessions.records.find((item) => item.id === id);
    if (!session) return;
    try { await deleteUserRecord(collection, id); recordHistory(historyForDelete(session)); }
    catch { setError('firestoreSaveError'); }
  };
  const copySession = (session: StudyRecord) => {
    const duration = sessionDuration(session);
    if (duration <= 0) return;
    setSessionClipboard({ subject: String(session.subject || session.title || ''), duration, color: /^#[0-9a-f]{6}$/i.test(String(session.color ?? '')) ? String(session.color) : '#8b5cf6' });
  };
  const pasteSession = async (target = pasteTarget) => {
    if (!sessionClipboard || !target) return;
    const start = target.hour * 60;
    const end = start + sessionClipboard.duration;
    if (end > 24 * 60) { setError('invalidSessionTime'); setContextMenu(null); return; }
    const startTimeValue = formatTime(start), endTimeValue = formatTime(end);
    if (hasSessionConflict(target.date, startTimeValue, endTimeValue)) { setError('sessionTimeConflict'); setContextMenu(null); return; }
    setError('');
    try {
      const data = { subject: sessionClipboard.subject, title: sessionClipboard.subject, date: target.date, startTime: startTimeValue, endTime: endTimeValue, durationMinutes: sessionClipboard.duration, color: sessionClipboard.color, completed: false };
      const id = await createUserRecord('studySessions', data);
      recordHistory(historyForCreate(id, data));
    } catch { setError('firestoreSaveError'); }
    setContextMenu(null);
  };
  const addAtCell = (target: { date: string; hour: number }) => {
    setSessionDate(target.date);
    setStartTime(formatTime(target.hour * 60));
    setEndTime(formatTime(Math.min(24 * 60 - 1, (target.hour + 1) * 60)));
    setSubject('');
    setSessionFormOpen(true);
    setContextMenu(null);
  };
  const openContextMenu = (event: MouseEvent, target: ContextTarget) => {
    event.preventDefault();
    if (target.kind === 'cell') { setPasteTarget({ date: target.date, hour: target.hour }); setSelectedSession(null); }
    else { setSelectedSession(target.session); setPasteTarget(null); }
    calendarRef.current?.focus();
    setContextMenu({ x: event.clientX, y: event.clientY, target });
  };
  const handleCalendarKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') { setContextMenu(null); return; }
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
    const key = event.key.toLowerCase();
    if (key === 'c') {
      const targetSession = contextMenu?.target.kind === 'session' ? contextMenu.target.session : selectedSession;
      if (!targetSession) return;
      event.preventDefault(); copySession(targetSession);
    } else if (key === 'v') {
      if (!sessionClipboard || !pasteTarget) return;
      event.preventDefault(); void pasteSession(pasteTarget);
    }
  };
  const handleMenuCopy = () => { const target = contextMenu?.target; if (target?.kind === 'session') copySession(target.session); setContextMenu(null); };
  const handleMenuPaste = () => { const target = contextMenu?.target; if (target?.kind === 'cell') void pasteSession({ date: target.date, hour: target.hour }); };
  const handleMenuAdd = () => { const target = contextMenu?.target; if (target?.kind === 'cell') addAtCell({ date: target.date, hour: target.hour }); };
  const handleMenuEdit = () => { const target = contextMenu?.target; if (target?.kind === 'session') beginEditSession(target.session); setContextMenu(null); };

  return <AppLayout activePage="study" pageTitle={t('studyPageTitle')}><div className="study-planner-page">
    <header className="study-planner-heading"><div><p>{i18n.resolvedLanguage?.startsWith('tr') ? 'Haftanı planla, ilerlemeni takip et.' : 'Plan your week and keep track of your progress.'}</p></div></header>
    <StudyTabs active="schedule" />
    {(sessions.error || error) && <p className="study-planner-error" role="alert">{error === 'sessionTimeConflict' ? (i18n.resolvedLanguage?.startsWith('tr') ? 'Bu gün ve saat aralığında başka bir ders bulunuyor. Lütfen çakışmayan bir saat seçin.' : 'Another session already exists during this time on this day. Choose a time that does not overlap.') : t(error || sessions.error)}</p>}
    <div className="study-stat-grid">
      <section className="study-stat-card"><span className="study-stat-icon">◷</span><div><small>{t('studyTimeTotal')}</small><strong>{formatStudyDuration(totalMinutes, isTurkish)}</strong></div></section>
      <section className="study-stat-card"><span className="study-stat-icon">▦</span><div><small>{i18n.resolvedLanguage?.startsWith('tr') ? 'Planlanan oturum' : 'Planned sessions'}</small><strong>{visibleSessions.length}</strong></div></section>
    </div>
    <div className="study-planner-columns">
      <section className="study-schedule-card" onClick={() => { if (contextMenu) setContextMenu(null); }}>
        <div className="study-card-heading"><div><h2>{i18n.resolvedLanguage?.startsWith('tr') ? 'Haftalık Çalışma Çizelgesi' : 'Weekly Study Schedule'}</h2><p>{i18n.resolvedLanguage?.startsWith('tr') ? 'Oturum eklemek için bir zaman seçin.' : 'Add sessions to build your schedule.'}</p></div><button className="study-primary-button" type="button" onClick={() => { setSessionDate(weekKeys[0]); setSessionFormOpen((open) => !open); }}>{sessionFormOpen ? '×' : '+'} {i18n.resolvedLanguage?.startsWith('tr') ? 'Oturum Ekle' : 'Add session'}</button></div>
        <div className="study-week-controls"><button type="button" aria-label={i18n.resolvedLanguage?.startsWith('tr') ? 'Önceki hafta' : 'Previous week'} onClick={() => setWeekOffset((value) => value - 1)}>‹</button><strong>▦ &nbsp;{weekLabel}</strong><button type="button" aria-label={i18n.resolvedLanguage?.startsWith('tr') ? 'Sonraki hafta' : 'Next week'} onClick={() => setWeekOffset((value) => value + 1)}>›</button><button className="study-today-button" type="button" onClick={() => setWeekOffset(0)}>{i18n.resolvedLanguage?.startsWith('tr') ? 'Bu hafta' : 'This week'}</button><span className="study-history-controls"><button type="button" disabled={!canUndo || historyBusy} aria-label={isTurkish ? 'Geri al' : 'Undo'} title={isTurkish ? 'Geri al (Ctrl+Z / Cmd+Z)' : 'Undo (Ctrl+Z / Cmd+Z)'} onClick={() => void runHistory('undo')}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-1"/></svg></button><button type="button" disabled={!canRedo || historyBusy} aria-label={isTurkish ? 'Yinele' : 'Redo'} title={isTurkish ? 'Yinele (Ctrl+Y / Cmd+Shift+Z)' : 'Redo (Ctrl+Y / Cmd+Shift+Z)'} onClick={() => void runHistory('redo')}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h1"/></svg></button></span></div>
        {sessionFormOpen && <form className="study-inline-form" onSubmit={(event) => void addSession(event)}><label>{t('subject')}<input required value={subject} onChange={(event) => setSubject(event.target.value)} /></label><label>{t('date')}<select value={sessionDate} onChange={(event) => setSessionDate(event.target.value)}>{weekDays.map((day, index) => <option key={weekKeys[index]} value={weekKeys[index]}>{dayLabels[index]} · {day.getDate()}</option>)}</select></label><label>{t('startTime')}<input required type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} /></label><label>{t('endTime')}<input required type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)} /></label><label className="study-session-color-field">{i18n.resolvedLanguage?.startsWith('tr') ? 'Ders rengi' : 'Session color'}<span><input type="color" value={sessionColor} onChange={(event) => setSessionColor(event.target.value)} aria-label={i18n.resolvedLanguage?.startsWith('tr') ? 'Ders rengi seç' : 'Choose session color'} /><small>{sessionColor.toUpperCase()}</small></span></label><button className="study-primary-button" disabled={saving} type="submit">{t(saving ? 'authSubmitting' : 'save')}</button></form>}
        {editingSession && <form className="study-inline-form study-edit-session-form" onSubmit={(event) => void saveSessionEdit(event)}><strong>{i18n.resolvedLanguage?.startsWith('tr') ? 'Dersi düzenle' : 'Edit session'}</strong><label>{t('subject')}<input required value={editSubject} onChange={(event) => setEditSubject(event.target.value)} /></label><label>{t('date')}<select value={editDate} onChange={(event) => setEditDate(event.target.value)}>{weekDays.map((day, index) => <option key={weekKeys[index]} value={weekKeys[index]}>{dayLabels[index]} · {day.getDate()}</option>)}</select></label><label>{t('startTime')}<input required type="time" value={editStartTime} onChange={(event) => setEditStartTime(event.target.value)} /></label><label>{t('endTime')}<input required type="time" value={editEndTime} onChange={(event) => setEditEndTime(event.target.value)} /></label><label className="study-session-color-field">{i18n.resolvedLanguage?.startsWith('tr') ? 'Ders rengi' : 'Session color'}<span><input type="color" value={editColor} onChange={(event) => setEditColor(event.target.value)} /><small>{editColor.toUpperCase()}</small></span></label><div className="study-edit-session-actions"><button className="study-primary-button" disabled={saving} type="submit">{t(saving ? 'authSubmitting' : 'save')}</button><button type="button" onClick={() => setEditingSession(null)}>{t('cancel')}</button></div></form>}
        <div className="study-calendar-scroll"><div ref={calendarRef} className="study-calendar" role="grid" tabIndex={0} onKeyDown={handleCalendarKeyDown} aria-label={i18n.resolvedLanguage?.startsWith('tr') ? 'Haftalık çalışma çizelgesi' : 'Weekly study schedule'}>
          <div className="study-calendar-day study-calendar-time-head" style={{ gridColumn: 1, gridRow: 1 }}>{i18n.resolvedLanguage?.startsWith('tr') ? 'Saat' : 'Time'}</div>{weekDays.map((day, index) => <div className="study-calendar-day" key={weekKeys[index]} style={{ gridColumn: index + 2, gridRow: 1 }}><strong>{dayLabels[index]}</strong><small>{day.getDate()}</small></div>)}
          {calendarHours.map((hour, hourIndex) => <div className="study-calendar-row" key={hour}><div className="study-calendar-time" style={{ gridColumn: 1, gridRow: hourIndex + 2 }}>{String(hour).padStart(2, '0')}:00</div>{weekDays.map((_, dayIndex) => <div className="study-calendar-cell" data-hour={hour} data-day-index={dayIndex} key={`${hour}-${dayIndex}`} style={{ gridColumn: dayIndex + 2, gridRow: hourIndex + 2 }} onClick={() => { const target = { date: weekKeys[dayIndex], hour }; setPasteTarget(target); setSelectedSession(null); setContextMenu(null); addAtCell(target); calendarRef.current?.focus(); }} onContextMenu={(event) => openContextMenu(event, { kind: 'cell', date: weekKeys[dayIndex], hour })} />)}</div>)}
          {timedSessions.map((session) => { const dayIndex = weekKeys.indexOf(String(session.date)); const startMinute = minutes(session.startTime); const endMinute = minutes(session.endTime); const startHour = Math.floor(startMinute / 60); const span = Math.max(1, Math.ceil(endMinute / 60) - startHour); if (dayIndex < 0) return null; const color = /^#[0-9a-f]{6}$/i.test(String(session.color ?? '')) ? String(session.color) : '#8b5cf6'; return <article onClick={() => { setSelectedSession(session); setPasteTarget(null); setContextMenu(null); calendarRef.current?.focus(); }} onContextMenu={(event) => openContextMenu(event, { kind: 'session', session })} data-session-id={session.id} className={`study-session-block${session.completed ? ' is-complete' : ''}${dragPreview?.id === session.id ? ' is-dragging' : ''}`} key={session.id} style={{ gridColumn: dayIndex + 2, gridRow: `${startHour - firstHour + 2} / span ${span}`, '--session-color': color, '--session-tint': `${color}22` } as CSSProperties}><SessionDragLayer onDrop={(left, top) => void moveSession(session, left, top)} onPreview={(point) => setDragPreview(point ? { ...point, id: session.id, title: String(session.subject || session.title || ""), startTime: String(session.startTime || ""), endTime: String(session.endTime || ""), color } : null)} /><div className="study-session-content"><strong>{session.subject || session.title}</strong><small>{session.startTime} – {session.endTime}</small></div><button className="study-session-edit" type="button" onClick={() => beginEditSession(session)} aria-label={`${i18n.resolvedLanguage?.startsWith('tr') ? 'Düzenle' : 'Edit'} ${session.subject || session.title}`}>✎</button><button className="study-session-complete" type="button" aria-pressed={session.completed === true} onClick={() => void toggleSession(session)}>{session.completed ? (i18n.resolvedLanguage?.startsWith('tr') ? '✓ Tamamlandı' : '✓ Done') : (i18n.resolvedLanguage?.startsWith('tr') ? 'Tamamlandı' : 'Done')}</button><button className="study-session-delete" type="button" onClick={() => void remove('studySessions', session.id)} aria-label={`${t('delete')} ${session.subject || session.title}`}>×</button></article>; })}
        </div></div>
        {contextMenu && <div className="study-calendar-context-menu" style={{ left: contextMenu.x, top: contextMenu.y }} role="menu" onClick={(event) => event.stopPropagation()}>
          <button type="button" role="menuitem" disabled={contextMenu.target.kind !== 'session'} onClick={handleMenuCopy}>{isTurkish ? 'Kopyala' : 'Copy'}</button>
          <button type="button" role="menuitem" disabled={contextMenu.target.kind !== 'cell' || !sessionClipboard} onClick={handleMenuPaste}>{isTurkish ? 'Yapıştır' : 'Paste'}</button>
          <button type="button" role="menuitem" disabled={contextMenu.target.kind !== 'cell'} onClick={handleMenuAdd}>{isTurkish ? 'Ders ekle' : 'Add session'}</button>
          <button type="button" role="menuitem" disabled={contextMenu.target.kind !== 'session'} onClick={handleMenuEdit}>{isTurkish ? 'Dersi düzenle' : 'Edit session'}</button>
        </div>}
        {!sessions.loading && visibleSessions.length === 0 && <p className="study-calendar-empty">{i18n.resolvedLanguage?.startsWith('tr') ? 'Bu hafta henüz çalışma oturumu yok. İlk oturumunu ekleyerek çizelgeni oluştur.' : 'No study sessions this week yet. Add one to start your schedule.'}</p>}
      </section>
      <aside className="study-side-column">
    <section className="study-plan-card">
      <div className="study-plan-heading"><div><h2>{isTurkish ? 'Bu Haftanın Çalışma Planı' : "This Week's Study Plan"}</h2><p>{isTurkish ? 'Derslere göre planlanan ve tamamlanan çalışma süreleri.' : 'Planned and completed study time by subject.'}</p></div></div>
      {studyPlan.length ? <div className="study-plan-list">
        {studyPlan.map((item) => {
          const percent = item.plannedMinutes ? Math.min(100, Math.round(item.completedMinutes / item.plannedMinutes * 100)) : 0;
          const remaining = Math.max(0, item.plannedMinutes - item.completedMinutes);
          const done = percent === 100;
          return <article className={`study-plan-row${done ? ' is-complete' : ''}`} key={item.subject.toLocaleLowerCase(locale)}>
            <div className="study-plan-row-heading"><strong>{item.subject}</strong><b>{formatHours(item.completedMinutes)} / {formatHours(item.plannedMinutes)}</b></div>
            <div className="study-plan-progress" role="progressbar" aria-label={`${item.subject} ${isTurkish ? 'tamamlanma oranı' : 'completion'}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><span style={{ width: `${percent}%`, '--plan-color': item.color } as CSSProperties} /></div>
            <small>{done ? <span className="study-plan-completed-label">✓ {isTurkish ? 'Tamamlandı' : 'Completed'}</span> : `${formatHours(item.completedMinutes)} ${isTurkish ? 'tamamlandı' : 'completed'} · ${formatHours(remaining)} ${isTurkish ? 'kaldı' : 'remaining'}`}</small>
          </article>;
        })}
        <article className="study-plan-row study-plan-total">
          <div className="study-plan-row-heading"><strong>{isTurkish ? 'Toplam çalışma süresi' : 'Total study time'}</strong><b>{formatHours(weeklyCompletedMinutes)} / {formatHours(weeklyPlannedMinutes)}</b></div>
          <div className="study-plan-progress" role="progressbar" aria-label={isTurkish ? 'Toplam plan tamamlanma oranı' : 'Total plan completion'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={weeklyPlannedMinutes ? Math.min(100, Math.round(weeklyCompletedMinutes / weeklyPlannedMinutes * 100)) : 0}><span style={{ width: `${weeklyPlannedMinutes ? Math.min(100, Math.round(weeklyCompletedMinutes / weeklyPlannedMinutes * 100)) : 0}%` }} /></div>
          <small>{weeklyPlannedMinutes ? `${weeklyPlannedMinutes ? Math.min(100, Math.round(weeklyCompletedMinutes / weeklyPlannedMinutes * 100)) : 0}% ${isTurkish ? 'planlanan haftalık çalışma süresi tamamlandı' : 'of planned weekly study time completed'}` : (isTurkish ? 'Bu hafta için planlanmış çalışma yok.' : 'No study time planned for this week.')}</small>
        </article>
      </div> : <p className="study-plan-empty">{isTurkish ? 'Bu hafta henüz ders planı eklenmedi.' : 'No study sessions planned for this week yet.'}</p>}
    </section>
      </aside>
    </div>

  </div>{dragPreview && createPortal(<div className="study-session-drag-preview" style={{ left: dragPreview.x, top: dragPreview.y, width: dragPreview.width, height: dragPreview.height, '--session-color': dragPreview.color, '--session-tint': `${dragPreview.color}22` } as CSSProperties}><strong>{dragPreview.title}</strong><small>{dragPreview.startTime} – {dragPreview.endTime}</small></div>, document.body)}</AppLayout>;
}
