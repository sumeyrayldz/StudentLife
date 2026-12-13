import { useMemo, useState, type CSSProperties, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import AppLayout from '../../components/AppLayout';
import { createUserRecord, deleteUserRecord } from '../../services/firestore_service';
import { useUserRecords } from '../../hooks/useUserRecords';
import StudyTabs from './study_tabs';
import './study-dashboard.css';

type Course = Record<string, unknown> & { id: string; name?: string; title?: string; instructor?: string; weeklyTarget?: number; color?: string };
type StudySession = Record<string, unknown> & { id: string; date?: string; subject?: string; title?: string; durationMinutes?: number; startTime?: string; endTime?: string };
const dateValue = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const duration = (session: StudySession) => Number(session.durationMinutes) || (session.startTime && session.endTime ? Math.max(0, (Number(session.endTime.slice(0, 2)) * 60 + Number(session.endTime.slice(3, 5))) - (Number(session.startTime.slice(0, 2)) * 60 + Number(session.startTime.slice(3, 5)))) : 0);
const palette = ['#7650d4', '#3c9b82', '#e28a45', '#4c83d5', '#d35991', '#68894f'];

export default function CoursesPage() {
  const { t, i18n } = useTranslation();
  const courses = useUserRecords<Course>('courses');
  const sessions = useUserRecords<StudySession>('studySessions');
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState('');
  const [instructor, setInstructor] = useState('');
  const [weeklyTarget, setWeeklyTarget] = useState('3');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const isTurkish = i18n.resolvedLanguage?.startsWith('tr');
  const weekStart = useMemo(() => { const date = new Date(); date.setHours(0, 0, 0, 0); date.setDate(date.getDate() - ((date.getDay() + 6) % 7)); return date; }, []);
  const weekStartKey = dateValue(weekStart);
  const weekEnd = new Date(weekStart); weekEnd.setDate(weekEnd.getDate() + 7);
  const weekEndKey = dateValue(weekEnd);
  const weekSessions = sessions.records.filter((session) => String(session.date ?? '') >= weekStartKey && String(session.date ?? '') < weekEndKey);
  const addCourse = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setSaving(true); setError('');
    try { await createUserRecord('courses', { name: name.trim(), title: name.trim(), instructor: instructor.trim(), weeklyTarget: Number(weeklyTarget), color: palette[courses.records.length % palette.length] }); setName(''); setInstructor(''); setWeeklyTarget('3'); setFormOpen(false); }
    catch { setError('firestoreSaveError'); } finally { setSaving(false); }
  };
  const removeCourse = async (course: Course) => { try { await deleteUserRecord('courses', course.id); } catch { setError('firestoreSaveError'); } };
  const formatHours = (value: number) => `${Math.floor(value / 60)} h ${String(value % 60).padStart(2, '0')} m`;

  return <AppLayout activePage="study" pageTitle={t('studyPageTitle')}><div className="study-dashboard">
    <header className="study-dashboard-heading"><div><p>{isTurkish ? 'Derslerini ve haftalık çalışma hedeflerini takip et.' : 'Organize your courses and track weekly study goals.'}</p></div><button className="study-dashboard-cta" type="button" onClick={() => setFormOpen((open) => !open)}>{formOpen ? '×' : '+'} {isTurkish ? 'Ders ekle' : 'Add course'}</button></header>
    <StudyTabs active="courses" />
    {(error || courses.error || sessions.error) && <p className="data-page-error" role="alert">{t(error || courses.error || sessions.error)}</p>}
    {formOpen && <form className="study-course-form" onSubmit={(event) => void addCourse(event)}><label>{isTurkish ? 'Ders adı' : 'Course name'}<input required value={name} onChange={(event) => setName(event.target.value)} placeholder={isTurkish ? 'Örn. Biyoloji' : 'e.g. Biology'} /></label><label>{isTurkish ? 'Öğretmen (isteğe bağlı)' : 'Instructor (optional)'}<input value={instructor} onChange={(event) => setInstructor(event.target.value)} /></label><label>{isTurkish ? 'Haftalık hedef (saat)' : 'Weekly target (hours)'}<input required min="1" max="80" type="number" value={weeklyTarget} onChange={(event) => setWeeklyTarget(event.target.value)} /></label><button className="study-dashboard-cta" disabled={saving} type="submit">{t(saving ? 'authSubmitting' : 'save')}</button></form>}
    {courses.loading ? <p className="data-page-empty">{t('authSubmitting')}</p> : courses.records.length ? <div className="study-course-grid">{courses.records.map((course, index) => { const courseName = String(course.name ?? course.title ?? ''); const actual = weekSessions.filter((session) => String(session.subject ?? session.title ?? '').toLocaleLowerCase() === courseName.toLocaleLowerCase()).reduce((sum, session) => sum + duration(session), 0); const target = Math.max(0, Number(course.weeklyTarget) || 0) * 60; const percent = target ? Math.min(100, Math.round(actual / target * 100)) : 0; return <article className="study-course-card" key={course.id} style={{ '--course-color': String(course.color ?? palette[index % palette.length]) } as CSSProperties}><div className="study-course-card-top"><span className="study-course-mark">{courseName.slice(0, 1).toLocaleUpperCase()}</span><button type="button" onClick={() => void removeCourse(course)} aria-label={`${t('delete')} ${courseName}`}>⋮</button></div><h2>{courseName}</h2><p>{course.instructor || (isTurkish ? 'Öğretmen eklenmedi' : 'No instructor added')}</p><div className="study-course-progress-label"><span>{isTurkish ? 'Haftalık ilerleme' : 'Weekly progress'}</span><strong>{formatHours(actual)} / {Number(course.weeklyTarget) || 0} h</strong></div><div className="study-course-progress"><i style={{ width: `${percent}%` }} /></div><small>{percent}% {isTurkish ? 'tamamlandı' : 'completed'}</small></article>; })}</div> : <section className="study-empty-courses"><span>▤</span><h2>{isTurkish ? 'Henüz ders eklenmedi' : 'No courses yet'}</h2><p>{isTurkish ? 'Derslerini ve haftalık hedeflerini takip etmek için ilk dersini ekle.' : 'Add your first course to track your weekly study goals.'}</p><button className="study-dashboard-cta" type="button" onClick={() => setFormOpen(true)}>＋ {isTurkish ? 'İlk dersi ekle' : 'Add your first course'}</button></section>}
    <p className="study-course-note">{isTurkish ? 'Ders çalışma süresi, çizelgede ders adıyla eşleşen oturumlardan hesaplanır.' : 'Study time is calculated from schedule sessions whose subject matches the course name.'}</p>
  </div></AppLayout>;
}
