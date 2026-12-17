import { Navigate, useSearchParams } from 'react-router-dom';

const LEGACY_TAB_TO_SLUG: Record<string, string> = {
  estatisticas: 'estatisticas',
  turmas: 'turmas',
  solicitacoes: 'solicitacoes',
  gremio: 'gremio',
  mural: 'mural',
  comunicados: 'comunicados',
  financiamento: 'financiamento',
  sistema: 'sistema',
};

/**
 * Redireciona a raiz /app/painel-admin (e links legados com ?tab=...) para a sub-rota correspondente.
 */
export function AdminIndexRedirect() {
  const [searchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const targetSlug = (rawTab && LEGACY_TAB_TO_SLUG[rawTab]) || 'estatisticas';

  return <Navigate to={`/app/painel-admin/${targetSlug}`} replace />;
}
