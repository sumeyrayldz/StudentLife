import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { auth } from '../firebase_auth';
import { changeAppLanguage } from '../i18n';
import { useUserRecords } from '../hooks/useUserRecords';
import { updateUserRecord } from '../services/firestore_service';
import './app-layout.css';

type PageKey = 'overview' | 'budget' | 'nutrition' | 'study' | 'reports' | 'settings';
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

type HeaderIconName = 'bell' | 'user' | 'chevron' | 'signOut';
function HeaderIcon({ name }: { name: HeaderIconName }) {
  const paths = {
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
    chevron: <path d="m6 9 6 6 6-6" />,
    signOut: <><path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" /></>,
  };
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

type PanelNotification = { id: string; text: string; date: string; read: boolean; firestoreId?: string; kind: 'task' | 'exam' | 'budget' | 'study' | 'stored' };
function notificationText(record: Record<string, unknown>) { return typeof record.message === 'string' ? record.message : typeof record.title === 'string' ? record.title : ''; }
function notificationDate(value: unknown) {
  if (typeof value === 'string') return value.slice(0, 10);
  if (value && typeof value === 'object' && 'toDate' in value && typeof value.toDate === 'function') return (value.toDate as () => Date)().toISOString().slice(0, 10);
  return '';
}
function durationMinutes(record: Record<string, unknown>) {
  if (Number(record.durationMinutes) > 0) return Number(record.durationMinutes);
  const start = typeof record.startTime === 'string' ? record.startTime : '';
  const end = typeof record.endTime === 'string' ? record.endTime : '';
  const minutes = (time: string) => { const [hours, mins] = time.split(':').map(Number); return hours * 60 + (mins || 0); };
  return start && end ? Math.max(0, minutes(end) - minutes(start)) : 0;
}

export default function AppLayout({ activePage, pageTitle, children, mainClassName = '' }: { activePage: PageKey; pageTitle: string; children?: ReactNode; mainClassName?: string }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [languageOpen, setLanguageOpen] = useState(false);
  const [headerMenu, setHeaderMenu] = useState<'notifications' | null>(null);
  const readKey = `studentlife-read-notifications:${auth?.currentUser?.uid ?? 'guest'}`;
  const [readGenerated, setReadGenerated] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(readKey) || '[]') as string[]; } catch { return []; } });
  const { t, i18n } = useTranslation();
  const notifications = useUserRecords<Record<string, unknown>>('notifications');
  const tasks = useUserRecords<Record<string, unknown>>('tasks');
  const transactions = useUserRecords<Record<string, unknown>>('budgetTransactions');
  const budgetSettings = useUserRecords<Record<string, unknown>>('budgetSettings');
  const sessions = useUserRecords<Record<string, unknown>>('studySessions');
  const courses = useUserRecords<Record<string, unknown>>('courses');
  const currentLanguage = i18n.resolvedLanguage?.startsWith('tr') ? 'tr' : 'en';
  const tr = currentLanguage === 'tr';
  const locale = tr ? 'tr-TR' : 'en-US';
  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const todayDate = new Date(`${todayKey}T12:00:00`);
  const lastDueDate = new Date(todayDate); lastDueDate.setDate(lastDueDate.getDate() + 7);
  const lastDueKey = `${lastDueDate.getFullYear()}-${String(lastDueDate.getMonth() + 1).padStart(2, '0')}-${String(lastDueDate.getDate()).padStart(2, '0')}`;
  const weekStart = new Date(todayDate); weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
  const weekStartKey = `${weekStart.getFullYear()}-${String(weekStart.getMonth() + 1).padStart(2, '0')}-${String(weekStart.getDate()).padStart(2, '0')}`;
  const settings = budgetSettings.records.find((item) => item.id === 'current');
  const alertSettings = (settings?.alerts ?? {}) as { category?: boolean; threshold?: boolean; newMonth?: boolean };
  const generatedNotifications: PanelNotification[] = [];
  tasks.records.forEach((task) => {
    const due = notificationDate(task.dueDate ?? task.due);
    const category = String(task.category ?? 'homework');
    if (!due || due < todayKey || due > lastDueKey || task.completed === true || !['homework', 'exam'].includes(category)) return;
    const title = String(task.title ?? (tr ? 'Görev' : 'Assignment'));
    const kind = category === 'exam' ? 'exam' : 'task';
    const dayOffset = Math.round((new Date(`${due}T12:00:00`).getTime() - todayDate.getTime()) / 86400000);
    const dueLabel = dayOffset === 0 ? (tr ? 'bugün' : 'today') : dayOffset === 1 ? (tr ? 'yarın' : 'tomorrow') : new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' }).format(new Date(`${due}T12:00:00`));
    generatedNotifications.push({ id: `task-${task.id}`, text: tr ? `${title} ${kind === 'exam' ? 'sınavının' : 'ödevinin'} son tarihi ${dueLabel}.` : `Your ${title} ${kind === 'exam' ? 'exam' : 'assignment'} is due ${dueLabel}.`, date: due, read: readGenerated.includes(`task-${task.id}`), kind });
  });
  const monthlyBudget = Number(settings?.monthlyBudget) || 0;
  const categoryLimits = (settings?.categoryLimits ?? {}) as Record<string, number>;
  const monthKey = todayKey.slice(0, 7);
  if (alertSettings.newMonth && today.getDate() === 1) {
    const id = `budget-new-month-${monthKey}`;
    generatedNotifications.push({ id, text: tr ? 'Yeni ay başladı. Bütçenizi ve harcamalarınızı gözden geçirin.' : 'A new month has started. Review your budget and spending.', date: todayKey, read: readGenerated.includes(id), kind: 'budget' });
  }
  if (alertSettings.category) Object.entries(categoryLimits).forEach(([category, limit]) => {
    if (Number(limit) <= 0) return;
    const spent = transactions.records.filter((item) => item.type === 'expense' && item.category === category && notificationDate(item.date).startsWith(monthKey)).reduce((sum, item) => sum + Math.abs(Number(item.amount) || 0), 0);
    if (spent <= Number(limit)) return;
    const id = `budget-${category}`;
    generatedNotifications.push({ id, text: tr ? `${category.startsWith('custom:') ? category.slice(7) : t(category)} bütçe limitini aştınız.` : `You have exceeded your ${category.startsWith('custom:') ? category.slice(7) : t(category)} budget limit.`, date: todayKey, read: readGenerated.includes(id), kind: 'budget' });
  });
  const monthSpent = transactions.records.filter((item) => item.type === 'expense' && notificationDate(item.date).startsWith(monthKey)).reduce((sum, item) => sum + Math.abs(Number(item.amount) || 0), 0);
  if (alertSettings.threshold && monthlyBudget > 0 && monthSpent >= monthlyBudget * 0.9) {
    const id = 'budget-monthly-threshold';
    generatedNotifications.push({ id, text: tr ? `Aylık bütçenizin %${Math.round(monthSpent / monthlyBudget * 100)}'ına ulaştınız.` : `You have used ${Math.round(monthSpent / monthlyBudget * 100)}% of your monthly budget.`, date: todayKey, read: readGenerated.includes(id), kind: 'budget' });
  }
  const courseWeeklyMinutes = courses.records.reduce((sum, course) => sum + (Number(course.weeklyTarget) || 0) * 60, 0);
  const weeklyGoal = Number(settings?.weeklyStudyGoalMinutes) || courseWeeklyMinutes;
  const studiedThisWeek = sessions.records.filter((session) => { const date = notificationDate(session.date); return date >= weekStartKey && date <= todayKey; }).reduce((sum, session) => sum + durationMinutes(session), 0);
  if (weeklyGoal > 0 && studiedThisWeek < weeklyGoal) {
    const id = 'study-weekly-goal';
    generatedNotifications.push({ id, text: tr ? 'Haftalık çalışma hedefinize henüz ulaşmadınız.' : 'You have not reached your weekly study target yet.', date: todayKey, read: readGenerated.includes(id), kind: 'study' });
  }
  const savedNotifications: PanelNotification[] = notifications.records.map((record) => ({ id: `stored-${record.id}`, firestoreId: record.id, text: notificationText(record) || (tr ? 'Yeni bildiriminiz var.' : 'You have a new notification.'), date: notificationDate(record.date ?? record.createdAt) || todayKey, read: record.read === true, kind: 'stored' }));
  const allNotifications = [...savedNotifications, ...generatedNotifications].sort((a, b) => Number(a.read) - Number(b.read) || a.date.localeCompare(b.date));
  const unreadCount = allNotifications.filter((item) => !item.read).length;
  const notificationLabels = tr ? { date: 'Bildirim tarihi', unread: 'Okunmadı', read: 'Okundu', markRead: 'Okundu olarak işaretle', markUnread: 'Okunmadı olarak işaretle', empty: 'Görüntülenecek bildiriminiz yok.' } : { date: 'Notification date', unread: 'Unread', read: 'Read', markRead: 'Mark as read', markUnread: 'Mark as unread', empty: 'You have no notifications to show.' };
  const toggleRead = async (item: PanelNotification) => {
    if (item.firestoreId) {
      try { await updateUserRecord('notifications', item.firestoreId, { read: !item.read }); } catch { return; }
    } else {
      const next = item.read ? readGenerated.filter((id) => id !== item.id) : [...readGenerated, item.id];
      setReadGenerated(next); localStorage.setItem(readKey, JSON.stringify(next));
    }
  };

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
        <div className="app-sidebar-title">
          <img src="/images/studentlife-logo-white.png" alt="" />
          <span>StudentLife</span>
        </div>
        <nav className="app-navigation" aria-label="Main navigation">
          {pageLinks.map((item) => (
            <a className={`app-nav-item${activePage === item.icon ? ' is-active' : ''}`} href={item.href} key={item.href} onClick={() => setMenuOpen(false)}>
              <NavigationIcon name={item.icon} /><span>{t(item.labelKey)}</span>
            </a>
          ))}
        </nav>
        <div className="app-nav-divider" />
        <a className={`app-nav-item${activePage === 'settings' ? ' is-active' : ''}`} href="/settings" onClick={() => setMenuOpen(false)}>
          <NavigationIcon name="settings" /><span>{t('settings')}</span>
        </a>
      </aside>

      <main className={`app-main ${mainClassName}`.trim()}>
        <header className="app-topbar">
          <h1>{pageTitle}</h1>
          <div className="app-topbar-actions">
            <div className="app-topbar-wrap"><button className="app-language-button" type="button" onClick={() => setLanguageOpen((open) => !open)} aria-expanded={languageOpen}><img className="app-language-flag" src={currentLanguage === 'en' ? '/images/flag-uk.png' : '/images/flag-tr.png'} alt="" /><span>{currentLanguage.toUpperCase()}</span><HeaderIcon name="chevron" /></button>{languageOpen && <div className="app-topbar-popover app-language-menu" role="menu"><button type="button" role="menuitem" onClick={() => { changeAppLanguage('en'); setLanguageOpen(false); }}><img className="app-language-flag" src="/images/flag-uk.png" alt="" />{t('english')}</button><button type="button" role="menuitem" onClick={() => { changeAppLanguage('tr'); setLanguageOpen(false); }}><img className="app-language-flag" src="/images/flag-tr.png" alt="" />{t('turkish')}</button></div>}</div>
            <span className="app-topbar-divider" />
            <div className="app-topbar-wrap"><button className="app-topbar-icon-button" type="button" aria-label={t('notifications')} aria-expanded={headerMenu === 'notifications'} onClick={() => setHeaderMenu(headerMenu === 'notifications' ? null : 'notifications')}><HeaderIcon name="bell" />{unreadCount > 0 && <i />}</button>{headerMenu === 'notifications' && <div className="app-topbar-popover app-notification-popover"><strong>{t('notifications')}</strong><div className="app-notification-list">{allNotifications.length ? allNotifications.map((item) => <article className={`app-notification-row${item.read ? '' : ' is-unread'}`} key={item.id}><div><p>{item.text}</p><small>{notificationLabels.date}: {new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(`${item.date}T12:00:00`))}</small><span className="app-notification-status">{item.read ? notificationLabels.read : notificationLabels.unread}</span></div><button type="button" aria-label={item.read ? notificationLabels.markUnread : notificationLabels.markRead} onClick={() => void toggleRead(item)}>{item.read ? '↶' : '✓'}</button></article>) : <p className="app-notification-empty">{notificationLabels.empty}</p>}</div></div>}</div>
            <button className="app-topbar-icon-button app-signout-button" type="button" aria-label={t('signOut')} title={t('signOut')} onClick={async () => { try { const { logoutFromApp } = await import('../services/auth_service'); await logoutFromApp(); window.location.assign('/login'); } catch { setHeaderMenu(null); } }}><HeaderIcon name="signOut" /></button>
          </div>
        </header>
        {children}
      </main>
    </div>
  );
}
