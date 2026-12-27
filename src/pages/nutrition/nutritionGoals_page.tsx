import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import AppLayout from '../../components/AppLayout';
import { useUserRecords } from '../../hooks/useUserRecords';
import { createUserRecord, saveUserRecord, updateUserRecord } from '../../services/firestore_service';
import NutritionTabs from './nutrition_tabs';
import './nutrition.css';

type Settings = Record<string, unknown> & { id: string; birthDate?: string; gender?: string; heightMeters?: number; activityLevel?: string; goalType?: string; targetWeight?: number; targetDate?: string; recommendedDailyCalories?: number; customDailyCalories?: number | null; useRecommendedCalories?: boolean; dailyCalorieGoal?: number };
type WeightRecord = Record<string, unknown> & { id: string; weight?: number; date?: string };
const activityOptions = [
  { value: 'sedentary', factor: 1.2, en: 'Sedentary', tr: 'Hareketsiz', enDescription: 'Little or no exercise, mostly sitting', trDescription: 'Çok az veya hiç egzersiz yok, çoğunlukla oturarak' },
  { value: 'lightly-active', factor: 1.375, en: 'Lightly Active', tr: 'Az aktif', enDescription: 'Light exercise 1–3 days/week', trDescription: 'Haftada 1–3 gün hafif egzersiz' },
  { value: 'moderately-active', factor: 1.55, en: 'Moderately Active', tr: 'Orta derecede aktif', enDescription: 'Moderate exercise 3–5 days/week', trDescription: 'Haftada 3–5 gün orta düzey egzersiz' },
  { value: 'very-active', factor: 1.725, en: 'Very Active', tr: 'Çok aktif', enDescription: 'Hard exercise 6–7 days/week', trDescription: 'Haftada 6–7 gün yoğun egzersiz' },
  { value: 'extra-active', factor: 1.9, en: 'Extra Active', tr: 'İleri derecede aktif', enDescription: 'Very intense exercise or physically demanding job', trDescription: 'Çok yoğun egzersiz veya fiziksel güç gerektiren iş' },
];
function calculateAge(birthDate?: string) {
  if (!birthDate) return null;
  const birth = new Date(`${birthDate}T00:00:00`); if (Number.isNaN(birth.getTime())) return null;
  const now = new Date(); let age = now.getFullYear() - birth.getFullYear();
  if (now.getMonth() < birth.getMonth() || (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate())) age--;
  return age >= 0 ? age : null;
}
const localDayKey = () => { const date = new Date(); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; };
export default function NutritionGoalsPage() {
  const { i18n } = useTranslation(); const tr = i18n.resolvedLanguage?.startsWith('tr') ?? false;
  const records = useUserRecords<Settings>('budgetSettings'); const weights = useUserRecords<WeightRecord>('weightEntries');
  const profile = records.records.find(item => item.id === 'current');
  const latestWeight = useMemo(() => weights.records.slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))[0], [weights.records]);
  const [activity, setActivity] = useState(''); const [goalType, setGoalType] = useState(''); const [targetWeight, setTargetWeight] = useState(''); const [targetDate, setTargetDate] = useState('');
  const [estimateEligible, setEstimateEligible] = useState(false);
  const [editingWeight, setEditingWeight] = useState(false); const [weightDraft, setWeightDraft] = useState(''); const [weightSaving, setWeightSaving] = useState(false); const [weightNotice, setWeightNotice] = useState('');
  const [customCalories, setCustomCalories] = useState(''); const [useRecommended, setUseRecommended] = useState(true);
  const [saving, setSaving] = useState(false); const [notice, setNotice] = useState('');
  useEffect(() => {
    setActivity(profile?.activityLevel ?? ''); setGoalType(profile?.goalType ?? ''); setTargetWeight(profile?.targetWeight == null ? '' : String(profile.targetWeight)); setTargetDate(profile?.targetDate ?? '');
    setCustomCalories(profile?.customDailyCalories == null ? '' : String(profile.customDailyCalories)); setUseRecommended(profile?.useRecommendedCalories ?? true);
  }, [profile?.activityLevel, profile?.goalType, profile?.targetWeight, profile?.targetDate, profile?.customDailyCalories, profile?.useRecommendedCalories]);
  useEffect(() => { if (!editingWeight) setWeightDraft(latestWeight?.weight == null ? '' : String(latestWeight.weight)); }, [latestWeight?.id, latestWeight?.weight, editingWeight]);
  const age = calculateAge(profile?.birthDate);
  const currentWeight = Number(latestWeight?.weight);
  const heightCm = Number(profile?.heightMeters) * 100;
  const heightMeters = Number(profile?.heightMeters);
  const currentBmi = currentWeight > 0 && heightMeters > 0 ? currentWeight / (heightMeters * heightMeters) : null;
  const targetBmi = goalType === 'maintain' ? currentBmi : Number(targetWeight) > 0 && heightMeters > 0 ? Number(targetWeight) / (heightMeters * heightMeters) : null;
  const bmiCategory = (bmi: number | null) => bmi === null ? null : bmi < 18.5 ? 'underweight' : bmi < 25 ? 'normal' : bmi < 30 ? 'overweight' : 'obesity';
  const currentBmiCategory = age !== null && age >= 18 ? bmiCategory(currentBmi) : null;
  const targetBmiCategory = age !== null && age >= 18 ? bmiCategory(targetBmi) : null;
  const weightChangeDirection = goalType === 'maintain' ? 'maintain' : targetWeight && currentWeight > 0 ? Number(targetWeight) < currentWeight ? 'loss' : Number(targetWeight) > currentWeight ? 'gain' : '' : '';
  const activityFactor = activityOptions.find(option => option.value === activity)?.factor;
  const bmr = age !== null && age >= 18 && (profile?.gender === 'female' || profile?.gender === 'male') && currentWeight > 0 && heightCm > 0
    ? 10 * currentWeight + 6.25 * heightCm - 5 * age + (profile.gender === 'male' ? 5 : -161) : null;
  const tdee = bmr !== null && activityFactor ? bmr * activityFactor : null;
  const targetDelta = goalType === 'lose' ? Number(targetWeight) - currentWeight : goalType === 'gain' ? Number(targetWeight) - currentWeight : 0;
  const daysToTarget = targetDate ? Math.ceil((Date.parse(`${targetDate}T00:00:00Z`) - Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`)) / 86400000) : 0;
  const dailyAdjustment = daysToTarget > 0 && Number.isFinite(targetDelta) ? (targetDelta * 7700) / daysToTarget : 0;
  const calculatedRecommendation = tdee === null ? null : goalType === 'maintain' ? tdee : tdee + dailyAdjustment;
  const roundedRecommendation = calculatedRecommendation === null ? null : Math.round(calculatedRecommendation);
  const belowMinimumCalories = roundedRecommendation !== null && ((profile?.gender === 'female' && roundedRecommendation < 1200) || (profile?.gender === 'male' && roundedRecommendation < 1500));
  const femaleLowCalorieWarning = profile?.gender === 'female' && roundedRecommendation !== null && roundedRecommendation >= 1200 && roundedRecommendation < 1500;
  const weeklyGoalChange = daysToTarget > 0 && currentWeight > 0 ? Math.abs(targetDelta) / daysToTarget * 7 : 0;
  const directionMatches = goalType === 'maintain' || (goalType === 'lose' && targetDelta < 0) || (goalType === 'gain' && targetDelta > 0);
  const estimateBlocked = !estimateEligible || age === null || age < 18 || (profile?.gender !== 'female' && profile?.gender !== 'male') || !Number.isFinite(currentWeight) || currentWeight <= 0 || !heightCm || !activityFactor || !['lose', 'maintain', 'gain'].includes(goalType) ||
    (goalType !== 'maintain' && (!targetWeight || !targetDate || daysToTarget <= 0 || !directionMatches)) ||
    (goalType !== 'maintain' && targetBmiCategory === 'underweight') ||
    (goalType === 'lose' && currentBmiCategory === 'underweight') ||
    (goalType === 'gain' && (targetBmiCategory === 'overweight' || targetBmiCategory === 'obesity')) ||
    belowMinimumCalories ||
    (goalType !== 'maintain' && (weeklyGoalChange > 0.9 || Math.abs(dailyAdjustment) > 1000 || (calculatedRecommendation !== null && calculatedRecommendation < 0)));
  const recommendation = estimateBlocked || calculatedRecommendation === null ? null : Math.round(calculatedRecommendation);
  const appliedCalories = useRecommended && recommendation !== null ? recommendation : Number(customCalories) || Number(profile?.dailyCalorieGoal) || 0;
  const estimatedWeeklyChange = tdee !== null && appliedCalories > 0 ? ((appliedCalories - tdee) * 7) / 7700 : null;
  const warning = age !== null && age < 18
    ? (tr ? 'Bu tahmin 18 yaş altı kullanıcılar için uygun değildir.' : 'This estimate is not intended for users under 18.')
    : goalType !== 'maintain' && targetBmiCategory === 'underweight'
      ? (tr ? 'Bu hedef kilo, genel olarak önerilen sağlıklı VKİ aralığının altındadır. Lütfen farklı bir hedef seçin veya bir sağlık uzmanına danışın.' : 'Your target weight is below the generally recommended healthy range. Please choose a different target or seek professional guidance.')
      : goalType === 'lose' && currentBmiCategory === 'underweight'
        ? (tr ? 'Mevcut VKİ değeriniz düşük aralıkta. Kilo verme hedefi için otomatik kalori önerisi oluşturulmuyor; bir sağlık uzmanına danışın.' : 'Your current BMI is in the underweight range. No automatic calorie recommendation is provided for weight loss; seek professional guidance.')
        : goalType === 'gain' && (targetBmiCategory === 'overweight' || targetBmiCategory === 'obesity')
          ? (tr ? 'Bu kilo alma hedefi yüksek BMI/VKİ aralığına ulaşıyor. Lütfen farklı bir hedef seçin veya sağlık uzmanına danışın.' : 'This weight gain goal reaches a higher BMI range. Please choose a different target or seek professional guidance.')
          : belowMinimumCalories
            ? (tr ? (profile?.gender === 'female' ? 'Hesaplanan hedef günlük 1.200 kcal altındadır. Hedef reddedildi ve otomatik kalori önerisi oluşturulmadı.' : 'Hesaplanan hedef günlük 1.500 kcal altındadır. Hedef reddedildi ve otomatik kalori önerisi oluşturulmadı.') : (profile?.gender === 'female' ? 'The calculated target is below 1,200 kcal per day. The goal is rejected and no automatic calorie recommendation is provided.' : 'The calculated target is below 1,500 kcal per day. The goal is rejected and no automatic calorie recommendation is provided.'))
    : !directionMatches
      ? (tr ? 'Hedef kilo, seçilen hedef türüyle uyuşmuyor.' : 'Target weight does not match the selected goal.')
      : goalType !== 'maintain' && weeklyGoalChange > 0.9
        ? (tr ? 'Bu hedef haftada yaklaşık 0,9 kg üzerinde değişim gerektiriyor. Daha uzun bir hedef tarihi seçin; kalori önerisi gösterilmiyor.' : 'This goal requires a change above about 0.9 kg per week. Choose a later target date; no calorie recommendation is shown.')
        : goalType !== 'maintain' && Math.abs(dailyAdjustment) > 1000
          ? (tr ? 'Bu hedef çok yüksek bir günlük enerji farkı gerektiriyor. Kalori önerisi gösterilmiyor.' : 'This goal requires a very large daily energy adjustment. No calorie recommendation is shown.')
          : recommendation === null
            ? !estimateEligible ? (tr ? 'Genel tahmini görmek için hamile veya emziriyor olmadığınızı ve hesaplamayı etkileyen bir sağlık durumunuz bulunmadığını onaylayın.' : 'To view a general estimate, confirm that you are not pregnant or breastfeeding and do not have a health condition that affects this calculation.') : (tr ? 'Öneri için yetişkin yaş, cinsiyet, boy, son kilo kaydı ve aktivite seviyesini tamamlayın.' : 'Add adult age, gender, height, a recent weight record, and activity level to see an estimate.')
            : goalType === 'lose' && (targetBmiCategory === 'obesity' || targetBmiCategory === 'overweight')
              ? (tr ? 'Hedef VKİ yüksek aralıkta. VKİ genel bir tarama ölçütüdür ve tek başına sağlık değerlendirmesi değildir.' : 'The target BMI is in a higher range. BMI is a general screening measure and is not a health assessment by itself.')
              : femaleLowCalorieWarning
                ? (tr ? 'Hesaplanan hedef günlük 1.200–1.499 kcal aralığında. Diğer kontroller uygunsa hedef uyarıyla kabul edilir.' : 'The calculated target is between 1,200 and 1,499 kcal per day. It is accepted with a warning if the other checks pass.')
              : '';
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!goalType) { setNotice(tr ? 'Lütfen bir kilo hedefi seçin.' : 'Choose a weight goal first.'); return; }
    setSaving(true); setNotice('');
    try {
      const nextRecommended = recommendation;
      const nextApplied = useRecommended && nextRecommended !== null ? nextRecommended : (Number(customCalories) || Number(profile?.dailyCalorieGoal) || 0);
      await saveUserRecord('budgetSettings', 'current', {
        activityLevel: activity, goalType, targetWeight: goalType === 'maintain' || !targetWeight ? null : Number(targetWeight),
        targetDate: goalType === 'maintain' ? null : targetDate || null,
        recommendedDailyCalories: nextRecommended, customDailyCalories: customCalories ? Number(customCalories) : null, useRecommendedCalories: useRecommended,
        dailyCalorieGoal: nextApplied,
      });
      localStorage.setItem('nutritionDailyTarget', String(nextApplied)); setNotice(tr ? 'Beslenme hedefleri kaydedildi.' : 'Nutrition goals saved.');
    } catch { setNotice(tr ? 'Kaydedilemedi. Lütfen tekrar deneyin.' : 'Could not save. Please try again.'); }
    finally { setSaving(false); }
  };
  const saveWeight = async () => {
    const value = Number(weightDraft); if (!Number.isFinite(value) || value <= 0) return;
    setWeightSaving(true); setWeightNotice('');
    try {
      if (latestWeight) await updateUserRecord('weightEntries', latestWeight.id, { weight: value, date: localDayKey() });
      else await createUserRecord('weightEntries', { weight: value, date: localDayKey() });
      setEditingWeight(false); setWeightNotice(tr ? 'Kilo güncellendi.' : 'Weight updated.');
    } catch { setWeightNotice(tr ? 'Kilo kaydedilemedi.' : 'Could not save weight.'); }
    finally { setWeightSaving(false); }
  };
  const labels = tr ? {
    personal: 'Kişisel Bilgiler', weightGoal: 'Kilo Hedefi', caloriePlan: 'Kalori Planı', dailyTarget: 'Günlük Kalori Hedefi',
    age: 'Yaş', gender: 'Cinsiyet', height: 'Boy (metre)', activity: 'Aktivite Seviyesi', current: 'Mevcut Kilo (kg)',
    question: 'Hedefiniz nedir?', lose: 'Kilo Vermek', maintain: 'Korumak', gain: 'Kilo Almak', targetWeight: 'Hedef Kilo (kg)', targetDate: 'Hedef Tarih',
    currentBmiLabel: 'Mevcut VKİ', targetBmiLabel: 'Hedef VKİ', bmiUnder: 'Düşük kilo', bmiNormal: 'Normal', bmiOver: 'Fazla kilolu', bmiObesity: 'Obezite',
    updateWeight: 'Kilo Güncelle', lastUpdated: 'Son güncelleme', saveWeight: 'Kaydet', cancel: 'İptal', direction: 'Kilo değişim yönü', loss: 'Kilo verme', gainDirection: 'Kilo alma', maintainDirection: 'Koruma',
    planIntro: 'Mifflin-St Jeor BMR, aktivite katsayısı ve yaklaşık 7.700 kcal/kg varsayımına göre tahmini değerlerdir.', bmr: 'Bazal Metabolizma Hızı', maintenance: 'Kilo Koruma Kalorisi', recommended: 'Önerilen Günlük Alım', unavailable: 'Tahmini Kilo Değişimi', required: 'Bu alan zorunludur',
    recommendedTarget: 'Önerilen hedef', myTarget: 'Günlük kalori hedefim', helper: 'Önerilen hedefi kullanın veya özel bir değer girin.', useRecommended: 'Önerilen hedefi kullan', custom: 'Özel hedef', save: 'Kaydet', selectActivity: 'Aktivite seviyesi seçin', overviewTarget: 'Overview sayfasında kullanılacak hedef', customHelper: 'Önerilen hedefi kullan seçeneğini kapatırsanız kendi hedefinizi belirleyebilirsiniz.',
    extendDate: 'Hedef Tarihini İleri Al', adjustWeight: 'Hedef Kiloyu Düzenle', lowIntakeTitle: 'Düşük Kalori Alımı', lowIntakeDescription: 'Önerilen günlük kalori alımınız görece düşük. Enerji ve besin ihtiyaçları kişiden kişiye değişir. Bu hedefi uygulamadan önce bir sağlık uzmanına danışmayı değerlendirin.', lowCaloriesTitle: 'Günlük Kalori Hedefi Çok Düşük', lowCaloriesText: 'Seçilen kilo hedefi günlük {limit} kcal altında alım gerektiriyor. Bu hedef yeterli enerji ve besin sağlamayabilir. Lütfen daha ileri bir hedef tarihi seçin veya hedef kilonuzu düzenleyin.',
  } : {
    personal: 'Personal Information', weightGoal: 'Weight Goal', caloriePlan: 'Calorie Plan', dailyTarget: 'Daily Calorie Target',
    age: 'Age', gender: 'Gender', height: 'Height (meters)', activity: 'Activity Level', current: 'Current Weight (kg)',
    question: 'What is your goal?', lose: 'Lose Weight', maintain: 'Maintain', gain: 'Gain Weight', targetWeight: 'Target Weight (kg)', targetDate: 'Target Date',
    currentBmiLabel: 'Current BMI', targetBmiLabel: 'Target BMI', bmiUnder: 'Underweight', bmiNormal: 'Normal', bmiOver: 'Overweight', bmiObesity: 'Obesity',
    updateWeight: 'Update Weight', lastUpdated: 'Last updated', saveWeight: 'Save', cancel: 'Cancel', direction: 'Weight change direction', loss: 'Loss', gainDirection: 'Gain', maintainDirection: 'Maintain',
    planIntro: 'Estimates use Mifflin-St Jeor BMR, an activity multiplier, and an approximate 7,700 kcal/kg assumption.', bmr: 'Basal Metabolic Rate', maintenance: 'Maintenance Calories', recommended: 'Recommended Daily Intake', unavailable: 'Estimated Weight Change', required: 'This field is required',
    recommendedTarget: 'Recommended target', myTarget: 'My daily calorie target', helper: 'Use the recommended target or enter a custom value.', useRecommended: 'Use recommended target', custom: 'Custom target', save: 'Save', selectActivity: 'Select activity level', overviewTarget: 'Target used on the Overview page', customHelper: 'Turn off Use recommended target to set your own target.',
    extendDate: 'Extend Target Date', adjustWeight: 'Adjust Target Weight', lowIntakeTitle: 'Low Calorie Intake', lowIntakeDescription: 'Your recommended daily calorie intake is relatively low. Individual energy and nutrient needs vary. Consider consulting a healthcare professional before following this target.', lowCaloriesTitle: 'Daily Calorie Target Too Low', lowCaloriesText: 'The selected weight goal requires a daily calorie intake below {limit} kcal. This target may not provide sufficient energy and nutrients. Please choose a later target date or adjust your target weight.',
  };
  const genderLabel = profile?.gender === 'female' ? (tr ? 'Kadın' : 'Female') : profile?.gender === 'male' ? (tr ? 'Erkek' : 'Male') : '—';
  const bmiCategoryLabel = (category: string | null) => category === 'underweight' ? labels.bmiUnder : category === 'normal' ? labels.bmiNormal : category === 'overweight' ? labels.bmiOver : category === 'obesity' ? labels.bmiObesity : '—';
  const optionText = (option: typeof activityOptions[number]) => `${tr ? option.tr : option.en} — ${tr ? option.trDescription : option.enDescription}`;
  return <AppLayout activePage="nutrition" pageTitle={tr ? 'Beslenme' : 'Nutrition'}><div className="nutrition-page"><header className="nutrition-header"><p>{tr ? 'Beslenme hedeflerini ve kişisel bilgilerini yönet' : 'Manage your personal information and nutrition goals'}</p></header><NutritionTabs active="goals" />
    {(records.error || weights.error) && <p className="data-page-error" role="alert">{tr ? 'Bilgiler yüklenemedi.' : 'Could not load your information.'}</p>}
    <form className="nutrition-goals-layout" onSubmit={event => void save(event)}>
      <section className="nutrition-card nutrition-goal-card"><h2>{labels.personal}</h2><div className="nutrition-goals-grid">
        <label>{labels.age}<input readOnly value={age ?? '—'} /></label><label>{labels.gender}<input readOnly value={genderLabel} /></label>
        <label>{labels.height}<input readOnly value={profile?.heightMeters == null ? '—' : Number(profile.heightMeters).toFixed(2)} /></label>
        <label>{labels.activity}<select required value={activity} onChange={event => setActivity(event.target.value)}><option value="" disabled>{labels.selectActivity}</option>{activityOptions.map(option => <option key={option.value} value={option.value}>{optionText(option)}</option>)}</select></label>
      </div><label className="nutrition-health-confirm"><input required aria-required="true" type="checkbox" checked={estimateEligible} onChange={event => setEstimateEligible(event.target.checked)} /><span><span className="nutrition-required-label">* {labels.required}</span><br />{tr ? 'Hamile veya emziriyor değilim ve bu genel tahmini etkileyen bir sağlık durumum yok.' : 'I am not pregnant or breastfeeding and do not have a health condition that affects this general estimate.'}</span></label></section>
      <section className="nutrition-card nutrition-goal-card"><h2>{labels.weightGoal}</h2><p className="nutrition-goal-question">{labels.question}</p><div className="nutrition-goal-types">{(['lose', 'maintain', 'gain'] as const).map(type => <button type="button" key={type} className={goalType === type ? 'is-selected' : ''} onClick={() => setGoalType(type)}><span aria-hidden="true">{type === 'lose' ? '↘' : type === 'maintain' ? '⚖' : '↗'}</span>{labels[type]}</button>)}</div>
        <div className="nutrition-goals-grid"><div className="nutrition-current-weight"><label>{labels.current}<span className="nutrition-current-weight-control">{editingWeight ? <input autoFocus type="number" min="1" max="500" step="0.1" value={weightDraft} onChange={event => setWeightDraft(event.target.value)} /> : <input readOnly value={latestWeight?.weight == null ? '—' : Number(latestWeight.weight).toFixed(1)} />}{editingWeight ? <span className="nutrition-weight-edit-actions"><button type="button" disabled={weightSaving || !Number(weightDraft)} onClick={() => void saveWeight()}>{weightSaving ? '…' : labels.saveWeight}</button><button type="button" disabled={weightSaving} onClick={() => { setEditingWeight(false); setWeightNotice(''); }}>{labels.cancel}</button></span> : <button type="button" onClick={() => { setWeightDraft(latestWeight?.weight == null ? '' : String(latestWeight.weight)); setEditingWeight(true); setWeightNotice(''); }}>{labels.updateWeight}</button>}</span></label><small>{labels.lastUpdated}: {latestWeight?.date ? new Intl.DateTimeFormat(tr ? 'tr-TR' : 'en-US', { dateStyle: 'medium' }).format(new Date(`${latestWeight.date}T12:00:00`)) : '—'}</small>{weightNotice && <small role="status">{weightNotice}</small>}</div>{goalType !== 'maintain' && <label>{labels.targetWeight}<input id="nutrition-target-weight" required type="number" min="1" max="500" step="0.1" value={targetWeight} onChange={event => setTargetWeight(event.target.value)} /></label>}</div>
        <div className="nutrition-bmi-summary"><div><span>{labels.currentBmiLabel}</span><strong>{age !== null && age >= 18 && currentBmi !== null ? currentBmi.toFixed(1) : '—'}</strong><em className={`nutrition-bmi-tag bmi-${currentBmiCategory || 'none'}`}>{bmiCategoryLabel(currentBmiCategory)}</em></div><div><span>{labels.targetBmiLabel}</span><strong>{age !== null && age >= 18 && targetBmi !== null ? targetBmi.toFixed(1) : '—'}</strong><em className={`nutrition-bmi-tag bmi-${targetBmiCategory || 'none'}`}>{bmiCategoryLabel(targetBmiCategory)}</em></div><div><span>{labels.direction}</span><strong>{weightChangeDirection === 'loss' ? labels.loss : weightChangeDirection === 'gain' ? labels.gainDirection : weightChangeDirection === 'maintain' ? labels.maintainDirection : '—'}</strong></div></div>
        {goalType !== 'maintain' && <label className="nutrition-goal-date">{labels.targetDate}<input id="nutrition-target-date" required type="date" min={new Date().toISOString().slice(0, 10)} value={targetDate} onChange={event => setTargetDate(event.target.value)} /></label>}
      </section>
      <section className="nutrition-card nutrition-goal-card"><h2>{labels.caloriePlan}</h2><div className="nutrition-plan-stats"><div><span>{labels.bmr}</span><strong>{bmr === null ? '—' : Math.round(bmr).toLocaleString(tr ? 'tr-TR' : 'en-US')}</strong><small>kcal / day</small></div><div><span>{labels.maintenance}</span><strong>{tdee === null ? '—' : Math.round(tdee).toLocaleString(tr ? 'tr-TR' : 'en-US')}</strong><small>kcal / day</small></div></div><div className="nutrition-recommended"><h3>{labels.recommended}</h3><strong>{recommendation === null ? '—' : `${recommendation.toLocaleString(tr ? 'tr-TR' : 'en-US')} kcal`}</strong><p>{labels.planIntro}</p></div><div className="nutrition-estimated-change"><span>{labels.unavailable}</span><strong>{estimatedWeeklyChange === null ? '—' : `${estimatedWeeklyChange > 0 ? '+' : ''}${estimatedWeeklyChange.toFixed(2)} kg / ${tr ? 'hafta' : 'week'}`}</strong></div>{belowMinimumCalories ? <div className="nutrition-calorie-alert is-rejected" role="alert"><h3><span aria-hidden="true">ⓘ</span>{labels.lowCaloriesTitle}</h3><p>{labels.lowCaloriesText.replace('{limit}', profile?.gender === 'female' ? '1,200' : '1,500')}</p>{goalType !== 'maintain' && <div><button type="button" onClick={() => document.getElementById('nutrition-target-date')?.focus()}>{labels.extendDate}</button><button type="button" onClick={() => document.getElementById('nutrition-target-weight')?.focus()}>{labels.adjustWeight}</button></div>}</div> : femaleLowCalorieWarning ? <div className="nutrition-calorie-alert is-caution" role="status"><h3><span aria-hidden="true">⚠</span>{labels.lowIntakeTitle}</h3><p>{labels.lowIntakeDescription}</p></div> : warning && <p className={`nutrition-estimate-warning ${targetBmiCategory === 'underweight' || (goalType === 'lose' && currentBmiCategory === 'underweight') || (goalType === 'gain' && (targetBmiCategory === 'overweight' || targetBmiCategory === 'obesity')) ? 'is-critical' : ''}`} role="status">{warning}</p>}<p className="nutrition-muted">{tr ? 'Hamilelik, emzirme veya sağlık durumlarında bu genel tahminler uygun olmayabilir; sağlık uzmanına danışın.' : 'These general estimates may not be appropriate during pregnancy, breastfeeding, or some health conditions. Consult a healthcare professional.'}</p></section>
      <section className="nutrition-card nutrition-goal-card"><h2>{labels.dailyTarget}</h2><div className="nutrition-recommended"><span>{labels.recommendedTarget}</span><strong>{recommendation === null ? '—' : `${recommendation.toLocaleString(tr ? 'tr-TR' : 'en-US')} kcal`}</strong></div>
        <label className="nutrition-recommended-toggle"><input type="checkbox" checked={useRecommended} onChange={event => setUseRecommended(event.target.checked)} />{labels.useRecommended}</label>
        <label className="nutrition-custom-calories">{labels.myTarget}<input disabled={useRecommended} type="number" min="1" step="1" placeholder={recommendation ? String(recommendation) : '—'} value={customCalories} onChange={event => setCustomCalories(event.target.value)} /></label>
        <div className="nutrition-daily-target-summary"><p>{labels.customHelper}</p><strong>{labels.overviewTarget}: {appliedCalories > 0 ? `${appliedCalories.toLocaleString(tr ? 'tr-TR' : 'en-US')} kcal` : '—'}</strong></div>
      </section>
      <div className="nutrition-goals-submit"><button className="nutrition-action" disabled={saving || records.loading || weights.loading}>{saving ? (tr ? 'Kaydediliyor…' : 'Saving…') : labels.save}</button>{notice && <p role="status">{notice}</p>}</div>
    </form>
  </div></AppLayout>;
}
