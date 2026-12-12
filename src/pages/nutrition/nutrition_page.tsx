import AppLayout from '../../components/AppLayout';
import { useTranslation } from 'react-i18next';

export default function NutritionPage() {
  const { t } = useTranslation();
  return (
    <AppLayout activePage="nutrition">
      <h1 className="app-page-title">{t('nutritionPageTitle')}</h1>
    </AppLayout>
  );
}
