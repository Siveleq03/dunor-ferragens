import React from 'react';
import { 
  Layers, ShoppingCart, Users, Package, FileText, 
  HelpCircle, Receipt, ShieldCheck, X, Menu, Settings, Briefcase, LogOut
} from 'lucide-react';
import { User, CashSession } from '../types';

interface SidebarProps {
  ativo: string;
  onChange: (aba: string) => void;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  usuarioLogado: User | null;
  currentSession: CashSession | null;
  onLogout: () => void;
  onChangePasswordClick: () => void;
}

export const menuItens = [
  { id: 'Painel', label: 'Painel Inicial', icon: Layers },
  { id: 'Caixa', label: 'Caixa', icon: ShoppingCart },
  { id: 'Clientes', label: 'Clientes', icon: Users },
  { id: 'Estoque', label: 'Estoque Disponível', icon: Package },
  { id: 'Gestao', label: 'Gestão', icon: Briefcase },
  { id: 'Relatorios', label: 'Relatório', icon: FileText }
];

export function Sidebar({ 
  ativo, 
  onChange, 
  sidebarOpen, 
  setSidebarOpen,
  usuarioLogado,
  currentSession,
  onLogout,
  onChangePasswordClick
}: SidebarProps) {
  if (!sidebarOpen) return null;

  const isAdmin = usuarioLogado?.cargo === 'admin';
  const visibleItems = [...menuItens];
  if (isAdmin) {
    visibleItems.push({ id: 'CentralAdmin', label: 'Central Admin', icon: ShieldCheck });
  }

  return (
    <aside id="sidebar-as-menu" className="w-full md:w-64 bg-white p-5 rounded-3xl shadow-xl shadow-slate-200/50 border border-slate-200/50 flex flex-col gap-1.5 animate-in fade-in slide-in-from-left duration-300 shrink-0 md:sticky md:top-6 md:max-h-[calc(100vh-3rem)] md:overflow-y-auto z-30">
      <div className="flex items-center justify-between md:hidden mb-3.5 pb-2 border-b border-slate-100">
        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Navegação</span>
        <button 
          onClick={() => setSidebarOpen(false)} 
          className="p-1 px-2.5 bg-slate-100 hover:bg-slate-200 text-slate-650 rounded-lg text-xs font-bold"
        >
          Fechar
        </button>
      </div>

      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-3 mb-3">Menu Principal</p>
      
      {visibleItems.map((item) => {
        const IconComponent = item.icon;
        const isSelected = ativo === item.id;
        return (
          <button 
            key={item.id}
            id={`nav-${item.id.toLowerCase()}`}
            onClick={() => { 
              onChange(item.id); 
              setSidebarOpen(false); 
            }}
            className={`flex items-center gap-3 px-4 py-3 rounded-2xl text-[13px] font-bold tracking-wide transition-all ${
              isSelected 
                ? 'bg-dunor-blue text-white shadow-xl shadow-dunor-blue/15 border-l-4 border-dunor-red scale-[1.01]' 
                : 'text-slate-600 hover:bg-slate-50 hover:text-dunor-blue'
            }`}
          >
            <IconComponent className="w-4 h-4 shrink-0" /> {item.label}
          </button>
        );
      })}

      <div className="mt-6 pt-6 border-t border-slate-100 text-center flex flex-col items-center gap-2.5">
        <div>
          <span className="text-[10px] text-slate-400 font-bold block mb-2 uppercase tracking-widest">Estado do Caixa</span>
          {currentSession ? (
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-full shadow-sm animate-pulse">
              <span className="w-2 h-2 bg-emerald-500 rounded-full animate-ping"></span> CAIXA #{currentSession.sessionNumber} ABERTO
            </span>
          ) : (
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-bold text-slate-500 bg-slate-100 border border-slate-200 rounded-full shadow-sm">
              <span className="w-2 h-2 bg-slate-400 rounded-full"></span> FECHADO / ADORMECIDO
            </span>
          )}
        </div>
      </div>

      <div className="mt-4 pt-4 border-t border-slate-100">
        <div className="text-[11px] font-black text-amber-600 uppercase tracking-widest text-left px-1 mb-2">
          OPERADOR: {usuarioLogado ? usuarioLogado.name.toUpperCase() : 'SISTEMA'}
        </div>
        <button 
          type="button"
          onClick={onChangePasswordClick}
          className="w-full px-4 py-3 mb-2 bg-slate-50 hover:bg-slate-100 text-slate-800 border border-slate-200 hover:border-slate-300 rounded-2xl text-[11px] font-extrabold uppercase tracking-wide flex items-center justify-start gap-2.5 transition-all cursor-pointer shadow-sm select-none"
        >
          <Settings className="w-4 h-4 text-slate-500 shrink-0" /> ALTERAR SENHA / PIN
        </button>
        <button 
          onClick={onLogout}
          className="w-full px-4 py-3 bg-slate-900 hover:bg-slate-800 text-[#FF7676] rounded-2xl text-[11px] font-extrabold uppercase tracking-wide flex items-center justify-start gap-2.5 transition-all cursor-pointer shadow-md border border-slate-800 select-none"
        >
          <LogOut className="w-4 h-4 text-[#FF7676] shrink-0" /> LOGOUT / TROCAR USUÁRIO
        </button>
      </div>
    </aside>
  );
}
