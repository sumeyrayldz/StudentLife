import { useEffect, useState, type FormEvent } from 'react';
import { sendPasswordResetEmail, updateProfile } from 'firebase/auth';
import { useTranslation } from 'react-i18next';
import AppLayout from '../../components/AppLayout';
import { auth } from '../../firebase_auth';
import { changeAppLanguage } from '../../i18n';
import { useUserRecords } from '../../hooks/useUserRecords';
import { saveUserProfile, saveUserRecord, updateUserRecord } from '../../services/firestore_service';
import './settings-page.css';

type SettingsRecord = Record<string, unknown> & { id: string; monthlyBudget?: number; dailyCalorieGoal?: number; weeklyStudyGoalMinutes?: number; currency?: string; birthDate?: string; gender?: string; heightMeters?: number };
type Course = Record<string, unknown> & { id: string; name?: string; title?: string; weeklyTarget?: number };
function SettingsSectionIcon({ kind }: { kind: 'profile' | 'tune' | 'goals' }) {
  const paths = {
    profile: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
    tune: <><path d="M4 6h16M4 12h16M4 18h16" /><circle cx="9" cy="6" r="2" fill="currentColor" /><circle cx="15" cy="12" r="2" fill="currentColor" /><circle cx="8" cy="18" r="2" fill="currentColor" /></>,
    goals: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /><path d="m13 11 7-7" /></>,
  };
  return <svg aria-hidden="true" className="settings-section-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[kind]}</svg>;
}

export default function SettingsPage() {
  const { t, i18n } = useTranslation();
  const stored = useUserRecords<SettingsRecord>('budgetSettings');
  const courses = useUserRecords<Course>('courses');
  const [fullName, setFullName] = useState(auth?.currentUser?.displayName ?? '');
  const [birthDate, setBirthDate] = useState(''); const [gender, setGender] = useState(''); const [heightMeters, setHeightMeters] = useState('');
  const [monthlyBudget, setMonthlyBudget] = useState('');
  const [dailyCalorieGoal, setDailyCalorieGoal] = useState('');
  const [weeklyStudyGoalHours, setWeeklyStudyGoalHours] = useState('');
  const [courseGoals, setCourseGoals] = useState<Record<string, string>>({});
  const [currency, setCurrency] = useState('TRY');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [statusSection, setStatusSection] = useState<'profile' | 'goals' | 'preferences' | null>(null);
  const tr = i18n.resolvedLanguage?.startsWith('tr') ?? false;
  const record = stored.records.find((item) => item.id === 'current');

  useEffect(() => {
    if (record) {
      setMonthlyBudget(String(Number(record.monthlyBudget) || 0));
      setDailyCalorieGoal(String(Number(record.dailyCalorieGoal) || Number(localStorage.getItem('nutritionDailyTarget')) || 0));
      setWeeklyStudyGoalHours(String((Number(record.weeklyStudyGoalMinutes) || 0) / 60));
      setCurrency(String(record.currency || localStorage.getItem('studentlife-currency') || 'TRY'));
      setBirthDate(String(record.birthDate ?? '')); setGender(String(record.gender ?? '')); setHeightMeters(String(record.heightMeters ?? ''));
    }
  }, [record]);
  useEffect(() => {
    setCourseGoals(Object.fromEntries(courses.records.map((course) => [course.id, String(Number(course.weeklyTarget) || 0)])));
  }, [courses.records]);

  const labels = tr
    ? { title: 'Settings', intro: 'Profilini, hedeflerini ve uygulama tercihlerini y\u00f6net.', profileInfo: 'Profil bilgileri', goals: 'Hedefler', preferences: 'Uygulama tercihleri', fullName: 'Ad soyad', email: 'E-posta adresi', changePassword: '\u015eifre de\u011fi\u015ftir', logOut: '\u00c7\u0131k\u0131\u015f yap', monthlyBudget: 'Ayl\u0131k b\u00fct\u00e7e hedefi', dailyCalories: 'G\u00fcnl\u00fck kalori hedefi', weeklyStudy: 'Haftal\u0131k \u00e7al\u0131\u015fma', courseGoals: 'Ders bazl\u0131 \u00e7al\u0131\u015fma hedefleri', language: 'Dil', currency: 'Para birimi', save: 'De\u011fi\u015fiklikleri kaydet', saved: 'Ayarlar kaydedildi.', passwordSent: '\u015eifre yenileme ba\u011flant\u0131s\u0131 e-posta adresine g\u00f6nderildi.', saveError: 'Ayarlar kaydedilemedi. Tekrar dene.', profileSaved: 'Profil g\u00fcncellendi.', noCourses: 'Ders hedefleri i\u00e7in \u00f6nce ders ekle.', addCourseGoal: 'Ders hedefi ekle' }
    : { title: 'Settings', intro: 'Manage your profile, goals, and app preferences.', profileInfo: 'Profile information', goals: 'Goals', preferences: 'App preferences', fullName: 'Full name', email: 'Email address', changePassword: 'Change password', logOut: 'Log out', monthlyBudget: 'Monthly budget goal', dailyCalories: 'Daily calorie goal', weeklyStudy: 'Weekly study', courseGoals: 'Course-specific study goals', language: 'Language', currency: 'Currency', save: 'Save changes', saved: 'Settings saved.', passwordSent: 'A password reset link was sent to your email address.', saveError: 'Could not save settings. Please try again.', profileSaved: 'Profile updated.', noCourses: 'Add a course first to set course goals.', addCourseGoal: 'Add course goal' };

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setSaving(true); setError(''); setNotice(''); setStatusSection('profile');
    try {
      const user = auth?.currentUser;
      if (!user) throw new Error('not-signed-in');
      const cleanName = fullName.trim();
      await updateProfile(user, { displayName: cleanName });
      await saveUserProfile({ uid: user.uid, displayName: cleanName, email: user.email });
      await saveUserRecord('budgetSettings', 'current', { birthDate: birthDate || null, gender, heightMeters: heightMeters ? Number(heightMeters) : null });
      setNotice(labels.profileSaved);
    } catch { setError(labels.saveError); } finally { setSaving(false); }
  };
  const resetPassword = async () => {
    const email = auth?.currentUser?.email;
    if (!auth || !email) return;
    setError(''); setNotice(''); setStatusSection('profile');
    try { await sendPasswordResetEmail(auth, email); setNotice(labels.passwordSent); } catch { setError(labels.saveError); }
  };
  const saveGoals = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setSaving(true); setError(''); setNotice(''); setStatusSection('goals');
    try {
      const nextCurrency = currency || 'TRY';
      await saveUserRecord('budgetSettings', 'current', {
        monthlyBudget: Math.max(0, Number(monthlyBudget) || 0),
        dailyCalorieGoal: Math.max(0, Number(dailyCalorieGoal) || 0),
        weeklyStudyGoalMinutes: Math.max(0, Number(weeklyStudyGoalHours) || 0) * 60,
        currency: nextCurrency,
      });
      await Promise.all(courses.records.map((course) => updateUserRecord('courses', course.id, { weeklyTarget: Math.max(0, Number(courseGoals[course.id]) || 0) })));
      localStorage.setItem('nutritionDailyTarget', String(Math.max(0, Number(dailyCalorieGoal) || 0)));
      localStorage.setItem('studentlife-currency', nextCurrency);
      setNotice(labels.saved);
    } catch { setError(labels.saveError); } finally { setSaving(false); }
  };
  const savePreferences = async () => {
    setSaving(true); setError(''); setNotice(''); setStatusSection('preferences');
    try {
      await saveUserRecord('budgetSettings', 'current', { currency });
      localStorage.setItem('studentlife-currency', currency);
      setNotice(labels.saved);
    } catch { setError(labels.saveError); } finally { setSaving(false); }
  };

  return <AppLayout activePage="settings" pageTitle={t('settings')}>
    <div className="settings-page">
      <header className="settings-page-heading"><p>{labels.intro}</p></header>
      {stored.error && <p className="data-page-error" role="alert">{t(stored.error)}</p>}
      <div className="settings-overview-grid">
        <section className="settings-panel settings-profile-panel">
          <header><span className="settings-panel-icon"><SettingsSectionIcon kind="profile" /></span><div><h2>{labels.profileInfo}</h2><p>{tr ? 'Hesap bilgilerini guncelle.' : 'Update your account details.'}</p></div></header>
          <form className="settings-form" onSubmit={(event) => void saveProfile(event)}>
            <label>{labels.fullName}<input required value={fullName} onChange={(event) => setFullName(event.target.value)} /></label>
            <label>{labels.email}<input type="email" value={auth?.currentUser?.email ?? ''} readOnly /></label>
            <div className="settings-profile-details">
              <label>{tr ? 'Doğum tarihi' : 'Date of birth'}<input type="date" max={new Date().toISOString().slice(0, 10)} value={birthDate} onChange={event => setBirthDate(event.target.value)} /></label>
              <label>{tr ? 'Cinsiyet' : 'Gender'}<select value={gender} onChange={event => setGender(event.target.value)}><option value="">{tr ? 'Seçin' : 'Select'}</option><option value="female">{tr ? 'Kadın' : 'Female'}</option><option value="male">{tr ? 'Erkek' : 'Male'}</option></select></label>
              <label>{tr ? 'Boy (metre)' : 'Height (meters)'}<input type="number" min="0.5" max="2.7" step="0.01" value={heightMeters} onChange={event => setHeightMeters(event.target.value)} /></label>
            </div>
            <div className="settings-actions"><button className="settings-secondary-button" type="button" onClick={() => void resetPassword()}>{labels.changePassword}</button><button className="settings-danger-button" type="button" onClick={async () => { const { logoutFromApp } = await import('../../services/auth_service'); await logoutFromApp(); window.location.assign('/login'); }}>{labels.logOut}</button><button className="settings-primary-button" type="submit" disabled={saving}>{saving ? t('authSubmitting') : labels.save}</button></div>
            {statusSection === 'profile' && notice && <p className="settings-notice" role="status">{notice}</p>}{statusSection === 'profile' && error && <p className="data-page-error" role="alert">{error}</p>}
          </form>
        </section>
        <section className="settings-panel settings-preferences-panel">
          <header><span className="settings-panel-icon"><SettingsSectionIcon kind="tune" /></span><div><h2>{labels.preferences}</h2><p>{tr ? 'Uygulama tercihlerini sec.' : 'Choose your app preferences.'}</p></div></header>
          <div className="settings-preference-grid">
            <label>{labels.language}<span className="settings-language-control"><img src={tr ? '/images/flag-tr.png' : '/images/flag-uk.png'} alt="" /><select value={tr ? 'tr' : 'en'} onChange={(event) => changeAppLanguage(event.target.value as 'tr' | 'en')}><option value="en">English</option><option value="tr">Türkçe</option></select></span></label>
            <label>{labels.currency}<select value={currency} onChange={(event) => setCurrency(event.target.value)}><option value="TRY">TRY · ₺</option><option value="USD">USD · $</option><option value="EUR">EUR · €</option><option value="GBP">GBP · £</option></select></label>
          </div>
          <button className="settings-primary-button" type="button" disabled={saving || stored.loading} onClick={() => void savePreferences()}>{saving ? t('authSubmitting') : labels.save}</button>
          {statusSection === 'preferences' && notice && <p className="settings-notice" role="status">{notice}</p>}{statusSection === 'preferences' && error && <p className="data-page-error" role="alert">{error}</p>}
        </section>
      </div>
      <form className="settings-panel settings-goals-panel" onSubmit={(event) => void saveGoals(event)}>
        <header><span className="settings-panel-icon"><SettingsSectionIcon kind="goals" /></span><div><h2>{labels.goals}</h2><p>{tr ? 'Genel bakis ve raporlarda kullanilacak hedeflerini belirle.' : 'Set the goals used in Overview and Reports.'}</p></div></header>
        <div className="settings-goal-grid">
          <label>{labels.monthlyBudget}<div className="settings-input-unit"><span>{currency}</span><input min="0" step="any" type="number" value={monthlyBudget} onChange={(event) => setMonthlyBudget(event.target.value)} /></div></label>
          <label>{labels.dailyCalories}<div className="settings-input-unit"><span>kcal</span><input min="0" type="number" value={dailyCalorieGoal} onChange={(event) => setDailyCalorieGoal(event.target.value)} /></div></label>
          <label>{labels.weeklyStudy}<div className="settings-input-unit"><span>h</span><input min="0" max="100" step="0.5" type="number" value={weeklyStudyGoalHours} onChange={(event) => setWeeklyStudyGoalHours(event.target.value)} /></div></label>
        </div>
        <div className="settings-course-goals"><h3>{labels.courseGoals}</h3>{courses.records.length ? courses.records.map((course) => <label key={course.id}><span>{String(course.name || course.title || '')}</span><div className="settings-input-unit"><span>h / wk</span><input min="0" max="100" step="0.5" type="number" value={courseGoals[course.id] ?? ''} onChange={(event) => setCourseGoals((current) => ({ ...current, [course.id]: event.target.value }))} /></div></label>) : <p className="settings-muted">{labels.noCourses}</p>}<a className="settings-add-course" href="/study-planner/courses">＋ {labels.addCourseGoal}</a></div>
        <div className="settings-actions"><button className="settings-primary-button" type="submit" disabled={saving || stored.loading || courses.loading}>{saving ? t('authSubmitting') : labels.save}</button></div>
        {statusSection === 'goals' && notice && <p className="settings-notice" role="status">{notice}</p>}{statusSection === 'goals' && error && <p className="data-page-error" role="alert">{error}</p>}
      </form>
    </div>
  </AppLayout>;
}
