import AppLayout from '../../components/AppLayout';
import { useTranslation } from 'react-i18next';

export default function StudyPlannerPage() {
  const { t } = useTranslation();
  return (
    <AppLayout activePage="study">
      <h1 className="app-page-title">{t('studyPageTitle')}</h1>
    </AppLayout>
  );
}
