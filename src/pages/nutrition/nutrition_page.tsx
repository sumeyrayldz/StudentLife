import { useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import AppLayout from '../../components/AppLayout';
import { createUserRecord, deleteUserRecord } from '../../services/firestore_service';
import { useUserRecords } from '../../hooks/useUserRecords';
import '../data-page.css';

type Meal = Record<string, unknown> & { id: string; name?: string; mealType?: string; calories?: number; date?: string; time?: string };
type WeightEntry = Record<string, unknown> & { id: string; weight?: number; date?: string };

function todayValue() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export default function NutritionPage() {
  const { t, i18n } = useTranslation();
  const meals = useUserRecords<Meal>('meals');
  const weights = useUserRecords<WeightEntry>('weightEntries');
  const [name, setName] = useState('');
  const [mealType, setMealType] = useState('breakfast');
  const [calories, setCalories] = useState('');
  const [date, setDate] = useState(todayValue());
  const [time, setTime] = useState('');
  const [weight, setWeight] = useState('');
  const [weightDate, setWeightDate] = useState(todayValue());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const dayMeals = useMemo(() => meals.records.filter((meal) => meal.date === todayValue()), [meals.records]);
  const totalCalories = dayMeals.reduce((sum, meal) => sum + (Number(meal.calories) || 0), 0);
  const latestWeight = [...weights.records].sort((a, b) => String(b.date ?? '').localeCompare(String(a.date ?? '')))[0];
  const locale = i18n.resolvedLanguage?.startsWith('tr') ? 'tr-TR' : 'en-US';
  const dateLabel = (value?: string) => value ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`)) : '';

  const addMeal = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setSaving(true); setError('');
    try {
      await createUserRecord('meals', { name: name.trim(), mealType, calories: Number(calories), date, time });
      setName(''); setCalories(''); setTime(''); setDate(todayValue());
    } catch { setError('firestoreSaveError'); } finally { setSaving(false); }
  };
  const addWeight = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setSaving(true); setError('');
    try {
      await createUserRecord('weightEntries', { weight: Number(weight), date: weightDate });
      setWeight(''); setWeightDate(todayValue());
    } catch { setError('firestoreSaveError'); } finally { setSaving(false); }
  };
  const removeMeal = async (id: string) => {
    try { await deleteUserRecord('meals', id); } catch { setError('firestoreSaveError'); }
  };
  const removeWeight = async (id: string) => {
    try { await deleteUserRecord('weightEntries', id); } catch { setError('firestoreSaveError'); }
  };

  return <AppLayout activePage="nutrition" pageTitle={t('nutritionPageTitle')}><div className="data-page">
    <div className="data-page-heading"><span>{new Intl.DateTimeFormat(locale, { dateStyle: 'full' }).format(new Date())}</span></div>
    {(meals.error || weights.error || error) && <p className="data-page-error" role="alert">{t(error || meals.error || weights.error)}</p>}
    <div className="data-page-grid">
      <section className="data-page-card data-page-stat"><span>{t('dailyCalories')}</span><strong>{totalCalories} kcal</strong><small>{t('todaysMealsCount', { count: dayMeals.length })}</small></section>
      <section className="data-page-card data-page-stat"><span>{t('latestWeight')}</span><strong>{latestWeight ? `${latestWeight.weight} kg` : '—'}</strong><small>{latestWeight ? dateLabel(latestWeight.date) : t('noWeightEntries')}</small></section>
      <section className="data-page-card"><h2>{t('addMeal')}</h2><form className="data-page-form" onSubmit={(event) => void addMeal(event)}>
        <label>{t('mealName')}<input required value={name} onChange={(event) => setName(event.target.value)} /></label>
        <label>{t('mealType')}<select value={mealType} onChange={(event) => setMealType(event.target.value)}><option value="breakfast">{t('breakfast')}</option><option value="lunch">{t('lunch')}</option><option value="dinner">{t('dinner')}</option><option value="snack">{t('snack')}</option></select></label>
        <label>{t('calories')}<input required min="0" step="1" type="number" value={calories} onChange={(event) => setCalories(event.target.value)} /></label>
        <label>{t('date')}<input required type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
        <label>{t('time')}<input type="time" value={time} onChange={(event) => setTime(event.target.value)} /></label>
        <button className="budget-action-button" type="submit" disabled={saving}>{t(saving ? 'authSubmitting' : 'save')}</button>
      </form></section>
      <section className="data-page-card"><h2>{t('addWeightEntry')}</h2><form className="data-page-form" onSubmit={(event) => void addWeight(event)}><label>{t('weightKg')}<input required min="1" max="500" step="0.1" type="number" value={weight} onChange={(event) => setWeight(event.target.value)} /></label><label>{t('date')}<input required type="date" value={weightDate} onChange={(event) => setWeightDate(event.target.value)} /></label><button className="budget-action-button" type="submit" disabled={saving}>{t(saving ? 'authSubmitting' : 'save')}</button></form></section>
    </div>
    <section className="data-page-card"><h2>{t('todaysMeals')}</h2>{meals.loading ? <p className="data-page-empty">{t('authSubmitting')}</p> : dayMeals.length ? <div className="data-page-list">{dayMeals.map((meal) => <div className="data-page-row" key={meal.id}><span className="overview-meal-icon">{typeof meal.emoji === 'string' ? meal.emoji : '•'}</span><div className="data-page-row-main"><strong>{meal.name}</strong><small>{t(String(meal.mealType ?? 'snack'))} · {meal.time || dateLabel(meal.date)}</small></div><strong>{Number(meal.calories) || 0} kcal</strong><button type="button" onClick={() => void removeMeal(meal.id)}>{t('delete')}</button></div>)}</div> : <p className="data-page-empty">{t('noMeals')}</p>}</section>
    <section className="data-page-card"><h2>{t('weightHistory')}</h2>{weights.loading ? <p className="data-page-empty">{t('authSubmitting')}</p> : weights.records.length ? <div className="data-page-list">{weights.records.slice().sort((a, b) => String(b.date ?? '').localeCompare(String(a.date ?? ''))).map((entry) => <div className="data-page-row" key={entry.id}><div className="data-page-row-main"><strong>{entry.weight} kg</strong><small>{dateLabel(entry.date)}</small></div><button type="button" onClick={() => void removeWeight(entry.id)}>{t('delete')}</button></div>)}</div> : <p className="data-page-empty">{t('noWeightEntries')}</p>}</section>
  </div></AppLayout>;
}
