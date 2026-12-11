import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

function isThirdPartyExtensionError(source?: string, message?: string, stack?: string): boolean {
  const src = source || '';
  const msg = message || '';
  const stk = stack || '';
  if (
    src.startsWith('chrome-extension://') ||
    src.startsWith('moz-extension://') ||
    src.startsWith('safari-extension://')
  ) {
    return true;
  }
  if (
    stk.includes('chrome-extension://') ||
    stk.includes('moz-extension://') ||
    stk.includes('safari-extension://') ||
    msg.includes('Failed to connect to MetaMask')
  ) {
    return true;
  }
  return false;
}

if (typeof window !== 'undefined') {
  window.addEventListener(
    'error',
    (event) => {
      const errStack = event.error instanceof Error ? event.error.stack : undefined;
      if (isThirdPartyExtensionError(event.filename, event.message, errStack)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },
    true
  );

  window.addEventListener(
    'unhandledrejection',
    (event) => {
      const reason = event.reason;
      const msg = reason instanceof Error ? reason.message : String(reason || '');
      const stk = reason instanceof Error ? reason.stack : undefined;
      if (isThirdPartyExtensionError(undefined, msg, stk)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },
    true
  );
}

createRoot(document.getElementById('root')!).render(<App />);
