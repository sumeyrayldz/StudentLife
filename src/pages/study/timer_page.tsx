import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import AppLayout from '../../components/AppLayout';
import { createUserRecord } from '../../services/firestore_service';
import { useUserRecords } from '../../hooks/useUserRecords';
import StudyTabs from './study_tabs';
import './study-dashboard.css';

type Course = Record<string, unknown> & { id: string; name?: string; title?: string };
type Session = Record<string, unknown> & { id: string; durationMinutes?: number; date?: string };
const dateValue = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export default function StudyTimerPage() {
  const { t, i18n } = useTranslation();
  const courses = useUserRecords<Course>('courses');
  const sessions = useUserRecords<Session>('studySessions');
  const [minutes, setMinutes] = useState(25);
  const [remaining, setRemaining] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [subject, setSubject] = useState('');
  const [startedAt, setStartedAt] = useState<Date | null>(null);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const writing = useRef(false);
  const isTurkish = i18n.resolvedLanguage?.startsWith('tr');
  const weekStart = new Date(); weekStart.setHours(0, 0, 0, 0); weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
  const weekKey = dateValue(weekStart);
  const weekSessions = sessions.records.filter((session) => String(session.date ?? '') >= weekKey);
  const weekMinutes = weekSessions.reduce((sum, item) => sum + (Number(item.durationMinutes) || 0), 0);

  useEffect(() => {
    if (!running) return;
    const interval = window.setInterval(() => setRemaining((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(interval);
  }, [running]);

  useEffect(() => {
    if (remaining !== 0 || !startedAt || writing.current) return;
    writing.current = true;
    setRunning(false);
    const end = new Date();
    const startTime = `${String(startedAt.getHours()).padStart(2, '0')}:${String(startedAt.getMinutes()).padStart(2, '0')}`;
    const endTime = `${String(end.getHours()).padStart(2, '0')}:${String(end.getMinutes()).padStart(2, '0')}`;
    void createUserRecord('studySessions', { subject: subject.trim() || (isTurkish ? 'Zamanlayıcı çalışması' : 'Timer study session'), title: subject.trim() || (isTurkish ? 'Zamanlayıcı çalışması' : 'Timer study session'), date: dateValue(startedAt), startTime, endTime, durationMinutes: minutes }).then(() => setSaved(true)).catch(() => setError('firestoreSaveError'));
  }, [remaining, startedAt, subject, minutes, isTurkish]);

  const reset = () => { setRunning(false); setRemaining(minutes * 60); setStartedAt(null); setSaved(false); setError(''); writing.current = false; };
  const changeDuration = (value: number) => { setMinutes(value); setRemaining(value * 60); setStartedAt(null); setSaved(false); writing.current = false; };
  const toggle = () => { if (remaining <= 0) return; if (!running && !startedAt) { setStartedAt(new Date()); setSaved(false); writing.current = false; } setRunning((value) => !value); };
  const display = `${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}`;
  const progress = 100 - remaining / (minutes * 60) * 100;

  return <AppLayout activePage="study" pageTitle={t('studyPageTitle')}><div className="study-dashboard">
    <header className="study-dashboard-heading"><div><p>{isTurkish ? 'Odaklanma süreni ölç ve çalışma geçmişine kaydet.' : 'Track your focus time and save completed sessions.'}</p></div></header>
    <StudyTabs active="timer" />
    {error && <p className="data-page-error" role="alert">{t(error)}</p>}
    <section className="study-timer-card">
      <div className="study-timer-modes">{[25, 50].map((value) => <button type="button" key={value} className={minutes === value ? 'is-active' : ''} onClick={() => changeDuration(value)} disabled={running}>{value} {isTurkish ? 'dakika odak' : 'min focus'}</button>)}</div>
      <label className="study-timer-subject">{isTurkish ? 'Ders / konu' : 'Course / subject'}<select value={subject} onChange={(event) => setSubject(event.target.value)} disabled={running}><option value="">{isTurkish ? 'Serbest çalışma' : 'General study'}</option>{courses.records.map((course) => { const name = String(course.name ?? course.title ?? ''); return <option key={course.id} value={name}>{name}</option>; })}</select></label>
      <div className="study-timer-face" style={{ '--timer-progress': `${progress}%` } as CSSProperties}><strong>{display}</strong><small>{remaining === 0 ? (isTurkish ? 'Oturum tamamlandı' : 'Session complete') : running ? (isTurkish ? 'Odaklan' : 'Stay focused') : (isTurkish ? 'Başlamaya hazır' : 'Ready when you are')}</small></div>
      <div className="study-timer-actions"><button className="study-dashboard-cta" type="button" onClick={toggle} disabled={remaining === 0}>{running ? (isTurkish ? 'Duraklat' : 'Pause') : (isTurkish ? 'Başlat' : 'Start')}</button><button className="study-timer-reset" type="button" onClick={reset}>{isTurkish ? 'Sıfırla' : 'Reset'}</button></div>
      {saved && <p className="study-timer-saved" role="status">{isTurkish ? 'Tamamlanan oturum çizelgene kaydedildi.' : 'Completed session saved to your schedule.'}</p>}
      <p className="study-timer-hint">{isTurkish ? 'Zamanlayıcı tamamlandığında oturum otomatik olarak çalışma çizelgene eklenir.' : 'When the timer finishes, the session is automatically added to your study schedule.'}</p>
    </section>
    <section className="study-timer-week"><span className="study-overview-icon">◷</span><div><small>{isTurkish ? 'Bu hafta kaydedilen çalışma' : 'Study time logged this week'}</small><strong>{Math.floor(weekMinutes / 60)} h {String(weekMinutes % 60).padStart(2, '0')} m</strong></div></section>
  </div></AppLayout>;
}
