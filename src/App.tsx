import RegisterPage from './pages/auth/register_page';
import LoginPage from './pages/auth/login_page';
import OverviewPage from './pages/overview/overview_page';
import BudgetPage from './pages/budget/budget_page';
import NutritionPage from './pages/nutrition/nutrition_page';
import StudyPlannerPage from './pages/study/studyPlanner_page';
import ReportsPage from './pages/reports/reports_page';

function App() {
  const currentPath = window.location.pathname;
  if (currentPath === '/overview') return <OverviewPage />;
  if (currentPath === '/budget') return <BudgetPage />;
  if (currentPath === '/nutrition') return <NutritionPage />;
  if (currentPath === '/study-planner') return <StudyPlannerPage />;
  if (currentPath === '/reports') return <ReportsPage />;
  if (currentPath === '/login') return <LoginPage />;
  return <RegisterPage />;
}

export default App;
