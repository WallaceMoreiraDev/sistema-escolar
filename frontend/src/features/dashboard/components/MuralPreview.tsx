import { useNavigate, Link } from 'react-router-dom';
import { getNoticeTypeConfig, getSenderIcon } from '../../mural/utils/noticeUtils';
import { useNotices } from '../../mural/hooks/useNotices';
import { NoticeDTO } from '@shared/types';

export function MuralPreview() {
  const navigate = useNavigate();
  // Busca a primeira página de avisos para preview no dashboard
  const { data: response, isLoading } = useNotices(1);
  const notices = response?.data || [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-xl font-bold text-slate-900 dark:text-white">Avisos Recentes da Escola</h3>
        <Link to="/app/mural" className="text-sm font-medium text-primary hover:text-primary/80 transition-colors">
          Ver todos os avisos &rarr;
        </Link>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={`skeleton-${i}`} className="glass-card p-5 relative overflow-hidden animate-pulse flex flex-col h-48">
              <div className="flex items-center gap-2 mb-3">
                <div className="h-5 bg-slate-200 dark:bg-slate-800 rounded-full w-20"></div>
                <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-16"></div>
              </div>
              <div className="h-6 bg-slate-200 dark:bg-slate-800 rounded w-3/4 mb-2"></div>
              <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-full mb-1"></div>
              <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-2/3 mb-4"></div>
              
              <div className="flex items-center gap-2 mt-auto pt-4 border-t border-slate-100 dark:border-slate-800/50">
                <div className="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-800"></div>
                <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-24"></div>
              </div>
            </div>
          ))
        ) : notices.length === 0 ? (
          <div className="col-span-full p-8 text-center text-slate-500 dark:text-slate-400 glass-card rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 font-medium">
            Nenhum aviso escolar recente no momento.
          </div>
        ) : (
          notices.slice(0, 3).map((notice: NoticeDTO) => {
            const typeConfig = getNoticeTypeConfig(notice.badgeDestaque);
            const icon = getSenderIcon(notice.remetente);
            return (
              <div 
                key={notice.id}
                onClick={() => navigate(`/app/mural/aviso/${notice.id}`)}
                className="glass-card p-5 relative overflow-hidden group cursor-pointer hover:shadow-lg transition-all flex flex-col"
              >
                <div className={`absolute top-0 left-0 w-1 h-full ${typeConfig.borderClass}`}></div>
                <div className="flex items-center gap-2 mb-3">
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${typeConfig.badgeClass}`}>
                    {notice.badgeDestaque}
                  </span>
                  <span className="text-xs text-slate-400">
                    {new Date(notice.dataPostagem).toLocaleDateString('pt-BR')}
                  </span>
                </div>
                <h4 className="font-bold text-slate-900 dark:text-white line-clamp-1 mb-2 group-hover:text-primary transition-colors">
                  {notice.titulo}
                </h4>
                <p className="text-sm text-slate-500 dark:text-slate-400 line-clamp-2 mb-4">
                  {notice.mensagem}
                </p>
                
                <div className="flex items-center gap-2 mt-auto pt-4 border-t border-slate-100 dark:border-slate-800/50">
                  <div className="w-6 h-6 rounded-full flex items-center justify-center bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    <div className="scale-75">{icon}</div>
                  </div>
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                    {notice.remetente}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
