
import React, { useState } from 'react';
import { auth } from '../services/auth'; 
import { Loader2, AlertCircle, User, Mail, ArrowRight, Lock, Chrome } from 'lucide-react';
import { EchoLogo } from '../components/Logo';
import { UserProfile } from '../types';

interface AuthProps {
  onAuthSuccess: (user: UserProfile, isNewUser?: boolean) => void;
}

export const Auth: React.FC<AuthProps> = ({ onAuthSuccess }) => {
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
             await auth.signUp(email, password, fullName);
             const fullProfile = await auth.getCurrentUser();
             if (fullProfile) {
                onAuthSuccess(fullProfile, true); 
             } else {
                setErrorMsg("Account created, please log in.");
                setIsSignUp(false);
             }
        } else {
             await auth.signIn(email, password);
             const fullProfile = await auth.getCurrentUser();
             if (fullProfile) {
                onAuthSuccess(fullProfile, false);
             } else {
                throw new Error("Session verification failed. Please try again.");
             }
        }
    } catch (err: any) {
        setErrorMsg(err.message || "Authentication failed.");
    } finally {
        setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    try {
        await auth.googleLogin();
    } catch (err) {
        setErrorMsg("Google login failed.");
        setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-[#010a08]">
      <div className="w-full max-w-xl animate-fade-in">
        <div className="mb-12 text-center">
            <div className="inline-block p-4 glass-emerald rounded-[2rem] mb-6 shadow-[0_0_40px_rgba(16,185,129,0.2)]">
                <EchoLogo size={64} />
            </div>
            <h1 className="text-4xl font-black text-white tracking-tighter uppercase italic">
              {isSignUp ? 'Join EchoLearn' : 'Welcome Back'}
            </h1>
        </div>

        <div className="glass-emerald p-10 rounded-[3rem] border-emerald-500/10 bg-white/5 backdrop-blur-xl">
            <div className="flex p-1.5 bg-black/40 rounded-2xl mb-10 border border-white/5">
                <button 
                    onClick={() => setIsSignUp(false)}
                    className={`flex-1 py-4 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${!isSignUp ? 'bg-emerald-500 text-[#010a08]' : 'text-emerald-100/30'}`}
                >
                    Login
                </button>
                <button 
                    onClick={() => setIsSignUp(true)}
                    className={`flex-1 py-4 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${isSignUp ? 'bg-emerald-500 text-[#010a08]' : 'text-emerald-100/30'}`}
                >
                    Sign up
                </button>
            </div>

            {errorMsg && (
                <div className="mb-8 bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-2xl flex items-center gap-3 text-sm font-bold">
                    <AlertCircle size={18} />
                    <span>{errorMsg}</span>
                </div>
            )}

            <form onSubmit={handleAuth} className="space-y-6">
              {isSignUp && (
                  <div className="relative">
                    <User className="absolute left-5 top-5 text-emerald-500/30" size={20} />
                    <input 
                      type="text" 
                      required 
                      value={fullName} 
                      onChange={(e) => setFullName(e.target.value)} 
                      className="w-full pl-14 pr-6 py-5 bg-white text-emerald-950 rounded-[1.5rem] font-bold" 
                      placeholder="Full Name" 
                    />
                  </div>
              )}

              <div className="relative">
                <Mail className="absolute left-5 top-5 text-emerald-500/30" size={20} />
                <input 
                  type="email" 
                  required 
                  value={email} 
                  onChange={(e) => setEmail(e.target.value)} 
                  className="w-full pl-14 pr-6 py-5 bg-white text-emerald-950 rounded-[1.5rem] font-bold" 
                  placeholder="Email" 
                />
              </div>

              <div className="relative">
                <Lock className="absolute left-5 top-5 text-emerald-500/30" size={20} />
                <input 
                  type="password" 
                  required 
                  minLength={8} 
                  value={password} 
                  onChange={(e) => setPassword(e.target.value)} 
                  className="w-full pl-14 pr-6 py-5 bg-white text-emerald-950 rounded-[1.5rem] font-bold" 
                  placeholder="Password" 
                />
              </div>

              <button 
                type="submit" 
                disabled={loading} 
                className="w-full bg-emerald-500 hover:bg-white text-[#010a08] font-black py-5 rounded-[1.5rem] transition-all flex items-center justify-center shadow-2xl active:scale-95"
              >
                {loading ? <Loader2 className="animate-spin" /> : (
                    <span className="flex items-center gap-3 uppercase tracking-tighter text-lg">
                        {isSignUp ? 'Create account' : 'Confirm Login'} 
                        <ArrowRight size={22} />
                    </span>
                )}
              </button>
            </form>

            <div className="mt-8">
                <button 
                    onClick={handleGoogleLogin}
                    className="w-full bg-white/5 border border-white/5 text-white font-bold py-4 rounded-2xl flex items-center justify-center gap-3 hover:bg-white/10 transition-all"
                >
                    <Chrome size={20} />
                    <span>Continue with Google</span>
                </button>
            </div>
        </div>
      </div>
    </div>
  );
};
