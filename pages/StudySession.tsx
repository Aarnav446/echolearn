
import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Sparkles, Loader2, Video, VideoOff, X, BookOpen, MessageSquare, ShieldCheck, Zap, Maximize, Minimize, Headphones, Download, FileText, Upload, ChevronRight, LayoutGrid, PlusCircle, Search, Check, AlertCircle, ArrowLeft, Activity, Radio, Cpu, Volume2, HardDrive, Terminal, Globe, Share2, MoreHorizontal, PhoneOff, User, Key } from 'lucide-react';
import { LiveSessionManager } from '../services/live';
import { generateNanoBananaVisual, analyzeSessionPerformance, searchLearningResources } from '../services/ai';
import { extractTextFromPDF } from '../services/pdfService';
import { Proctoring } from '../components/Proctoring';
import { db } from '../services/db';
import { Note, UserProfile } from '../types';

declare global {
    /* Define the AIStudio interface to match the existing global type */
    interface AIStudio {
        hasSelectedApiKey: () => Promise<boolean>;
        openSelectKey: () => Promise<void>;
    }
    interface Window {
        /* Use the AIStudio type for the aistudio property on Window */
        aistudio: AIStudio;
    }
}

export const StudySession: React.FC<{ note?: Note, userProfile?: UserProfile, onEndSession: () => void }> = ({ note: initialNote, userProfile, onEndSession }) => {
    const [step, setStep] = useState<'setup' | 'session' | 'summary'>('setup');
    const [activeNote, setActiveNote] = useState<Note | undefined>(initialNote);
    const [library, setLibrary] = useState<Note[]>([]);
    const [isConnected, setIsConnected] = useState(false);
    const [isConnecting, setIsConnecting] = useState(false);
    const [isReconnecting, setIsReconnecting] = useState(false);
    const [reconnectAttempt, setReconnectAttempt] = useState(0);
    const [micOn, setMicOn] = useState(true);
    const [videoOn, setVideoOn] = useState(true);
    const [transcripts, setTranscripts] = useState<{ user: boolean, text: string }[]>([]);
    const [activeVisual, setActiveVisual] = useState<{ url: string, type: 'image' | 'video' } | null>(null);
    const [visualLoading, setVisualLoading] = useState(false);
    const [sessionStats, setSessionStats] = useState<{ clarity: number, depth: number, confidence: number, insights: string[] }>({ clarity: 0, depth: 0, confidence: 0, insights: [] });
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [isAIspeaking, setIsAIspeaking] = useState(false);
    const [materialModalOpen, setMaterialModalOpen] = useState(false);
    const [sidebarOpen, setSidebarOpen] = useState(window.innerWidth > 1024);
    const [error, setError] = useState<string | null>(null);

    const [searchQuery, setSearchQuery] = useState('');
    const [isSearching, setIsSearching] = useState(false);
    const [searchResults, setSearchResults] = useState<any[]>([]);

    const sessionManager = useRef<LiveSessionManager | null>(null);
    const sessionId = useRef<string | null>(null);
    const transcriptRef = useRef<string>("");
    const transcriptEndRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (userProfile) {
            db.query<Note>('SELECT * FROM notes WHERE user_id = ?', [userProfile.id]).then(setLibrary);
        }
    }, [userProfile]);

    useEffect(() => {
        if (transcriptEndRef.current) {
            transcriptEndRef.current.scrollIntoView({ behavior: 'smooth' });
        }
    }, [transcripts]);

    const startTutor = async (noteToUse?: Note | { title: string, content: string }) => {
        if (!userProfile) return;
        setError(null);

        // API Key Selection check for high-tier models
        try {
            const hasKey = await window.aistudio.hasSelectedApiKey();
            if (!hasKey) {
                await window.aistudio.openSelectKey();
                // guidelines say assume success and proceed
            }
        } catch (e) {
            console.warn("Key selection restricted", e);
        }

        setStep('session');
        setIsConnecting(true);

        const sess = await db.insert('sessions', {
            user_id: userProfile.id,
            note_id: (noteToUse as Note)?.id || null,
            started_at: new Date().toISOString(),
            clarity_score: 0,
            depth_score: 0,
            confidence_score: 0
        });
        sessionId.current = sess.id;

        // Always use process.env.API_KEY if available
        sessionManager.current = new LiveSessionManager(process.env.API_KEY || '');
        sessionManager.current.onConnect = () => {
            setIsConnected(true);
            setIsConnecting(false);
            setIsReconnecting(false);
            setError(null);
        };
        sessionManager.current.onDisconnect = () => {
            setIsConnected(false);
            setIsConnecting(false);
        };
        sessionManager.current.onReconnecting = (attempt: number) => {
            setIsReconnecting(true);
            setReconnectAttempt(attempt);
            setIsConnected(false);
            setIsConnecting(false);
        };
        sessionManager.current.onTranscriptionUpdate = (text, isUser) => {
            transcriptRef.current += `${isUser ? 'User' : 'AI'}: ${text}\n`;
            setTranscripts(prev => [...prev, { user: isUser, text }]);
            if (!isUser) {
                setIsAIspeaking(true);
                setTimeout(() => setIsAIspeaking(false), 2000);
            }
        };
        sessionManager.current.onToolCall = async (name, args) => {
            if (name === 'display_visual' || name === 'display_video') {
                setVisualLoading(true);
                const data = await generateNanoBananaVisual(args.topic, name === 'display_video');
                setActiveVisual(data);
                setVisualLoading(false);
                return { result: "displayed" };
            }
            return { result: "ok" };
        };

        try {
            await sessionManager.current.connect(userProfile, (noteToUse as any)?.content || (noteToUse as any)?.structured_content);
        } catch (e: any) {
            console.error("Session connection failed", e);
            setIsConnected(false);
            setIsConnecting(false);

            let msg = e.message || "Network error: Connection refused or timed out.";
            if (msg.includes("Requested entity was not found")) {
                msg = "Selected API Key project lacks access or does not exist. Please re-select a valid paid project key.";
            }
            setError(msg);
        }
    };

    const handleEnd = () => {
        const currentTranscript = transcriptRef.current;
        setStep('summary');
        setIsAnalyzing(true);
        if (sessionManager.current) {
            sessionManager.current.disconnect();
            sessionManager.current = null;
        }
        analyzeSessionPerformance(currentTranscript).then(analysis => {
            setSessionStats(analysis);
            if (sessionId.current) {
                db.update('sessions', sessionId.current, {
                    ended_at: new Date().toISOString(),
                    clarity_score: analysis.clarity,
                    depth_score: analysis.depth,
                    confidence_score: analysis.confidence,
                    insights: analysis.insights
                }).catch(console.error);
            }
        }).catch(err => console.error("Analysis Error:", err)).finally(() => setIsAnalyzing(false));
    };

    const handleLiveSearch = async () => {
        if (!searchQuery.trim()) return;
        setIsSearching(true);
        try {
            const res = await searchLearningResources(searchQuery);
            setSearchResults(res);
        } catch (e) { console.error("Search failed", e); } finally { setIsSearching(false); }
    };

    if (step === 'setup') return (
        <div className="fixed inset-0 bg-[#000504] flex items-center justify-center p-6 z-[1000] animate-fade-in overflow-y-auto scrollbar-hide">
            <div className="w-full max-w-6xl glass-emerald rounded-[4rem] p-10 md:p-20 border border-emerald-500/20 shadow-[0_0_150px_rgba(16,185,129,0.1)] space-y-16 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/10 blur-[150px] rounded-full translate-x-1/2 -translate-y-1/2" />

                <button onClick={onEndSession} className="absolute top-12 left-12 text-emerald-500/40 hover:text-emerald-500 transition-all flex items-center gap-3 font-black uppercase tracking-[0.6em] text-[11px] group">
                    <ArrowLeft size={18} className="group-hover:-translate-x-2 transition-transform" /> Back to Vault
                </button>

                <div className="text-center">
                    <div className="inline-block p-10 bg-emerald-500/10 rounded-[3.5rem] text-emerald-500 mb-12 border border-emerald-500/20 shadow-[0_0_80px_rgba(16,185,129,0.3)] animate-pulse-slow">
                        <Terminal className="w-20 h-20 md:w-28 md:h-28" />
                    </div>
                    <h2 className="text-5xl sm:text-8xl font-black text-white uppercase italic tracking-tighter leading-none mb-6">Interface Setup</h2>
                    <p className="text-emerald-400/30 font-black uppercase tracking-[0.8em] text-[12px]">Establishing High-Bandwidth Pedagogical Link</p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-20">
                    <div className="space-y-8">
                        <div className="relative group">
                            <Search className="absolute left-8 top-1/2 -translate-y-1/2 text-white/20 group-focus-within:text-emerald-500 transition-colors" size={24} />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleLiveSearch()}
                                placeholder="Deconstruct complex mechanisms..."
                                className="w-full pl-20 pr-10 py-7 bg-white/5 border border-white/10 rounded-[2.5rem] outline-none focus:border-emerald-500/50 transition-all text-white font-bold text-xl placeholder:text-white/10 shadow-inner"
                            />
                        </div>

                        <div className="max-h-[400px] overflow-y-auto space-y-4 pr-4 scrollbar-hide">
                            {searchResults.length > 0 ? (
                                searchResults.map((res, i) => (
                                    <button key={i} onClick={() => startTutor({ title: res.title, content: res.snippet })} className="w-full flex items-center justify-between p-7 bg-emerald-500/10 border border-emerald-500/20 rounded-[2rem] hover:bg-emerald-500 hover:text-[#010a08] transition-all group shadow-xl">
                                        <div className="text-left overflow-hidden pr-8">
                                            <div className="font-black uppercase italic tracking-tighter truncate text-xl mb-2">{res.title}</div>
                                            <div className="text-[10px] font-black uppercase tracking-widest opacity-60 flex items-center gap-2">
                                                <Globe size={14} /> Global Academic Grounding
                                            </div>
                                        </div>
                                        <Sparkles className="shrink-0 w-8 h-8 group-hover:scale-125 transition-transform" />
                                    </button>
                                ))
                            ) : library.length > 0 ? (
                                library.map(note => (
                                    <button key={note.id} onClick={() => { setActiveNote(note); startTutor(note); }} className="w-full flex items-center justify-between p-7 bg-white/5 border border-white/10 rounded-[2rem] hover:border-emerald-500 hover:bg-white/10 transition-all group">
                                        <div className="text-left overflow-hidden pr-8">
                                            <div className="font-black text-white uppercase italic tracking-tighter truncate text-xl mb-2">{note.title}</div>
                                            <div className="text-[10px] font-black text-emerald-500/40 uppercase tracking-widest flex items-center gap-2">
                                                <HardDrive size={14} /> Archived Manuscript
                                            </div>
                                        </div>
                                        <ChevronRight className="w-7 h-7 opacity-20 group-hover:opacity-100 group-hover:translate-x-2 transition-all" />
                                    </button>
                                ))
                            ) : (
                                <div className="py-24 text-center opacity-10 flex flex-col items-center gap-6">
                                    <Cpu className="w-20 h-20" />
                                    <p className="text-[11px] font-black uppercase tracking-[0.5em]">Cognitive library offline</p>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="flex flex-col gap-8 justify-center">
                        <button onClick={() => startTutor()} className="w-full p-12 bg-emerald-500 text-[#010a08] rounded-[3rem] flex items-center justify-center gap-8 hover:bg-white transition-all font-black uppercase italic tracking-tighter text-4xl shadow-[0_40px_80px_-20px_rgba(16,185,129,0.6)] group relative overflow-hidden">
                            <Zap size={40} className="group-hover:scale-110 transition-transform relative z-10" fill="currentColor" />
                            <span className="relative z-10">Live Discovery</span>
                        </button>

                        <div className="bg-white/5 p-12 rounded-[3rem] border border-white/10 text-center group hover:border-emerald-500/30 transition-all cursor-pointer relative overflow-hidden">
                            <input type="file" id="setup-upload" hidden onChange={async (e) => {
                                if (e.target.files?.[0]) {
                                    const file = e.target.files[0];
                                    const text = file.type === 'application/pdf' ? await extractTextFromPDF(file) : "";
                                    startTutor({ title: file.name, content: text });
                                }
                            }} accept="application/pdf" />
                            <label htmlFor="setup-upload" className="cursor-pointer flex flex-col items-center">
                                <Upload className="text-emerald-500/40 mb-6 group-hover:-translate-y-2 transition-transform w-16 h-16" />
                                <span className="text-[11px] font-black text-white/30 uppercase tracking-[0.6em]">Inject External PDF Artifact</span>
                            </label>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );

    if (step === 'summary') return (
        <div className="fixed inset-0 bg-[#000504] flex items-center justify-center p-8 z-[1000] animate-fade-in overflow-y-auto">
            <div className="glass-emerald p-16 md:p-32 rounded-[5rem] shadow-[0_0_150px_rgba(0,0,0,0.8)] max-w-6xl w-full text-center space-y-20 border border-emerald-500/20 relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-2 bg-emerald-500" />

                <h2 className="text-6xl md:text-9xl font-black text-white mb-8 uppercase italic tracking-tighter leading-none">Intelligence Debrief</h2>

                {isAnalyzing ? (
                    <div className="py-32 flex flex-col items-center gap-14">
                        <div className="relative">
                            <Loader2 className="w-28 h-28 text-emerald-500 animate-spin" />
                            <Activity className="absolute inset-0 m-auto text-emerald-400 animate-pulse" size={40} />
                        </div>
                        <p className="text-emerald-500/30 font-black uppercase tracking-[1em] text-[12px]">Synthesizing Structural Metrics...</p>
                    </div>
                ) : (
                    <>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-10">
                            {[
                                { label: 'Conceptual Clarity', val: sessionStats.clarity, color: 'text-emerald-400' },
                                { label: 'Structural Depth', val: sessionStats.depth, color: 'text-blue-400' },
                                { label: 'Cognitive Confidence', val: sessionStats.confidence, color: 'text-emerald-500' }
                            ].map(stat => (
                                <div key={stat.label} className="bg-white/5 p-16 rounded-[3rem] border border-white/5 shadow-2xl group transition-all hover:bg-white/10">
                                    <div className={`text-6xl md:text-8xl font-black ${stat.color} mb-6 tracking-tighter italic group-hover:scale-105 transition-transform`}>{stat.val}%</div>
                                    <div className="text-[10px] uppercase font-black text-white/30 tracking-[0.6em] leading-tight">{stat.label}</div>
                                </div>
                            ))}
                        </div>

                        <div className="bg-white/5 p-14 rounded-[3rem] text-left border border-white/5 max-h-[450px] overflow-y-auto scrollbar-hide space-y-10">
                            {sessionStats.insights.map((ins, i) => (
                                <div key={i} className="flex gap-8 items-start group">
                                    <div className="w-3.5 h-3.5 rounded-full bg-emerald-500 mt-2.5 shrink-0 shadow-[0_0_20px_#10b981] group-hover:scale-150 transition-all" />
                                    <p className="text-emerald-50/70 font-medium text-xl md:text-2xl italic leading-relaxed">{ins}</p>
                                </div>
                            ))}
                        </div>
                    </>
                )}

                <button onClick={onEndSession} className="w-full bg-emerald-500 text-[#010a08] font-black py-10 rounded-[2.5rem] uppercase tracking-tighter italic text-3xl shadow-3xl hover:bg-white transition-all active:scale-95">Archive Results & Disconnect</button>
            </div>
        </div>
    );

    return (
        <div className="fixed inset-0 bg-[#000d0a] text-white flex flex-col z-[1000] animate-fade-in overflow-hidden transition-colors duration-1000">

            {/* HUD Header Bar */}
            <div className="px-6 py-4 md:px-10 md:py-6 flex items-center justify-between bg-black/40 backdrop-blur-2xl border-b border-emerald-500/10 relative z-30">
                <div className="flex items-center gap-6">
                    <div className="flex items-center gap-4">
                        <div className={`w-3.5 h-3.5 rounded-full ${isConnected ? 'bg-emerald-500 animate-pulse shadow-[0_0_15px_#10b981]' : (isConnecting || isReconnecting ? 'bg-amber-500 animate-pulse' : 'bg-red-500 shadow-[0_0_15px_#ef4444]')}`} />
                        <span className="text-[10px] font-black uppercase tracking-[0.4em] text-emerald-500/60 hidden sm:block">
                            {isReconnecting ? `RECONNECTING_ATTEMPT_${reconnectAttempt}...` : (isConnecting ? 'ESTABLISHING_LINK...' : (isConnected ? 'NEURAL_LINK_STABLE' : 'LINK_OFFLINE'))}
                        </span>
                    </div>
                    <div className="h-6 w-px bg-white/10 hidden sm:block" />
                    <div className="flex flex-col min-w-0">
                        <span className="text-sm md:text-xl font-black uppercase tracking-tighter italic truncate max-w-[40vw]">{activeNote?.title || 'UNBOUND DISCOVERY MODE'}</span>
                        <span className="text-[8px] font-mono text-white/20 uppercase tracking-widest hidden md:block">Session ID: {sessionId.current?.slice(0, 8)}</span>
                    </div>
                </div>

                <div className="flex items-center gap-6">
                    <div className="hidden lg:flex items-center gap-8 border-x border-white/5 px-8">
                        <div className="flex flex-col items-center">
                            <span className="text-[8px] font-black text-emerald-500/40 uppercase tracking-widest">Latency</span>
                            <span className="text-[10px] font-mono">14ms</span>
                        </div>
                        <div className="flex flex-col items-center">
                            <span className="text-[8px] font-black text-emerald-500/40 uppercase tracking-widest">Bitrate</span>
                            <span className="text-[10px] font-mono">256kbps</span>
                        </div>
                    </div>
                    <button onClick={() => setSidebarOpen(!sidebarOpen)} className={`p-4 rounded-xl transition-all ${sidebarOpen ? 'bg-emerald-500/20 text-emerald-400' : 'bg-white/5 text-white/40 hover:text-white'}`}>
                        <MessageSquare size={20} />
                    </button>
                </div>
            </div>

            <div className="flex-1 flex overflow-hidden relative p-4 gap-4">

                {/* Main Stage: Knowledge Visualization */}
                <div className="flex-1 relative rounded-[3rem] overflow-hidden bg-black/80 border border-emerald-500/5 shadow-[inset_0_0_100px_rgba(0,0,0,1)] group">
                    {/* Scanline Overlay */}
                    <div className="absolute inset-0 pointer-events-none z-10">
                        <div className="w-full h-[3px] bg-emerald-500/10 blur-[1px] animate-scan opacity-40" />
                        <div className="hologram-overlay opacity-25" />
                    </div>

                    <div className="w-full h-full flex items-center justify-center p-8 md:p-20 relative z-0">
                        {visualLoading ? (
                            <div className="flex flex-col items-center gap-12 text-center">
                                <div className="relative">
                                    <Loader2 className="w-24 h-24 text-emerald-500 animate-spin" />
                                    <Sparkles className="absolute inset-0 m-auto text-emerald-400 animate-pulse" size={32} />
                                </div>
                                <div className="space-y-4">
                                    <h3 className="text-2xl md:text-4xl font-black text-emerald-500/20 uppercase italic tracking-[0.8em]">Synthesizing Artifact</h3>
                                    <p className="text-[9px] font-mono text-emerald-500/10 uppercase tracking-widest">Mapping pedagogical neural pathways...</p>
                                </div>
                            </div>
                        ) : activeVisual ? (
                            <div className="w-full h-full flex items-center justify-center animate-scale-up relative">
                                {activeVisual.type === 'video' ? (
                                    <video src={activeVisual.url} autoPlay loop muted className="max-h-full max-w-full rounded-[2.5rem] border-8 border-white/5 shadow-3xl" />
                                ) : (
                                    <img src={activeVisual.url} className="max-h-full max-w-full object-contain rounded-[2.5rem] border-8 border-white/5 shadow-3xl" alt="Schematic" />
                                )}
                                <button onClick={() => setActiveVisual(null)} className="absolute top-10 right-10 p-5 bg-black/80 rounded-[1.5rem] text-white/40 hover:text-white border border-white/10 backdrop-blur-3xl hover:scale-110 transition-transform">
                                    <X size={24} />
                                </button>
                            </div>
                        ) : error ? (
                            <div className="text-center space-y-8 max-w-lg p-12 bg-red-500/10 border border-red-500/20 rounded-[3rem] backdrop-blur-xl">
                                <AlertCircle size={64} className="text-red-500 mx-auto animate-bounce" />
                                <div className="space-y-4">
                                    <h3 className="text-2xl font-black text-red-400 uppercase tracking-tighter italic">Neural Link Failure</h3>
                                    <p className="text-sm font-bold text-red-200/60 leading-relaxed">{error}</p>
                                </div>
                                <button
                                    onClick={() => startTutor(activeNote)}
                                    className="px-10 py-4 bg-red-600 text-white rounded-2xl font-black uppercase tracking-widest hover:bg-red-500 transition-all flex items-center justify-center gap-4 mx-auto"
                                >
                                    <Key size={18} /> Re-Authorize Session
                                </button>
                            </div>
                        ) : isConnecting ? (
                            <div className="text-center space-y-12">
                                <Loader2 className="w-24 h-24 text-emerald-500 animate-spin mx-auto" />
                                <div className="space-y-4">
                                    <h3 className="text-2xl md:text-4xl font-black text-white/40 uppercase italic tracking-[1em] animate-pulse">Synchronizing...</h3>
                                    <p className="text-[10px] font-mono text-emerald-500/20 tracking-[0.5em]">Establishing Secure Handshake</p>
                                </div>
                            </div>
                        ) : isReconnecting ? (
                            <div className="text-center space-y-12">
                                <div className="relative">
                                    <Loader2 className="w-24 h-24 text-amber-500 animate-spin mx-auto" />
                                    <Activity className="absolute inset-0 m-auto text-amber-400 animate-pulse" size={40} />
                                </div>
                                <div className="space-y-4">
                                    <h3 className="text-2xl md:text-4xl font-black text-amber-400/80 uppercase italic tracking-[1em] animate-pulse">Reconnecting...</h3>
                                    <p className="text-[10px] font-mono text-amber-500/40 tracking-[0.5em]">Attempt {reconnectAttempt}/5 • Restoring Neural Link</p>
                                </div>
                            </div>
                        ) : (
                            <div className="text-center space-y-16">
                                <div className={`w-56 h-56 md:w-80 md:h-80 mx-auto bg-emerald-500/[0.03] rounded-full flex items-center justify-center border border-emerald-500/10 transition-all duration-1000 ${isAIspeaking ? 'scale-110 shadow-[0_0_150px_rgba(16,185,129,0.3)] border-emerald-500/40' : 'scale-100'}`}>
                                    <Sparkles size={72} className={`text-emerald-500 transition-all duration-1000 ${isAIspeaking ? 'opacity-100' : 'opacity-10'}`} />
                                </div>
                                <div className="space-y-6">
                                    <h3 className="text-2xl md:text-4xl font-black text-white/10 uppercase italic tracking-[1.2em] leading-none">Neural Core Active</h3>
                                    <p className="text-[10px] font-mono text-emerald-500/10 uppercase tracking-widest animate-pulse">Waiting for frequency sync...</p>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Speaker Floating Label */}
                    <div className="absolute bottom-10 left-10 flex items-center gap-4 bg-black/60 px-6 py-3 rounded-2xl border border-white/10 backdrop-blur-xl group-hover:translate-x-2 transition-transform">
                        <div className={`w-2.5 h-2.5 rounded-full ${isAIspeaking ? 'bg-emerald-500 animate-ping' : 'bg-emerald-500/40'}`} />
                        <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400/80">AI PROFESSOR // ECHOLERN</span>
                    </div>
                </div>

                {/* Conference Sidebar */}
                <div className={`flex flex-col gap-4 transition-all duration-500 ${sidebarOpen ? 'w-64 md:w-80 lg:w-96' : 'w-0 opacity-0 pointer-events-none'}`}>

                    {/* Local Participant Tile */}
                    <div className="aspect-video bg-black rounded-[2rem] border border-emerald-500/10 overflow-hidden relative group">
                        <Proctoring onAlert={() => { }} isActive={videoOn} />
                        {!videoOn && (
                            <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/40">
                                <div className="w-16 h-16 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white/20 mb-3">
                                    <User size={32} />
                                </div>
                                <span className="text-[9px] font-black uppercase tracking-widest text-white/20">Camera Offline</span>
                            </div>
                        )}
                        <div className="absolute top-4 right-4 z-20">
                            <button onClick={() => setVideoOn(!videoOn)} className={`p-2.5 rounded-xl border backdrop-blur-3xl transition-all hover:scale-110 ${videoOn ? 'bg-white/5 border-white/10 text-white' : 'bg-red-500/20 border-red-500/40 text-red-500'}`}>
                                {videoOn ? <Video size={16} /> : <VideoOff size={16} />}
                            </button>
                        </div>
                        <div className="absolute bottom-4 left-4 z-20 bg-black/60 px-4 py-1.5 rounded-xl border border-white/10 text-[9px] font-black uppercase tracking-widest italic text-white/60">
                            {userProfile?.full_name?.split(' ')[0].toUpperCase() || 'LEARNER'} (YOU)
                        </div>
                    </div>

                    {/* AI Participant Tile */}
                    <div className="aspect-video bg-emerald-500/5 rounded-[2rem] border border-emerald-500/10 flex flex-col items-center justify-center p-6 relative overflow-hidden group">
                        <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/5 to-transparent opacity-50" />
                        <div className={`w-14 h-14 md:w-16 md:h-16 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shadow-xl transition-all duration-500 ${isAIspeaking ? 'scale-110 shadow-[0_0_40px_rgba(16,185,129,0.3)]' : 'scale-100'}`}>
                            <Cpu size={28} className={`text-emerald-500 transition-all ${isAIspeaking ? 'opacity-100' : 'opacity-20'}`} />
                        </div>
                        <div className="mt-4 flex gap-1 h-3 items-end">
                            {[...Array(6)].map((_, i) => (
                                <div key={i} className={`w-1 bg-emerald-500 rounded-full transition-all duration-300 ${isAIspeaking ? 'h-full animate-bounce' : 'h-1'}`} style={{ animationDelay: `${i * 0.1}s` }} />
                            ))}
                        </div>
                        <div className="absolute bottom-4 left-4 text-[8px] font-black uppercase tracking-widest italic text-emerald-500/60">
                            NEURAL_AUDIO_TRANSCEIVER
                        </div>
                    </div>

                    {/* Chat Sidebar */}
                    <div className="flex-1 flex flex-col bg-white/5 rounded-[2.5rem] border border-white/5 overflow-hidden backdrop-blur-3xl min-h-0">
                        <div className="p-6 border-b border-white/5 flex items-center justify-between bg-black/20">
                            <div className="flex items-center gap-3">
                                <Terminal size={14} className="text-emerald-500/60" />
                                <span className="text-[10px] font-black uppercase tracking-widest text-white/30">Intelligence Log</span>
                            </div>
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        </div>

                        <div className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-hide text-sm">
                            {transcripts.length > 0 ? transcripts.map((t, i) => (
                                <div key={i} className={`flex flex-col ${t.user ? 'items-end' : 'items-start'} animate-slide-up group/msg`}>
                                    <span className="text-[7px] font-black uppercase tracking-[0.2em] text-white/20 mb-1.5">{t.user ? 'Human' : 'EchoLearn'}</span>
                                    <div className={`max-w-[90%] px-5 py-3 rounded-[1.5rem] font-normal leading-relaxed text-sm shadow-xl transition-all hover:scale-[1.02] ${t.user ? 'bg-emerald-600 text-white rounded-tr-none' : 'bg-white/10 text-emerald-50 border border-white/5 rounded-tl-none backdrop-blur-md'}`}>
                                        {t.text}
                                    </div>
                                </div>
                            )) : (
                                <div className="h-full flex flex-col items-center justify-center opacity-10 text-center px-10 gap-6">
                                    <Headphones size={40} className="animate-pulse" />
                                    <p className="text-[9px] font-black uppercase tracking-[0.6em] leading-relaxed italic">Synchronizing transception protocols...</p>
                                </div>
                            )}
                            <div ref={transcriptEndRef} />
                        </div>
                    </div>
                </div>
            </div>

            {/* Control Bar */}
            <div className="h-28 flex items-center justify-center pb-8 px-6 relative z-40">
                <div className="bg-[#000d0a]/80 backdrop-blur-3xl border border-white/10 px-8 py-4 md:px-12 md:py-6 rounded-[3rem] flex items-center gap-6 md:gap-8 shadow-3xl">
                    <button
                        onClick={() => { setMicOn(!micOn); sessionManager.current?.toggleMute(!micOn); }}
                        className={`p-5 rounded-2xl transition-all active:scale-90 group relative flex flex-col items-center gap-1 ${micOn ? 'bg-white/5 text-white hover:bg-white/10' : 'bg-red-500 text-white shadow-[0_0_30px_rgba(239,68,68,0.4)]'}`}
                    >
                        {micOn ? <Mic size={24} /> : <MicOff size={24} />}
                        <span className="text-[8px] font-black uppercase tracking-widest text-white/20 group-hover:text-white transition-colors">Audio</span>
                    </button>

                    <button
                        onClick={() => setVideoOn(!videoOn)}
                        className={`p-5 rounded-2xl transition-all active:scale-90 group relative flex flex-col items-center gap-1 ${videoOn ? 'bg-white/5 text-white hover:bg-white/10' : 'bg-red-500 text-white shadow-[0_0_30px_rgba(239,68,68,0.4)]'}`}
                    >
                        {videoOn ? <Video size={24} /> : <VideoOff size={24} />}
                        <span className="text-[8px] font-black uppercase tracking-widest text-white/20 group-hover:text-white transition-colors">Video</span>
                    </button>

                    <div className="w-px h-10 bg-white/10 mx-2" />

                    <button onClick={() => setMaterialModalOpen(true)} className="p-5 rounded-2xl bg-white/5 text-white hover:bg-emerald-500 hover:text-black transition-all active:scale-90 group relative flex flex-col items-center gap-1">
                        <Share2 size={24} />
                        <span className="text-[8px] font-black uppercase tracking-widest text-white/20 group-hover:text-black transition-colors">Material</span>
                    </button>

                    <button onClick={handleEnd} className="p-5 md:px-8 bg-red-600 text-white rounded-[1.5rem] hover:bg-red-700 transition-all active:scale-95 shadow-[0_0_40px_rgba(220,38,38,0.4)] group relative flex flex-col items-center gap-1">
                        <PhoneOff size={24} />
                        <span className="text-[8px] font-black uppercase tracking-widest text-white/40 group-hover:text-white transition-colors">Leave</span>
                    </button>
                </div>
            </div>

            {/* Material Modal */}
            {materialModalOpen && (
                <div className="fixed inset-0 bg-black/98 backdrop-blur-[120px] flex items-center justify-center p-8 z-[2000] animate-fade-in">
                    <div className="w-full max-w-2xl glass-emerald rounded-[4rem] p-12 md:p-20 border border-emerald-500/20 relative shadow-3xl">
                        <button onClick={() => setMaterialModalOpen(false)} className="absolute top-10 right-10 text-emerald-500/30 p-5 hover:text-emerald-500 transition-all"><X size={40} /></button>
                        <div className="text-center mb-14">
                            <div className="inline-block p-6 bg-emerald-500/10 rounded-[2rem] text-emerald-500 mb-8">
                                <HardDrive size={48} />
                            </div>
                            <h3 className="text-4xl font-black text-white uppercase italic tracking-tighter leading-none">Inject Knowledge Artifact</h3>
                            <p className="text-emerald-400/30 text-[10px] uppercase font-black tracking-[0.6em] mt-3">Select manuscript to synchronize</p>
                        </div>
                        <div className="max-h-[500px] overflow-y-auto space-y-4 pr-4 scrollbar-hide">
                            {library.length > 0 ? library.map(note => (
                                <button key={note.id} onClick={() => { setActiveNote(note); setMaterialModalOpen(false); }} className="w-full flex items-center justify-between p-8 bg-white/5 rounded-[2rem] hover:bg-emerald-500 hover:text-[#010a08] transition-all group border border-white/5 hover:border-emerald-500 shadow-xl text-left">
                                    <div className="min-w-0 pr-8">
                                        <span className="font-black uppercase italic tracking-tighter truncate text-2xl block mb-1">{note.title}</span>
                                        <span className="text-[10px] font-black text-white/20 uppercase tracking-widest group-hover:text-[#010a08]/40 transition-colors">#{note.generation_mode?.split('_')[0]} Manuscript</span>
                                    </div>
                                    <ChevronRight className="w-8 h-8 group-hover:translate-x-3 transition-transform shrink-0" />
                                </button>
                            )) : (
                                <div className="py-20 text-center opacity-20 flex flex-col items-center gap-6">
                                    <BookOpen size={64} />
                                    <p className="text-center font-black uppercase tracking-[0.5em] text-sm">No artifacts synthesized in your vault</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
