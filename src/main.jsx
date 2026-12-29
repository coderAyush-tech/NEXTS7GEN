import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { API_BASE } from './services/api';
import { startConnection } from './services/connection';
import ConnectionPanel from './components/ConnectionPanel';

startConnection(API_BASE);

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
    <ConnectionPanel />
  </StrictMode>,
);
