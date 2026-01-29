
import React, { useState } from 'react';
import { auth } from '../services/auth'; 
import { Loader2, AlertCircle, User, Mail, ArrowRight, Lock } from 'lucide-react';
import { EchoLogo } from '../components/Logo';
import { UserProfile } from '../types';

interface LoginProps {
  onLoginSuccess: (user: UserProfile, isNewUser?: boolean) => void;
}

export const Login: React.FC<LoginProps> = ({ onLoginSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);

    try {
        if (isSignUp) {
             const user = await auth.signUp(email, password, fullName);
             onLoginSuccess(user, true); 
        } else {
             const user = await auth.signIn(email, password);
             onLoginSuccess(user, false);
        }
    } catch (err: any) {
        setErrorMsg(err.message || "An unexpected error occurred.");
    } finally {
        setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
      <div className="mb-8 flex flex-col items-center animate-fade-in">
        <div className="w-20 h-20 bg-white rounded-2xl flex items-center justify-center mb-4 shadow-xl shadow-teal-100 border border-slate-100">
            <EchoLogo size={60} />
        </div>
        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">EchoLearn</h1>
        <p className="text-slate-500 mt-1 font-medium">Real-Time AI Study Companion</p>
      </div>

      <div className="bg-white p-8 rounded-3xl shadow-xl w-full max-w-md border border-slate-100 animate-slide-up">
        <h2 className="text-xl font-bold text-slate-900 mb-6">{isSignUp ? 'Create an Account' : 'Sign In'}</h2>
        
        {errorMsg && (
            <div className="mb-4 bg-red-50 border border-red-100 text-red-600 p-3 rounded-xl flex items-start gap-2 text-sm">
                <AlertCircle size={18} className="shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
            </div>
        )}

        <form onSubmit={handleAuth} className="space-y-4">
          {isSignUp && (
              <div className="animate-fade-in space-y-4">
                <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1">Full Name</label>
                    <div className="relative">
                        <User className="absolute left-3 top-3.5 text-slate-400" size={18} />
                        <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full pl-10 pr-4 py-3 bg-white text-slate-900 rounded-xl border-2 border-slate-200 focus:border-teal-500 outline-none transition-all" placeholder="John Doe" />
                    </div>
                </div>
              </div>
          )}

          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1">Email</label>
            <div className="relative">
                <Mail className="absolute left-3 top-3.5 text-slate-400" size={18} />
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full pl-10 pr-4 py-3 bg-white text-slate-900 rounded-xl border-2 border-slate-200 focus:border-teal-500 outline-none transition-all" placeholder="you@example.com" />
            </div>
          </div>
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1">Password</label>
            <div className="relative">
                <Lock className="absolute left-3 top-3.5 text-slate-400" size={18} />
                <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full pl-10 pr-4 py-3 bg-white text-slate-900 rounded-xl border-2 border-slate-200 focus:border-teal-500 outline-none transition-all" placeholder="••••••••" />
            </div>
          </div>

          <button type="submit" disabled={loading} className="w-full bg-teal-600 hover:bg-teal-700 text-white font-bold py-3.5 rounded-xl transition-all flex items-center justify-center shadow-lg shadow-teal-200 group">
            {loading ? <Loader2 className="animate-spin" /> : (
                <span className="flex items-center gap-2">
                    {isSignUp ? 'Get Started' : 'Log In'} 
                    {!isSignUp && <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />}
                </span>
            )}
          </button>
        </form>

        <div className="mt-6 text-center">
            <button onClick={() => { setIsSignUp(!isSignUp); setErrorMsg(null); }} className="text-teal-600 hover:text-teal-800 text-sm font-bold">
                {isSignUp ? 'Already have an account? Log in' : "Don't have an account? Sign up"}
            </button>
        </div>
      </div>
    </div>
  );
};