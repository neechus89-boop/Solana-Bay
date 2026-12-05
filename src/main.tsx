import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Tier 1: Google Maps Platform Demo Key Quota Defense
// Registers gm_authFailure and taps console.error for OverQuotaMapError / QuotaExceededError
declare global {
  interface Window {
    gm_authFailure?: () => void;
  }
}

window.gm_authFailure = () => {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};

const origConsoleError = console.error;
console.error = (...args: unknown[]) => {
  if (args.some((a) => /OverQuotaMapError|QuotaExceededError/i.test(String(a)))) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
  origConsoleError.apply(console, args);
};

createRoot(document.getElementById('root')!).render(<App />);
