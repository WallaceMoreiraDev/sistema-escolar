import { Toaster } from 'sonner';
import { useTheme } from '@/contexts/ThemeContext';

/**
 * Provedor único global de notificações Toast da aplicação (STYLEGUIDE.md Seção 3).
 * Deve ser montado dentro de `<ThemeProvider>` no root (`App.tsx`), com `z-index`
 * acima de todos os modais e overlays existentes (`ConfirmModal` em `z-[100000]`).
 */
export function AppToaster() {
  const { resolvedTheme } = useTheme();

  return (
    <Toaster
      theme={resolvedTheme}
      position="top-right"
      closeButton
      richColors
      style={{ zIndex: 1000000 }}
      toastOptions={{
        duration: 4000,
        style: { zIndex: 1000000 },
        classNames: {
          toast:
            'font-sans rounded-2xl border border-border/80 shadow-xl backdrop-blur-xl',
          title: 'text-sm font-bold',
          description: 'text-xs font-medium',
        },
      }}
    />
  );
}
