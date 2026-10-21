import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import CustomerPortal from '@medigo/dashboard/customer';

createRoot(document.getElementById('root')!).render(<StrictMode><CustomerPortal /></StrictMode>);
