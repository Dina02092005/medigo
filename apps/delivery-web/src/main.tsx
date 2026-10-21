import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import DeliveryPortal from '@medigo/dashboard/delivery';

createRoot(document.getElementById('root')!).render(<StrictMode><DeliveryPortal /></StrictMode>);
