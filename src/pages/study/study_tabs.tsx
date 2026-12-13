import { useTranslation } from 'react-i18next';
import './study-tabs.css';

export type StudySection = 'overview' | 'schedule' | 'courses' | 'tasks' | 'timer';
const sections: Array<{ id: StudySection; href: string; icon: string; tr: string; en: string }> = [
  { id: 'overview', href: '/study-planner', icon: '◷', tr: 'Çalışma Özeti', en: 'Study Overview' },
  { id: 'schedule', href: '/study-planner/schedule', icon: '▦', tr: 'Haftalık Çizelge', en: 'Weekly Schedule' },
  { id: 'courses', href: '/study-planner/courses', icon: '▤', tr: 'Derslerim', en: 'My Courses' },
  { id: 'tasks', href: '/study-planner/tasks', icon: '☑', tr: 'Görevler ve Sınavlar', en: 'Tasks & Exams' },
  { id: 'timer', href: '/study-planner/timer', icon: '◴', tr: 'Çalışma Zamanlayıcısı', en: 'Study Timer' },
];

export default function StudyTabs({ active }: { active: StudySection }) {
  const { i18n } = useTranslation();
  const isTurkish = i18n.resolvedLanguage?.startsWith('tr');
  return <nav className="study-tabs" aria-label={isTurkish ? 'Çalışma planı bölümleri' : 'Study planner sections'}>
    {sections.map((section) => <a className={active === section.id ? 'is-active' : ''} href={section.href} key={section.id} aria-current={active === section.id ? 'page' : undefined}><span aria-hidden="true">{section.icon}</span><span>{isTurkish ? section.tr : section.en}</span></a>)}
  </nav>;
}
