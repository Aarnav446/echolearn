
import React, { useState, useEffect, useRef } from 'react';
import { Play, Save, Edit2, Sparkles, Info, Hash, Quote, ChevronLeft, Maximize2, Minimize2, CheckCircle2, BookOpen, Clock, Download, Loader2, FileText, List, Trash2, Send } from 'lucide-react';
import { Note, ViewState, UserProfile } from '../types';
import { db } from '../services/db';
import { generateNotePDF } from '../services/reportService';
import { auth } from '../services/auth';
import { askNoteQuestion } from '../services/ai';
import { InteractiveGrid } from '../components/InteractiveGrid';

const MathSpan: React.FC<{ tex: string, display?: boolean }> = ({ tex, display }) => {
    const spanRef = useRef<HTMLSpanElement>(null);

    useEffect(() => {
        const renderMath = () => {
            if (spanRef.current && (window as any).katex) {
                try {
                    const cleanTex = tex.replace(/\\\\/g, '\\').replace(/\s+/g, ' ').trim();
                    (window as any).katex.render(cleanTex, spanRef.current, {
                        throwOnError: false,
                        displayMode: display,
                        trust: true,
                        strict: false,
                    });
                } catch (err) {
                    console.warn("KaTeX render error:", err);
                    if (spanRef.current) spanRef.current.textContent = tex;
                }
            } else if (spanRef.current) {
                setTimeout(renderMath, 150);
            }
        };
        renderMath();
    }, [tex, display]);

    return (
        <span
            ref={spanRef}
            className={`${display ? 'block my-12 md:my-20 text-center bg-emerald-500/10 p-10 md:p-16 rounded-[3rem] border-2 border-emerald-500/20 shadow-xl' : 'inline-block px-1.5'} text-slate-900 dark:text-emerald-50 font-medium transition-all max-w-full overflow-x-auto`}
        />
    );
};

const renderRichText = (text: string) => {
    if (!text) return null;

    const parts = text.split(/(\$\$.*?\$\$|\$.*?\$|\*\*\*.*?\*\*\*|\*\*.*?\*\*|`.*?`)/gs);

    return parts.map((part, i) => {
        if (!part) return null;

        if (part.startsWith('$$') && part.endsWith('$$')) {
            return <MathSpan key={i} tex={part.slice(2, -2)} display />;
        }

        if (part.startsWith('$') && part.endsWith('$')) {
            return <MathSpan key={i} tex={part.slice(1, -1)} />;
        }

        if (part.startsWith('***') && part.endsWith('***')) {
            return (
                <span key={i} className="font-bold italic text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 px-2 rounded-lg">
                    {part.slice(3, -3)}
                </span>
            );
        }

        if (part.startsWith('**') && part.endsWith('**')) {
            return <strong key={i} className="font-extrabold text-slate-950 dark:text-white tracking-tight">{part.slice(2, -2)}</strong>;
        }

        if (part.startsWith('`') && part.endsWith('`')) {
            return <code key={i} className="px-2 py-0.5 bg-slate-100 dark:bg-white/5 text-slate-800 dark:text-emerald-300 rounded-lg font-mono text-[0.9em] border border-slate-200 dark:border-white/10">{part.slice(1, -1)}</code>;
        }

        return part;
    });
};

const ManuscriptRenderer: React.FC<{ content: string }> = ({ content }) => {
    const lines = content.split('\n');

    return (
        <div className="space-y-8 md:space-y-10 text-slate-700 dark:text-emerald-50/90 w-full max-w-4xl mx-auto leading-relaxed md:leading-loose font-normal text-base md:text-lg selection:bg-emerald-500/20">
            {lines.map((line, idx) => {
                const trimmed = line.trim();

                if (trimmed.startsWith('# ')) {
                    return (
                        <div key={idx} className="pt-12 md:pt-16 pb-8 md:pb-10 mb-10 md:mb-14 relative">
                            <h1 className="text-3xl md:text-5xl font-black text-slate-900 dark:text-white tracking-tighter italic leading-none transition-all">
                                {renderRichText(trimmed.replace('# ', ''))}
                            </h1>
                            <div className="absolute bottom-0 left-0 w-32 h-2 bg-emerald-500 rounded-full" />
                        </div>
                    );
                }

                if (trimmed.startsWith('## ')) {
                    return (
                        <div key={idx} className="pt-10 md:pt-14 pb-6 md:pb-8 flex flex-col gap-4">
                            <h2 className="text-2xl sm:text-3xl md:text-4xl font-black text-slate-900 dark:text-white tracking-tighter italic leading-[0.9] max-w-4xl">
                                {renderRichText(trimmed.replace('## ', ''))}
                            </h2>
                            <div className="h-1 w-16 md:w-20 bg-gradient-to-r from-emerald-500 to-emerald-400 rounded-full shadow-md" />
                        </div>
                    );
                }

                if (trimmed.startsWith('### ')) {
                    return (
                        <h3 key={idx} className="text-sm md:text-base font-black text-emerald-700 dark:text-emerald-300 pt-12 md:pt-16 pb-4 md:pb-6 uppercase tracking-[0.15em] border-l-0 pl-0 my-12 md:my-16">
                            {renderRichText(trimmed.replace('### ', ''))}
                        </h3>
                    );
                }

                if (trimmed.startsWith('> ')) {
                    return (
                        <blockquote key={idx} className="my-16 md:my-24 p-12 md:p-20 bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900/50 dark:to-slate-800/50 border-l-0 rounded-3xl text-slate-900 dark:text-emerald-50 text-xl md:text-2xl lg:text-3xl font-semibold italic shadow-2xl relative overflow-hidden leading-relaxed hover:shadow-3xl transition-shadow">
                            <Quote className="mb-10 text-emerald-500/20 w-16 h-16 md:w-24 md:h-24 absolute -top-4 -right-4" />
                            <div className="relative z-10">
                                {renderRichText(trimmed.replace('> ', ''))}
                            </div>
                        </blockquote>
                    );
                }

                if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
                    return (
                        <div key={idx} className="flex gap-4 md:gap-5 ml-0 items-start py-3 md:py-4 group">
                            <div className="mt-1.5 w-2 h-2 rounded-full bg-emerald-500 shrink-0 shadow-[0_0_10px_rgba(16,185,129,0.5)] group-hover:scale-125 transition-transform" />
                            <p className="text-base md:text-lg text-slate-800 dark:text-emerald-50/90 leading-relaxed font-normal">
                                {renderRichText(trimmed.replace(/^[-*]\s+/, ''))}
                            </p>
                        </div>
                    );
                }

                if (!trimmed) return <div key={idx} className="h-12 md:h-16" />;

                return (
                    <p key={idx} className="text-base md:text-lg leading-relaxed text-slate-700 dark:text-emerald-50/80 font-normal opacity-100 selection:bg-emerald-500/30">
                        {renderRichText(trimmed)}
                    </p>
                );
            })}
        </div>
    );
};

interface QA {
    id: string;
    question: string;
    answer: string;
    isLoading?: boolean;
}

interface NoteDetailsProps {
    note: Note | undefined;
    onBack: () => void;
    onStartSession: () => void;
}

export const NoteDetails: React.FC<NoteDetailsProps> = ({ note, onBack, onStartSession }) => {
    const [isEditing, setIsEditing] = useState(false);
    const [editedNote, setEditedNote] = useState<Note | undefined>(note);
    const [isExporting, setIsExporting] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    // QA State
    const [questions, setQuestions] = useState<QA[]>([]);
    const [currentQuestion, setCurrentQuestion] = useState('');
    const [isAnswering, setIsAnswering] = useState(false);
    const qaEndRef = useRef<HTMLDivElement>(null);

    useEffect(() => { setEditedNote(note); }, [note]);

    useEffect(() => {
        qaEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [questions]);

    const handleAskQuestion = async () => {
        if (!currentQuestion.trim() || isAnswering) return;

        const newQ: QA = {
            id: Date.now().toString(),
            question: currentQuestion,
            answer: '',
            isLoading: true
        };

        setQuestions(prev => [...prev, newQ]);
        setCurrentQuestion('');
        setIsAnswering(true);

        try {
            const answer = await askNoteQuestion(editedNote.structured_content || editedNote.content, newQ.question);
            setQuestions(prev => prev.map(q => q.id === newQ.id ? { ...q, answer, isLoading: false } : q));
        } catch (err) {
            setQuestions(prev => prev.map(q => q.id === newQ.id ? { ...q, answer: "Failed to get answer.", isLoading: false } : q));
        } finally {
            setIsAnswering(false);
        }
    };

    if (!note || !editedNote) return null;

    const handleSave = async () => {
        await db.update('notes', editedNote.id, editedNote);
        setIsEditing(false);
    };

    const handleDelete = async () => {
        if (!window.confirm("Permanently delete this manuscript? This cannot be undone.")) return;
        setIsDeleting(true);
        try {
            await db.delete('notes', note.id);
            onBack();
        } catch (err) {
            setIsDeleting(false);
            alert("Failed to delete note.");
        }
    };

    const handleExport = async () => {
        const user = await auth.getCurrentUser();
        if (!user) return;
        setIsExporting(true);
        try {
            await generateNotePDF(user, editedNote);
        } catch (e) {
            console.error("PDF Export failed", e);
        } finally {
            setIsExporting(false);
        }
    };

    return (
        <div className="w-full relative min-h-screen overflow-x-hidden transition-colors duration-500 bg-white dark:bg-[#000504]">
            {/* Interactive Grid in Background */}
            <div className="fixed inset-0 -z-10 opacity-10 dark:opacity-20 pointer-events-none">
                <InteractiveGrid />
            </div>

            <div className="w-full max-w-[1920px] mx-auto animate-fade-in flex flex-col pb-48 md:pb-72 relative z-10 px-8 sm:px-16 lg:px-24">
                <header className="py-5 md:py-6 flex flex-col gap-3 md:gap-4 border-b border-slate-200/40 dark:border-emerald-500/10 mb-10 md:mb-16 backdrop-blur-md">
                    <div className="flex items-start gap-4 md:gap-6">
                        <button onClick={onBack} className="p-1.5 md:p-2 rounded-lg md:rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-400 hover:text-emerald-600 hover:border-emerald-300 transition-all shadow-sm active:scale-90 group shrink-0">
                            <ChevronLeft className="w-4 h-4 md:w-5 md:h-5 group-hover:-translate-x-2 transition-transform" />
                        </button>
                        <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-3 md:gap-4 mb-3 md:mb-4">
                                <span className="px-4 py-2 bg-emerald-600 text-white text-[10px] md:text-xs font-black uppercase tracking-[0.4em] rounded-xl shadow-lg shadow-emerald-600/20">
                                    {editedNote.generation_mode?.replace('_', ' ') || 'Research Manuscript'}
                                </span>
                                <span className="text-[10px] md:text-xs font-black text-slate-400 dark:text-emerald-500/40 uppercase tracking-widest flex items-center gap-2">
                                    <Clock className="w-4 h-4 md:w-5 md:h-5" /> {new Date(editedNote.created_at).toLocaleDateString()}
                                </span>
                            </div>
                            {isEditing ? (
                                <input
                                    value={editedNote.title}
                                    onChange={e => setEditedNote({ ...editedNote, title: e.target.value })}
                                    className="text-2xl sm:text-3xl md:text-4xl font-black text-slate-900 dark:text-white border-b-4 border-emerald-500 bg-transparent outline-none w-full italic pr-10"
                                    autoFocus
                                />
                            ) : (
                                <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-slate-900 dark:text-white tracking-tighter italic leading-none w-full pr-10 transition-colors">
                                    {editedNote.title}
                                </h1>
                            )}
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 md:gap-3">
                        <button onClick={handleDelete} disabled={isDeleting} className="p-1.5 md:p-2 rounded-lg md:rounded-lg bg-red-50 dark:bg-red-950/20 border border-red-100 dark:border-red-500/20 text-red-400 hover:text-red-600 hover:bg-red-100 transition-all shadow-sm active:scale-95 disabled:opacity-50">
                            {isDeleting ? <Loader2 className="w-3.5 h-3.5 md:w-4 md:h-4 animate-spin" /> : <Trash2 className="w-3.5 h-3.5 md:w-4 md:h-4" />}
                        </button>
                        <button onClick={handleExport} disabled={isExporting} className="p-1.5 md:p-2 rounded-lg md:rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-400 hover:text-emerald-600 transition-all shadow-sm active:scale-95">
                            {isExporting ? <Loader2 className="w-3.5 h-3.5 md:w-4 md:h-4 animate-spin" /> : <Download className="w-3.5 h-3.5 md:w-4 md:h-4" />}
                        </button>
                        <button onClick={() => isEditing ? handleSave() : setIsEditing(true)} className="p-1.5 md:p-2 rounded-lg md:rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-400 hover:text-emerald-600 transition-all shadow-sm active:scale-95">
                            {isEditing ? <CheckCircle2 className="w-3.5 h-3.5 md:w-4 md:h-4 text-emerald-500" /> : <Edit2 className="w-3.5 h-3.5 md:w-4 md:h-4" />}
                        </button>
                        <button
                            onClick={onStartSession}
                            className="bg-slate-950 dark:bg-emerald-600 text-white px-5 py-1.5 md:px-6 md:py-2 rounded-lg md:rounded-xl font-black uppercase italic tracking-tight text-xs md:text-sm shadow-md shadow-emerald-600/20 hover:-translate-y-0.5 transition-all active:scale-95 flex items-center gap-1.5"
                        >
                            <Play className="w-3.5 h-3.5 md:w-4 md:h-4 fill-current" />
                            Live Tutor
                        </button>
                    </div>
                </header>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 md:gap-12 items-start flex-1">
                    <div className="lg:col-span-9 space-y-12 md:space-y-16">
                        <div className="bg-white dark:bg-[#010a08] rounded-xl md:rounded-2xl border-2 border-slate-100 dark:border-emerald-500/10 shadow-md overflow-hidden flex flex-col relative transition-colors duration-500">
                            <div className="absolute inset-0 opacity-[0.03] pointer-events-none bg-[url('https://www.transparenttextures.com/patterns/natural-paper.png')]" />

                            {editedNote.visual_url && (
                                <div className="w-full bg-slate-900 dark:bg-black p-6 sm:p-10 md:p-20 flex flex-col items-center border-b-2 border-slate-800 dark:border-emerald-500/10 relative group overflow-hidden">
                                    <div className="absolute inset-0 bg-emerald-500/5 blur-[150px] rounded-full translate-x-1/2 -translate-y-1/2" />
                                    <img
                                        src={editedNote.visual_url}
                                        className="max-w-full max-h-[85vh] object-contain rounded-[3rem] shadow-[0_40px_100px_rgba(0,0,0,0.5)] border-[20px] md:border-[32px] border-white dark:border-white/10 group-hover:scale-[1.04] transition-transform duration-1000 relative z-10"
                                        alt="Synthesized Chapter Visual"
                                    />
                                    <div className="mt-16 relative z-10 flex items-center gap-8 text-[12px] font-black uppercase tracking-[1em] text-emerald-400 bg-black/90 px-12 py-6 rounded-full border border-emerald-500/30 shadow-3xl backdrop-blur-3xl">
                                        <Sparkles className="w-8 h-8 animate-pulse" /> AI Conceptual Synthesis
                                    </div>
                                </div>
                            )}

                            <div className="p-6 sm:p-8 md:p-10 relative z-10">
                                {isEditing ? (
                                    <textarea
                                        value={editedNote.structured_content || editedNote.content}
                                        onChange={e => setEditedNote({ ...editedNote, structured_content: e.target.value })}
                                        className="w-full min-h-[800px] text-base md:text-lg font-normal text-slate-800 dark:text-emerald-50 outline-none bg-slate-50/50 dark:bg-white/5 p-8 rounded-2xl border-4 border-dashed border-slate-200 dark:border-white/10 leading-relaxed font-mono shadow-inner selection:bg-emerald-500/20"
                                    />
                                ) : (
                                    <ManuscriptRenderer content={editedNote.structured_content || editedNote.content} />
                                )}
                            </div>
                            {/* Q&A Section */}
                            <div className="border-t-2 border-slate-200 dark:border-emerald-500/10 p-6 sm:p-8 md:p-10">
                                <h3 className="text-xl md:text-2xl font-black text-slate-900 dark:text-white mb-6 flex items-center gap-3">
                                    <Sparkles className="w-5 h-5 text-emerald-500" /> Ask Questions
                                </h3>

                                {/* Q&A Display */}
                                <div className="space-y-6 mb-8 max-h-96 overflow-y-auto">
                                    {questions.map((qa) => (
                                        <div key={qa.id} className="space-y-3">
                                            <div className="bg-emerald-500/10 dark:bg-emerald-500/5 rounded-lg p-4 border border-emerald-500/20">
                                                <p className="text-sm md:text-base font-semibold text-slate-900 dark:text-white">Q: {qa.question}</p>
                                            </div>
                                            {qa.isLoading ? (
                                                <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                                                    <Loader2 className="w-4 h-4 animate-spin" />
                                                    <span className="text-sm">Thinking...</span>
                                                </div>
                                            ) : (
                                                <div className="bg-slate-100/50 dark:bg-white/5 rounded-lg p-4 border border-slate-200 dark:border-white/10">
                                                    <p className="text-sm md:text-base text-slate-800 dark:text-emerald-50/90">A: {qa.answer}</p>
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                    <div ref={qaEndRef} />
                                </div>

                                {/* Question Input */}
                                <div className="flex gap-3">
                                    <input
                                        type="text"
                                        value={currentQuestion}
                                        onChange={(e) => setCurrentQuestion(e.target.value)}
                                        onKeyPress={(e) => e.key === 'Enter' && handleAskQuestion()}
                                        placeholder="Ask a question about this topic..."
                                        disabled={isAnswering}
                                        className="flex-1 px-4 py-3 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-emerald-500/30 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all text-sm md:text-base disabled:opacity-50"
                                    />
                                    <button
                                        onClick={handleAskQuestion}
                                        disabled={!currentQuestion.trim() || isAnswering}
                                        className="p-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md flex items-center justify-center"
                                    >
                                        {isAnswering ? (
                                            <Loader2 className="w-4 h-4 animate-spin" />
                                        ) : (
                                            <Send className="w-4 h-4" />
                                        )}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>

                    <aside className="lg:col-span-3 space-y-8 lg:sticky lg:top-20">
                        <div className="bg-white/95 dark:bg-[#010a08]/80 rounded-2xl md:rounded-3xl p-6 md:p-8 border-2 border-slate-100 dark:border-emerald-500/10 shadow-lg backdrop-blur-xl transition-colors duration-500">
                            <h3 className="text-[10px] font-black text-slate-400 dark:text-emerald-500/40 uppercase tracking-[0.6em] mb-4 flex items-center gap-2">
                                <Info className="w-4 h-4 text-emerald-500" /> Intelligence Brief
                            </h3>
                            <p className="text-slate-950 dark:text-white text-base md:text-lg font-black italic leading-relaxed tracking-tight transition-colors">
                                {editedNote.summary}
                            </p>

                            <div className="pt-4 border-t-2 border-slate-100 dark:border-white/10">
                                <h4 className="text-[10px] font-black text-slate-300 dark:text-emerald-500/30 uppercase tracking-[0.6em] mb-3">Ontological Nodes</h4>
                                <div className="flex flex-wrap gap-2">
                                    {editedNote.topics.map((t, i) => (
                                        <span key={i} className="bg-slate-50 dark:bg-white/5 text-slate-900 dark:text-emerald-50/70 text-[9px] font-black px-2 py-1 rounded-md border border-slate-100 dark:border-white/10 shadow-sm hover:bg-slate-950 hover:text-white dark:hover:bg-emerald-600 transition-all cursor-default">
                                            #{t.toUpperCase()}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div className="bg-slate-950 dark:bg-[#00100c] rounded-2xl md:rounded-3xl p-6 md:p-8 text-white shadow-2xl relative overflow-hidden group border-2 border-emerald-500/10">
                            <div className="absolute top-0 left-0 w-full h-2 bg-emerald-500" />
                            <Sparkles className="absolute -bottom-32 -right-32 text-white/[0.02] group-hover:text-emerald-500/[0.12] transition-all duration-1000 rotate-12 w-48 h-48" />

                            <h3 className="text-[12px] font-black text-emerald-400 uppercase tracking-[1em] mb-20 flex items-center gap-6">
                                <BookOpen className="w-6 h-6" /> Learning Loop
                            </h3>
                            <div className="space-y-8 relative z-10">
                                <button onClick={onStartSession} className="w-full flex items-center justify-between p-5 xl:p-6 bg-white/5 border border-white/10 rounded-[2rem] hover:bg-emerald-600 hover:text-white hover:border-emerald-500 transition-all font-black uppercase italic tracking-tighter text-lg xl:text-xl">
                                    Start Session
                                    <Sparkles className="w-5 h-5 xl:w-6 xl:h-6" />
                                </button>
                                <button onClick={handleExport} className="w-full flex items-center justify-between p-5 xl:p-6 bg-white/5 border border-white/10 rounded-[2rem] hover:bg-white hover:text-slate-950 transition-all font-black uppercase italic tracking-tighter text-lg xl:text-xl">
                                    Download PDF
                                    <Download className="w-5 h-5 xl:w-6 xl:h-6" />
                                </button>
                            </div>
                        </div>
                    </aside>
                </div>
            </div>
        </div>
    );
};
