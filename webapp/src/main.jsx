import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter/index.css';
import App from './App.jsx';
import { ShopProvider } from './store.jsx';
import { initTelegram } from './lib/telegram.js';
import './styles.css';
import './designs.css';
import './design5.css';

initTelegram();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ShopProvider>
      <App />
    </ShopProvider>
  </StrictMode>
);
