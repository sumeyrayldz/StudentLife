import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './i18n';
import App from './App';
import './styles/global.css';

const requiredMessage = () => document.documentElement.lang === 'tr' ? 'Lütfen bu alanı doldurun.' : 'Please fill out this field.';
document.addEventListener('invalid', (event) => {
  const field = event.target;
  if (field instanceof HTMLInputElement || field instanceof HTMLSelectElement || field instanceof HTMLTextAreaElement) {
    if (field.validity.valueMissing) field.setCustomValidity(requiredMessage());
  }
}, true);
const clearRequiredMessage = (event: Event) => {
  const field = event.target;
  if (field instanceof HTMLInputElement || field instanceof HTMLSelectElement || field instanceof HTMLTextAreaElement) field.setCustomValidity('');
};
document.addEventListener('input', clearRequiredMessage, true);
document.addEventListener('change', clearRequiredMessage, true);

localStorage.removeItem('studentlife-theme');
delete document.documentElement.dataset.theme;
const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Root element #root was not found.');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
