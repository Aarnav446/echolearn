
export type StudyCategory = 
  | 'NEET' 
  | 'IIT-JEE' 
  | 'School Preparation' 
  | 'Govt Exams' 
  | 'Olympiad' 
  | 'UPSC' 
  | 'Defense' 
  | 'Engineering' 
  | 'Finance' 
  | 'Study Abroad' 
  | 'Job Assistance'
  | 'Skills'
  | 'Other';

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  avatar_url?: string;
  auth_provider: 'email' | 'google';
  study_category?: StudyCategory;
  study_goal?: string;
  grade_level?: string; 
  stream?: string; 
  board?: string; 
  created_at: string;
  last_login?: string;
  verified: boolean;
}

export type NoteGenerationMode = 'summary_notes' | 'last_minute_revision' | 'deep_notes';

export interface Note {
  id: string;
  user_id: string;
  title: string;
  content: string; 
  structured_content?: string; 
  generation_mode?: NoteGenerationMode; 
  summary: string;
  topics: string[];
  visual_url?: string; 
  visual_type?: 'image' | 'video';
  difficulty_rating?: 'easy' | 'medium' | 'hard';
  source_url?: string;
  created_at: string;
}

export interface QuizQuestion {
  id: string;
  type: 'mcq' | 'short_answer';
  question: string;
  options?: string[];
  correct_answer: string;
  explanation: string;
}

export interface Quiz {
  id: string;
  user_id: string;
  note_id?: string;
  title: string;
  questions: QuizQuestion[];
  score?: number; 
  created_at: string;
  completed_at?: string;
}

export interface Session {
  id: string;
  user_id: string;
  note_id?: string;
  started_at: string;
  ended_at?: string;
  clarity_score: number;
  depth_score: number;
  confidence_score: number;
  insights?: string[];
}

export interface DashboardStats {
  quiz_stats: {
      count: number;
      avg_score: number;
  };
  overall_score: number; 
  clarity_avg: number;
  depth_avg: number;
  confidence_avg: number;
  recent_sessions_list: {
      id: string;
      topic: string; 
      score: number; 
      breakdown: { clarity: number; depth: number; confidence: number };
      date: string;
  }[];
  clarity_trend: number[];
  depth_trend: number[];
  confidence_trend: number[];
  weak_topics: string[];
  strong_topics: string[];
  total_minutes: number;
  streak_days: number;
  mastery_percentage: number;
  total_quizzes: number;
  visuals_generated: { url: string; topic: string }[];
  improvement_insights?: string[]; 
}

export interface ActionPlan {
  daily_plan: string[]; 
  micro_fix: string; 
  priority_topic: string; 
}

export enum ViewState {
  LANDING = 'LANDING',
  AUTH = 'AUTH',
  PROFILE = 'PROFILE',
  DASHBOARD = 'DASHBOARD',
  NOTES_UPLOAD = 'NOTES_UPLOAD',
  NOTE_DETAILS = 'NOTE_DETAILS',
  STUDY_SESSION = 'STUDY_SESSION',
  QUIZ = 'QUIZ',
  ASK_ANYTHING = 'ASK_ANYTHING',
}
