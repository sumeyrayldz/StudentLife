import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { auth } from '../firebase_auth';
import { changeAppLanguage } from '../i18n';
import { useUserRecords } from '../hooks/useUserRecords';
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

type HeaderIconName = 'bell' | 'user' | 'chevron';
function HeaderIcon({ name }: { name: HeaderIconName }) {
  const paths = {
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
    chevron: <path d="m6 9 6 6 6-6" />,
  };
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

function notificationText(record: Record<string, unknown>) { return typeof record.message === 'string' ? record.message : typeof record.title === 'string' ? record.title : ''; }

export default function AppLayout({ activePage, pageTitle, children, mainClassName = '' }: { activePage: PageKey; pageTitle: string; children?: ReactNode; mainClassName?: string }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [languageOpen, setLanguageOpen] = useState(false);
  const [headerMenu, setHeaderMenu] = useState<'notifications' | 'profile' | null>(null);
  const { t, i18n } = useTranslation();
  const notifications = useUserRecords<Record<string, unknown>>('notifications');
  const currentLanguage = i18n.resolvedLanguage?.startsWith('tr') ? 'tr' : 'en';
  const userName = auth?.currentUser?.displayName || auth?.currentUser?.email || '';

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

      <main className={`app-main ${mainClassName}`.trim()}>
        <header className="app-topbar">
          <h1>{pageTitle}</h1>
          <div className="app-topbar-actions">
            <div className="app-topbar-wrap"><button className="app-language-button" type="button" onClick={() => setLanguageOpen((open) => !open)} aria-expanded={languageOpen}><span>{currentLanguage === 'en' ? '🇬🇧' : '🇹🇷'}</span><span>{currentLanguage.toUpperCase()}</span><HeaderIcon name="chevron" /></button>{languageOpen && <div className="app-topbar-popover app-language-menu" role="menu"><button type="button" role="menuitem" onClick={() => { changeAppLanguage('en'); setLanguageOpen(false); }}>🇬🇧 {t('english')}</button><button type="button" role="menuitem" onClick={() => { changeAppLanguage('tr'); setLanguageOpen(false); }}>🇹🇷 {t('turkish')}</button></div>}</div>
            <span className="app-topbar-divider" />
            <div className="app-topbar-wrap"><button className="app-topbar-icon-button" type="button" aria-label={t('notifications')} aria-expanded={headerMenu === 'notifications'} onClick={() => setHeaderMenu(headerMenu === 'notifications' ? null : 'notifications')}><HeaderIcon name="bell" />{notifications.records.some((item) => item.read !== true) && <i />}</button>{headerMenu === 'notifications' && <div className="app-topbar-popover"><strong>{t('notifications')}</strong>{notifications.records.length ? notifications.records.slice(0, 5).map((item) => <p key={item.id}>{notificationText(item)}</p>) : <p>{t('noNotifications')}</p>}</div>}</div>
            <div className="app-topbar-wrap"><button className="app-profile-button" type="button" aria-label={t('profile')} aria-expanded={headerMenu === 'profile'} onClick={() => setHeaderMenu(headerMenu === 'profile' ? null : 'profile')}><span className="app-avatar"><HeaderIcon name="user" /></span><span className="app-profile-name">{userName}</span><HeaderIcon name="chevron" /></button>{headerMenu === 'profile' && <div className="app-topbar-popover"><strong>{userName}</strong><button type="button" onClick={async () => { try { const { logoutFromApp } = await import('../services/auth_service'); await logoutFromApp(); window.location.assign('/login'); } catch { setHeaderMenu(null); } }}>{t('signOut')}</button></div>}</div>
          </div>
        </header>
        {children}
      </main>
    </div>
  );
}
