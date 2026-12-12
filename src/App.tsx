import { useEffect, useState, type ReactNode } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { useTranslation } from 'react-i18next';
import { auth } from './firebase_auth';
import RegisterPage from './pages/auth/register_page';
import LoginPage from './pages/auth/login_page';
import OverviewPage from './pages/overview/overview_page';
import BudgetPage from './pages/budget/budget_page';
import NutritionPage from './pages/nutrition/nutrition_page';
import StudyPlannerPage from './pages/study/studyPlanner_page';
import ReportsPage from './pages/reports/reports_page';

function ProtectedApp({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(auth?.currentUser ?? null);
  const [checked, setChecked] = useState(!auth);
  const { t } = useTranslation();

  useEffect(() => {
    if (!auth) {
      window.location.replace('/login');
      return;
    }
    return onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setChecked(true);
      if (!nextUser) window.location.replace('/login');
    });
  }, []);

  if (!checked || !user) return <main className="app-auth-loading" role="status">{t('authSubmitting')}</main>;
  return children;
}

function App() {
  const currentPath = window.location.pathname;
  if (currentPath === '/overview') return <ProtectedApp><OverviewPage /></ProtectedApp>;
  if (currentPath === '/budget') return <ProtectedApp><BudgetPage /></ProtectedApp>;
  if (currentPath === '/nutrition') return <ProtectedApp><NutritionPage /></ProtectedApp>;
  if (currentPath === '/study-planner') return <ProtectedApp><StudyPlannerPage /></ProtectedApp>;
  if (currentPath === '/reports') return <ProtectedApp><ReportsPage /></ProtectedApp>;
  if (currentPath === '/login') return <LoginPage />;
  return <RegisterPage />;
}

export default App;
