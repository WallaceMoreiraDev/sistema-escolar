import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App';
import './index.css';
import { ApiError } from './utils/apiError';
import { reloadOnceForChunkError } from './utils/chunkRecovery';

if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    reloadOnceForChunkError();
  });
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 2, // 2 minutos de cache
      gcTime: 1000 * 60 * 60 * 24 * 7, // 7 dias de retenção para leitura offline
      networkMode: 'offlineFirst',
      refetchOnWindowFocus: false, // Desativa refetches fantasmas ao alternar de aba no celular
      retry: (failureCount, error) => {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          return false;
        }
        if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
          return false;
        }
        return failureCount < 2;
      },
    },
  },
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </React.StrictMode>,
);
