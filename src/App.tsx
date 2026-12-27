import { useEffect, useState, type ReactNode } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { useTranslation } from 'react-i18next';
import { auth } from './firebase_auth';
import RegisterPage from './pages/auth/register_page';
import LoginPage from './pages/auth/login_page';
import OverviewPage from './pages/overview/overview_page';
import BudgetPage from './pages/budget/budget_page';
import NutritionPage from './pages/nutrition/nutrition_page';
import FoodDiaryPage from './pages/nutrition/foodDiary_page';
import MyFoodsPage from './pages/nutrition/myFoods_page';
import NutritionHistoryPage from './pages/nutrition/nutritionHistory_page';
import NutritionGoalsPage from './pages/nutrition/nutritionGoals_page';
import StudyPlannerPage from './pages/study/studyPlanner_page';
import TasksPage from './pages/study/tasks_page';
import StudyOverviewPage from './pages/study/overview_page';
import CoursesPage from './pages/study/courses_page';
import StudyTimerPage from './pages/study/timer_page';
import ReportsPage from './pages/reports/reports_page';
import SettingsPage from './pages/settings/settings_page';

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
  if (currentPath === '/nutrition/food-diary') return <ProtectedApp><FoodDiaryPage /></ProtectedApp>;
  if (currentPath === '/nutrition/my-foods') return <ProtectedApp><MyFoodsPage /></ProtectedApp>;
  if (currentPath === '/nutrition/goals') return <ProtectedApp><NutritionGoalsPage /></ProtectedApp>;
  if (currentPath === '/nutrition/history') return <ProtectedApp><NutritionHistoryPage /></ProtectedApp>;
  if (currentPath === '/study-planner') return <ProtectedApp><StudyOverviewPage /></ProtectedApp>;
  if (currentPath === '/study-planner/schedule') return <ProtectedApp><StudyPlannerPage /></ProtectedApp>;
  if (currentPath === '/study-planner/tasks') return <ProtectedApp><TasksPage /></ProtectedApp>;
  if (currentPath === '/study-planner/courses') return <ProtectedApp><CoursesPage /></ProtectedApp>;
  if (currentPath === '/study-planner/timer') return <ProtectedApp><StudyTimerPage /></ProtectedApp>;
  if (currentPath === '/reports') return <ProtectedApp><ReportsPage /></ProtectedApp>;
  if (currentPath === '/settings') return <ProtectedApp><SettingsPage /></ProtectedApp>;
  if (currentPath === '/login') return <LoginPage />;
  return <RegisterPage />;
}

export default App;
