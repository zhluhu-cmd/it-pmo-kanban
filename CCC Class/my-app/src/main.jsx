import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { HabitsProvider } from './state/HabitsContext.jsx';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <HabitsProvider>
      <App />
    </HabitsProvider>
  </StrictMode>
);
