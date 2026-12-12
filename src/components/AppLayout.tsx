import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import './app-layout.css';

type PageKey = 'overview' | 'budget' | 'nutrition' | 'study' | 'reports';
type IconName = PageKey | 'settings';

const pageLinks: Array<{ labelKey: string; href: string; icon: PageKey }> = [
  { labelKey: 'overview', href: '/overview', icon: 'overview' },
  { labelKey: 'budget', href: '/budget', icon: 'budget' },
  { labelKey: 'nutrition', href: '/nutrition', icon: 'nutrition' },
  { labelKey: 'studyPlanner', href: '/study-planner', icon: 'study' },
  { labelKey: 'reports', href: '/reports', icon: 'reports' },
];

function NavigationIcon({ name }: { name: IconName }) {
  const drawings = {
    overview: <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-6v-7h-4v7H4a1 1 0 0 1-1-1z" />,
    budget: <><rect x="3" y="6" width="18" height="14" rx="2" /><path d="M7 6V4h10v2M3 11h18M15 14h3" /></>,
    nutrition: <><path d="M12 21s-8-4.6-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6.4-8 11-8 11Z" /><path d="M12 7c0-2 1.2-3.5 3.5-4" /></>,
    study: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18M8 14h2M14 14h2M8 18h2" /></>,
    reports: <path d="M4 20h16M6 17v-6h3v6M11 17V5h3v12M16 17V9h3v8" />,
    settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 13.5a7.7 7.7 0 0 0 0-3l2-1.5-2-3.4-2.4.7a7.5 7.5 0 0 0-2.6-1.5L14 2h-4l-.5 2.8a7.5 7.5 0 0 0-2.6 1.5l-2.4-.7-2 3.4 2 1.5a7.7 7.7 0 0 0 0 3l-2 1.5 2 3.4 2.4-.7a7.5 7.5 0 0 0 2.6 1.5L10 22h4l.5-2.8a7.5 7.5 0 0 0 2.6-1.5l2.4.7 2-3.4z" /></>,
  };

  return <svg aria-hidden="true" className="app-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{drawings[name]}</svg>;
}

export default function AppLayout({ activePage, children, mainClassName = '' }: { activePage: PageKey; children?: ReactNode; mainClassName?: string }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { t } = useTranslation();

  return (
    <div className="app-layout">
      <header className="app-mobile-header">
        <a className="app-brand" href="/overview">
          <img src="/images/studentlife-logo-white.png" alt="" />
          <span>StudentLife</span>
        </a>
        <button className="app-menu-toggle" type="button" onClick={() => setMenuOpen((open) => !open)} aria-expanded={menuOpen} aria-label={menuOpen ? t('closeNavigation') : t('openNavigation')}>
          <span /><span /><span />
        </button>
      </header>

      <aside className={`app-sidebar${menuOpen ? ' is-open' : ''}`}>
        <a className="app-brand app-desktop-brand" href="/overview">
          <img src="/images/studentlife-logo-white.png" alt="" />
          <span>StudentLife</span>
        </a>
        <nav className="app-navigation" aria-label="Main navigation">
          {pageLinks.map((item) => (
            <a className={`app-nav-item${activePage === item.icon ? ' is-active' : ''}`} href={item.href} key={item.href} onClick={() => setMenuOpen(false)}>
              <NavigationIcon name={item.icon} /><span>{t(item.labelKey)}</span>
            </a>
          ))}
        </nav>
        <div className="app-nav-divider" />
        <button className="app-nav-item app-placeholder-item" type="button">
          <NavigationIcon name="settings" /><span>{t('settings')}</span>
        </button>
      </aside>

      <main className={`app-main ${mainClassName}`.trim()}>{children}</main>
    </div>
  );
}
