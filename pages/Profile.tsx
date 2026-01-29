
import React, { useState, useEffect } from 'react';
import { UserProfile, ViewState, StudyCategory } from '../types';
import { auth } from '../services/auth';
import { User as UserIcon, BookOpen, Stethoscope, Atom, Building2, Trophy, Landmark, GraduationCap, Briefcase, Plane, Coins, Shield, ArrowLeft, Code } from 'lucide-react';

const CATEGORIES: { id: StudyCategory; label: string; icon: any; color: string }[] = [
    { id: 'School Preparation', label: 'School Boards', icon: BookOpen, color: 'bg-amber-100 text-amber-600' },
    { id: 'NEET', label: 'NEET (Medical)', icon: Stethoscope, color: 'bg-emerald-100 text-emerald-600' },
    { id: 'IIT-JEE', label: 'IIT-JEE (Engg)', icon: Atom, color: 'bg-blue-100 text-blue-600' },
    { id: 'UPSC', label: 'UPSC / OnlyIAS', icon: Landmark, color: 'bg-orange-100 text-orange-600' },
    { id: 'Olympiad', label: 'Olympiads', icon: Trophy, color: 'bg-yellow-100 text-yellow-600' },
    { id: 'Skills', label: 'Skill Building', icon: Code, color: 'bg-indigo-100 text-indigo-600' },
];

export const Profile: React.FC<{ onNavigate: (view: ViewState) => void }> = ({ onNavigate }) => {
    // Fix: useState initial value cannot be a Promise. Initialize as null and fetch user in useEffect.
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [loading, setLoading] = useState(false);
    
    // Fix: Fetch current user profile asynchronously on component mount
    useEffect(() => {
        const fetchProfile = async () => {
            const user = await auth.getCurrentUser();
            setProfile(user);
        };
        fetchProfile();
    }, []);

    const handleSaveGoal = async (cat: StudyCategory) => {
        setLoading(true);
        const updated = await auth.updateProfile({ study_category: cat });
        if (updated) onNavigate(ViewState.DASHBOARD);
        setLoading(false);
    };

    if (!profile) return null;

    if (!profile.study_category) {
        return (
            <div className="max-w-4xl mx-auto py-12 px-4 animate-fade-in">
                <div className="text-center mb-12">
                    <h1 className="text-4xl font-extrabold text-slate-900 mb-4">Select Your Goal</h1>
                    <p className="text-lg text-slate-500">Pick your target exam to personalize your AI tutor.</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {CATEGORIES.map((cat) => (
                        <button key={cat.id} onClick={() => handleSaveGoal(cat.id)} disabled={loading} className="bg-white p-6 rounded-3xl border border-slate-100 hover:border-teal-400 hover:shadow-xl transition-all flex flex-col items-center gap-4 group">
                            <div className={`w-16 h-16 rounded-2xl flex items-center justify-center ${cat.color} group-hover:scale-110 transition-transform`}> <cat.icon size={32} /> </div>
                            <span className="font-bold text-lg text-slate-800">{cat.label}</span>
                        </button>
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div className="max-w-2xl mx-auto animate-fade-in pb-10">
            <h1 className="text-3xl font-bold text-slate-900 mb-6 tracking-tight">Your Profile</h1>
            <div className="bg-white p-8 rounded-3xl shadow-lg border border-slate-100 space-y-8">
                <div className="flex items-center space-x-5">
                    <div className="w-20 h-20 bg-teal-600 rounded-full flex items-center justify-center text-white shadow-xl"><UserIcon size={32} /></div>
                    <div>
                        <p className="text-xl font-bold text-slate-900">{profile.full_name}</p>
                        <p className="text-slate-500">{profile.email}</p>
                        <div className="flex gap-2 mt-2"><span className="bg-teal-50 text-teal-700 px-3 py-1 rounded-full text-xs font-bold">{profile.study_category}</span></div>
                    </div>
                </div>
                <button onClick={() => auth.updateProfile({ study_category: undefined }).then(setProfile)} className="text-teal-600 font-bold hover:underline text-sm">Change Study Goal</button>
                <button onClick={() => onNavigate(ViewState.DASHBOARD)} className="w-full bg-slate-900 text-white py-3 rounded-xl font-bold">Back to Dashboard</button>
            </div>
        </div>
    );
};
