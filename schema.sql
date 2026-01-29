-- Create tables for the application

-- NOTES Table
CREATE TABLE public.notes (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    title TEXT,
    content TEXT,
    original_file_name TEXT,
    file_path TEXT,
    file_type TEXT,
    visual_url TEXT,
    audio_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- SESSIONS Table
CREATE TABLE public.sessions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    note_id UUID REFERENCES public.notes(id) ON DELETE SET NULL,
    started_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    ended_at TIMESTAMP WITH TIME ZONE,
    clarity_score INTEGER DEFAULT 0,
    depth_score INTEGER DEFAULT 0,
    confidence_score INTEGER DEFAULT 0,
    insights TEXT[] -- Array of strings
);

-- QUIZZES Table
CREATE TABLE public.quizzes (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    note_id UUID REFERENCES public.notes(id) ON DELETE SET NULL,
    questions JSONB, -- Storing questions as JSON
    answers JSONB,   -- Storing user answers as JSON
    score INTEGER,
    completed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- PROFILES (Optional, if you want to store extra user data not in auth.users)
-- We'll use a trigger to automatically create a profile entry when a new user signs up via Supabase Auth.
CREATE TABLE public.profiles (
    id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
    email TEXT,
    full_name TEXT,
    study_category TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- RLS POLICIES
-- Enable RLS on all tables
ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Create policies to allow users to see/edit ONLY their own data

-- PROFILES
CREATE POLICY "Users can view their own profile" ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update their own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- NOTES
CREATE POLICY "Users can CRUD their own notes" ON public.notes FOR ALL USING (auth.uid() = user_id);

-- SESSIONS
CREATE POLICY "Users can CRUD their own sessions" ON public.sessions FOR ALL USING (auth.uid() = user_id);

-- QUIZZES
CREATE POLICY "Users can CRUD their own quizzes" ON public.quizzes FOR ALL USING (auth.uid() = user_id);

-- TRIGGER for New Users
-- This ensures that when a user signs up via Supabase Auth, a row is created in `profiles`
CREATE OR REPLACE FUNCTION public.handle_new_user() 
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, study_category)
  VALUES (new.id, new.email, new.raw_user_meta_data->>'full_name', null);
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();
