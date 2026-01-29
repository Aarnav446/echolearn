
import React from 'react';
import { ArrowRight, Sparkles, Play, Mic, Globe, Shield, Zap, ChevronRight } from 'lucide-react';
import { EchoLogo } from '../components/Logo';
import { MatrixEffect } from '../components/MatrixEffect';

interface LandingProps {
  onGetStarted: () => void;
}

export const Landing: React.FC<LandingProps> = ({ onGetStarted }) => {
  return (
    <div className="min-h-screen bg-[#010a08] text-[#ecfdf5] selection:bg-emerald-500 selection:text-white overflow-x-hidden overflow-y-auto relative">
      {/* Header with Logo */}
      <header className="fixed top-0 left-0 z-50 p-6 md:p-8">
        <div className="flex items-center justify-start gap-3 md:gap-4">
          <EchoLogo size={32} className="md:w-10 md:h-10" />
          <span className="text-lg md:text-xl font-black text-white tracking-tighter uppercase italic">EchoLearn</span>
        </div>
      </header>

      {/* Premium Gradient Background */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-0 right-0 w-[40vw] h-[40vw] bg-emerald-500/5 blur-[120px] rounded-full translate-x-1/2 -translate-y-1/2"></div>
        <div className="absolute bottom-0 left-0 w-[30vw] h-[30vw] bg-emerald-900/10 blur-[100px] rounded-full -translate-x-1/2 translate-y-1/2"></div>
      </div>

      {/* Matrix Rain Effect */}
      <div className="absolute inset-0 h-[100vh] z-0 opacity-10 md:opacity-15 pointer-events-none overflow-hidden">
        <MatrixEffect className="w-full h-full" />
      </div>

      {/* Hero Content */}
      <section className="relative pt-24 md:pt-40 lg:pt-56 pb-20 px-6 md:px-12 text-center max-w-[1920px] mx-auto z-10 flex flex-col items-center" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
        <div className="inline-flex items-center space-x-2 bg-white/5 backdrop-blur-2xl rounded-full px-4 py-2 md:px-6 md:py-3 mb-8 md:mb-12 border border-emerald-500/10 animate-fade-in shadow-2xl">
          <Sparkles size={12} className="text-emerald-400" />
          <span className="text-[8px] md:text-[10px] font-black text-emerald-100/60 uppercase tracking-[0.4em] font-sans">Personal AI Study Architect</span>
        </div>

        <h1 className="text-4xl sm:text-6xl md:text-8xl lg:text-[10vw] font-black text-white leading-[0.95] md:leading-[0.85] tracking-tighter mb-8 md:mb-12 animate-slide-up select-none italic max-w-[90vw] font-sans">
          RECONSTRUCT <br />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 via-emerald-100 to-emerald-600">KNOWLEDGE</span>
        </h1>

        <p className="text-base sm:text-lg md:text-xl lg:text-3xl text-emerald-100/30 max-w-4xl mx-auto mb-10 md:mb-20 leading-relaxed font-bold italic tracking-tight px-4 font-sans">
          EchoLearn synthesizes your notes into intelligent manuscripts. Talk to your materials, unlock deep visual insights, and master subjects with a world-class AI tutor.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 md:gap-8 mb-20 md:mb-32 animate-fade-in w-full max-w-2xl px-4" style={{ animationDelay: '0.3s' }}>
          <button
            onClick={onGetStarted}
            className="w-full sm:w-auto bg-emerald-500 text-[#010a08] px-10 md:px-16 py-5 md:py-7 rounded-2xl md:rounded-[2.5rem] font-black text-lg md:text-2xl hover:bg-white hover:-translate-y-2 transition-all shadow-2xl flex items-center justify-center gap-4 group italic tracking-tighter"
          >
            Begin Journey <ArrowRight size={24} className="group-hover:translate-x-2 transition-transform" />
          </button>
          <button className="w-full sm:w-auto bg-white/5 border border-white/10 text-emerald-400 px-10 md:px-16 py-5 md:py-7 rounded-2xl md:rounded-[2.5rem] font-black text-lg md:text-2xl hover:bg-emerald-500/10 transition-all flex items-center justify-center gap-4 tracking-tighter italic">
            <Play size={24} className="fill-current" /> Watch Demo
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-10 mt-12 mb-20 w-full max-w-7xl mx-auto">
          {[
            { icon: Mic, title: "Voice Tutoring", desc: "Engage in real-time dialectic reasoning with an AI professor trained in first principles.", color: "text-emerald-400" },
            { icon: Globe, title: "Global Grounding", desc: "Automatic verification against top-tier academic journals and research databases.", color: "text-emerald-200" },
            { icon: Shield, title: "Private Vault", desc: "Your intellectual property is encrypted and stored in your dedicated study cloud.", color: "text-emerald-500" }
          ].map((f, i) => (
            <div key={i} className="bg-white/5 backdrop-blur-3xl border border-white/5 p-8 md:p-12 lg:p-16 rounded-[2.5rem] md:rounded-[4rem] text-left hover:-translate-y-3 transition-all duration-700 shadow-2xl group flex flex-col items-start h-full">
              <div className={`w-14 h-14 md:w-20 md:h-20 bg-black/40 rounded-2xl md:rounded-3xl flex items-center justify-center mb-6 md:mb-10 ${f.color} shadow-lg border border-emerald-500/10 group-hover:scale-110 transition-transform`}>
                <f.icon className="w-7 h-7 md:w-10 md:h-10" />
              </div>
              <h3 className="text-2xl md:text-3xl lg:text-4xl font-black text-white mb-4 md:mb-6 tracking-tighter italic leading-none">{f.title}</h3>
              <p className="text-emerald-100/20 font-bold text-sm md:text-lg lg:text-xl leading-relaxed tracking-tight">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Minimal Footer */}
      <footer className="py-12 md:py-24 border-t border-emerald-500/5 bg-[#000302] z-10 relative">
        <div className="max-w-7xl mx-auto px-8 md:px-16 flex flex-col md:flex-row justify-between items-center gap-8 opacity-25">
          <div className="flex items-center gap-3">
            <EchoLogo size={24} />
            <span className="text-xs md:text-sm font-black uppercase tracking-[0.5em] italic">EchoLearn</span>
          </div>
          <span className="text-[10px] md:text-xs font-bold text-emerald-100 uppercase tracking-[0.4em] italic text-center md:text-right">© 2025 AI-Powered Academic Reconstruction Platform.</span>
        </div>
      </footer>
    </div>
  );
};
