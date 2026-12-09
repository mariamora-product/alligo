import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import '@fontsource-variable/inter';
import '@fontsource-variable/dm-sans';
import './styles/index.css';
import { IN_PHONE } from './lib/router';

// Inside the drawn phone it behaves like a phone: no desktop scrollbar, no hover (taps keep their pressed state).
if (IN_PHONE) { document.documentElement.style.scrollbarWidth = 'none'; document.documentElement.classList.add('no-hover', 'in-phone'); }

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
