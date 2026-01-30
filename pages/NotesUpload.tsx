import React, { useState } from 'react';
import { Upload, FileText, Search, Sparkles, Loader2, Play, Plus, Trash2, BookOpen, Layers, ExternalLink, Globe, Check, X, ChevronRight, Wand2, Lightbulb, Zap, GraduationCap } from 'lucide-react';
import { Note, UserProfile, ViewState, NoteGenerationMode } from '../types';
import { extractTextFromPDF } from '../services/pdfService';
import { extractTextFromImage, processNoteContent, searchLearningResources, generateProfessorNotes, generateNanoBananaVisual } from '../services/ai';
import { db } from '../services/db';

interface NotesUploadProps {
  userProfile?: UserProfile;
  onNavigate: (view: ViewState) => void;
  onNoteCreated: (note: Note) => void;
  recentNotes: Note[];
  onNoteSelect: (note: Note) => void;
  onStartSession: (note: Note) => void;
}

export const NotesUpload: React.FC<NotesUploadProps> = ({ 
  userProfile, onNavigate, onNoteCreated, recentNotes, onNoteSelect, onStartSession 
}) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingMsg, setProcessingMsg] = useState('Thinking...');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [selectedIndexes, setSelectedIndexes] = useState<Set<number>>(new Set());
  const [alerts, setAlerts] = useState<{id: string, message: string, type: 'error' | 'success' | 'info'}[]>([]);

  const showAlert = (message: string, type: 'error' | 'success' | 'info' = 'error') => {
    const id = Date.now().toString();
    setAlerts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setAlerts(prev => prev.filter(alert => alert.id !== id));
    }, 5000);
  };

  const dismissAlert = (id: string) => {
    setAlerts(prev => prev.filter(alert => alert.id !== id));
  };

  const toggleSelection = (index: number) => {
    const next = new Set(selectedIndexes);
    if (next.has(index)) next.delete(index);
    else next.add(index);
    setSelectedIndexes(next);
  };

  const handleLocalFile = async (e: React.ChangeEvent<HTMLInputElement>, mode: NoteGenerationMode) => {
    if (!e.target.files?.[0] || !userProfile) return;
    setProcessingMsg('Analyzing Document...');
    setIsProcessing(true);
    const file = e.target.files[0];
    try {
      let text = "";
      if (file.type === 'application/pdf') {
        text = await extractTextFromPDF(file);
      } else if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        text = await new Promise((resolve, reject) => {
          reader.onload = async (ev) => {
            try { resolve(await extractTextFromImage(ev.target?.result as string, file.type)); } catch (err) { reject(err); }
          };
          reader.onerror = () => reject(new Error("File reading failed"));
          reader.readAsDataURL(file);
        });
      }
      if (!text || text.trim().length < 10) throw new Error("No legible content found.");
      setProcessingMsg(`Drafting manuscripts...`);
      const aiResponse = await processNoteContent(text, mode);
      setProcessingMsg(`Synthesizing visuals...`);
      let visualData = { url: '', type: 'image' as const };
      if (aiResponse.visualPrompt) visualData = await generateNanoBananaVisual(aiResponse.visualPrompt, false);
      const newNote = await db.insert('notes', {
        user_id: userProfile.id,
        title: file.name.replace(/\.[^/.]+$/, ""),
        content: text,
        structured_content: aiResponse.structuredContent,
        summary: aiResponse.summary,
        topics: aiResponse.topics || [],
        difficulty_rating: aiResponse.difficulty,
        generation_mode: mode,
        visual_url: visualData.url,
        visual_type: visualData.type
      });
      onNoteCreated(newNote);
      onNoteSelect(newNote);
      showAlert("Notes generated successfully!", 'success');
    } catch (err: any) { showAlert(err.message || "Something went wrong.", 'error'); } finally { setIsProcessing(false); }
  };

  const handleDelete = async (e: React.MouseEvent, noteId: string) => {
    e.stopPropagation();
    if (!window.confirm("Permanently delete this manuscript? This cannot be undone.")) return;
    try { await db.delete('notes', noteId); } catch (err) { console.error("Delete failed", err); }
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    setProcessingMsg('Curating knowledge...');
    setIsProcessing(true);
    try {
      const results = await searchLearningResources(searchQuery);
      setSearchResults(results);
      setSelectedIndexes(new Set());
      showAlert(`Found ${results.length} learning resources!`, 'success');
    } catch (err: any) { showAlert("Search failed.", 'error'); } finally { setIsProcessing(false); }
  };

  const handleBatchGenerate = async (mode: NoteGenerationMode) => {
    if (!userProfile || selectedIndexes.size === 0) return;
    setIsProcessing(true);
    const resources = searchResults.filter((_, i) => selectedIndexes.has(i));
    try {
      for (let i = 0; i < resources.length; i++) {
        const res = resources[i];
        setProcessingMsg(`Synthesizing ${i + 1}/${resources.length}...`);
        const aiResponse = await generateProfessorNotes(res, mode);
        let visualData = { url: '', type: 'image' as const };
        if (aiResponse.visualPrompt) visualData = await generateNanoBananaVisual(aiResponse.visualPrompt, false);
        await db.insert('notes', {
          user_id: userProfile.id,
          title: res.title,
          content: res.snippet, 
          structured_content: aiResponse.structuredContent,
          summary: aiResponse.summary,
          topics: aiResponse.topics || [],
          difficulty_rating: aiResponse.difficulty,
          source_url: res.url,
          generation_mode: mode,
          visual_url: visualData.url,
          visual_type: visualData.type
        });
      }
      setSearchResults([]);
      setSelectedIndexes(new Set());
      onNavigate(ViewState.DASHBOARD);
      showAlert(`Successfully generated ${resources.length} study notes!`, 'success');
    } catch (err: any) { showAlert("Batch generation failed.", 'error'); } finally { setIsProcessing(false); }
  };

  return (
    <div className="space-y-12 animate-fade-in pb-32 max-w-6xl mx-auto relative">
      {/* Animated Alerts */}
      <div className="fixed top-4 right-4 z-50 space-y-2 max-w-sm">
        {alerts.map((alert, index) => (
          <div
            key={alert.id}
            className={`flex items-center justify-between p-4 rounded-2xl shadow-2xl border-2 backdrop-blur-md transform transition-all duration-700 ease-out hover:scale-105 animate-slide-in-right relative overflow-hidden ${
              alert.type === 'error'
                ? 'bg-gradient-to-r from-red-500 via-red-600 to-red-700 text-white border-red-400 shadow-red-500/50 animate-alert-shake'
                : alert.type === 'success'
                ? 'bg-gradient-to-r from-emerald-500 via-emerald-600 to-emerald-700 text-white border-emerald-400 shadow-emerald-500/50 animate-alert-bounce'
                : 'bg-gradient-to-r from-blue-500 via-blue-600 to-blue-700 text-white border-blue-400 shadow-blue-500/50 animate-alert-pulse'
            }`}
            style={{
              animationDelay: `${index * 0.1}s`,
              boxShadow: alert.type === 'error' 
                ? '0 0 30px rgba(239, 68, 68, 0.5), 0 10px 40px rgba(0, 0, 0, 0.3)' 
                : alert.type === 'success'
                ? '0 0 30px rgba(16, 185, 129, 0.5), 0 10px 40px rgba(0, 0, 0, 0.3)'
                : '0 0 30px rgba(59, 130, 246, 0.5), 0 10px 40px rgba(0, 0, 0, 0.3)'
            }}
          >
            {/* Animated background shimmer */}
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-shimmer opacity-0 group-hover:opacity-100 transition-opacity duration-500" 
                 style={{ animation: 'shimmer 2s infinite' }} />
            
            <div className="flex items-center space-x-3 flex-1 min-w-0 relative z-10">
              <div className={`w-3 h-3 rounded-full animate-ping flex-shrink-0 ${
                alert.type === 'error' ? 'bg-red-200' :
                alert.type === 'success' ? 'bg-emerald-200' : 'bg-blue-200'
              }`} />
              <span className="font-bold text-sm tracking-wide break-words drop-shadow-sm">{alert.message}</span>
            </div>
            <button
              onClick={() => dismissAlert(alert.id)}
              className="ml-4 p-2 rounded-full hover:bg-white/30 transition-all duration-300 transform hover:rotate-90 hover:scale-110 flex-shrink-0 relative z-10 group"
            >
              <X size={16} className="font-bold group-hover:animate-pulse" />
            </button>
          </div>
        ))}
      </div>
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white p-12 rounded-[3rem] shadow-sm border border-slate-100">
        <div>
          <h1 className="text-4xl font-black text-slate-900 tracking-tighter leading-none mb-2">Notes Library</h1>
          <p className="text-slate-400 font-bold text-sm">Convert materials into professional study notes.</p>
        </div>
        <div className="flex items-center gap-3">
            <div className="flex flex-col items-end mr-4">
                <span className="text-[9px] font-black text-emerald-600 uppercase tracking-widest">Active Focus</span>
                <span className="text-lg font-black text-slate-900 tracking-tighter italic">{userProfile?.study_category || "General Mastery"}</span>
            </div>
            <div className="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center text-emerald-600 border border-emerald-100 shadow-inner">
                <GraduationCap size={24} />
            </div>
        </div>
      </header>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {[
              { id: 'summary_notes', title: 'Summary', icon: Lightbulb, color: 'text-amber-500', desc: 'Conceptual foundations and logical overviews.' },
              { id: 'deep_notes', title: 'Deep', icon: GraduationCap, color: 'text-blue-500', desc: 'University-level depth with derivations.' },
              { id: 'last_minute_revision', title: 'Revision', icon: Zap, color: 'text-emerald-500', desc: 'High-yield formulas and rapid mnemonics.' }
          ].map((mode) => (
              <div key={mode.id} className="bg-white p-10 rounded-[2.5rem] border border-slate-100 shadow-sm hover:shadow-xl transition-all group flex flex-col items-center text-center">
                  <div className={`w-16 h-16 rounded-[1.5rem] bg-slate-50 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform ${mode.color}`}>
                      <mode.icon size={32} />
                  </div>
                  <h3 className="text-2xl font-black text-slate-900 uppercase italic tracking-tighter mb-2 leading-none">{mode.title}</h3>
                  <p className="text-xs font-bold text-slate-400 mb-8 leading-relaxed italic">{mode.desc}</p>
                  
                  <input type="file" id={`upload-${mode.id}`} hidden onChange={(e) => handleLocalFile(e, mode.id as NoteGenerationMode)} accept=".pdf,image/*" />
                  <label htmlFor={`upload-${mode.id}`} className="w-full bg-slate-50 text-slate-900 font-black py-4 rounded-2xl text-[10px] uppercase tracking-widest border border-slate-100 hover:bg-slate-900 hover:text-white transition-all cursor-pointer flex items-center justify-center gap-2 shadow-sm">
                      <Upload size={14} /> Upload PDF
                  </label>
              </div>
          ))}
      </section>

      <section className="bg-slate-900 rounded-[3.5rem] p-12 text-white shadow-2xl relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/5 blur-[100px] rounded-full"></div>
          
          <div className="relative z-10">
              <div className="flex flex-col md:flex-row items-center gap-4 mb-8">
                  <div className="flex-1 relative w-full">
                      <Search className="absolute left-6 top-6 text-white/20" size={24} />
                      <input 
                        type="text" 
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                        placeholder="Search research (e.g. Wave Optics)" 
                        className="w-full pl-16 pr-6 py-6 bg-white/5 border-2 border-transparent rounded-[2rem] outline-none focus:border-emerald-500/50 text-white font-bold transition-all placeholder:text-white/10 text-xl"
                      />
                  </div>
                  <button onClick={handleSearch} className="w-full md:w-auto px-12 py-6 bg-emerald-500 text-[#010a08] rounded-[2rem] font-black uppercase italic tracking-tighter text-2xl hover:bg-white transition-all flex items-center justify-center gap-3 shadow-xl active:scale-95">
                    <Sparkles size={24} /> Search
                  </button>
              </div>

              {searchResults.length > 0 && (
                  <div className="space-y-6 animate-slide-up">
                      <div className="flex items-center justify-between px-2 mb-4">
                          <h3 className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">Global Findings</h3>
                          <button onClick={() => setSearchResults([])} className="text-[10px] font-bold text-white/20 hover:text-red-400 transition-colors">Clear</button>
                      </div>
                      <div className="grid grid-cols-1 gap-4">
                          {searchResults.map((res, i) => (
                              <div 
                                key={i} 
                                onClick={() => toggleSelection(i)}
                                className={`flex items-start justify-between p-8 rounded-[2.5rem] border transition-all cursor-pointer ${selectedIndexes.has(i) ? 'bg-emerald-500/10 border-emerald-500/50 shadow-lg' : 'bg-white/5 border-white/5 hover:bg-white/[0.02]'}`}
                              >
                                  <div className="flex-1 pr-6">
                                      <span className="inline-block px-3 py-1 bg-emerald-500/10 text-emerald-400 text-[9px] font-black uppercase tracking-widest rounded-lg border border-emerald-500/20 mb-3">{res.source}</span>
                                      <h4 className="font-black text-white text-2xl tracking-tight mb-2 italic leading-tight">{res.title}</h4>
                                      <p className="text-sm text-white/30 font-medium line-clamp-2 italic leading-relaxed">{res.snippet}</p>
                                  </div>
                                  <div className={`mt-2 w-10 h-10 rounded-2xl border-2 flex items-center justify-center transition-all ${selectedIndexes.has(i) ? 'bg-emerald-500 border-emerald-500 text-[#010a08] shadow-lg shadow-emerald-500/20' : 'border-white/10 text-transparent'}`}>
                                      <Check size={20} strokeWidth={4} />
                                  </div>
                              </div>
                          ))}
                      </div>

                      {selectedIndexes.size > 0 && (
                          <div className="pt-10 grid grid-cols-1 md:grid-cols-3 gap-6 animate-slide-up">
                              {['summary_notes', 'deep_notes', 'last_minute_revision'].map(mode => (
                                  <button 
                                    key={mode} 
                                    onClick={() => handleBatchGenerate(mode as NoteGenerationMode)}
                                    className="bg-emerald-500 text-[#010a08] py-5 rounded-2xl font-black uppercase italic tracking-tighter text-sm hover:bg-white transition-all shadow-2xl"
                                  >
                                    {mode.split('_')[0]} Manuscript
                                  </button>
                              ))}
                          </div>
                      )}
                  </div>
              )}
          </div>
      </section>

      <section className="space-y-8">
          <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-3">
              <Layers size={18} className="text-emerald-500" /> Notes
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {recentNotes.length > 0 ? recentNotes.map(note => (
                  <div key={note.id} className="bg-white p-8 rounded-[3rem] border border-slate-50 shadow-sm hover:shadow-xl transition-all group relative overflow-hidden">
                      <div className="flex items-center gap-5 mb-8">
                          <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center group-hover:bg-slate-900 group-hover:text-white transition-all shrink-0 shadow-inner">
                              <FileText size={28} />
                          </div>
                          <div className="overflow-hidden">
                              <span className="text-[9px] font-black uppercase tracking-widest text-emerald-500">{note.generation_mode?.split('_')[0] || 'Note'}</span>
                              <h4 className="text-2xl font-black text-slate-900 tracking-tighter truncate italic leading-tight">{note.title}</h4>
                          </div>
                      </div>
                      <div className="flex items-center gap-3">
                          <button onClick={() => onNoteSelect(note)} className="flex-1 bg-slate-50 text-slate-900 font-black py-4 rounded-xl text-[10px] uppercase tracking-widest hover:bg-slate-100 transition-all">Open</button>
                          <button onClick={() => onStartSession(note)} className="flex-2 bg-emerald-500 text-[#010a08] font-black px-6 py-4 rounded-xl text-[10px] uppercase tracking-widest flex items-center justify-center gap-2 shadow-lg hover:shadow-emerald-500/20 transition-all active:scale-95">
                              <Play size={12} fill="currentColor" /> Session
                          </button>
                          <button 
                            onClick={(e) => handleDelete(e, note.id)}
                            className="p-4 bg-red-50 text-red-400 rounded-xl hover:bg-red-500 hover:text-white transition-all shadow-sm active:scale-90"
                            title="Delete Permanently"
                          >
                            <Trash2 size={20} />
                          </button>
                      </div>
                  </div>
              )) : (
                  <div className="col-span-full py-24 bg-white rounded-[4rem] border-2 border-dashed border-slate-100 flex flex-col items-center justify-center text-center opacity-50">
                      <BookOpen size={48} className="text-slate-200 mb-6" />
                      <p className="text-slate-400 font-black uppercase tracking-widest text-[11px]">Your knowledge library is empty</p>
                  </div>
              )}
          </div>
      </section>

      {isProcessing && (
        <div className="fixed inset-0 bg-white/95 backdrop-blur-[80px] z-[3000] flex flex-col items-center justify-center text-center p-16 animate-fade-in">
           <div className="relative mb-12">
              <div className="w-32 h-32 border-[12px] border-slate-100 border-t-emerald-500 rounded-full animate-spin shadow-[0_0_60px_rgba(16,185,129,0.2)]" />
              <Sparkles className="absolute inset-0 m-auto text-emerald-500 animate-pulse" size={32} />
           </div>
           <h2 className="text-6xl font-black text-slate-900 italic uppercase tracking-tighter mb-4 leading-none">{processingMsg}</h2>
           <p className="text-emerald-500/30 font-black uppercase tracking-[0.8em] text-[12px] mt-4">Echolearn AI</p>
        </div>
      )}
    </div>
  );
};