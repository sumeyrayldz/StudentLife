import { useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { changeAppLanguage } from '../../i18n';
import './register-page.css';

type FieldIconName = 'person' | 'mail' | 'lock';

function FieldIcon({ name }: { name: FieldIconName }) {
  const paths: Record<FieldIconName, ReactNode> = {
    person: <><circle cx="12" cy="8" r="3.5" /><path d="M5 20c.6-3.2 3.1-5 7-5s6.4 1.8 7 5" /></>,
    mail: <><rect x="3.5" y="5" width="17" height="14" rx="2" /><path d="m4.5 7 7.5 6 7.5-6" /></>,
    lock: <><rect x="4.5" y="10" width="15" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" /></>,
  };

  return <svg aria-hidden="true" className="register-field-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

export default function RegisterPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [errorKey, setErrorKey] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage?.startsWith('tr') ? 'tr' : 'en';

  const handleRegister = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorKey('');
    const form = new FormData(event.currentTarget);
    const name = String(form.get('name') ?? '').trim();
    const email = String(form.get('email') ?? '').trim();
    const password = String(form.get('password') ?? '');
    const confirmation = String(form.get('confirmPassword') ?? '');
    if (password !== confirmation) { setErrorKey('authPasswordsDoNotMatch'); return; }

    setSubmitting(true);
    try {
      const { registerWithEmailPassword } = await import('../../services/auth_service');
      await registerWithEmailPassword(name, email, password);
      window.location.assign('/overview');
    } catch (error) {
      const { authErrorTranslationKey } = await import('../../services/auth_service');
      setErrorKey(authErrorTranslationKey(error));
      setSubmitting(false);
    }
  };

  return (
    <main className="register-page">
      <section className="register-art-panel" aria-label="StudentLife tanıtımı">
        <a className="register-brand" href="/" aria-label="StudentLife ana sayfa">
          <img src="/images/studentlife-logo.png" alt="" />
          <span>StudentLife</span>
        </a>
        <div className="register-art-copy">
          <h2>{t('registerBrandHeadline')}</h2>
          <p>{t('registerBrandDescription')}</p>
        </div>
        <img className="register-illustration" src="/images/studentlife-study-illustration.png" alt="Kitaplar, StudentLife logolu bir tablet ve sırt çantası" />
      </section>

      <section className="register-form-panel" aria-labelledby="register-title">
        <div className="auth-language-control"><button className="app-language-button" type="button" aria-label={t('language')} onClick={() => changeAppLanguage(language === 'tr' ? 'en' : 'tr')}><img className="app-language-flag" src={language === 'en' ? '/images/flag-uk.png' : '/images/flag-tr.png'} alt="" /><span>{language.toUpperCase()}</span></button></div>
        <div className="register-card">
          <h1 id="register-title">{t('createAccountTitle')}</h1>
          <p className="register-intro">{t('createAccountIntro')}</p>
          <form className="register-form" onSubmit={handleRegister}>
            <label className="register-field">
              <span>{t('fullName')}</span>
              <span className="register-input-wrap"><FieldIcon name="person" /><input required name="name" type="text" placeholder={t('enterFullName')} autoComplete="name" /></span>
            </label>
            <label className="register-field">
              <span>{t('emailAddress')}</span>
              <span className="register-input-wrap"><FieldIcon name="mail" /><input required name="email" type="email" placeholder={t('enterEmail')} autoComplete="email" /></span>
            </label>
            <label className="register-field">
              <span>{t('password')}</span>
              <span className="register-input-wrap">
                <FieldIcon name="lock" /><input required minLength={6} name="password" type={showPassword ? 'text' : 'password'} placeholder={t('createPassword')} autoComplete="new-password" />
                <button className="register-password-toggle" type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? t('hidePassword') : t('showPassword')}>
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    {showPassword ? <><path d="M3 3l18 18" /><path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" /><path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c5 0 8.3 4.5 9 7-.3 1.1-1.1 2.4-2.3 3.6M6.2 6.2C4.4 7.4 3.3 9.4 3 12c.7 2.5 4 7 9 7 1.4 0 2.6-.3 3.7-.9" /></> : <><path d="M2.5 12s3.3-7 9.5-7 9.5 7 9.5 7-3.3 7-9.5 7-9.5-7-9.5-7Z" /><circle cx="12" cy="12" r="3" /></>}
                  </svg>
                </button>
              </span>
            </label>
            <label className="register-field">
              <span>{t('confirmPassword')}</span>
              <span className="register-input-wrap">
                <FieldIcon name="lock" /><input required minLength={6} name="confirmPassword" type={showConfirmation ? 'text' : 'password'} placeholder={t('confirmPasswordPlaceholder')} autoComplete="new-password" />
                <button className="register-password-toggle" type="button" onClick={() => setShowConfirmation((visible) => !visible)} aria-label={showConfirmation ? t('hideConfirmation') : t('showConfirmation')}>
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    {showConfirmation ? <><path d="M3 3l18 18" /><path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" /><path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c5 0 8.3 4.5 9 7-.3 1.1-1.1 2.4-2.3 3.6M6.2 6.2C4.4 7.4 3.3 9.4 3 12c.7 2.5 4 7 9 7 1.4 0 2.6-.3 3.7-.9" /></> : <><path d="M2.5 12s3.3-7 9.5-7 9.5 7 9.5 7-3.3 7-9.5 7-9.5-7-9.5-7Z" /><circle cx="12" cy="12" r="3" /></>}
                  </svg>
                </button>
              </span>
            </label>
            {errorKey && <p className="auth-error-message" role="alert">{t(errorKey)}</p>}
            <button className="register-submit" type="submit" disabled={submitting}>{submitting ? t('authSubmitting') : t('register')}</button>
          </form>
          <div className="register-divider"><span>{t('or')}</span></div>
          <p className="register-login-prompt">{t('alreadyHaveAccount')} <a href="/login">{t('logIn')}</a></p>
        </div>
      </section>
    </main>
  );
}
