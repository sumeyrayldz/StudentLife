import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import AppLayout from '../../components/AppLayout';
import ConfirmDialog from '../../components/ConfirmDialog';
import { createUserRecord, deleteUserRecord } from '../../services/firestore_service';
import { useUserRecords } from '../../hooks/useUserRecords';
import StudyTabs from './study_tabs';
import { formatStudyDuration } from '../../utils/formatStudyDuration';
import './study-dashboard.css';

type Session = Record<string, unknown> & { id: string; subject?: string; title?: string; durationMinutes?: number; date?: string; startTime?: string; endTime?: string; completed?: boolean; source?: string; mode?: string };
type TimerMode = 'countdown' | 'stopwatch';
const dateValue = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const timeValue = (date: Date) => `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
const sessionMinutes = (session: Session) => Number(session.durationMinutes) || (session.startTime && session.endTime ? Math.max(0, (Number(session.endTime.slice(0, 2)) * 60 + Number(session.endTime.slice(3, 5))) - (Number(session.startTime.slice(0, 2)) * 60 + Number(session.startTime.slice(3, 5)))) : 0);
const clockText = (totalSeconds: number) => `${String(Math.floor(totalSeconds / 3600)).padStart(2, '0')}:${String(Math.floor(totalSeconds % 3600 / 60)).padStart(2, '0')}:${String(totalSeconds % 60).padStart(2, '0')}`;

export default function StudyTimerPage() {
  const { t, i18n } = useTranslation();
  const sessions = useUserRecords<Session>('studySessions');
  const [mode, setMode] = useState<TimerMode>('countdown');
  const [hours, setHours] = useState(0);
  const [durationMinutes, setDurationMinutes] = useState(25);
  const [subject, setSubject] = useState('');
  const [running, setRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [startedAt, setStartedAt] = useState<Date | null>(null);
  const [error, setError] = useState('');
  const [clearingHistory, setClearingHistory] = useState(false);
  const [confirmingClearHistory, setConfirmingClearHistory] = useState(false);
  const [saved, setSaved] = useState(false);
  const [savedMinutes, setSavedMinutes] = useState(0);
  const elapsedRef = useRef(0);
  const segmentStartedRef = useRef<number | null>(null);
  const writing = useRef(false);
  const isTurkish = i18n.resolvedLanguage?.startsWith('tr') ?? false;
  const plannedSeconds = (hours * 60 + durationMinutes) * 60;
  const activeElapsed = elapsedSeconds + (running && segmentStartedRef.current !== null ? Math.max(0, Math.floor((now - segmentStartedRef.current) / 1000)) : 0);
  const displayedSeconds = mode === 'countdown' ? Math.max(0, plannedSeconds - activeElapsed) : activeElapsed;
  const progress = mode === 'countdown'
    ? (plannedSeconds ? Math.min(100, activeElapsed / plannedSeconds * 100) : 0)
    : (activeElapsed % 3600) / 3600 * 100;

  const reset = () => {
    setRunning(false); setElapsedSeconds(0); elapsedRef.current = 0; segmentStartedRef.current = null;
    setStartedAt(null); setSaved(false); setSavedMinutes(0); setError(''); writing.current = false;
  };

  const finishSession = () => {
    if (writing.current || !startedAt) return;
    const secondsInCurrentSegment = running && segmentStartedRef.current !== null ? Math.max(0, Math.floor((Date.now() - segmentStartedRef.current) / 1000)) : 0;
    const actualSeconds = elapsedRef.current + secondsInCurrentSegment;
    if (actualSeconds < 1) { setError(isTurkish ? 'Kaydetmek için önce biraz çalışmalısın.' : 'Study for a moment before saving the session.'); return; }
    writing.current = true;
    const actualMinutes = Math.max(1, Math.round(actualSeconds / 60));
    const endedAt = new Date();
    const courseName = subject.trim();
    const sessionStartTime = timeValue(startedAt);
    let sessionEndTime = timeValue(endedAt);
    if (dateValue(endedAt) !== dateValue(startedAt)) sessionEndTime = '23:59';
    else if (sessionEndTime <= sessionStartTime) {
      const adjustedEnd = new Date(startedAt.getTime() + 60_000);
      sessionEndTime = timeValue(adjustedEnd);
    }
    setRunning(false); segmentStartedRef.current = null; elapsedRef.current = actualSeconds; setElapsedSeconds(actualSeconds);
    setError('');
    void createUserRecord('studySessions', {
      subject: courseName, title: courseName, date: dateValue(startedAt), startTime: sessionStartTime, endTime: sessionEndTime,
      durationMinutes: actualMinutes, completed: true, source: 'timer', mode,
      ...(mode === 'countdown' ? { plannedDurationMinutes: hours * 60 + durationMinutes } : {}),
    }).then(() => { setSaved(true); setSavedMinutes(actualMinutes); })
      .catch(() => { setError('firestoreSaveError'); writing.current = false; });
  };

  useEffect(() => {
    if (!running) return;
    const interval = window.setInterval(() => {
      const segmentStarted = segmentStartedRef.current;
      if (segmentStarted === null) return;
      const total = elapsedRef.current + Math.max(0, Math.floor((Date.now() - segmentStarted) / 1000));
      setNow(Date.now());
      setElapsedSeconds(total);
      if (mode === 'countdown' && total >= plannedSeconds) finishSession();
    }, 250);
    return () => window.clearInterval(interval);
  }, [running, mode, plannedSeconds, startedAt, isTurkish, subject, hours, durationMinutes]);

  const toggleRunning = () => {
    setError('');
    if (!subject.trim()) { setError(isTurkish ? 'Lütfen çalışacağın dersi veya konuyu yaz.' : 'Enter the course or subject you are going to study.'); return; }
    if (mode === 'countdown' && plannedSeconds <= 0) { setError(isTurkish ? 'Çalışma süresi sıfırdan büyük olmalı.' : 'Study duration must be greater than zero.'); return; }
    if (!running && !startedAt) {
      const nowDate = new Date();
      const today = dateValue(nowDate);
      const startMinute = nowDate.getHours() * 60 + nowDate.getMinutes();
      const endMinute = mode === 'countdown' ? startMinute + Math.ceil(plannedSeconds / 60) : startMinute + 1;
      const normalizedSubject = subject.trim().toLocaleLowerCase(isTurkish ? 'tr-TR' : 'en-US');
      const conflict = sessions.records.some((item) => {
        const scheduledSubject = String(item.subject ?? item.title ?? '').trim().toLocaleLowerCase(isTurkish ? 'tr-TR' : 'en-US');
        if (String(item.date ?? '') !== today || scheduledSubject === normalizedSubject || !item.startTime || !item.endTime) return false;
        const toMinutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));
        return toMinutes(item.startTime) < endMinute && toMinutes(item.endTime) > startMinute;
      });
      if (conflict) { setError(isTurkish ? 'Bu saat aralığında haftalık çizelgende başka bir ders var. Sayaç başlatılamadı.' : 'Another course is scheduled during this time. The timer was not started.'); return; }
    }
    if (running) {
      const total = elapsedRef.current + (segmentStartedRef.current === null ? 0 : Math.max(0, Math.floor((Date.now() - segmentStartedRef.current) / 1000)));
      elapsedRef.current = total; setElapsedSeconds(total); segmentStartedRef.current = null; setRunning(false); setNow(Date.now());
      return;
    }
    if (!startedAt) { const start = new Date(); setStartedAt(start); elapsedRef.current = 0; setElapsedSeconds(0); setSaved(false); writing.current = false; }
    segmentStartedRef.current = Date.now(); setNow(Date.now()); setRunning(true);
  };

  const weekStart = new Date(); weekStart.setHours(0, 0, 0, 0); weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
  const weekStartKey = dateValue(weekStart);
  const weekEnd = new Date(weekStart); weekEnd.setDate(weekEnd.getDate() + 7);
  const weekEndKey = dateValue(weekEnd);
  const actualSessions = sessions.records.filter((session) => session.source === 'timer' || session.completed === true);
  const weekSessions = actualSessions.filter((session) => String(session.date ?? '') >= weekStartKey && String(session.date ?? '') < weekEndKey);
  const weekMinutes = weekSessions.reduce((sum, session) => sum + sessionMinutes(session), 0);
  const history = actualSessions.slice().sort((a, b) => `${b.date ?? ''} ${b.startTime ?? ''}`.localeCompare(`${a.date ?? ''} ${a.startTime ?? ''}`)).slice(0, 8);
  const formatHours = (value: number) => formatStudyDuration(value, isTurkish);
  const formatDate = (value?: string) => value ? new Intl.DateTimeFormat(isTurkish ? 'tr-TR' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${value}T00:00:00`)) : '';
  const clearHistory = () => {
    if (actualSessions.length && !clearingHistory) setConfirmingClearHistory(true);
  };
  const confirmClearHistory = async () => {
    if (!actualSessions.length || clearingHistory) return;
    setConfirmingClearHistory(false);
    setClearingHistory(true); setError('');
    try {
      const results = await Promise.all(actualSessions.map(async (session) => { try { await deleteUserRecord('studySessions', session.id); return true; } catch { return false; } }));
      if (results.includes(false)) throw new Error('delete-failed');
    }
    catch { setError('firestoreSaveError'); }
    finally { setClearingHistory(false); }
  };

  return <AppLayout activePage="study" pageTitle={t('studyPageTitle')}><div className="study-dashboard">
    <header className="study-dashboard-heading"><div><p>{isTurkish ? 'Dersini seç, kronometreyle çalış veya kendi hedef süreni belirle.' : 'Choose a subject, use the stopwatch, or set your own study duration.'}</p></div></header>
    <StudyTabs active="timer" />
    {error && <p className="data-page-error" role="alert">{error === 'firestoreSaveError' ? t(error) : error}</p>}
    <section className="study-timer-card">
      <div className="study-timer-mode-switch" role="tablist" aria-label={isTurkish ? 'Zamanlayıcı modu' : 'Timer mode'}>
        <button type="button" role="tab" aria-selected={mode === 'countdown'} className={mode === 'countdown' ? 'is-active' : ''} disabled={Boolean(startedAt)} onClick={() => setMode('countdown')}>{isTurkish ? 'Geri sayım' : 'Countdown'}</button>
        <button type="button" role="tab" aria-selected={mode === 'stopwatch'} className={mode === 'stopwatch' ? 'is-active' : ''} disabled={Boolean(startedAt)} onClick={() => setMode('stopwatch')}>{isTurkish ? 'Kronometre' : 'Stopwatch'}</button>
      </div>
      <label className="study-timer-subject">{isTurkish ? 'Ders / konu' : 'Course / subject'}
        <input value={subject} onChange={(event) => setSubject(event.target.value)} disabled={Boolean(startedAt)} placeholder={isTurkish ? 'Ders adını yaz' : 'Type a course or subject'} required />
      </label>
      {mode === 'countdown' && <div className="study-timer-duration-settings">
        <div className="study-timer-custom-duration"><label>{isTurkish ? 'Saat (s)' : 'Hours (h)'}<input type="number" min="0" max="23" value={hours} onChange={(event) => setHours(Math.max(0, Math.min(23, Number(event.target.value) || 0)))} disabled={Boolean(startedAt)} /></label><label>{isTurkish ? 'Dakika (dk)' : 'Minutes (m)'}<input type="number" min="0" max="59" value={durationMinutes} onChange={(event) => setDurationMinutes(Math.max(0, Math.min(59, Number(event.target.value) || 0)))} disabled={Boolean(startedAt)} /></label></div>
      </div>}
      <div className="study-timer-face" style={{ '--timer-progress': `${progress}%` } as CSSProperties}><strong>{clockText(displayedSeconds)}</strong><small>{mode === 'countdown' ? (running ? (isTurkish ? 'Odaklan' : 'Stay focused') : (isTurkish ? 'Başlamaya hazır' : 'Ready when you are')) : running ? (isTurkish ? 'Çalışma süren kaydediliyor' : 'Tracking your study time') : (isTurkish ? 'Kronometre hazır' : 'Stopwatch ready')}</small></div>
      <div className="study-timer-actions"><button className="study-dashboard-cta" type="button" onClick={toggleRunning} disabled={saved}>{running ? (isTurkish ? 'Duraklat' : 'Pause') : (isTurkish ? (startedAt ? 'Devam et' : 'Başlat') : (startedAt ? 'Resume' : 'Start'))}</button>{startedAt && !saved && <button className="study-dashboard-cta study-timer-finish" type="button" onClick={finishSession} disabled={running && activeElapsed < 1}>{isTurkish ? 'Çalışmayı bitir' : 'Finish study'}</button>}<button className="study-timer-reset" type="button" onClick={reset}>{isTurkish ? (startedAt ? 'Yeni oturum' : 'Sıfırla') : (startedAt ? 'New session' : 'Reset')}</button></div>
      {saved && <div className="study-timer-result" role="status"><strong>{isTurkish ? 'Oturum kaydedildi' : 'Session saved'}</strong><span>{subject.trim()} · {formatHours(savedMinutes)}</span></div>}
      <p className="study-timer-hint">{mode === 'countdown' ? (isTurkish ? 'Süre dolduğunda oturum otomatik kaydedilir. İstersen daha önce çalışmayı bitirebilirsin.' : 'The session saves when time runs out. You can also finish early.') : (isTurkish ? 'Kronometreyi başlat, çalışman bitince durdur ve süreni kaydet.' : 'Start the stopwatch, then finish when you are done to save your time.')}</p>
    </section>
    <section className="study-timer-week"><span className="study-overview-icon">◷</span><div><small>{isTurkish ? 'Bu hafta kaydedilen çalışma' : 'Study time logged this week'}</small><strong>{formatStudyDuration(weekMinutes, isTurkish)}</strong></div></section>
    <section className="study-timer-history"><div className="study-timer-history-heading"><div><h2>{isTurkish ? 'Geçmiş çalışma oturumları' : 'Study session history'}</h2><p>{isTurkish ? 'Kaydedilen son 8 oturum' : 'Your 8 most recent sessions'}</p></div><button className="study-clear-button" type="button" disabled={!actualSessions.length || clearingHistory} onClick={() => void clearHistory()}>{isTurkish ? 'Temizle' : 'Clear'}</button></div>
      {sessions.loading ? <p className="study-timer-history-empty">{t('authSubmitting')}</p> : history.length ? <div className="study-timer-history-list">{history.map((session) => <article className="study-timer-history-row" key={session.id}><span className="study-overview-icon">◷</span><div className="study-timer-history-main"><strong>{session.subject || session.title || (isTurkish ? 'Çalışma oturumu' : 'Study session')}</strong><small>{formatDate(session.date)}{session.startTime ? ` · ${session.startTime}${session.endTime ? ` – ${session.endTime}` : ''}` : ''}</small></div><b>{formatHours(sessionMinutes(session))}</b></article>)}</div> : <p className="study-timer-history-empty">{isTurkish ? 'Henüz çalışma oturumu kaydedilmedi.' : 'No study sessions saved yet.'}</p>}
    </section>
    <ConfirmDialog open={confirmingClearHistory} title={t('confirmClearTitle')} message={t('confirmClearMessage', { section: t('studySessionHistory') })} confirmLabel={t('delete')} cancelLabel={t('cancel')} onCancel={() => setConfirmingClearHistory(false)} onConfirm={() => void confirmClearHistory()} />
  </div></AppLayout>;
}
