
import React, { useState, useEffect, useCallback } from 'react';
import { ViewState, Note, UserProfile } from './types';
import { Layout } from './components/Layout';
import { Auth } from './pages/Auth';
import { Landing } from './pages/Landing';
import { Dashboard } from './pages/Dashboard';
import { NotesUpload } from './pages/NotesUpload';
import { StudySession } from './pages/StudySession';
import { Profile } from './pages/Profile';
import { Quiz } from './pages/Quiz';
import { NoteDetails } from './pages/NoteDetails';
import { AskAnything } from './pages/AskAnything';
import { auth } from './services/auth';
import { db } from './services/db';

const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [currentView, setCurrentView] = useState<ViewState>(ViewState.LANDING);
  const [recentNotes, setRecentNotes] = useState<Note[]>([]);
  const [activeNote, setActiveNote] = useState<Note | undefined>(undefined);
  const [isInitializing, setIsInitializing] = useState(true);

  const fetchNotes = useCallback(async () => {
    if (currentUser) {
      const notes = await db.query<Note>('SELECT * FROM notes WHERE user_id = ?', [currentUser.id]);
      setRecentNotes(notes);
    }
  }, [currentUser]);

  useEffect(() => {
    const initSession = async () => {
      const user = await auth.getCurrentUser();
      if (user) {
        setCurrentUser(user);
        if (user.study_category) {
          setCurrentView(ViewState.DASHBOARD);
        } else {
          setCurrentView(ViewState.PROFILE);
        }
        const notes = await db.query<Note>('SELECT * FROM notes WHERE user_id = ?', [user.id]);
        setRecentNotes(notes);
      } else {
        setCurrentView(ViewState.LANDING);
      }
      setIsInitializing(false);
    };
    initSession();
  }, []);

  useEffect(() => {
    const handleSync = async () => {
      const user = await auth.getCurrentUser();
      setCurrentUser(user);
      fetchNotes(); // Ensure notes are re-fetched on sync events
    };
    window.addEventListener('echolearn-db-sync', handleSync);
    return () => window.removeEventListener('echolearn-db-sync', handleSync);
  }, [fetchNotes]);

  useEffect(() => {
    if (currentUser) fetchNotes();
  }, [fetchNotes, currentUser]);

  const handleAuthSuccess = (user: UserProfile, isNewUser?: boolean) => {
    setCurrentUser(user);
    if (isNewUser || !user.study_category) {
      setCurrentView(ViewState.PROFILE);
    } else {
      setCurrentView(ViewState.DASHBOARD);
    }
  };

  console.log('App render - currentView:', currentView);

  if (isInitializing) {
    return (
      <div className="min-h-screen bg-[#020617] flex items-center justify-center">
        <div className="flex flex-col items-center gap-8 animate-pulse">
          <div className="w-20 h-20 border-4 border-emerald-500/20 border-t-emerald-500 rounded-[2.5rem] animate-spin shadow-2xl" />
          <p className="text-emerald-500 font-black uppercase tracking-[0.6em] text-[10px] italic">Authenticating Identity Nodes</p>
        </div>
      </div>
    );
  }

  // View Routing Logic
  if (!currentUser && currentView === ViewState.LANDING) {
    return <Landing onGetStarted={() => setCurrentView(ViewState.AUTH)} />;
  }

  if (currentView === ViewState.AUTH && !currentUser) {
    return <Auth onAuthSuccess={handleAuthSuccess} />;
  }

  if (currentView === ViewState.STUDY_SESSION) {
    return (
      <StudySession
        note={activeNote}
        userProfile={currentUser || undefined}
        onEndSession={() => setCurrentView(ViewState.DASHBOARD)}
      />
    );
  }

  if (currentView === ViewState.ASK_ANYTHING) {
    console.log('Rendering ASK_ANYTHING view');
    return (
      <Layout
        currentView={currentView}
        onChangeView={setCurrentView}
        onLogout={() => {
          auth.signOut();
          setCurrentUser(null);
          setCurrentView(ViewState.LANDING);
        }}
        userEmail={currentUser?.email}
        userName={currentUser?.full_name}
      >
        <AskAnything />
      </Layout>
    );
  }

  const renderInternalView = () => {
    switch (currentView) {
      case ViewState.DASHBOARD:
        return <Dashboard onNavigate={setCurrentView} recentNotes={recentNotes} userProfile={currentUser || undefined} />;
      case ViewState.NOTES_UPLOAD:
        return (
          <NotesUpload
            userProfile={currentUser || undefined}
            onNavigate={setCurrentView}
            onNoteCreated={(note) => {
              setRecentNotes(prev => [note, ...prev]);
              setActiveNote(note);
              fetchNotes();
            }}
            recentNotes={recentNotes}
            onNoteSelect={(note) => {
              setActiveNote(note);
              setCurrentView(ViewState.NOTE_DETAILS);
            }}
            onStartSession={(note) => {
              setActiveNote(note);
              setCurrentView(ViewState.STUDY_SESSION);
            }}
          />
        );
      case ViewState.NOTE_DETAILS:
        return (
          <NoteDetails
            note={activeNote}
            onBack={() => setCurrentView(ViewState.NOTES_UPLOAD)}
            onStartSession={() => setCurrentView(ViewState.STUDY_SESSION)}
          />
        );
      case ViewState.PROFILE:
        return <Profile onNavigate={setCurrentView} />;
      case ViewState.QUIZ:
        return <Quiz note={activeNote} userProfile={currentUser || undefined} onNavigate={setCurrentView} />;
      case ViewState.ASK_ANYTHING:
        return null; // Handled by special case above
      default:
        return <Dashboard onNavigate={setCurrentView} recentNotes={recentNotes} userProfile={currentUser || undefined} />;
    }
  };

  return (
    <Layout
      currentView={currentView}
      onChangeView={setCurrentView}
      onLogout={() => {
        auth.signOut();
        setCurrentUser(null);
        setCurrentView(ViewState.LANDING);
      }}
      userEmail={currentUser?.email}
      userName={currentUser?.full_name}
    >
      {renderInternalView()}
    </Layout>
  );
};

export default App;
