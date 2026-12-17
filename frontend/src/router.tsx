import React, { Suspense } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AuthPage } from '@/features/auth/AuthPage';
import { AppLayout } from '@/components/layout/AppLayout';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { RoleProtectedRoute } from '@/components/layout/RoleProtectedRoute';
import { RootRedirect } from '@/components/layout/RootRedirect';
import { RouteErrorBoundary } from '@/components/layout/RouteErrorBoundary';
import { RouteLoadingSkeleton, ModalRouteLoadingSkeleton } from '@/components/ui/RouteLoadingSkeleton';
import { lazyWithRetry } from '@/utils/chunkRecovery';

// Carregamento sob demanda (Code Splitting) das páginas da aplicação
const DashboardPage = lazyWithRetry(() =>
  import('@/features/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const MuralPage = lazyWithRetry(() =>
  import('@/features/mural/MuralPage').then((m) => ({ default: m.MuralPage }))
);
const CalendarPage = lazyWithRetry(() =>
  import('@/features/calendar/CalendarPage').then((m) => ({ default: m.CalendarPage }))
);
const EventModal = lazyWithRetry(() =>
  import('@/features/calendar/components/EventModal').then((m) => ({ default: m.EventModal }))
);
const NoticeModal = lazyWithRetry(() =>
  import('@/features/mural/components/NoticeModal').then((m) => ({ default: m.NoticeModal }))
);
const ClassAdminPage = lazyWithRetry(() =>
  import('@/features/class-admin/ClassAdminPage').then((m) => ({ default: m.ClassAdminPage }))
);
const ClassCycleWizardPage = lazyWithRetry(() =>
  import('@/features/class-admin/ClassCycleWizardPage').then((m) => ({
    default: m.ClassCycleWizardPage,
  }))
);
const SystemAdminPage = lazyWithRetry(() =>
  import('@/features/system-admin/SystemAdminPage').then((m) => ({ default: m.SystemAdminPage }))
);
const ActiveClassesPage = lazyWithRetry(() =>
  import('@/features/system-admin/ActiveClassesPage').then((m) => ({ default: m.ActiveClassesPage }))
);
const AdminStatsSection = lazyWithRetry(() =>
  import('@/features/system-admin/components/AdminStatsSection').then((m) => ({
    default: m.AdminStatsSection,
  }))
);
const PendingRequestsSection = lazyWithRetry(() =>
  import('@/features/system-admin/components/PendingRequestsSection').then((m) => ({
    default: m.PendingRequestsSection,
  }))
);
const GremioAdminSection = lazyWithRetry(() =>
  import('@/features/system-admin/components/GremioAdminSection').then((m) => ({
    default: m.GremioAdminSection,
  }))
);
const MuralManagementSection = lazyWithRetry(() =>
  import('@/features/system-admin/components/MuralManagementSection').then((m) => ({
    default: m.MuralManagementSection,
  }))
);
const AnnouncementManagementSection = lazyWithRetry(() =>
  import('@/features/system-admin/components/AnnouncementManagementSection').then((m) => ({
    default: m.AnnouncementManagementSection,
  }))
);
const FundingSection = lazyWithRetry(() =>
  import('@/features/system-admin/components/FundingSection').then((m) => ({
    default: m.FundingSection,
  }))
);
const SystemHealthSection = lazyWithRetry(() =>
  import('@/features/system-admin/components/SystemHealthSection').then((m) => ({
    default: m.SystemHealthSection,
  }))
);
import { AdminIndexRedirect } from '@/features/system-admin/components/AdminIndexRedirect';
const OnboardingPage = lazyWithRetry(() =>
  import('@/features/onboarding/OnboardingPage').then((m) => ({ default: m.OnboardingPage }))
);
const PrivacyPolicyPage = lazyWithRetry(() =>
  import('@/features/privacy/PrivacyPolicyPage').then((m) => ({ default: m.PrivacyPolicyPage }))
);
const InviteJoinPage = lazyWithRetry(() =>
  import('@/features/class-requests/InviteJoinPage').then((m) => ({ default: m.InviteJoinPage }))
);
const NotificationsPage = lazyWithRetry(() =>
  import('@/features/notifications/NotificationsPage').then((m) => ({ default: m.NotificationsPage }))
);
const GremioManagementPage = lazyWithRetry(() =>
  import('@/features/gremio/GremioManagementPage').then((m) => ({ default: m.GremioManagementPage }))
);

const withSuspense = (Component: React.ComponentType, isModal = false) => (
  <Suspense fallback={isModal ? <ModalRouteLoadingSkeleton /> : <RouteLoadingSkeleton />}>
    <Component />
  </Suspense>
);

export const router = createBrowserRouter([
  {
    path: '/',
    element: <RootRedirect />,
    errorElement: <RouteErrorBoundary />,
  },
  {
    path: '/login',
    element: <AuthPage />,
    errorElement: <RouteErrorBoundary />,
  },
  {
    path: '/privacidade',
    element: withSuspense(PrivacyPolicyPage),
    errorElement: <RouteErrorBoundary />,
  },
  {
    path: '/convite/:codigo',
    element: withSuspense(InviteJoinPage),
    errorElement: <RouteErrorBoundary />,
  },
  {
    element: <ProtectedRoute />,
    errorElement: <RouteErrorBoundary />,
    children: [
      {
        path: '/onboarding',
        element: withSuspense(OnboardingPage),
      },
      {
        path: '/app',
        element: <AppLayout />,
        children: [
          {
            path: 'dashboard',
            element: withSuspense(DashboardPage),
          },
          {
            path: 'notificacoes',
            element: withSuspense(NotificationsPage),
          },
          {
            path: 'mural',
            element: withSuspense(MuralPage),
            children: [
              {
                path: 'aviso/:id',
                element: withSuspense(NoticeModal, true),
              },
            ],
          },
          {
            path: 'mural/gremio/painel',
            element: withSuspense(GremioManagementPage),
          },
          {
            path: 'minha-turma',
            element: withSuspense(CalendarPage),
            children: [
              {
                path: 'evento/:id',
                element: withSuspense(EventModal, true),
              },
            ],
          },
          // Rotas de Gestão de Turma: Exclusivas para Líder ou Admin com Turma vinculada
          {
            element: <RoleProtectedRoute allowedRoles={['LIDER', 'ADMIN']} requireTurma />,
            children: [
              {
                path: 'painel-turma',
                element: withSuspense(ClassAdminPage),
              },
              {
                path: 'painel-turma/virada',
                element: withSuspense(ClassCycleWizardPage),
              },
            ],
          },
          // Rotas de Administração Geral do Sistema: Exclusivas para Administrador
          {
            element: <RoleProtectedRoute allowedRoles={['ADMIN']} />,
            children: [
              {
                path: 'painel-admin',
                element: withSuspense(SystemAdminPage),
                children: [
                  {
                    index: true,
                    element: <AdminIndexRedirect />,
                  },
                  {
                    path: 'estatisticas',
                    element: withSuspense(AdminStatsSection),
                  },
                  {
                    path: 'turmas',
                    element: withSuspense(ActiveClassesPage),
                  },
                  {
                    path: 'solicitacoes',
                    element: withSuspense(PendingRequestsSection),
                  },
                  {
                    path: 'gremio',
                    element: withSuspense(GremioAdminSection),
                  },
                  {
                    path: 'mural',
                    element: withSuspense(MuralManagementSection),
                  },
                  {
                    path: 'comunicados',
                    element: withSuspense(AnnouncementManagementSection),
                  },
                  {
                    path: 'financiamento',
                    element: withSuspense(FundingSection),
                  },
                  {
                    path: 'sistema',
                    element: withSuspense(SystemHealthSection),
                  },
                  {
                    path: '*',
                    element: <Navigate to="/app/painel-admin/estatisticas" replace />,
                  },
                ],
              },
              {
                path: 'admin-turmas',
                element: <Navigate to="/app/painel-admin/turmas" replace />,
              },
            ],
          },
        ],
      },
    ],
  },
  {
    path: '*',
    element: <Navigate to="/" replace />,
  },
]);
