
import React, { useState } from 'react';
import { generateQuiz } from '../services/ai';
import { QuizQuestion, ViewState, Note, UserProfile } from '../types';
import { db } from '../services/db';
import { Check, X, ArrowRight, Award, Target, BookOpen, BrainCircuit, BarChart2 } from 'lucide-react';

interface QuizProps {
    note?: Note;
    userProfile?: UserProfile;
    onNavigate: (view: ViewState) => void;
}

export const Quiz: React.FC<QuizProps> = ({ note, userProfile, onNavigate }) => {
    const [step, setStep] = useState<'config' | 'loading' | 'quiz' | 'result'>('config');
    const [topic, setTopic] = useState<string>(note?.title || '');
    const [score, setScore] = useState<number | null>(null);
    const [questions, setQuestions] = useState<QuizQuestion[]>([]);
    const [currentIdx, setCurrentIdx] = useState(0);
    const [answers, setAnswers] = useState<Record<string, string>>({});
    const [showExplanation, setShowExplanation] = useState(false);

    const levelLabel = userProfile?.study_category || "General";

    const startQuiz = async () => {
        if (!topic) return;
        setStep('loading');
        try {
            const qs = await generateQuiz(topic, levelLabel, userProfile?.board);
            setQuestions(qs);
            setStep('quiz');
        } catch (e) {
            setStep('config');
        }
    };

    const handleAnswer = (val: string) => {
        if (showExplanation) return;
        setAnswers({ ...answers, [questions[currentIdx].id]: val });
        setShowExplanation(true);
    };

    const finishQuiz = async () => {
        let correct = 0;
        questions.forEach(q => {
            if (answers[q.id]?.toLowerCase() === q.correct_answer.toLowerCase()) correct++;
        });
        const finalScore = Math.round((correct / questions.length) * 100);
        setScore(finalScore);
        
        await db.insert('quizzes', {
            user_id: userProfile?.id || 'current_user',
            note_id: note?.id,
            title: `Quiz: ${topic}`,
            questions: questions,
            score: finalScore,
            completed_at: new Date().toISOString()
        });
        setStep('result');
    };

    if (step === 'config') {
        return (
            <div className="max-w-2xl mx-auto py-12 px-4 animate-fade-in">
                <div className="text-center mb-10">
                    <h1 className="text-5xl font-black text-slate-800 mb-2 uppercase italic tracking-tighter leading-none">Practice Quiz</h1>
                    <div className="h-1 w-20 bg-emerald-500 mx-auto rounded-full mt-4"></div>
                </div>
                <div className="bg-white p-12 rounded-[3.5rem] border border-slate-100 shadow-2xl space-y-10">
                    <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-[0.4em] mb-4 ml-2">Enter Topic</label>
                        <input 
                            type="text" 
                            value={topic} 
                            onChange={(e) => setTopic(e.target.value)} 
                            placeholder="e.g. Science, Math, History..."
                            className="w-full p-6 bg-slate-50 border-2 border-slate-100 rounded-3xl outline-none focus:border-emerald-500 focus:bg-white text-slate-900 text-xl font-extrabold transition-all placeholder:text-slate-300" 
                        />
                    </div>
                    <button 
                        onClick={startQuiz} 
                        className="w-full bg-emerald-600 text-white font-black py-7 rounded-3xl shadow-[0_20px_40px_rgba(16,185,129,0.2)] hover:bg-emerald-500 hover:-translate-y-1 transition-all uppercase tracking-tighter italic text-2xl"
                    >
                        Start Test
                    </button>
                </div>
            </div>
        );
    }

    if (step === 'loading') {
        return (
            <div className="h-[60vh] flex flex-col items-center justify-center text-slate-500 animate-fade-in">
                <div className="relative mb-8">
                    <div className="w-24 h-24 border-4 border-emerald-500/20 border-t-emerald-500 rounded-full animate-spin"></div>
                    <BrainCircuit size={40} className="absolute inset-0 m-auto text-emerald-500 animate-pulse" />
                </div>
                <h2 className="text-2xl font-black text-slate-900 italic uppercase tracking-widest">Generating Questions...</h2>
            </div>
        );
    }

    if (step === 'result' && score !== null) {
        return (
            <div className="max-w-xl mx-auto text-center py-20 animate-fade-in">
                <div className="w-32 h-32 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-8 shadow-2xl border border-emerald-100">
                    <Award size={64} />
                </div>
                <h2 className="text-4xl font-black text-slate-900 mb-2 italic uppercase tracking-tighter">Quiz Finished</h2>
                <div className="text-8xl font-black text-emerald-600 mb-10 italic">{score}%</div>
                <button 
                    onClick={() => onNavigate(ViewState.DASHBOARD)} 
                    className="w-full bg-slate-900 text-white px-10 py-6 rounded-3xl font-black uppercase tracking-tighter italic text-xl shadow-2xl hover:bg-emerald-600 transition-all"
                >
                    Go to Dashboard
                </button>
            </div>
        );
    }

    const q = questions[currentIdx];
    return (
        <div className="max-w-3xl mx-auto py-12 animate-slide-up px-6">
            <div className="bg-white p-14 rounded-[4rem] border border-slate-100 shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 left-0 w-2.5 h-full bg-emerald-500"></div>
                <div className="flex justify-between items-center mb-10">
                    <span className="px-5 py-2 bg-slate-50 rounded-full text-[10px] font-black uppercase tracking-widest text-slate-400">Question {currentIdx + 1} of {questions.length}</span>
                </div>
                <h3 className="text-3xl font-black text-slate-900 mb-12 leading-tight italic">{q.question}</h3>
                <div className="space-y-4">
                    {q.options?.map((opt, i) => (
                        <button 
                            key={i} 
                            onClick={() => handleAnswer(opt)} 
                            className={`w-full text-left p-7 rounded-[2rem] border-2 font-black text-lg transition-all ${
                                showExplanation 
                                ? (opt === q.correct_answer ? 'bg-emerald-50 border-emerald-500 text-emerald-900' : (answers[q.id] === opt ? 'bg-red-50 border-red-500 text-red-900' : 'bg-white opacity-40')) 
                                : 'hover:border-emerald-500 border-slate-100 bg-white hover:bg-slate-50 text-slate-800' // FIXED: text-slate-800 for high visibility
                            }`}
                        >
                            {opt}
                        </button>
                    ))}
                </div>
                {showExplanation && (
                    <div className="mt-12 pt-10 border-t border-slate-100 flex flex-col md:flex-row justify-between items-center gap-8 animate-fade-in">
                        <div className="flex-1">
                            <h4 className="text-[10px] font-black uppercase tracking-[0.4em] text-emerald-500 mb-3">EXPLANATION</h4>
                            <p className="text-slate-600 text-sm font-bold leading-relaxed">{q.explanation}</p>
                        </div>
                        <button 
                            onClick={() => { if(currentIdx < questions.length - 1) { setCurrentIdx(currentIdx + 1); setShowExplanation(false); } else finishQuiz(); }} 
                            className="bg-slate-900 text-white px-10 py-5 rounded-2xl font-black uppercase italic tracking-tighter text-lg whitespace-nowrap shadow-xl hover:bg-emerald-600 transition-all"
                        >
                            Next Question
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};
