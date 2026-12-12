import AppLayout from '../../components/AppLayout';
import { useTranslation } from 'react-i18next';

export default function ReportsPage() {
  const { t } = useTranslation();
  return (
    <AppLayout activePage="reports">
      <h1 className="app-page-title">{t('reportsPageTitle')}</h1>
    </AppLayout>
  );
}
