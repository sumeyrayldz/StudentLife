import { useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import AppLayout from '../../components/AppLayout';
import { createUserRecord, deleteUserRecord } from '../../services/firestore_service';
import { useUserRecords } from '../../hooks/useUserRecords';
import NutritionTabs from './nutrition_tabs';
import './nutrition.css';

type Meal = Record<string, unknown> & { id: string; name?: string; date?: string; mealType?: string; calories?: number };
type Weight = Record<string, unknown> & { id: string; date?: string; weight?: number; createdAt?: number | string | { seconds?: number; toMillis?: () => number } };
type Settings = Record<string, unknown> & { id: string; birthDate?: string; gender?: string; heightMeters?: number; activityLevel?: string; goalType?: string; targetWeight?: number };
const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const ageFromBirth = (value?: string) => { if (!value) return null; const b = new Date(`${value}T00:00:00`), now = new Date(); if (Number.isNaN(b.getTime())) return null; let age = now.getFullYear() - b.getFullYear(); if (now.getMonth() < b.getMonth() || (now.getMonth() === b.getMonth() && now.getDate() < b.getDate())) age--; return age; };
const factors: Record<string, number> = { sedentary: 1.2, 'lightly-active': 1.375, 'moderately-active': 1.55, 'very-active': 1.725, 'extra-active': 1.9 };
export default function NutritionHistoryPage() {
  const { i18n } = useTranslation(); const tr = i18n.resolvedLanguage?.startsWith('tr') ?? false; const locale = tr ? 'tr-TR' : 'en-US';
  const meals = useUserRecords<Meal>('meals'), weights = useUserRecords<Weight>('weightEntries'), settings = useUserRecords<Settings>('budgetSettings');
  const [date, setDate] = useState(todayKey()), [weight, setWeight] = useState(''), [weightDate, setWeightDate] = useState(todayKey());
  const profile = settings.records.find(item => item.id === 'current');
  const dayMeals = meals.records.filter(m => m.date === date);
  const sevenDays = useMemo(() => Array.from({ length: 7 }, (_, index) => { const day = new Date(); day.setHours(12, 0, 0, 0); day.setDate(day.getDate() - (6 - index)); const key = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`; return { key, calories: meals.records.filter(item => item.date === key).reduce((sum, item) => sum + (Number(item.calories) || 0), 0), label: new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(day) }; }), [meals.records, locale]);
  const weeklyAverage = sevenDays.reduce((sum, item) => sum + item.calories, 0) / 7;
  const hasRecentMealRecords = meals.records.some(meal => sevenDays.some(day => meal.date === day.key));
  const sortedWeights = useMemo(() => weights.records.filter(w => Number(w.weight) > 0).slice().sort((a, b) => String(a.date || '').localeCompare(String(b.date || ''))), [weights.records]);
  const entryOrder = (item: Weight) => {
    const stamp = item.createdAt;
    if (stamp && typeof stamp === 'object') return stamp.toMillis?.() ?? (Number(stamp.seconds) || 0) * 1000;
    if (typeof stamp === 'number') return stamp;
    if (typeof stamp === 'string') return Date.parse(stamp) || 0;
    return Date.parse(`${item.date || ''}T00:00:00`) || 0;
  };
  const weightsByEntry = useMemo(() => weights.records.filter(w => Number(w.weight) > 0).slice().sort((a, b) => entryOrder(a) - entryOrder(b)), [weights.records]);
  const latestWeight = sortedWeights[sortedWeights.length - 1];
  const initialEntry = weightsByEntry[0]; const latestEntry = weightsByEntry[weightsByEntry.length - 1];
  const actualChange = weightsByEntry.length >= 2 ? Number(latestEntry?.weight) - Number(initialEntry?.weight) : null;
  const age = ageFromBirth(profile?.birthDate); const currentWeight = Number(latestWeight?.weight); const heightCm = Number(profile?.heightMeters) * 100;
  const bmr = age !== null && age >= 18 && currentWeight > 0 && heightCm > 0 && (profile?.gender === 'female' || profile?.gender === 'male') ? 10 * currentWeight + 6.25 * heightCm - 5 * age + (profile.gender === 'male' ? 5 : -161) : null;
  const tdee = bmr !== null && profile?.activityLevel && factors[profile.activityLevel] ? bmr * factors[profile.activityLevel] : null;
  const estimatedChange = tdee === null || !hasRecentMealRecords ? null : ((weeklyAverage - tdee) * 7) / 7700;
  const targetWeight = Number(profile?.targetWeight); const remaining = targetWeight > 0 && currentWeight > 0 ? Math.abs(currentWeight - targetWeight) : null;
  const maxCalories = Math.max(1, ...sevenDays.map(day => day.calories));
  const graphWeights = weightsByEntry.slice(-12); const minWeight = Math.min(...graphWeights.map(item => Number(item.weight))); const maxWeight = Math.max(...graphWeights.map(item => Number(item.weight)));
  const points = graphWeights.map((item, index) => `${graphWeights.length === 1 ? 200 : 20 + index * (360 / (graphWeights.length - 1))},${105 - ((Number(item.weight) - minWeight) / (maxWeight - minWeight || 1)) * 75}`).join(' ');
  const addWeight = async (event: FormEvent) => { event.preventDefault(); await createUserRecord('weightEntries', { weight: Number(weight), date: weightDate }); setWeight(''); setWeightDate(todayKey()); };
  return <AppLayout activePage="nutrition" pageTitle={tr ? 'Beslenme' : 'Nutrition'}><div className="nutrition-page">
    <header className="nutrition-header"><p>{tr ? 'Kalori alımını ve kilo ilerlemeni incele' : 'Review calorie intake and weight progress'}</p><label>{tr ? 'Tarih seç' : 'Select date'} <input type="date" value={date} onChange={event => setDate(event.target.value)} /></label></header><NutritionTabs active="history" />
    {(meals.error || weights.error || settings.error) && <p className="data-page-error" role="alert">{tr ? 'Geçmiş verileri yüklenemedi.' : 'Could not load history.'}</p>}
    <section className="nutrition-card"><h2>{tr ? 'Kalori tüketimi · Son 7 gün' : 'Calorie Intake · Last 7 Days'}</h2><div className="nutrition-bars nutrition-calorie-bars">{sevenDays.map(day => <div className="nutrition-bar" key={day.key} title={`${day.key}: ${day.calories} kcal`}><div className="nutrition-calorie-column"><strong>{day.calories}</strong><i style={{ height: `${Math.max(2, day.calories / maxCalories * 100)}%` }} /></div><span>{day.label}</span></div>)}</div><p className="nutrition-muted">{tr ? 'Haftalık günlük ortalama' : 'Weekly daily average'}: <strong>{Math.round(weeklyAverage).toLocaleString(locale)} kcal</strong></p></section>
    <div className="nutrition-history-metrics"><section className="nutrition-card nutrition-stat"><span>{tr ? 'Gerçek Kilo Değişimi' : 'Actual Weight Change'}</span><strong>{actualChange === null ? '—' : `${actualChange > 0 ? '+' : ''}${actualChange.toFixed(1)} kg`}</strong><small>{actualChange === null ? (tr ? 'Karşılaştırmak için en az iki tartı kaydı gerekli' : 'At least two weight records are needed for comparison') : `${initialEntry?.weight} kg (${initialEntry?.date}) → ${latestEntry?.weight} kg (${latestEntry?.date})`}</small></section><section className="nutrition-card nutrition-stat"><span>{tr ? 'Tahmini Kilo Değişimi' : 'Estimated Weight Change'}</span><strong>{estimatedChange === null ? '—' : `${estimatedChange > 0 ? '+' : ''}${estimatedChange.toFixed(2)} kg`}</strong><small>{tr ? 'Son 7 günlük ortalama kalori dengesi' : 'Based on the last 7 days’ average calorie balance'}</small></section><section className="nutrition-card nutrition-stat"><span>{tr ? 'Hedefe Kalan' : 'Weight Goal Progress'}</span><strong>{remaining === null ? '—' : `${remaining.toFixed(1)} kg`}</strong><small>{targetWeight > 0 ? `${tr ? 'Hedef' : 'Target'}: ${targetWeight} kg` : (tr ? 'Henüz kilo hedefi yok' : 'No weight goal set')}</small></section><section className="nutrition-card nutrition-stat"><span>{tr ? 'Haftalık Ortalama Kalori' : 'Weekly Average Calories'}</span><strong>{Math.round(weeklyAverage).toLocaleString(locale)} kcal</strong><small>{tr ? '7 takvim günü, kayıtsız günler 0 kcal' : '7 calendar days; unlogged days count as 0 kcal'}</small></section></div>
    <section className="nutrition-card"><h2>{tr ? 'Kilo Trendi' : 'Weight Trend'}</h2>{graphWeights.length >= 2 ? <div className="nutrition-weight-chart"><svg viewBox="0 0 400 130" role="img" aria-label={tr ? 'Tartı kayıtlarının çizgi grafiği' : 'Line chart of recorded weights'}><polyline points={points} fill="none" stroke="#7747d3" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />{graphWeights.map((item, index) => { const x = 20 + index * (360 / (graphWeights.length - 1)); const y = 105 - ((Number(item.weight) - minWeight) / (maxWeight - minWeight || 1)) * 75; return <circle key={item.id} cx={x} cy={y} r="4" fill="#7747d3"><title>{item.date}: {item.weight} kg</title></circle>; })}</svg><div className="nutrition-weight-chart-labels"><span>{graphWeights[0]?.date}</span><span>{graphWeights[graphWeights.length - 1]?.date}</span></div></div> : latestWeight ? <div className="nutrition-single-weight"><strong>{Number(latestWeight.weight).toFixed(1)} kg</strong><span>{tr ? 'Kayıt tarihi' : 'Recorded'}: {latestWeight.date}</span></div> : <p className="nutrition-muted">{tr ? 'Henüz kilo kaydı yok.' : 'No weight entries yet.'}</p>}
      {sortedWeights.length > 0 && <div className="nutrition-list">{sortedWeights.slice().reverse().map(item => <div className="nutrition-row" key={item.id}><div className="nutrition-row-main"><strong>{Number(item.weight).toFixed(1)} kg</strong><small>{item.date}</small></div><button type="button" onClick={() => void deleteUserRecord('weightEntries', item.id)}>{tr ? 'Sil' : 'Delete'}</button></div>)}</div>}
    </section>
    <section className="nutrition-card"><h2>{tr ? 'Seçilen gündeki öğünler' : 'Meals on selected date'}</h2>{dayMeals.length ? <div className="nutrition-list">{dayMeals.map(meal => <div className="nutrition-row" key={meal.id}><div className="nutrition-row-main"><strong>{meal.name}</strong><small>{meal.mealType}</small></div><strong>{Number(meal.calories) || 0} kcal</strong></div>)}</div> : <p className="nutrition-muted">{tr ? 'Seçilen tarihte öğün kaydı yok.' : 'No food entries for this date.'}</p>}</section>
    <section className="nutrition-card"><h2>{tr ? 'Kilo kaydı ekle' : 'Add weight entry'}</h2><form className="nutrition-form" onSubmit={event => void addWeight(event)}><label>{tr ? 'Kilo (kg)' : 'Weight (kg)'}<input required type="number" min="1" max="500" step="0.1" value={weight} onChange={event => setWeight(event.target.value)} /></label><label>{tr ? 'Tarih' : 'Date'}<input required type="date" value={weightDate} onChange={event => setWeightDate(event.target.value)} /></label><button>{tr ? 'Kaydet' : 'Save'}</button></form></section>
  </div></AppLayout>;
}
