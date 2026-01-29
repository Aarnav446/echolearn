import React, { useState, useEffect, useRef } from 'react';
import { Send, Loader2, Sparkles, BookOpen } from 'lucide-react';
import { searchLearningResources } from '../services/ai';

export const AskAnything: React.FC = () => {
    const [questions, setQuestions] = useState<Array<{ id: string; question: string; answer: string; isLoading: boolean }>>([]);
    const [currentQuestion, setCurrentQuestion] = useState('');
    const [isAnswering, setIsAnswering] = useState(false);
    const qaEndRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        qaEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [questions]);

    const handleAskQuestion = async () => {
        if (!currentQuestion.trim() || isAnswering) return;
        
        const questionId = Date.now().toString();
        setQuestions(prev => [...prev, { id: questionId, question: currentQuestion, answer: '', isLoading: true }]);
        setCurrentQuestion('');
        setIsAnswering(true);
        
        try {
            const aiResponse = await searchLearningResources(currentQuestion);
            
            let answerText = '';
            try {
                const parsed = JSON.parse(aiResponse);
                answerText = parsed.summary || parsed.resources?.[0]?.description || aiResponse;
            } catch {
                answerText = aiResponse;
            }
            
            setQuestions(prev => prev.map(q => 
                q.id === questionId 
                    ? { ...q, answer: answerText, isLoading: false }
                    : q
            ));
        } catch (err) {
            console.error("Q&A Error:", err);
            setQuestions(prev => prev.map(q => 
                q.id === questionId 
                    ? { ...q, answer: 'Failed to generate answer. Please try again.', isLoading: false }
                    : q
            ));
        } finally {
            setIsAnswering(false);
        }
    };

    return (
        <div className="space-y-10 animate-fade-in pb-20 px-4 md:px-0">
            <header className="flex items-center gap-4 mb-12">
                <div className="p-3 md:p-4 bg-emerald-50 rounded-3xl text-emerald-600 border-2 border-emerald-100">
                    <Sparkles size={32} className="md:w-10 md:h-10" />
                </div>
                <div>
                    <h1 className="text-4xl md:text-5xl lg:text-7xl font-black text-slate-900 uppercase italic tracking-tighter leading-none">Ask Anything</h1>
                    <p className="text-slate-400 font-black uppercase tracking-[0.4em] text-[10px] md:text-xs mt-2">Get instant answers to your questions</p>
                </div>
            </header>

            <div className="bg-white rounded-[2.5rem] md:rounded-[4rem] p-8 md:p-14 border border-slate-100 shadow-sm">
                {/* Q&A Display */}
                <div className="space-y-6 mb-10 max-h-[60vh] overflow-y-auto">
                    {questions.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-20 text-center">
                            <BookOpen size={64} className="text-slate-200 mb-6" />
                            <p className="text-slate-400 font-black uppercase tracking-[0.3em] text-[12px] mb-2">No Questions Yet</p>
                            <p className="text-slate-300 text-sm">Ask your first question below to get started!</p>
                        </div>
                    ) : (
                        questions.map((qa) => (
                            <div key={qa.id} className="space-y-3 animate-fade-in">
                                <div className="bg-emerald-50 rounded-2xl p-5 md:p-6 border-2 border-emerald-200">
                                    <p className="text-sm md:text-base font-semibold text-slate-900">Q: {qa.question}</p>
                                </div>
                                {qa.isLoading ? (
                                    <div className="flex items-center gap-3 text-emerald-600 px-6 py-4">
                                        <Loader2 className="w-5 h-5 animate-spin" />
                                        <span className="text-base font-semibold">Thinking...</span>
                                    </div>
                                ) : (
                                    <div className="bg-slate-50 rounded-2xl p-5 md:p-6 border-2 border-slate-200">
                                        <p className="text-sm md:text-base text-slate-700 leading-relaxed font-medium">A: {qa.answer}</p>
                                    </div>
                                )}
                            </div>
                        ))
                    )}
                    <div ref={qaEndRef} />
                </div>

                {/* Question Input */}
                <div className="border-t-2 border-slate-100 pt-10">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.5em] mb-4 block">Your Question</label>
                    <div className="flex gap-3">
                        <input
                            type="text"
                            value={currentQuestion}
                            onChange={(e) => setCurrentQuestion(e.target.value)}
                            onKeyPress={(e) => e.key === 'Enter' && handleAskQuestion()}
                            placeholder="What do you want to know?..."
                            disabled={isAnswering}
                            className="flex-1 px-6 py-4 rounded-2xl border-2 border-slate-200 bg-white text-slate-900 placeholder-slate-400 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all text-base md:text-lg disabled:opacity-50 font-medium"
                        />
                        <button
                            onClick={handleAskQuestion}
                            disabled={!currentQuestion.trim() || isAnswering}
                            className="px-8 py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase tracking-tighter disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg flex items-center justify-center gap-3 text-base md:text-lg"
                        >
                            {isAnswering ? (
                                <Loader2 className="w-5 h-5 animate-spin" />
                            ) : (
                                <>
                                    <Send className="w-5 h-5" />
                                    <span className="hidden md:inline">Ask</span>
                                </>
                            )}
                        </button>
                    </div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-3">Press Enter or click Ask to submit</p>
                </div>
            </div>
        </div>
    );
};
