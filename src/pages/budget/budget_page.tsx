import AppLayout from '../../components/AppLayout';
import { useTranslation } from 'react-i18next';

export default function BudgetPage() {
  const { t } = useTranslation();
  return (
    <AppLayout activePage="budget">
      <h1 className="app-page-title">{t('budgetPageTitle')}</h1>
    </AppLayout>
  );
}
