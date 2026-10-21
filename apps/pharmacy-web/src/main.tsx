import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import DashboardApp from '@medigo/dashboard';

createRoot(document.getElementById('root')!).render(<StrictMode><DashboardApp application="PHARMACY" /></StrictMode>);
