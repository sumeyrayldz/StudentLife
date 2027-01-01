import { useMemo, useState, type CSSProperties, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import AppLayout from '../../components/AppLayout';
import { createUserRecord, deleteUserRecord, updateUserRecord } from '../../services/firestore_service';
import { useUserRecords } from '../../hooks/useUserRecords';
import StudyTabs from './study_tabs';
import { formatStudyDuration } from '../../utils/formatStudyDuration';
import './study-dashboard.css';

type Course = Record<string, unknown> & { id: string; name?: string; title?: string; courseCode?: string; instructor?: string; weeklyTarget?: number; color?: string };
type StudySession = Record<string, unknown> & { id: string; date?: string; subject?: string; title?: string; durationMinutes?: number; startTime?: string; endTime?: string; completed?: boolean; source?: string };
const dateValue = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const duration = (session: StudySession) => Number(session.durationMinutes) || (session.startTime && session.endTime ? Math.max(0, (Number(session.endTime.slice(0, 2)) * 60 + Number(session.endTime.slice(3, 5))) - (Number(session.startTime.slice(0, 2)) * 60 + Number(session.startTime.slice(3, 5)))) : 0);
const palette = ['#7650d4', '#3c9b82', '#e28a45', '#4c83d5', '#d35991', '#68894f'];

export default function CoursesPage() {
  const { t, i18n } = useTranslation();
  const courses = useUserRecords<Course>('courses');
  const sessions = useUserRecords<StudySession>('studySessions');
  const [formOpen, setFormOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [name, setName] = useState('');
  const [instructor, setInstructor] = useState('');
  const [courseCode, setCourseCode] = useState('');
  const [weeklyTarget, setWeeklyTarget] = useState('3');
  const [color, setColor] = useState(palette[0]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const isTurkish = i18n.resolvedLanguage?.startsWith('tr') ?? false;
  const locale = isTurkish ? 'tr-TR' : 'en-US';
  const weekStart = useMemo(() => { const date = new Date(); date.setHours(0, 0, 0, 0); date.setDate(date.getDate() - ((date.getDay() + 6) % 7)); return date; }, []);
  const weekStartKey = dateValue(weekStart);
  const weekEnd = new Date(weekStart); weekEnd.setDate(weekEnd.getDate() + 7);
  const weekEndKey = dateValue(weekEnd);
  const actualSessions = sessions.records.filter((session) => session.completed === true || session.source === 'timer');
  const formatHours = (value: number) => formatStudyDuration(value, isTurkish);

  const resetForm = () => { setName(''); setInstructor(''); setCourseCode(''); setWeeklyTarget('3'); setColor(palette[0]); setEditingCourse(null); setFormOpen(false); };
  const openAddForm = () => {
    if (formOpen && !editingCourse) { resetForm(); return; }
    setEditingCourse(null); setName(''); setInstructor(''); setCourseCode(''); setWeeklyTarget('3'); setColor(palette[courses.records.length % palette.length]); setError(''); setFormOpen(true);
  };
  const openEditForm = (course: Course) => {
    setEditingCourse(course); setName(String(course.name ?? course.title ?? '')); setInstructor(String(course.instructor ?? '')); setCourseCode(String(course.courseCode ?? ''));
    setWeeklyTarget(String(Number(course.weeklyTarget) || 0)); setColor(String(course.color ?? palette[0])); setError(''); setFormOpen(true);
  };
  const saveCourse = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError('');
    const normalizedName = name.trim().toLocaleLowerCase(locale);
    if (courses.records.some((course) => course.id !== editingCourse?.id && String(course.name ?? course.title ?? '').trim().toLocaleLowerCase(locale) === normalizedName)) {
      setError('duplicateCourse'); return;
    }
    setSaving(true);
    try {
      const data = { name: name.trim(), title: name.trim(), courseCode: courseCode.trim(), instructor: instructor.trim(), weeklyTarget: Number(weeklyTarget), color };
      if (editingCourse) await updateUserRecord('courses', editingCourse.id, data);
      else await createUserRecord('courses', data);
      resetForm();
    } catch { setError('firestoreSaveError'); } finally { setSaving(false); }
  };
  const removeCourse = async (course: Course) => { try { await deleteUserRecord('courses', course.id); } catch { setError('firestoreSaveError'); } };

  return <AppLayout activePage="study" pageTitle={t('studyPageTitle')}><div className="study-dashboard">
    <header className="study-dashboard-heading"><div><p>{isTurkish ? 'Derslerini ve haftalık çalışma hedeflerini takip et.' : 'Organize your courses and track weekly study goals.'}</p></div><button className="study-dashboard-cta" type="button" onClick={openAddForm}>{formOpen && !editingCourse ? '×' : '+'} {isTurkish ? 'Ders ekle' : 'Add course'}</button></header>
    <StudyTabs active="courses" />
    {(error || courses.error || sessions.error) && <p className="data-page-error" role="alert">{error === 'duplicateCourse' ? (isTurkish ? 'Bu ders zaten eklenmiş.' : 'This course has already been added.') : t(error || courses.error || sessions.error)}</p>}
    {formOpen && <form className="study-course-form" onSubmit={(event) => void saveCourse(event)}>
      <label>{isTurkish ? 'Ders adı' : 'Course name'}<input required value={name} onChange={(event) => setName(event.target.value)} placeholder={isTurkish ? 'Örn. Biyoloji' : 'e.g. Biology'} /></label>
      <label>{isTurkish ? 'Ders kodu (isteğe bağlı)' : 'Course code (optional)'}<input value={courseCode} onChange={(event) => setCourseCode(event.target.value)} /></label>
      <label>{isTurkish ? 'Öğretmen (isteğe bağlı)' : 'Instructor (optional)'}<input value={instructor} onChange={(event) => setInstructor(event.target.value)} /></label>
      <label>{isTurkish ? 'Haftalık hedef (s)' : 'Weekly target (h)'}<input required min="0" max="80" type="number" value={weeklyTarget} onChange={(event) => setWeeklyTarget(event.target.value)} /></label>
      <label className="study-course-color-field">{isTurkish ? 'Ders rengi' : 'Course color'}<span><input type="color" value={color} onChange={(event) => setColor(event.target.value)} /><small>{color.toUpperCase()}</small></span></label>
      <div className="study-course-form-actions"><button className="study-dashboard-cta" disabled={saving} type="submit">{saving ? t('authSubmitting') : editingCourse ? (isTurkish ? 'Değişiklikleri kaydet' : 'Save changes') : t('save')}</button>{editingCourse && <button type="button" onClick={resetForm}>{t('cancel')}</button>}</div>
    </form>}
    {courses.loading ? <p className="data-page-empty">{t('authSubmitting')}</p> : courses.records.length ? <div className="study-course-grid">
      {courses.records.map((course, index) => {
        const courseName = String(course.name ?? course.title ?? '');
        const matchesCourse = (session: StudySession) => String(session.subject ?? session.title ?? '').trim().toLocaleLowerCase(locale) === courseName.trim().toLocaleLowerCase(locale);
        const actual = actualSessions.filter(matchesCourse).reduce((sum, session) => sum + duration(session), 0);
        const actualThisWeek = actualSessions.filter((session) => String(session.date ?? '') >= weekStartKey && String(session.date ?? '') < weekEndKey && matchesCourse(session)).reduce((sum, session) => sum + duration(session), 0);
        const target = Math.max(0, Number(course.weeklyTarget) || 0) * 60;
        const percent = target ? Math.min(100, Math.round(actualThisWeek / target * 100)) : 0;
        return <article className="study-course-card" key={course.id} style={{ '--course-color': String(course.color ?? palette[index % palette.length]) } as CSSProperties}>
          <div className="study-course-card-top"><span className="study-course-mark">{courseName.slice(0, 1).toLocaleUpperCase()}</span><div className="study-course-card-actions"><button type="button" onClick={() => openEditForm(course)} aria-label={`${isTurkish ? 'Düzenle' : 'Edit'} ${courseName}`}>✎</button><button type="button" onClick={() => void removeCourse(course)} aria-label={`${t('delete')} ${courseName}`} title={t('delete')}>×</button></div></div>
          <h2>{courseName}</h2>{course.courseCode && <p className="study-course-code">{course.courseCode}</p>}{course.instructor && <p>{course.instructor}</p>}
          <div className="study-course-total"><span>{isTurkish ? 'Toplam çalışma' : 'Total study time'}</span><strong>{formatHours(actual)}</strong></div>
          {target > 0 ? <><div className="study-course-progress-label"><span>{isTurkish ? 'Haftalık ilerleme' : 'Weekly progress'}</span><strong>{formatHours(actualThisWeek)} / {formatStudyDuration(target, isTurkish)}</strong></div><div className="study-course-progress"><i style={{ width: `${percent}%` }} /></div><small>{percent}% {isTurkish ? 'tamamlandı' : 'completed'}</small></> : <p className="study-course-no-target">{isTurkish ? 'Bu ders için haftalık hedef belirlenmedi.' : 'No weekly target is set for this course.'}</p>}
        </article>;
      })}
    </div> : <section className="study-empty-courses"><span>▤</span><h2>{isTurkish ? 'Henüz ders eklenmedi' : 'No courses yet'}</h2><p>{isTurkish ? 'Derslerini ve haftalık hedeflerini takip etmek için ilk dersini ekle.' : 'Add your first course to track your weekly study goals.'}</p><button className="study-dashboard-cta" type="button" onClick={openAddForm}>＋ {isTurkish ? 'İlk dersi ekle' : 'Add your first course'}</button></section>}
    <p className="study-course-note">{isTurkish ? 'Toplam çalışma süresi, tamamlanan oturumlardan ve zamanlayıcı kayıtlarından hesaplanır.' : 'Total study time is calculated from completed sessions and timer logs.'}</p>
  </div></AppLayout>;
}
