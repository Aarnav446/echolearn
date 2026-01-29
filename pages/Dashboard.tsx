
import React, { useEffect, useState, useRef } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';
import { Target, RefreshCw, Loader2, Brain, CheckCircle2, Circle, Flame, TrendingUp, Zap, Sparkles, BarChart3, Clock, BrainCircuit, Send } from 'lucide-react';
import { ViewState, Note, DashboardStats, UserProfile, ActionPlan } from '../types';
import { db } from '../services/db';
import { generateActionPlan } from '../services/ai';

interface DashboardProps {
  onNavigate: (view: ViewState) => void;
  recentNotes: Note[];
  userProfile?: UserProfile;
}

export const Dashboard: React.FC<DashboardProps> = ({ onNavigate, recentNotes, userProfile }) => {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [actionPlan, setActionPlan] = useState<ActionPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isGeneratingPlan, setIsGeneratingPlan] = useState(false);
  const [completedTasks, setCompletedTasks] = useState<number[]>([]);
  const [generalQuestions, setGeneralQuestions] = useState<Array<{ id: string; question: string; answer: string; isLoading: boolean }>>([]);
  const [currentQuestion, setCurrentQuestion] = useState('');
  const [isAnswering, setIsAnswering] = useState(false);
  const qaEndRef = useRef<HTMLDivElement>(null);
  
  const lastSyncTime = useRef<number>(0);

  const loadData = async (forceReplan = false) => {
        if (!userProfile) return;
        setIsSyncing(true);
        try {
            const s = await db.getDashboardStats(userProfile.id);
            setStats(s);
            
            if (forceReplan || !actionPlan || Date.now() - lastSyncTime.current > 300000) {
                setIsGeneratingPlan(true);
                const plan = await generateActionPlan(userProfile, s, recentNotes);
                setActionPlan(plan);
                setCompletedTasks([]); 
                setIsGeneratingPlan(false);
                lastSyncTime.current = Date.now();
            }
        } catch (e) {
            console.error("Dashboard Load Error:", e);
        } finally {
            setLoading(false);
            setIsSyncing(false);
        }
  };

  useEffect(() => {
    loadData();
    const handleDbChange = () => loadData(false);
    window.addEventListener('echolearn-db-sync', handleDbChange);
    return () => window.removeEventListener('echolearn-db-sync', handleDbChange);
  }, [userProfile]);

  const toggleTask = (index: number) => {
    setCompletedTasks(prev => 
      prev.includes(index) ? prev.filter(i => i !== index) : [...prev, index]
    );
  };

  useEffect(() => {
    qaEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [generalQuestions]);

  const handleAskQuestion = async () => {
    if (!currentQuestion.trim() || isAnswering) return;
    
    const questionId = Date.now().toString();
    setGeneralQuestions(prev => [...prev, { id: questionId, question: currentQuestion, answer: '', isLoading: true }]);
    setCurrentQuestion('');
    setIsAnswering(true);
    
    try {
      const { searchLearningResources } = await import('../services/ai');
      const aiResponse = await searchLearningResources(currentQuestion);
      
      let answerText = '';
      try {
        const parsed = JSON.parse(aiResponse);
        answerText = parsed.summary || parsed.resources?.[0]?.description || aiResponse;
      } catch {
        answerText = aiResponse;
      }
      
      setGeneralQuestions(prev => prev.map(q => 
        q.id === questionId 
          ? { ...q, answer: answerText, isLoading: false }
          : q
      ));
    } catch (err) {
      console.error("Q&A Error:", err);
      setGeneralQuestions(prev => prev.map(q => 
        q.id === questionId 
          ? { ...q, answer: 'Failed to generate answer. Please try again.', isLoading: false }
          : q
      ));
    } finally {
      setIsAnswering(false);
    }
  };

  if (loading && !stats) {
    return (
      <div className="flex flex-col h-[70vh] items-center justify-center space-y-6 px-6 text-center">
        <Loader2 className="w-16 h-16 text-emerald-500 animate-spin" />
        <p className="text-emerald-800/40 font-black uppercase tracking-[0.5em] text-[10px]">Synchronizing nodes...</p>
      </div>
    );
  }

  return (
    <div className="space-y-10 lg:space-y-16 animate-fade-in pb-20 px-4 md:px-0">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-8">
        <div className="relative">
          <div className="flex items-center gap-4 mb-3">
             <h1 className="text-4xl md:text-5xl lg:text-7xl font-black text-slate-900 uppercase italic tracking-tighter leading-none">Dashboard</h1>
             <div className="pulse-indicator w-3 h-3 bg-emerald-500 rounded-full shadow-[0_0_15px_rgba(16,185,129,0.5)]"></div>
          </div>
          <p className="text-slate-400 font-black uppercase tracking-[0.4em] text-[10px] md:text-xs">Welcome back, {userProfile?.full_name || "Learner"}</p>
        </div>

        <div className="flex items-center gap-4">
            <div className="streak-pill px-5 py-3 rounded-2xl flex items-center gap-3 border border-slate-200/50 shadow-sm bg-white animate-fade-in">
                <Flame size={20} className={`${(stats?.streak_days || 0) > 0 ? 'text-orange-500' : 'text-slate-300'}`} fill="currentColor" />
                <span className="text-xs md:text-sm font-black text-orange-600 uppercase tracking-widest">{stats?.streak_days || 0} Day Streak</span>
            </div>
            <button 
                onClick={() => loadData(true)} 
                className="p-4 bg-white border border-slate-200 rounded-2xl text-emerald-500 hover:shadow-xl hover:border-emerald-200 transition-all active:scale-95 disabled:opacity-50"
            >
                <RefreshCw size={24} className={isSyncing ? 'animate-spin' : ''} />
            </button>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
        <div className="lg:col-span-8 space-y-10 lg:space-y-14">
            <section className="bg-white rounded-[2.5rem] md:rounded-[4rem] p-8 md:p-14 border border-slate-100 shadow-sm relative overflow-hidden">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 mb-12">
                    <div className="flex items-center gap-5">
                        <div className="p-4 bg-emerald-50 rounded-3xl text-emerald-500 border border-emerald-50">
                            <Sparkles className="w-8 h-8 md:w-10 md:h-10" />
                        </div>
                        <div>
                            <h2 className="text-3xl md:text-4xl font-black text-slate-800 uppercase italic tracking-tighter">Daily Tasks</h2>
                            <p className="text-[10px] font-black text-emerald-500/60 uppercase tracking-[0.5em] mt-1">AI Recommendation</p>
                        </div>
                    </div>
                </div>

                {actionPlan ? (
                    <div className="space-y-6 lg:space-y-10">
                        <div className="grid gap-5">
                           {actionPlan.daily_plan.map((task, i) => (
                               <button 
                                key={i} 
                                onClick={() => toggleTask(i)}
                                className={`flex items-center gap-6 p-6 md:p-10 rounded-[2rem] md:rounded-[3rem] transition-all text-left group/item border ${
                                    completedTasks.includes(i) 
                                    ? 'bg-emerald-50/40 border-emerald-100 opacity-60 scale-[0.98]' 
                                    : 'bg-white border-slate-100 hover:border-emerald-300 hover:shadow-xl hover:-translate-y-1'
                                }`}
                               >
                                   <div className={`shrink-0 transition-all ${completedTasks.includes(i) ? 'text-emerald-500' : 'text-slate-200 group-hover/item:text-emerald-400'}`}>
                                       {completedTasks.includes(i) ? (
                                           <div className="w-10 h-10 md:w-12 md:h-12 bg-emerald-500 rounded-full flex items-center justify-center text-white shadow-lg">
                                               <CheckCircle2 className="w-6 h-6 md:w-8 md:h-8" />
                                           </div>
                                       ) : <Circle className="w-10 h-10 md:w-12 md:h-12" strokeWidth={1.5} />}
                                   </div>
                                   <span className={`text-xl md:text-2xl font-bold tracking-tight leading-tight ${completedTasks.includes(i) ? 'text-slate-400 line-through' : 'text-slate-700'}`}>
                                       {task}
                                   </span>
                               </button>
                           ))}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 lg:gap-10 mt-10">
                            <div className="bg-slate-50 p-8 md:p-12 rounded-[2.5rem] md:rounded-[3.5rem] border border-slate-100 group">
                                <h3 className="text-[10px] md:text-xs font-black text-slate-400 uppercase tracking-[0.5em] mb-4 flex items-center gap-3">
                                    <Target size={18} className="text-emerald-500" /> Focus Node
                                </h3>
                                <p className="text-2xl md:text-3xl font-black text-slate-800 italic uppercase tracking-tighter group-hover:text-emerald-600 transition-colors">{actionPlan.priority_topic}</p>
                            </div>
                            <div className="bg-emerald-600 p-8 md:p-12 rounded-[2.5rem] md:rounded-[3.5rem] shadow-2xl relative overflow-hidden group">
                                <Zap className="absolute -bottom-6 -right-6 text-white/10 w-32 h-32 group-hover:scale-110 transition-transform" />
                                <h3 className="text-[10px] md:text-xs font-black text-white/50 uppercase tracking-[0.5em] mb-4 flex items-center gap-3">
                                    <Zap size={18} className="text-white" /> Quick Fix
                                </h3>
                                <p className="text-2xl md:text-3xl font-black text-white uppercase tracking-tighter relative z-10">{actionPlan.micro_fix}</p>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="py-24 flex flex-col items-center justify-center space-y-6">
                        <Loader2 className="w-12 h-12 text-emerald-500 animate-spin" />
                        <p className="text-slate-400 font-black uppercase tracking-widest text-[10px]">Analyzing mastery gaps...</p>
                    </div>
                )}
            </section>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-10">
                {[
                    { icon: Clock, val: `${stats?.total_minutes || 0}m`, label: 'Study Time', color: 'bg-blue-50 text-blue-600' },
                    { icon: BarChart3, val: `${stats?.quiz_stats?.avg_score || 0}%`, label: 'Avg Score', color: 'bg-amber-50 text-amber-600' },
                    { icon: BrainCircuit, val: stats?.visuals_generated?.length || 0, label: 'Materials', color: 'bg-emerald-50 text-emerald-600' }
                ].map((stat, i) => (
                    <div key={i} className="bg-white p-8 md:p-12 rounded-[2.5rem] md:rounded-[3.5rem] border border-slate-100 shadow-sm flex flex-row sm:flex-col items-center sm:text-center gap-6 sm:gap-0 hover:shadow-xl transition-all">
                        <div className={`w-14 h-14 md:w-20 md:h-20 sm:mb-8 ${stat.color} rounded-[1.5rem] md:rounded-[2rem] flex items-center justify-center shrink-0 shadow-inner`}>
                            <stat.icon className="w-7 h-7 md:w-10 md:h-10" />
                        </div>
                        <div>
                            <div className="text-3xl md:text-4xl lg:text-5xl font-black text-slate-900 leading-none">{stat.val}</div>
                            <div className="text-[10px] md:text-xs font-black text-slate-400 uppercase tracking-widest mt-2">{stat.label}</div>
                        </div>
                    </div>
                ))}
            </div>

            {/* Ask Anything Section */}
            <section className="bg-white rounded-[2.5rem] md:rounded-[4rem] p-8 md:p-14 border border-slate-100 shadow-sm">
                <div className="flex items-center gap-4 mb-10">
                    <div className="p-3 md:p-4 bg-emerald-50 rounded-2xl md:rounded-3xl text-emerald-600 border border-emerald-100">
                        <Sparkles size={24} className="md:w-8 md:h-8" />
                    </div>
                    <h3 className="text-2xl md:text-3xl font-black text-slate-900 uppercase italic tracking-tighter">Ask Anything</h3>
                </div>

                {/* Q&A Display */}
                <div className="space-y-5 mb-8 max-h-72 overflow-y-auto">
                    {generalQuestions.map((qa) => (
                        <div key={qa.id} className="space-y-3">
                            <div className="bg-emerald-50 rounded-2xl p-4 md:p-5 border border-emerald-200">
                                <p className="text-sm md:text-base font-semibold text-slate-900">Q: {qa.question}</p>
                            </div>
                            {qa.isLoading ? (
                                <div className="flex items-center gap-3 text-emerald-600 px-4 py-3">
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    <span className="text-sm font-semibold">Thinking...</span>
                                </div>
                            ) : (
                                <div className="bg-slate-50 rounded-2xl p-4 md:p-5 border border-slate-200">
                                    <p className="text-sm md:text-base text-slate-700 leading-relaxed">A: {qa.answer}</p>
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
                        placeholder="Ask any question about your studies..."
                        disabled={isAnswering}
                        className="flex-1 px-4 md:px-6 py-3 md:py-4 rounded-xl md:rounded-2xl border border-slate-200 bg-white text-slate-900 placeholder-slate-400 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all text-sm md:text-base disabled:opacity-50 font-medium"
                    />
                    <button
                        onClick={handleAskQuestion}
                        disabled={!currentQuestion.trim() || isAnswering}
                        className="px-6 py-3 md:py-4 rounded-xl md:rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase tracking-tighter disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md flex items-center justify-center gap-2 md:gap-3 text-sm md:text-base"
                    >
                        {isAnswering ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                            <>
                                <Send className="w-4 h-4" />
                                <span className="hidden md:inline">Ask</span>
                            </>
                        )}
                    </button>
                </div>
            </section>
        </div>

        <div className="lg:col-span-4 space-y-10 lg:sticky lg:top-10 h-fit">
            <section className="bg-white rounded-[2.5rem] md:rounded-[4rem] p-10 md:p-16 border border-slate-100 flex flex-col items-center text-center shadow-sm relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-2 md:h-3 bg-emerald-500"></div>
                <h3 className="text-[10px] md:text-xs font-black text-slate-400 uppercase tracking-[0.6em] mb-12">Overall Mastery</h3>
                <div className="w-56 h-56 md:w-72 md:h-72 lg:w-full lg:max-w-[320px] aspect-square relative">
                    <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                            <Pie 
                                data={[{v: stats?.overall_score || 0}, {v: 100 - (stats?.overall_score || 0)}]} 
                                innerRadius="78%" 
                                outerRadius="100%" 
                                startAngle={90}
                                endAngle={450}
                                dataKey="v" 
                                stroke="none"
                                cornerRadius={12}
                            >
                                <Cell fill="#10b981" />
                                <Cell fill="#f1f5f9" />
                            </Pie>
                        </PieChart>
                    </ResponsiveContainer>
                    <div className="absolute inset-0 flex items-center justify-center flex-col p-4">
                        <span className="text-5xl md:text-7xl font-black text-slate-900 italic tracking-tighter leading-none">{stats?.overall_score || 0}%</span>
                        <span className="text-[10px] md:text-xs font-black text-emerald-500 uppercase mt-2 tracking-[0.4em]">Integrated</span>
                    </div>
                </div>
                <div className="mt-14 space-y-4 w-full">
                    {[
                        { label: 'Active Quizzes', val: stats?.total_quizzes },
                        { label: 'Total Sessions', val: stats?.recent_sessions_list.length }
                    ].map((item, idx) => (
                        <div key={idx} className="flex justify-between items-center px-8 py-5 md:px-10 md:py-6 bg-slate-50 rounded-2xl md:rounded-3xl border border-slate-100/50">
                            <span className="text-[10px] md:text-xs font-black text-slate-400 uppercase tracking-widest">{item.label}</span>
                            <span className="text-sm md:text-lg font-black text-slate-900">{item.val}</span>
                        </div>
                    ))}
                </div>
            </section>
        </div>
      </div>
    </div>
  );
};
