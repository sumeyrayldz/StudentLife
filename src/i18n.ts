import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import english from './locales/en/translation.json';
import turkish from './locales/tr/translation.json';

export type AppLanguage = 'en' | 'tr';

const storedLanguage = window.localStorage.getItem('studentlife-language');
const initialLanguage: AppLanguage = storedLanguage === 'tr' ? 'tr' : 'en';

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: english },
    tr: { translation: turkish },
  },
  lng: initialLanguage,
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

i18n.on('languageChanged', (language) => {
  const appLanguage: AppLanguage = language === 'tr' ? 'tr' : 'en';
  window.localStorage.setItem('studentlife-language', appLanguage);
  document.documentElement.lang = appLanguage;
});

document.documentElement.lang = initialLanguage;

export function changeAppLanguage(language: AppLanguage) {
  void i18n.changeLanguage(language);
}

export default i18n;
