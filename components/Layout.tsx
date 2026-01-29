
import React, { useState } from 'react';
import { LayoutDashboard, FileText, BookOpen, LogOut, Award, Settings, Menu, X, ChevronRight, Sparkles } from 'lucide-react';
import { ViewState } from '../types';
import { EchoLogo } from './Logo';
import { auth } from '../services/auth';

interface LayoutProps {
  children: React.ReactNode;
  currentView: ViewState;
  onChangeView: (view: ViewState) => void;
  onLogout: () => void;
  userEmail?: string;
  userName?: string;
}

export const Layout: React.FC<LayoutProps> = ({ children, currentView, onChangeView, onLogout, userEmail, userName }) => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const NavItem = ({ view, icon: Icon, label }: { view: ViewState; icon: any; label: string }) => (
    <button
      onClick={() => {
        console.log('NavItem clicked:', label, 'view:', view);
        onChangeView(view);
        setIsMobileMenuOpen(false);
      }}
      className={`flex items-center justify-between w-full p-4 rounded-2xl transition-all duration-300 group ${currentView === view
        ? 'bg-slate-900 text-white shadow-xl'
        : 'text-slate-500 hover:bg-slate-100/80 hover:text-slate-900'
        }`}
    >
      <div className="flex items-center space-x-4">
        <Icon size={20} strokeWidth={currentView === view ? 3 : 2} />
        <span className={`font-bold tracking-tight text-sm ${currentView === view ? 'text-white' : 'text-slate-600'}`}>{label}</span>
      </div>
      {currentView === view && <ChevronRight size={14} className="opacity-60" />}
    </button>
  );

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-white">
      <div className="p-8 pb-4 flex items-center space-x-4">
        <EchoLogo size={40} />
        <span className="text-xl font-black text-slate-900 tracking-tighter uppercase italic">EchoLearn</span>
      </div>
      <nav className="flex-1 px-6 space-y-2 py-8 overflow-y-auto">
        <p className="px-4 text-[9px] font-black text-slate-400 uppercase tracking-[0.3em] mb-4">Main</p>
        <NavItem view={ViewState.DASHBOARD} icon={LayoutDashboard} label="Dashboard" />
        <NavItem view={ViewState.NOTES_UPLOAD} icon={FileText} label="Library & OCR" />
        <p className="px-4 text-[9px] font-black text-slate-400 uppercase tracking-[0.3em] mb-4 mt-8">Learn</p>
        <NavItem view={ViewState.STUDY_SESSION} icon={BookOpen} label="Live Session" />
        <NavItem view={ViewState.QUIZ} icon={Award} label="Adaptive Quiz" />
        <NavItem view={ViewState.ASK_ANYTHING} icon={Sparkles} label="Ask Anything" />
        <p className="px-4 text-[9px] font-black text-slate-400 uppercase tracking-[0.3em] mb-4 mt-8">Account</p>
        <NavItem view={ViewState.PROFILE} icon={Settings} label="Profile" />
      </nav>
      <div className="p-6 border-t border-slate-100 bg-slate-50/40">
        <div className="flex items-center space-x-4 px-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-700 font-black border-2 border-white shadow-sm text-base">
            {userName ? userName[0].toUpperCase() : 'U'}
          </div>
          <div className="overflow-hidden">
            <p className="text-xs font-black text-slate-900 truncate tracking-tight">{userName || "Learner"}</p>
            <p className="text-[10px] font-bold text-slate-400 truncate tracking-tight">{userEmail}</p>
          </div>
        </div>
        <button
          onClick={onLogout}
          className="flex items-center space-x-3 w-full p-4 text-slate-500 hover:bg-red-50 hover:text-red-600 rounded-2xl transition-all text-[10px] font-black uppercase tracking-widest"
        >
          <LogOut size={16} />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="w-72 hidden lg:flex flex-col z-20 border-r border-slate-200">
        <SidebarContent />
      </aside>

      {/* Mobile Sidebar Overlay */}
      {isMobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-black/60 z-[60] backdrop-blur-sm transition-opacity lg:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Mobile Drawer */}
      <aside className={`fixed top-0 left-0 bottom-0 w-80 bg-white z-[70] transition-transform duration-300 lg:hidden ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <SidebarContent />
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full relative">
        {/* Mobile Header */}
        <header className="lg:hidden flex items-center justify-between px-6 py-4 bg-white border-b border-slate-200 sticky top-0 z-40">
           <div className="flex items-center gap-3">
              <EchoLogo size={32} />
              <span className="text-lg font-black text-slate-900 tracking-tighter uppercase italic">EchoLearn</span>
           </div>
           <button 
             onClick={() => setIsMobileMenuOpen(true)}
             className="p-2 bg-slate-50 text-slate-600 rounded-xl hover:bg-slate-100 transition-colors"
           >
              <Menu size={20} />
           </button>
        </header>

        <main className="flex-1 overflow-y-auto w-full relative">
          <div className="max-w-7xl mx-auto px-4 py-6 md:px-10 md:py-10">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
};
