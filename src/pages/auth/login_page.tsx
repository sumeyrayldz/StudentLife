import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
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
  const { t } = useTranslation();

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
        <div className="register-card login-card">
          <h1 id="login-title">{t('loginTitle')}</h1>
          <p className="login-intro">{t('loginIntro')}</p>
          <form className="login-form" onSubmit={(event) => event.preventDefault()}>
            <label className="register-field">
              <span>{t('emailAddress')}</span>
              <span className="register-input-wrap"><LoginFieldIcon name="mail" /><input name="email" type="email" placeholder={t('enterEmail')} autoComplete="email" /></span>
            </label>
            <label className="register-field">
              <span>{t('password')}</span>
              <span className="register-input-wrap">
                <LoginFieldIcon name="lock" />
                <input name="password" type={showPassword ? 'text' : 'password'} placeholder={t('enterPassword')} autoComplete="current-password" />
                <button className="register-password-toggle" type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? t('hidePassword') : t('showPassword')}>{showPassword ? t('hidePassword') : t('showPassword')}</button>
              </span>
            </label>
            <div className="login-options">
              <label className="login-remember"><input type="checkbox" name="remember" /> {t('rememberMe')}</label>
              <button className="login-forgot" type="button">{t('forgotPassword')}</button>
            </div>
            <a className="login-submit" href="/overview">{t('logIn')}</a>
          </form>
          <div className="register-divider"><span>{t('or')}</span></div>
          <p className="login-register-prompt">{t('dontHaveAccount')} <a href="/register">{t('createAccountTitle')}</a></p>
        </div>
      </section>
    </main>
  );
}
