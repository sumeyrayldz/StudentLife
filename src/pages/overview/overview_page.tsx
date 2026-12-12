import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { changeAppLanguage } from '../../i18n';
import AppLayout from '../../components/AppLayout';
import './overview-dashboard.css';

const summaryCards = ['remainingBudget', 'dailyCalories', 'studyTimeToday', 'weeklyGoals'];
const activityCards = ['todaysStudySessions', 'recentMeals', 'recentExpenses'];

function HeaderIcon({ name }: { name: 'bell' | 'user' | 'chevron' }) {
  const paths = {
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
    chevron: <path d="m6 9 6 6 6-6" />,
  };
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

function EmptyCard({ titleKey, className = '' }: { titleKey: string; className?: string }) {
  const { t } = useTranslation();
  const title = t(titleKey);
  return (
    <section className={`overview-card ${className}`} aria-label={title}>
      <h2>{title}</h2>
    </section>
  );
}

export default function OverviewPage() {
  const [languageOpen, setLanguageOpen] = useState(false);
  const { t, i18n } = useTranslation();
  const currentLanguage = i18n.resolvedLanguage?.startsWith('tr') ? 'tr' : 'en';

  return (
    <AppLayout activePage="overview" mainClassName="overview-main">
      <div className="overview-dashboard">
        <header className="overview-topbar">
          <h1>{t('overview')}</h1>
          <div className="overview-toolbar">
            <div className="overview-language-wrap">
              <button className="overview-language-button" type="button" onClick={() => setLanguageOpen((open) => !open)} aria-expanded={languageOpen} aria-label={currentLanguage === 'en' ? t('english') : t('turkish')}>
                <span aria-hidden="true">{currentLanguage === 'en' ? '🇬🇧' : '🇹🇷'}</span><span>{currentLanguage.toUpperCase()}</span><HeaderIcon name="chevron" />
              </button>
              {languageOpen && (
                <div className="overview-language-menu" role="menu">
                  <button type="button" role="menuitem" aria-current={currentLanguage === 'en'} onClick={() => { changeAppLanguage('en'); setLanguageOpen(false); }}><span aria-hidden="true">🇬🇧</span> {t('english')}</button>
                  <button type="button" role="menuitem" aria-current={currentLanguage === 'tr'} onClick={() => { changeAppLanguage('tr'); setLanguageOpen(false); }}><span aria-hidden="true">🇹🇷</span> {t('turkish')}</button>
                </div>
              )}
            </div>
            <span className="overview-toolbar-divider" />
            <button className="overview-icon-button overview-notification-button" type="button" aria-label={t('notifications')}>
              <HeaderIcon name="bell" /><span className="overview-notification-dot" />
            </button>
            <button className="overview-profile-button" type="button" aria-label={t('profile')}>
              <span className="overview-avatar"><HeaderIcon name="user" /></span><span>{t('profile')}</span><HeaderIcon name="chevron" />
            </button>
          </div>
        </header>

        <div className="overview-content">
          <div className="overview-summary-grid">
            {summaryCards.map((titleKey) => <EmptyCard key={titleKey} titleKey={titleKey} className="overview-summary-card" />)}
          </div>

          <div className="overview-feature-grid">
            <EmptyCard titleKey="upcomingTasks" className="overview-feature-card" />
            <EmptyCard titleKey="weeklyGoalProgress" className="overview-feature-card" />
          </div>

          <div className="overview-activity-grid">
            {activityCards.map((titleKey) => <EmptyCard key={titleKey} titleKey={titleKey} className="overview-activity-card" />)}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
