import { useEffect, useState } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Award,
  Check,
  CheckCircle2,
  ImagePlus,
  LayoutGrid,
  Megaphone,
  Palette,
  Plus,
  Search,
  Shield,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { GremioProfileDTO, GremioRoleDTO, GremioThemeColor, NoticeDTO } from '@shared/types';
import {
  CreateGremioNoticeInput,
  CreateGremioRoleInput,
  UpdateGremioProfileInput,
  createGremioNoticeSchema,
  createGremioRoleSchema,
  updateGremioProfileSchema,
} from '@shared/schemas/gremioSchema';
import {
  useAddGremioMember,
  useCreateGremioNotice,
  useCreateGremioRole,
  useDeleteGremioNotice,
  useDeleteGremioRole,
  useRemoveGremioCover,
  useRemoveGremioLogo,
  useRemoveGremioMember,
  useSearchGremioUsers,
  useUpdateGremioMember,
  useUpdateGremioProfile,
  useUploadGremioCover,
  useUploadGremioLogo,
} from '../hooks/useGremio';
import { useNotices } from '@/features/mural/hooks/useNotices';
import { GREMIO_THEMES } from '../utils/gremioTheme';
import { ApiError } from '@/utils/apiError';
import { getErrorMessage } from '@/utils/errorMessages';

type ManagementSubTab = 'identidade' | 'blocos' | 'cargos' | 'membros' | 'avisos';

interface GremioManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
  gremio: GremioProfileDTO;
}

function resolveFriendlyError(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    if (err.code === 'CONTENT_POLICY_VIOLATION' && err.message) {
      return err.message;
    }
    return getErrorMessage(err.code) || err.message || fallback;
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

export function GremioManagementModal({
  isOpen,
  onClose,
  gremio,
}: GremioManagementModalProps) {
  const { minhasPermissoes } = gremio;

  const availableTabs: Array<{ id: ManagementSubTab; label: string; icon: typeof Award }> = [];
  if (minhasPermissoes.podeEditarPerfil) {
    availableTabs.push({ id: 'identidade', label: 'Identidade', icon: Award });
    availableTabs.push({ id: 'blocos', label: 'Blocos', icon: LayoutGrid });
  }
  if (minhasPermissoes.podeGerenciarMembros) {
    availableTabs.push({ id: 'cargos', label: 'Cargos', icon: Shield });
    availableTabs.push({ id: 'membros', label: 'Membros', icon: Users });
  }
  if (minhasPermissoes.podePublicarAvisos) {
    availableTabs.push({ id: 'avisos', label: 'Avisos', icon: Megaphone });
  }

  const [activeTab, setActiveTab] = useState<ManagementSubTab>(
    availableTabs[0]?.id || 'identidade'
  );
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  useEffect(() => {
    if (availableTabs.length > 0 && !availableTabs.some((t) => t.id === activeTab)) {
      setActiveTab(availableTabs[0].id);
    }
  }, [availableTabs, activeTab]);

  // --------------------------------------------------------------------------
  // Sub-abas 1 & 2: Identidade, Paleta, Capa & Blocos Modulares
  // --------------------------------------------------------------------------
  const updateProfileMutation = useUpdateGremioProfile();
  const uploadLogoMutation = useUploadGremioLogo();
  const removeLogoMutation = useRemoveGremioLogo();
  const uploadCoverMutation = useUploadGremioCover();
  const removeCoverMutation = useRemoveGremioCover();

  const profileForm = useForm<UpdateGremioProfileInput>({
    resolver: zodResolver(updateGremioProfileSchema),
    defaultValues: {
      nome: gremio.nome,
      nomeChapa: gremio.nomeChapa || '',
      bio: gremio.bio || '',
      temaCor: gremio.temaCor || 'rubi',
      links: gremio.links || [],
      mostrarPilares: gremio.mostrarPilares,
      pilares: gremio.pilares || [],
      mostrarDiretoria: gremio.mostrarDiretoria,
      mostrarOuvidoria: gremio.mostrarOuvidoria,
      ouvidoriaTitulo: gremio.ouvidoriaTitulo || '',
      ouvidoriaDescricao: gremio.ouvidoriaDescricao || '',
      ouvidoriaUrl: gremio.ouvidoriaUrl || '',
    },
  });

  const {
    fields: linkFields,
    append: appendLink,
    remove: removeLink,
  } = useFieldArray({
    control: profileForm.control,
    name: 'links',
  });

  const {
    fields: pillarFields,
    append: appendPillar,
    remove: removePillar,
  } = useFieldArray({
    control: profileForm.control,
    name: 'pilares',
  });

  useEffect(() => {
    if (isOpen) {
      profileForm.reset({
        nome: gremio.nome,
        nomeChapa: gremio.nomeChapa || '',
        bio: gremio.bio || '',
        temaCor: gremio.temaCor || 'rubi',
        links: gremio.links || [],
        mostrarPilares: gremio.mostrarPilares,
        pilares: gremio.pilares || [],
        mostrarDiretoria: gremio.mostrarDiretoria,
        mostrarOuvidoria: gremio.mostrarOuvidoria,
        ouvidoriaTitulo: gremio.ouvidoriaTitulo || '',
        ouvidoriaDescricao: gremio.ouvidoriaDescricao || '',
        ouvidoriaUrl: gremio.ouvidoriaUrl || '',
      });
      setFeedback(null);
    }
  }, [isOpen, gremio, profileForm]);

  const selectedThemeColor = profileForm.watch('temaCor') as GremioThemeColor;
  const mostrarOuvidoria = profileForm.watch('mostrarOuvidoria');

  const handleSaveProfile = profileForm.handleSubmit(async (values) => {
    setFeedback(null);
    try {
      await updateProfileMutation.mutateAsync({
        nome: values.nome,
        nomeChapa: values.nomeChapa?.trim() || null,
        bio: values.bio?.trim() || null,
        temaCor: values.temaCor,
        links: values.links || [],
        mostrarPilares: values.mostrarPilares,
        pilares: values.pilares || [],
        mostrarDiretoria: values.mostrarDiretoria,
        mostrarOuvidoria: values.mostrarOuvidoria,
        ouvidoriaTitulo: values.ouvidoriaTitulo?.trim() || null,
        ouvidoriaDescricao: values.ouvidoriaDescricao?.trim() || null,
        ouvidoriaUrl: values.ouvidoriaUrl?.trim() || null,
      });
      setFeedback({ type: 'success', text: 'Configurações do Grêmio salvas com sucesso.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: resolveFriendlyError(err, 'Erro ao salvar configurações do Grêmio.'),
      });
    }
  });

  const handleLogoUpload = async (file: File | undefined) => {
    if (!file) return;
    setFeedback(null);
    try {
      await uploadLogoMutation.mutateAsync(file);
      setFeedback({ type: 'success', text: 'Logo atualizada com sucesso.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: resolveFriendlyError(err, 'Erro ao enviar logo. Use JPEG, PNG ou WEBP até 5 MB.'),
      });
    }
  };

  const handleLogoRemove = async () => {
    setFeedback(null);
    try {
      await removeLogoMutation.mutateAsync();
      setFeedback({ type: 'success', text: 'Logo removida com sucesso.' });
    } catch (err) {
      setFeedback({ type: 'error', text: resolveFriendlyError(err, 'Erro ao remover logo.') });
    }
  };

  const handleCoverUpload = async (file: File | undefined) => {
    if (!file) return;
    setFeedback(null);
    try {
      await uploadCoverMutation.mutateAsync(file);
      setFeedback({ type: 'success', text: 'Capa atualizada com sucesso.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: resolveFriendlyError(err, 'Erro ao enviar capa. Use JPEG, PNG ou WEBP até 5 MB.'),
      });
    }
  };

  const handleCoverRemove = async () => {
    setFeedback(null);
    try {
      await removeCoverMutation.mutateAsync();
      setFeedback({ type: 'success', text: 'Capa removida com sucesso.' });
    } catch (err) {
      setFeedback({ type: 'error', text: resolveFriendlyError(err, 'Erro ao remover capa.') });
    }
  };

  // --------------------------------------------------------------------------
  // Sub-aba 3: Cargos Livres
  // --------------------------------------------------------------------------
  const createRoleMutation = useCreateGremioRole();
  const deleteRoleMutation = useDeleteGremioRole();
  const [confirmDeleteRoleId, setConfirmDeleteRoleId] = useState<string | null>(null);

  const roleForm = useForm<CreateGremioRoleInput>({
    resolver: zodResolver(createGremioRoleSchema),
    defaultValues: {
      nome: '',
      ordem: gremio.cargos.length,
      podePublicarAvisos: false,
      podeCriarEnquetes: false,
      podeEditarPerfil: false,
      podeGerenciarMembros: false,
    },
  });

  const handleCreateRole = roleForm.handleSubmit(async (values) => {
    setFeedback(null);
    try {
      await createRoleMutation.mutateAsync(values);
      roleForm.reset({
        nome: '',
        ordem: gremio.cargos.length + 1,
        podePublicarAvisos: false,
        podeCriarEnquetes: false,
        podeEditarPerfil: false,
        podeGerenciarMembros: false,
      });
      setFeedback({ type: 'success', text: 'Cargo criado com sucesso.' });
    } catch (err) {
      setFeedback({ type: 'error', text: resolveFriendlyError(err, 'Erro ao criar cargo.') });
    }
  });

  const handleDeleteRole = async (roleId: string) => {
    setFeedback(null);
    try {
      await deleteRoleMutation.mutateAsync(roleId);
      setConfirmDeleteRoleId(null);
      setFeedback({ type: 'success', text: 'Cargo removido.' });
    } catch (err) {
      setConfirmDeleteRoleId(null);
      setFeedback({
        type: 'error',
        text: resolveFriendlyError(err, 'Não foi possível excluir o cargo.'),
      });
    }
  };

  // --------------------------------------------------------------------------
  // Sub-aba 4: Membros
  // --------------------------------------------------------------------------
  const [userSearchTerm, setUserSearchTerm] = useState('');
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [selectedRoleId, setSelectedRoleId] = useState<string>('');
  const [confirmRemoveMemberId, setConfirmRemoveMemberId] = useState<string | null>(null);

  const { data: searchedUsers = [], isFetching: isSearchingUsers } = useSearchGremioUsers(
    userSearchTerm,
    isOpen && activeTab === 'membros'
  );
  const addMemberMutation = useAddGremioMember();
  const updateMemberMutation = useUpdateGremioMember();
  const removeMemberMutation = useRemoveGremioMember();

  const handleAddMember = async () => {
    if (!selectedUserId || !selectedRoleId) return;
    setFeedback(null);
    try {
      await addMemberMutation.mutateAsync({
        usuarioId: selectedUserId,
        cargoId: selectedRoleId,
      });
      setSelectedUserId('');
      setUserSearchTerm('');
      setFeedback({ type: 'success', text: 'Membro adicionado à diretoria do Grêmio.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: resolveFriendlyError(err, 'Erro ao adicionar membro.'),
      });
    }
  };

  const handleChangeMemberRole = async (memberId: string, cargoId: string) => {
    setFeedback(null);
    try {
      await updateMemberMutation.mutateAsync({ id: memberId, payload: { cargoId } });
      setFeedback({ type: 'success', text: 'Cargo do membro atualizado.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: resolveFriendlyError(err, 'Erro ao alterar cargo do membro.'),
      });
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    setFeedback(null);
    try {
      await removeMemberMutation.mutateAsync(memberId);
      setConfirmRemoveMemberId(null);
      setFeedback({ type: 'success', text: 'Membro removido da diretoria.' });
    } catch (err) {
      setConfirmRemoveMemberId(null);
      setFeedback({
        type: 'error',
        text: resolveFriendlyError(err, 'Erro ao remover membro.'),
      });
    }
  };

  // --------------------------------------------------------------------------
  // Sub-aba 5: Avisos do Grêmio
  // --------------------------------------------------------------------------
  const [noticePage, setNoticePage] = useState(1);
  const [confirmDeleteNoticeId, setConfirmDeleteNoticeId] = useState<string | null>(null);
  const { data: gremioNoticesResponse, isLoading: isLoadingNotices } = useNotices(
    noticePage,
    'gremio'
  );
  const createNoticeMutation = useCreateGremioNotice();
  const deleteNoticeMutation = useDeleteGremioNotice();

  const noticeForm = useForm<CreateGremioNoticeInput>({
    resolver: zodResolver(createGremioNoticeSchema),
    defaultValues: {
      titulo: '',
      mensagem: '',
      badgeDestaque: 'Informativo',
      links: [],
    },
  });

  const handleCreateNotice = noticeForm.handleSubmit(async (values) => {
    setFeedback(null);
    try {
      await createNoticeMutation.mutateAsync(values);
      noticeForm.reset({
        titulo: '',
        mensagem: '',
        badgeDestaque: 'Informativo',
        links: [],
      });
      setFeedback({ type: 'success', text: 'Comunicado publicado no espaço do Grêmio.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: resolveFriendlyError(err, 'Erro ao publicar comunicado.'),
      });
    }
  });

  const handleDeleteNotice = async (noticeId: string) => {
    setFeedback(null);
    try {
      await deleteNoticeMutation.mutateAsync(noticeId);
      setConfirmDeleteNoticeId(null);
      setFeedback({ type: 'success', text: 'Comunicado excluído.' });
    } catch (err) {
      setConfirmDeleteNoticeId(null);
      setFeedback({
        type: 'error',
        text: resolveFriendlyError(err, 'Erro ao excluir comunicado.'),
      });
    }
  };

  if (!isOpen) return null;

  const gremioNotices = gremioNoticesResponse?.data || [];
  const noticesTotalPages = gremioNoticesResponse?.meta?.pagination?.totalPages || 1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-label="Gerenciar Grêmio Estudantil"
    >
      <div className="glass-panel w-full max-w-3xl max-h-[90vh] rounded-3xl shadow-2xl border border-slate-200/80 dark:border-slate-800 flex flex-col overflow-hidden">
        {/* Cabeçalho */}
        <div className="px-6 py-5 border-b border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-foreground truncate">
                Painel do Grêmio
              </h2>
              <p className="text-xs text-muted-foreground truncate">
                Personalize identidade visual, blocos, diretoria e comunicados.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Fechar painel"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-abas */}
        <div className="px-6 pt-4">
          <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-100/80 dark:bg-slate-900/60 border border-slate-200/60 dark:border-slate-800 overflow-x-auto no-scrollbar">
            {availableTabs.map(({ id, label, icon: Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setActiveTab(id);
                    setFeedback(null);
                  }}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                    isActive
                      ? 'bg-primary text-white shadow-md shadow-primary/20'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div
            className={`mx-6 mt-4 px-4 py-3 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 border ${
              feedback.type === 'success'
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                : 'bg-destructive/10 text-destructive border-destructive/20'
            }`}
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{feedback.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Conteúdo */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {activeTab === 'identidade' && (
            <div className="space-y-6">
              {/* Upload de Logo e Capa */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-background/40 flex items-center gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center overflow-hidden shrink-0">
                    {gremio.logoUrl ? (
                      <img
                        src={gremio.logoUrl}
                        alt={gremio.nome}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Award className="w-7 h-7 text-primary" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-xs font-bold text-foreground">Logo do Grêmio</h3>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      Recomendado: 512 × 512 px (1:1). JPEG, PNG ou WEBP até 5 MB.
                    </p>
                    <div className="flex flex-wrap items-center gap-2 mt-2.5">
                      <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-primary text-white text-[11px] font-bold cursor-pointer">
                        <ImagePlus className="w-3 h-3" />
                        <span>{uploadLogoMutation.isPending ? 'Enviando...' : 'Logo'}</span>
                        <input
                          type="file"
                          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                          className="hidden"
                          disabled={uploadLogoMutation.isPending}
                          onChange={(e) => handleLogoUpload(e.target.files?.[0])}
                        />
                      </label>
                      {gremio.logoUrl && (
                        <button
                          type="button"
                          onClick={handleLogoRemove}
                          disabled={removeLogoMutation.isPending}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-muted-foreground hover:text-destructive cursor-pointer"
                          aria-label="Remover logo"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-background/40 flex items-center gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center overflow-hidden shrink-0">
                    {gremio.capaUrl ? (
                      <img
                        src={gremio.capaUrl}
                        alt="Capa do Grêmio"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ImagePlus className="w-6 h-6 text-muted-foreground" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-xs font-bold text-foreground">Capa do Hero (Opcional)</h3>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      Recomendado: 1200 × 360 px (horizontal 3:1). Até 5 MB.
                    </p>
                    <div className="flex flex-wrap items-center gap-2 mt-2.5">
                      <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-primary text-white text-[11px] font-bold cursor-pointer">
                        <ImagePlus className="w-3 h-3" />
                        <span>{uploadCoverMutation.isPending ? 'Enviando...' : 'Capa'}</span>
                        <input
                          type="file"
                          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                          className="hidden"
                          disabled={uploadCoverMutation.isPending}
                          onChange={(e) => handleCoverUpload(e.target.files?.[0])}
                        />
                      </label>
                      {gremio.capaUrl && (
                        <button
                          type="button"
                          onClick={handleCoverRemove}
                          disabled={removeCoverMutation.isPending}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-muted-foreground hover:text-destructive cursor-pointer"
                          aria-label="Remover capa"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Formulário de Identidade + Paleta */}
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-bold text-foreground mb-2">
                    <Palette className="w-3.5 h-3.5 text-primary" />
                    <span>Paleta de Identidade da Chapa</span>
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {Object.values(GREMIO_THEMES).map((t) => {
                      const isSelected = selectedThemeColor === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => profileForm.setValue('temaCor', t.id)}
                          className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 transition-all cursor-pointer ${
                            isSelected
                              ? `${t.borderClass} ${t.softBgClass} text-foreground`
                              : 'border-slate-200/70 dark:border-slate-800 bg-background/40 text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <span className={`w-3.5 h-3.5 rounded-full ${t.swatchClass}`} />
                            <span>{t.label}</span>
                          </span>
                          {isSelected && <Check className={`w-3.5 h-3.5 ${t.accentTextClass}`} />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-foreground mb-1.5">
                      Nome da Entidade
                    </label>
                    <input
                      {...profileForm.register('nome')}
                      placeholder="Ex: Grêmio Estudantil"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-background/70 border border-slate-200 dark:border-slate-800 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                    />
                    {profileForm.formState.errors.nome && (
                      <p className="text-xs text-destructive mt-1">
                        {profileForm.formState.errors.nome.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-foreground mb-1.5">
                      Nome da Chapa / Gestão
                    </label>
                    <input
                      {...profileForm.register('nomeChapa')}
                      placeholder="Ex: Chapa Renova 2026"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-background/70 border border-slate-200 dark:border-slate-800 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-foreground mb-1.5">
                    Apresentação / Missão (máx. 400 caracteres)
                  </label>
                  <textarea
                    {...profileForm.register('bio')}
                    rows={3}
                    placeholder="Conte aos estudantes o que o Grêmio está construindo neste ano..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-background/70 border border-slate-200 dark:border-slate-800 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none"
                  />
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-foreground">
                      Links Oficiais (máx. 2)
                    </label>
                    {linkFields.length < 2 && (
                      <button
                        type="button"
                        onClick={() => appendLink({ titulo: '', url: '' })}
                        className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Adicionar link</span>
                      </button>
                    )}
                  </div>

                  {linkFields.map((field, index) => (
                    <div
                      key={field.id}
                      className="grid grid-cols-1 sm:grid-cols-[1fr_1.4fr_auto] gap-2 items-start"
                    >
                      <input
                        {...profileForm.register(`links.${index}.titulo`)}
                        placeholder="Ex: Instagram Oficial"
                        className="px-3 py-2 rounded-xl bg-background/70 border border-slate-200 dark:border-slate-800 text-xs text-foreground"
                      />
                      <input
                        {...profileForm.register(`links.${index}.url`)}
                        placeholder="https://..."
                        className="px-3 py-2 rounded-xl bg-background/70 border border-slate-200 dark:border-slate-800 text-xs text-foreground"
                      />
                      <button
                        type="button"
                        onClick={() => removeLink(index)}
                        className="p-2 rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                        aria-label="Remover link"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={updateProfileMutation.isPending}
                    className="px-5 py-2.5 rounded-xl bg-primary text-white text-xs font-bold shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50 cursor-pointer"
                  >
                    {updateProfileMutation.isPending ? 'Salvando...' : 'Salvar Identidade'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {activeTab === 'blocos' && (
            <form onSubmit={handleSaveProfile} className="space-y-6">
              {/* Toggles de Visibilidade */}
              <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-background/40 space-y-3">
                <h3 className="text-sm font-bold text-foreground">
                  Seções Visíveis no Espaço do Grêmio
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <label className="flex items-center gap-2 p-3 rounded-xl border border-slate-200/70 dark:border-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      {...profileForm.register('mostrarPilares')}
                      className="rounded accent-primary"
                    />
                    <span className="font-bold text-foreground">Pilares da Gestão</span>
                  </label>
                  <label className="flex items-center gap-2 p-3 rounded-xl border border-slate-200/70 dark:border-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      {...profileForm.register('mostrarDiretoria')}
                      className="rounded accent-primary"
                    />
                    <span className="font-bold text-foreground">Diretoria Atual</span>
                  </label>
                  <label className="flex items-center gap-2 p-3 rounded-xl border border-slate-200/70 dark:border-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      {...profileForm.register('mostrarOuvidoria')}
                      className="rounded accent-primary"
                    />
                    <span className="font-bold text-foreground">Canal de Sugestões</span>
                  </label>
                </div>
              </div>

              {/* Editor de Pilares (até 3) */}
              <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-background/40 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-foreground">
                      Pilares &amp; Propostas (máx. 3)
                    </h3>
                    <p className="text-[11px] text-muted-foreground">
                      Destaques em cards logo abaixo do banner do Grêmio.
                    </p>
                  </div>
                  {pillarFields.length < 3 && (
                    <button
                      type="button"
                      onClick={() => appendPillar({ titulo: '', descricao: '' })}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-primary/10 text-primary text-xs font-bold hover:bg-primary/20 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Adicionar Pilar</span>
                    </button>
                  )}
                </div>

                {pillarFields.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-3 text-center">
                    Nenhum pilar adicionado ainda.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {pillarFields.map((field, index) => (
                      <div
                        key={field.id}
                        className="p-3 rounded-xl border border-slate-200/70 dark:border-slate-800 bg-background/60 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-primary">
                            Pilar 0{index + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => removePillar(index)}
                            className="text-muted-foreground hover:text-destructive cursor-pointer"
                            aria-label="Remover pilar"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <input
                          {...profileForm.register(`pilares.${index}.titulo`)}
                          placeholder="Ex: Esporte & Interclasse"
                          className="w-full px-3 py-2 rounded-xl bg-background/80 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-foreground"
                        />
                        <textarea
                          {...profileForm.register(`pilares.${index}.descricao`)}
                          rows={2}
                          placeholder="Breve descrição da proposta ou frente de atuação..."
                          className="w-full px-3 py-2 rounded-xl bg-background/80 border border-slate-200 dark:border-slate-800 text-xs text-foreground resize-none"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Canal de Sugestões / Ouvidoria */}
              {mostrarOuvidoria && (
                <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-background/40 space-y-3">
                  <h3 className="text-sm font-bold text-foreground">
                    Configurar Canal de Sugestões / Ouvidoria
                  </h3>
                  <input
                    {...profileForm.register('ouvidoriaTitulo')}
                    placeholder="Título (ex: Envie sua ideia ao Grêmio)"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-background/70 border border-slate-200 dark:border-slate-800 text-xs text-foreground"
                  />
                  <textarea
                    {...profileForm.register('ouvidoriaDescricao')}
                    rows={2}
                    placeholder="Descrição curta convidando os alunos..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-background/70 border border-slate-200 dark:border-slate-800 text-xs text-foreground resize-none"
                  />
                  <div>
                    <input
                      {...profileForm.register('ouvidoriaUrl')}
                      placeholder="https://forms.gle/... ou link do canal"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-background/70 border border-slate-200 dark:border-slate-800 text-xs text-foreground"
                    />
                    {profileForm.formState.errors.ouvidoriaUrl && (
                      <p className="text-[11px] text-destructive mt-1">
                        {profileForm.formState.errors.ouvidoriaUrl.message}
                      </p>
                    )}
                  </div>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={updateProfileMutation.isPending}
                  className="px-5 py-2.5 rounded-xl bg-primary text-white text-xs font-bold shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50 cursor-pointer"
                >
                  {updateProfileMutation.isPending ? 'Salvando...' : 'Salvar Blocos'}
                </button>
              </div>
            </form>
          )}

          {activeTab === 'cargos' && (
            <div className="space-y-6">
              <form
                onSubmit={handleCreateRole}
                className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-background/40 space-y-4"
              >
                <h3 className="text-sm font-bold text-foreground">Criar Novo Cargo</h3>
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_110px] gap-3">
                  <div>
                    <input
                      {...roleForm.register('nome')}
                      placeholder="Ex: Vice-Presidente, Comunicação, Esportes..."
                      className="w-full px-3.5 py-2 rounded-xl bg-background/70 border border-slate-200 dark:border-slate-800 text-xs text-foreground"
                    />
                    {roleForm.formState.errors.nome && (
                      <p className="text-[11px] text-destructive mt-1">
                        {roleForm.formState.errors.nome.message}
                      </p>
                    )}
                  </div>
                  <input
                    type="number"
                    {...roleForm.register('ordem')}
                    min={0}
                    max={999}
                    placeholder="Ordem"
                    className="w-full px-3.5 py-2 rounded-xl bg-background/70 border border-slate-200 dark:border-slate-800 text-xs text-foreground"
                    title="Ordem de exibição na diretoria"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <label className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200/70 dark:border-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      {...roleForm.register('podePublicarAvisos')}
                      className="rounded accent-primary"
                    />
                    <span className="font-medium text-foreground">
                      Publicar e excluir avisos do Grêmio
                    </span>
                  </label>
                  <label className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200/70 dark:border-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      {...roleForm.register('podeCriarEnquetes')}
                      className="rounded accent-primary"
                    />
                    <span className="font-medium text-foreground">
                      Criar e encerrar enquetes
                    </span>
                  </label>
                  <label className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200/70 dark:border-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      {...roleForm.register('podeEditarPerfil')}
                      className="rounded accent-primary"
                    />
                    <span className="font-medium text-foreground">
                      Editar identidade, paleta e blocos
                    </span>
                  </label>
                  <label className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200/70 dark:border-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      {...roleForm.register('podeGerenciarMembros')}
                      className="rounded accent-primary"
                    />
                    <span className="font-medium text-foreground">
                      Gerenciar cargos e membros
                    </span>
                  </label>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={createRoleMutation.isPending}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold shadow-md shadow-primary/20 cursor-pointer disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{createRoleMutation.isPending ? 'Criando...' : 'Criar Cargo'}</span>
                  </button>
                </div>
              </form>

              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Cargos Configurados ({gremio.cargos.length})
                </h3>
                {gremio.cargos.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-4 text-center">
                    Nenhum cargo criado ainda. Crie o primeiro cargo acima para vincular membros.
                  </p>
                ) : (
                  gremio.cargos.map((role: GremioRoleDTO) => (
                    <div
                      key={role.id}
                      className="p-3.5 rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-background/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm font-bold text-foreground">{role.nome}</p>
                        <div className="flex flex-wrap gap-1.5 mt-1.5">
                          {role.podePublicarAvisos && (
                            <span className="px-2 py-0.5 rounded-md bg-primary/10 text-primary text-[10px] font-bold">
                              Avisos
                            </span>
                          )}
                          {role.podeCriarEnquetes && (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold">
                              Enquetes
                            </span>
                          )}
                          {role.podeEditarPerfil && (
                            <span className="px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400 text-[10px] font-bold">
                              Perfil
                            </span>
                          )}
                          {role.podeGerenciarMembros && (
                            <span className="px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[10px] font-bold">
                              Membros
                            </span>
                          )}
                        </div>
                      </div>

                      {confirmDeleteRoleId === role.id ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleDeleteRole(role.id)}
                            disabled={deleteRoleMutation.isPending}
                            className="px-3 py-1.5 rounded-lg bg-destructive text-white text-xs font-bold cursor-pointer"
                          >
                            Confirmar
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteRoleId(null)}
                            className="px-2.5 py-1.5 rounded-lg text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteRoleId(role.id)}
                          className="p-2 rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors self-end sm:self-center cursor-pointer"
                          aria-label={`Excluir cargo ${role.nome}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'membros' && (
            <div className="space-y-6">
              <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-background/40 space-y-3">
                <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-primary" />
                  <span>Adicionar Membro à Diretoria</span>
                </h3>

                {gremio.cargos.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Crie ao menos um cargo na aba &quot;Cargos&quot; antes de adicionar membros.
                  </p>
                ) : (
                  <div className="space-y-3">
                    <div className="relative">
                      <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        value={userSearchTerm}
                        onChange={(e) => setUserSearchTerm(e.target.value)}
                        placeholder="Buscar estudante pelo nome (mín. 2 letras)..."
                        className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-background/70 border border-slate-200 dark:border-slate-800 text-xs text-foreground"
                      />
                    </div>

                    {isSearchingUsers && (
                      <p className="text-xs text-muted-foreground">Buscando estudantes...</p>
                    )}

                    {searchedUsers.length > 0 && (
                      <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-200/70 dark:border-slate-800 divide-y divide-slate-200/50 dark:divide-slate-800">
                        {searchedUsers.map((u) => {
                          const isSelected = selectedUserId === u.id;
                          return (
                            <button
                              key={u.id}
                              type="button"
                              onClick={() => setSelectedUserId(u.id)}
                              className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between transition-colors cursor-pointer ${
                                isSelected
                                  ? 'bg-primary/10 text-primary font-bold'
                                  : 'hover:bg-slate-100/70 dark:hover:bg-slate-800/60'
                              }`}
                            >
                              <span>{u.nome}</span>
                              <span className="text-[11px] text-muted-foreground">
                                {u.turmaNome || 'Sem turma'}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row gap-2">
                      <select
                        value={selectedRoleId}
                        onChange={(e) => setSelectedRoleId(e.target.value)}
                        className="flex-1 px-3 py-2.5 rounded-xl bg-background/70 border border-slate-200 dark:border-slate-800 text-xs text-foreground"
                      >
                        <option value="">Selecione um cargo...</option>
                        {gremio.cargos.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.nome}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={handleAddMember}
                        disabled={
                          !selectedUserId || !selectedRoleId || addMemberMutation.isPending
                        }
                        className="px-4 py-2.5 rounded-xl bg-primary text-white text-xs font-bold shadow-md shadow-primary/20 disabled:opacity-50 cursor-pointer"
                      >
                        {addMemberMutation.isPending ? 'Adicionando...' : 'Vincular Membro'}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Membros Atuais ({gremio.membros.length})
                </h3>
                {gremio.membros.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-4 text-center">
                    Nenhum membro vinculado ainda além do líder principal.
                  </p>
                ) : (
                  gremio.membros.map((m) => (
                    <div
                      key={m.id}
                      className="p-3.5 rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-background/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-foreground truncate">{m.nome}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {m.turmaNome || 'Sem turma'}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <select
                          value={m.cargoId}
                          onChange={(e) => handleChangeMemberRole(m.id, e.target.value)}
                          className="px-2.5 py-1.5 rounded-xl bg-background/80 border border-slate-200 dark:border-slate-800 text-xs text-foreground"
                        >
                          {gremio.cargos.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.nome}
                            </option>
                          ))}
                        </select>

                        {confirmRemoveMemberId === m.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleRemoveMember(m.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-destructive text-white text-xs font-bold cursor-pointer"
                            >
                              Remover
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmRemoveMemberId(null)}
                              className="px-2 py-1.5 rounded-lg text-xs text-muted-foreground cursor-pointer"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveMemberId(m.id)}
                            className="p-2 rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                            aria-label={`Remover ${m.nome}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'avisos' && (
            <div className="space-y-6">
              <form
                onSubmit={handleCreateNotice}
                className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-background/40 space-y-4"
              >
                <h3 className="text-sm font-bold text-foreground">
                  Publicar Comunicado do Grêmio
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_160px] gap-3">
                  <div>
                    <input
                      {...noticeForm.register('titulo')}
                      placeholder="Título do comunicado ou campanha"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-background/70 border border-slate-200 dark:border-slate-800 text-xs text-foreground"
                    />
                    {noticeForm.formState.errors.titulo && (
                      <p className="text-[11px] text-destructive mt-1">
                        {noticeForm.formState.errors.titulo.message}
                      </p>
                    )}
                  </div>
                  <select
                    {...noticeForm.register('badgeDestaque')}
                    className="px-3 py-2.5 rounded-xl bg-background/70 border border-slate-200 dark:border-slate-800 text-xs text-foreground"
                  >
                    <option value="Informativo">Informativo</option>
                    <option value="Evento">Evento</option>
                    <option value="Urgente">Urgente</option>
                  </select>
                </div>

                <div>
                  <textarea
                    {...noticeForm.register('mensagem')}
                    rows={3}
                    placeholder="Escreva os detalhes do comunicado para todos os estudantes..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-background/70 border border-slate-200 dark:border-slate-800 text-xs text-foreground resize-none"
                  />
                  {noticeForm.formState.errors.mensagem && (
                    <p className="text-[11px] text-destructive mt-1">
                      {noticeForm.formState.errors.mensagem.message}
                    </p>
                  )}
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={createNoticeMutation.isPending}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold shadow-md shadow-primary/20 cursor-pointer disabled:opacity-50"
                  >
                    <Megaphone className="w-3.5 h-3.5" />
                    <span>
                      {createNoticeMutation.isPending ? 'Publicando...' : 'Publicar Aviso'}
                    </span>
                  </button>
                </div>
              </form>

              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Avisos Publicados pelo Grêmio
                </h3>
                {isLoadingNotices ? (
                  <div className="space-y-2 animate-pulse">
                    <div className="h-14 rounded-xl bg-slate-200/70 dark:bg-slate-800/70" />
                    <div className="h-14 rounded-xl bg-slate-200/70 dark:bg-slate-800/70" />
                  </div>
                ) : gremioNotices.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-4 text-center">
                    Nenhum aviso publicado pelo Grêmio ainda.
                  </p>
                ) : (
                  <>
                    {gremioNotices.map((n: NoticeDTO) => (
                      <div
                        key={n.id}
                        className="p-3.5 rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-background/40 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-foreground truncate">
                            {n.titulo}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {n.badgeDestaque} ·{' '}
                            {new Date(n.dataPostagem).toLocaleDateString('pt-BR')}
                          </p>
                        </div>

                        {confirmDeleteNoticeId === n.id ? (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleDeleteNotice(n.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-destructive text-white text-xs font-bold cursor-pointer"
                            >
                              Excluir
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteNoticeId(null)}
                              className="px-2 py-1.5 rounded-lg text-xs text-muted-foreground cursor-pointer"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteNoticeId(n.id)}
                            className="p-2 rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors shrink-0 cursor-pointer"
                            aria-label={`Excluir aviso ${n.titulo}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}

                    {noticesTotalPages > 1 && (
                      <div className="flex items-center justify-between pt-2 text-xs">
                        <button
                          type="button"
                          disabled={noticePage <= 1}
                          onClick={() => setNoticePage((p) => Math.max(1, p - 1))}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 disabled:opacity-40 cursor-pointer"
                        >
                          Anterior
                        </button>
                        <span className="text-muted-foreground font-semibold">
                          Página {noticePage} de {noticesTotalPages}
                        </span>
                        <button
                          type="button"
                          disabled={noticePage >= noticesTotalPages}
                          onClick={() =>
                            setNoticePage((p) => Math.min(noticesTotalPages, p + 1))
                          }
                          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 disabled:opacity-40 cursor-pointer"
                        >
                          Próxima
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
