import { useTranslation } from 'react-i18next';
import './nutrition.css';

const tabs = [
  { key: 'overview', href: '/nutrition', icon: '◉', en: 'Nutrition Overview', tr: 'Beslenme Özeti' },
  { key: 'diary', href: '/nutrition/food-diary', icon: '▤', en: 'Food Diary', tr: 'Yemek Günlüğü' },
  { key: 'foods', href: '/nutrition/my-foods', icon: '♡', en: 'My Foods', tr: 'Besinlerim' },
  { key: 'goals', href: '/nutrition/goals', icon: '◎', en: 'Nutrition Goals', tr: 'Beslenme Hedefleri' },
  { key: 'history', href: '/nutrition/history', icon: '▥', en: 'Nutrition History', tr: 'Beslenme Geçmişi' },
];
export default function NutritionTabs({ active }: { active: string }) {
  const { i18n } = useTranslation(); const tr = i18n.resolvedLanguage?.startsWith('tr');
  return <nav className="nutrition-tabs" aria-label={tr ? 'Beslenme bölümleri' : 'Nutrition sections'}>{tabs.map(tab => <a key={tab.key} href={tab.href} className={active === tab.key ? 'is-active' : ''} aria-current={active === tab.key ? 'page' : undefined}><span>{tab.icon}</span>{tr ? tab.tr : tab.en}</a>)}</nav>;
}
