import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useAuth } from '@/features/auth/contexts/AuthContext';
import { PWAInstallPrompt } from '@/components/ui/PWAInstallPrompt';
import { RouteLoadingSkeleton } from '@/components/ui/RouteLoadingSkeleton';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import {
  consumePostLoginRedirect,
  getPendingInviteCode,
} from '@/utils/pendingNavigation';

export function AuthPage() {
  const { session, user, isError } = useAuth();
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const resolvedRedirectRef = useRef<string | null>(null);

  // Destrava o botão caso a página seja restaurada do BFCache (Safari iOS / navegadores móveis)
  useEffect(() => {
    const handlePageShow = () => {
      setIsLoading(false);
    };

    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, []);

  // Só redireciona se a autenticação estiver 100% resolvida e o perfil carregado
  useEffect(() => {
    if (!session || !user || isError) return;

    if (!resolvedRedirectRef.current) {
      const pendingInvite = getPendingInviteCode();
      if (pendingInvite && user.onboardingConcluido) {
        resolvedRedirectRef.current = `/convite/${encodeURIComponent(pendingInvite)}`;
      } else if (!user.onboardingConcluido) {
        resolvedRedirectRef.current = '/onboarding';
      } else {
        resolvedRedirectRef.current = consumePostLoginRedirect() || '/app/dashboard';
      }
    }

    navigate(resolvedRedirectRef.current, { replace: true });
  }, [session, user, isError, navigate]);

  if (session && user && !isError) {
    return (
      <div className="min-h-screen bg-background py-8">
        <RouteLoadingSkeleton />
      </div>
    );
  }

  const handleLogin = async () => {
    setIsLoading(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/`,
        queryParams: {
          prompt: 'select_account',
          access_type: 'offline',
        },
      },
    });

    if (error) {
      console.error('Erro ao fazer login:', error.message);
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4 relative">
      <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-20">
        <ThemeToggle variant="icon" />
      </div>

      <div className="glass w-full max-w-md p-8 rounded-2xl flex flex-col items-center gap-6 animate-in fade-in zoom-in duration-500">
        <div className="text-center flex flex-col items-center">
          <img 
            src="/pwa-192x192.png" 
            alt="Prumo" 
            className="w-16 h-16 rounded-2xl shadow-md mb-2 object-contain bg-white/95 border border-slate-200/60 dark:border-slate-700/60 p-1" 
          />
          <h1 className="text-3xl font-bold text-primary mb-2">Prumo</h1>
          <p className="text-muted-foreground">Faça login para acessar a plataforma escolar.</p>
        </div>

        <button
          onClick={handleLogin}
          disabled={isLoading}
          className="w-full flex items-center justify-center gap-3 bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 py-3.5 rounded-xl shadow-sm hover:bg-slate-50 dark:hover:bg-slate-700 transition-all font-bold hover:shadow-md hover:-translate-y-0.5 active:scale-95 disabled:opacity-50"
        >
          {isLoading ? (
            <div className="w-5 h-5 border-2 border-slate-900 dark:border-white border-t-transparent rounded-full animate-spin"></div>
          ) : (
            <img
              src="https://upload.wikimedia.org/wikipedia/commons/c/c1/Google_%22G%22_logo.svg"
              alt="Google Logo"
              className="w-5 h-5"
            />
          )}
          {isLoading ? 'Entrando...' : 'Entrar com Google'}
        </button>

        {/* Instalação do Aplicativo PWA */}
        <div className="w-full pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
          <PWAInstallPrompt />
          <p className="text-center text-xs text-slate-400 dark:text-slate-500 mt-4 leading-relaxed">
            Ao continuar, você concorda com as nossas diretrizes de{' '}
            <Link to="/privacidade" className="underline hover:text-primary transition-colors font-medium">
              Privacidade e LGPD
            </Link>.
          </p>
        </div>
      </div>
    </div>
  );
}
