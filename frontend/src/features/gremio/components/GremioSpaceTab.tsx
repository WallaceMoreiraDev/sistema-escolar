import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Award,
  ChevronLeft,
  ChevronRight,
  Compass,
  ExternalLink,
  EyeOff,
  Link2,
  MessageSquarePlus,
  Paperclip,
  Settings2,
  Users,
} from 'lucide-react';
import { GremioProfileDTO, NoticeDTO } from '@shared/types';
import { useNotices } from '@/features/mural/hooks/useNotices';
import { getNoticeTypeConfig, getSenderIcon } from '@/features/mural/utils/noticeUtils';
import { getGremioTheme } from '../utils/gremioTheme';
import { GremioManagementModal } from './GremioManagementModal';

interface GremioSpaceTabProps {
  gremio: GremioProfileDTO;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'G';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function GremioSpaceTab({ gremio }: GremioSpaceTabProps) {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [isManageOpen, setIsManageOpen] = useState(false);

  const theme = getGremioTheme(gremio.temaCor);

  const {
    data: response,
    isLoading,
    isError,
    isPlaceholderData,
  } = useNotices(page, 'gremio');

  const notices = response?.data || [];
  const totalPages = response?.meta?.pagination?.totalPages || 1;
  const isPageLoading = isLoading || isPlaceholderData;

  const { minhasPermissoes } = gremio;
  const canManage =
    minhasPermissoes.podeEditarPerfil ||
    minhasPermissoes.podeGerenciarMembros ||
    minhasPermissoes.podePublicarAvisos;

  const hasDirectoryPeople = Boolean(gremio.liderPrincipalNome || gremio.membros.length > 0);
  const showPilaresBlock = gremio.mostrarPilares && gremio.pilares.length > 0;
  const showDiretoriaBlock = gremio.mostrarDiretoria && hasDirectoryPeople;
  const showOuvidoriaBlock = gremio.mostrarOuvidoria && Boolean(gremio.ouvidoriaUrl);

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Banner discreto quando o espaço ainda está oculto para alunos comuns */}
      {!gremio.ativo && (
        <div className="glass px-4 py-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 flex items-center gap-3 text-xs font-semibold text-amber-700 dark:text-amber-300">
          <EyeOff className="w-4 h-4 shrink-0" />
          <span>
            Modo rascunho: o Espaço do Grêmio está oculto para os alunos até que um Administrador o ative no Painel Admin.
          </span>
        </div>
      )}

      {/* Hero Dinâmico do Grêmio com Identidade Visual Própria */}
      <section
        className={`glass-panel rounded-3xl relative overflow-hidden border ${theme.borderClass}`}
      >
        {/* Capa opcional de fundo */}
        {gremio.capaUrl && (
          <div className="h-36 sm:h-44 w-full relative overflow-hidden">
            <img
              src={gremio.capaUrl}
              alt={`Capa de ${gremio.nome}`}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-background/95 via-background/40 to-transparent" />
          </div>
        )}

        {/* Glows na paleta da chapa */}
        <div
          className={`absolute -top-24 -right-24 w-64 h-64 rounded-full ${theme.glowClass} blur-3xl pointer-events-none`}
        />
        <div
          className={`absolute -bottom-24 -left-24 w-56 h-56 rounded-full ${theme.glowClass} blur-3xl pointer-events-none opacity-60`}
        />

        <div
          className={`relative p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 ${
            gremio.capaUrl ? '-mt-14 sm:-mt-16' : ''
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-end gap-5 min-w-0">
            <div
              className={`w-20 h-20 sm:w-24 sm:h-24 rounded-3xl ${theme.softBgClass} border-2 ${theme.borderClass} bg-background/80 backdrop-blur-md shadow-xl flex items-center justify-center overflow-hidden shrink-0`}
            >
              {gremio.logoUrl ? (
                <img
                  src={gremio.logoUrl}
                  alt={gremio.nome}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Award className={`w-10 h-10 ${theme.accentTextClass}`} />
              )}
            </div>

            <div className="min-w-0 space-y-2">
              {gremio.nomeChapa ? (
                <div className="space-y-1">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-widest border ${theme.badgeClass}`}
                  >
                    {gremio.nome}
                  </span>
                  <h2 className="text-2xl sm:text-4xl font-extrabold text-foreground tracking-tight leading-tight">
                    {gremio.nomeChapa}
                  </h2>
                </div>
              ) : (
                <h2 className="text-2xl sm:text-4xl font-extrabold text-foreground tracking-tight leading-tight">
                  {gremio.nome}
                </h2>
              )}

              <p className="text-sm text-muted-foreground leading-relaxed max-w-2xl">
                {gremio.bio ||
                  'Canal oficial de comunicação, projetos e representação estudantil da escola.'}
              </p>

              {gremio.links && gremio.links.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {gremio.links.map((link, idx) => (
                    <a
                      key={idx}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-background/80 hover:bg-background border border-slate-200/80 dark:border-slate-700/80 text-foreground transition-all hover:scale-105 active:scale-95"
                    >
                      <Link2 className={`w-3.5 h-3.5 ${theme.accentTextClass}`} />
                      <span>{link.titulo}</span>
                      <ExternalLink className="w-3 h-3 opacity-60" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>

          {canManage && (
            <button
              type="button"
              onClick={() => setIsManageOpen(true)}
              className={`px-5 py-3 rounded-2xl text-xs sm:text-sm font-bold shadow-lg hover:scale-105 active:scale-95 transition-all flex items-center justify-center gap-2 shrink-0 cursor-pointer ${theme.buttonClass}`}
            >
              <Settings2 className="w-4 h-4" />
              <span>Gerenciar Grêmio</span>
            </button>
          )}
        </div>
      </section>

      {/* Bloco Modular 1: Pilares & Propostas da Gestão */}
      {showPilaresBlock && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Compass className={`w-5 h-5 ${theme.accentTextClass}`} />
            <h3 className="text-lg font-extrabold text-foreground">Pilares da Gestão</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {gremio.pilares.map((pilar, idx) => (
              <div
                key={idx}
                className={`glass-card p-5 rounded-2xl border ${theme.borderClass} space-y-2`}
              >
                <span
                  className={`inline-flex items-center justify-center w-8 h-8 rounded-xl text-xs font-extrabold ${theme.softBgClass} ${theme.accentTextClass}`}
                >
                  0{idx + 1}
                </span>
                <h4 className="text-base font-bold text-foreground">{pilar.titulo}</h4>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  {pilar.descricao}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Bloco Modular 2: Canal de Sugestões / Ouvidoria */}
      {showOuvidoriaBlock && gremio.ouvidoriaUrl && (
        <section
          className={`glass-card p-6 rounded-3xl border ${theme.borderClass} relative overflow-hidden`}
        >
          <div
            className={`absolute -right-12 -top-12 w-40 h-40 rounded-full ${theme.glowClass} blur-2xl pointer-events-none`}
          />
          <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div
                className={`w-12 h-12 rounded-2xl ${theme.softBgClass} ${theme.accentTextClass} flex items-center justify-center shrink-0`}
              >
                <MessageSquarePlus className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base sm:text-lg font-extrabold text-foreground">
                  {gremio.ouvidoriaTitulo || 'Envie sua ideia ao Grêmio'}
                </h3>
                <p className="text-xs sm:text-sm text-muted-foreground max-w-xl leading-relaxed">
                  {gremio.ouvidoriaDescricao ||
                    'Tem alguma sugestão de evento, melhoria para a escola ou quer participar de um projeto? Fale diretamente com a gestão.'}
                </p>
              </div>
            </div>
            <a
              href={gremio.ouvidoriaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl text-xs font-bold shadow-lg hover:scale-105 active:scale-95 transition-all shrink-0 ${theme.buttonClass}`}
            >
              <span>Enviar Sugestão</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </section>
      )}

      {/* Bloco Modular 3: Diretoria Atual em Cards */}
      {showDiretoriaBlock && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Users className={`w-5 h-5 ${theme.accentTextClass}`} />
            <h3 className="text-lg font-extrabold text-foreground">Diretoria Atual</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {gremio.liderPrincipalNome && (
              <div
                className={`glass-card p-4 rounded-2xl border ${theme.borderClass} flex items-center gap-3`}
              >
                <div
                  className={`w-11 h-11 rounded-2xl ${theme.softBgClass} ${theme.accentTextClass} font-extrabold text-sm flex items-center justify-center shrink-0`}
                >
                  {getInitials(gremio.liderPrincipalNome)}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-foreground truncate">
                    {gremio.liderPrincipalNome}
                  </p>
                  <p className={`text-xs font-bold truncate ${theme.accentTextClass}`}>
                    Responsável Principal
                  </p>
                </div>
              </div>
            )}

            {gremio.membros.map((m) => (
              <div
                key={m.id}
                className="glass-card p-4 rounded-2xl flex items-center gap-3"
              >
                <div
                  className={`w-11 h-11 rounded-2xl ${theme.softBgClass} ${theme.accentTextClass} font-extrabold text-sm flex items-center justify-center shrink-0`}
                >
                  {getInitials(m.nome)}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-foreground truncate">{m.nome}</p>
                  <p className="text-xs font-semibold text-muted-foreground truncate">
                    {m.cargoNome}
                    {m.turmaNome ? ` · ${m.turmaNome}` : ''}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Comunicados e Campanhas do Grêmio */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-extrabold text-foreground">Comunicados do Grêmio</h3>
        </div>

        {isPageLoading ? (
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={`sk-gremio-${i}`}
                className="glass-card p-6 rounded-2xl animate-pulse space-y-3"
              >
                <div className="flex justify-between">
                  <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-32" />
                  <div className="h-5 bg-slate-200 dark:bg-slate-800 rounded-full w-20" />
                </div>
                <div className="h-6 bg-slate-200 dark:bg-slate-800 rounded w-2/3" />
                <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-full" />
              </div>
            ))}
          </div>
        ) : isError ? (
          <div className="glass-card p-8 rounded-2xl text-center text-destructive font-bold text-sm">
            Erro ao carregar comunicados do Grêmio.
          </div>
        ) : notices.length === 0 ? (
          <div className="glass-card p-10 rounded-2xl text-center space-y-2">
            <Award className={`w-8 h-8 mx-auto opacity-60 ${theme.accentTextClass}`} />
            <p className="text-sm font-bold text-foreground">
              Nenhum comunicado publicado pelo Grêmio ainda.
            </p>
            <p className="text-xs text-muted-foreground">
              Novas campanhas, eventos e avisos da gestão estudantil aparecerão aqui.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {notices.map((notice: NoticeDTO) => {
              const typeConfig = getNoticeTypeConfig(notice.badgeDestaque);
              const icon = getSenderIcon(notice.remetente);
              const hasLinks = notice.links && notice.links.length > 0;
              const attachmentsCount = notice.anexos?.length || 0;

              return (
                <article
                  key={notice.id}
                  onClick={() => navigate(`/app/mural/aviso/${notice.id}`)}
                  className="glass-card p-6 rounded-2xl relative overflow-hidden cursor-pointer group"
                >
                  <div className={`absolute top-0 left-0 w-1 h-full ${typeConfig.borderClass}`} />

                  <div className="flex justify-between items-start gap-2 mb-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center ${theme.softBgClass} ${theme.accentTextClass} shrink-0`}
                      >
                        {icon}
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-bold text-foreground group-hover:text-primary transition-colors truncate">
                          {notice.remetente}
                        </h4>
                        <p className="text-xs text-muted-foreground">
                          {new Date(notice.dataPostagem).toLocaleDateString('pt-BR')}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {attachmentsCount > 0 && (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md ${theme.softBgClass} ${theme.accentTextClass} text-[11px] font-semibold`}
                        >
                          <Paperclip className="w-3 h-3" />
                          <span>{attachmentsCount}</span>
                        </span>
                      )}
                      <span
                        className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest ${typeConfig.badgeClass}`}
                      >
                        {notice.badgeDestaque}
                      </span>
                    </div>
                  </div>

                  <h3 className="text-lg sm:text-xl font-bold text-foreground mb-2">
                    {notice.titulo}
                  </h3>
                  <p className="text-sm text-muted-foreground line-clamp-2 leading-relaxed">
                    {notice.mensagem}
                  </p>

                  {hasLinks && (
                    <div className="flex items-center gap-2 mt-4 pt-3 border-t border-slate-200/50 dark:border-slate-800/60 flex-wrap">
                      {notice.links.map((link, idx) => (
                        <span
                          key={idx}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border max-w-[220px] ${theme.badgeClass}`}
                        >
                          <Link2 className="w-3 h-3 shrink-0" />
                          <span className="truncate">{link.titulo}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}

            {totalPages > 1 && (
              <div className="p-4 flex justify-between items-center glass rounded-2xl">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-foreground hover:bg-slate-200/60 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Anterior</span>
                </button>
                <span className="text-xs font-bold text-muted-foreground">
                  Página {page} de {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-foreground hover:bg-slate-200/60 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                >
                  <span>Próxima</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      <GremioManagementModal
        isOpen={isManageOpen}
        onClose={() => setIsManageOpen(false)}
        gremio={gremio}
      />
    </div>
  );
}
