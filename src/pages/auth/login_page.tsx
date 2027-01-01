import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { changeAppLanguage } from '../../i18n';
import './register-page.css';

type LoginIconName = 'mail' | 'lock';

function LoginFieldIcon({ name }: { name: LoginIconName }) {
  const paths: Record<LoginIconName, ReactNode> = {
    mail: <><rect x="3.5" y="5" width="17" height="14" rx="2" /><path d="m4.5 7 7.5 6 7.5-6" /></>,
    lock: <><rect x="4.5" y="10" width="15" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" /></>,
  };
  return <svg aria-hidden="true" className="register-field-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

export default function LoginPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [errorKey, setErrorKey] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [noticeKey, setNoticeKey] = useState('');
  const [email, setEmail] = useState('');
  const emailRef = useRef<HTMLInputElement>(null);
  const { t, i18n } = useTranslation();
  const rememberedEmail = localStorage.getItem('studentlife-remembered-email') || '';
  const rememberLocked = !!email.trim() && email.trim().toLowerCase() === rememberedEmail.toLowerCase();
  const language = i18n.resolvedLanguage?.startsWith('tr') ? 'tr' : 'en';

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorKey('');
    const form = new FormData(event.currentTarget);
    setSubmitting(true);
    try {
      const { loginWithEmailPassword } = await import('../../services/auth_service');
      await loginWithEmailPassword(String(form.get('email') ?? ''), String(form.get('password') ?? ''), form.get('remember') === 'on');
      window.location.assign('/overview');
    } catch (error) {
      const { authErrorTranslationKey } = await import('../../services/auth_service');
      setErrorKey(authErrorTranslationKey(error));
      setSubmitting(false);
    }
  };

  const handlePasswordReset = async () => {
    setErrorKey(''); setNoticeKey('');
    const email = emailRef.current?.value.trim() ?? '';
    if (!email) { setErrorKey('authEnterEmailForReset'); return; }
    try {
      const { sendPasswordReset } = await import('../../services/auth_service');
      await sendPasswordReset(email);
      setNoticeKey('authResetEmailSent');
    } catch (error) {
      const { authErrorTranslationKey } = await import('../../services/auth_service');
      setErrorKey(authErrorTranslationKey(error));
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
          <h2>{t('loginBrandHeadline')}</h2>
          <p>{t('loginBrandDescription')}</p>
        </div>
        <img className="register-illustration login-illustration" src="/images/studentlife-login-illustration.png" alt="Çalışma planı gösteren tablet, kitaplar, bitki ve kahve kupası" />
      </section>

      <section className="register-form-panel" aria-labelledby="login-title">
        <div className="auth-language-control"><button className="app-language-button" type="button" aria-label={t('language')} onClick={() => changeAppLanguage(language === 'tr' ? 'en' : 'tr')}><img className="app-language-flag" src={language === 'en' ? '/images/flag-uk.png' : '/images/flag-tr.png'} alt="" /><span>{language.toUpperCase()}</span></button></div>
        <div className="register-card login-card">
          <h1 id="login-title">{t('loginTitle')}</h1>
          <p className="login-intro">{t('loginIntro')}</p>
          <form className="login-form" onSubmit={handleLogin}>
            <label className="register-field">
              <span>{t('emailAddress')}</span>
              <span className="register-input-wrap"><LoginFieldIcon name="mail" /><input ref={emailRef} required name="email" type="email" placeholder={t('enterEmail')} autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} /></span>
            </label>
            <label className="register-field">
              <span>{t('password')}</span>
              <span className="register-input-wrap">
                <LoginFieldIcon name="lock" />
                <input required name="password" type={showPassword ? 'text' : 'password'} placeholder={t('enterPassword')} autoComplete="current-password" />
                <button className="register-password-toggle" type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? t('hidePassword') : t('showPassword')}>
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    {showPassword ? <><path d="M3 3l18 18" /><path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" /><path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c5 0 8.3 4.5 9 7-.3 1.1-1.1 2.4-2.3 3.6M6.2 6.2C4.4 7.4 3.3 9.4 3 12c.7 2.5 4 7 9 7 1.4 0 2.6-.3 3.7-.9" /></> : <><path d="M2.5 12s3.3-7 9.5-7 9.5 7 9.5 7-3.3 7-9.5 7-9.5-7-9.5-7Z" /><circle cx="12" cy="12" r="3" /></>}
                  </svg>
                </button>
              </span>
            </label>
            <div className="login-options">
              <label className={`login-remember${rememberLocked ? ' is-locked' : ''}`}><input type="checkbox" name="remember" defaultChecked={rememberLocked} disabled={rememberLocked} />{rememberLocked && <input type="hidden" name="remember" value="on" />} {t('rememberMe')}</label>
              <button className="login-forgot" type="button" onClick={() => void handlePasswordReset()}>{t('forgotPassword')}</button>
            </div>
            {errorKey && <p className="auth-error-message" role="alert">{t(errorKey)}</p>}
            {noticeKey && <p className="auth-success-message" role="status">{t(noticeKey)}</p>}
            <button className="login-submit" type="submit" disabled={submitting}>{submitting ? t('authSubmitting') : t('logIn')}</button>
          </form>
          <div className="register-divider"><span>{t('or')}</span></div>
          <p className="login-register-prompt">{t('dontHaveAccount')} <a href="/register">{t('createAccountTitle')}</a></p>
        </div>
      </section>
    </main>
  );
}
