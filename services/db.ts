
import { supabase } from '../supabaseClient';
import { UserProfile, Note, Session, Quiz, DashboardStats } from '../types';

class SupabaseService {

  async query<T>(sql: string, params: any[] = []): Promise<T[]> {
    try {
      if (sql.includes('SELECT * FROM notes WHERE user_id = ?')) {
        const { data, error } = await supabase
          .from('notes')
          .select('*')
          .eq('user_id', params[0])
          .order('created_at', { ascending: false });

        if (error) throw error;
        return data as T[];
      }
      return [];
    } catch (err: any) {
      console.error("Supabase Query Error", err);
      throw new Error(err.message || "Database query failed");
    }
  }

  async insert(table: string, data: any) {
    try {
      const { data: inserted, error } = await supabase
        .from(table)
        .insert(data)
        .select()
        .single();

      if (error) throw error;

      window.dispatchEvent(new Event('echolearn-db-sync'));
      return inserted;
    } catch (err: any) {
      console.error(`Supabase Insert Error (${table})`, err);
      throw new Error(err.message || `Failed to save to ${table}`);
    }
  }

  async update(table: string, id: string, updates: any) {
    try {
      const { data: updated, error } = await supabase
        .from(table)
        .update(updates)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      
      window.dispatchEvent(new Event('echolearn-db-sync'));
      return updated;
    } catch (err: any) {
      console.error(`Supabase Update Error (${table})`, err);
      throw new Error(err.message || `Failed to update ${table}`);
    }
  }

  async delete(table: string, id: string) {
    try {
      const { error } = await supabase
        .from(table)
        .delete()
        .eq('id', id);

      if (error) throw error;
      
      window.dispatchEvent(new Event('echolearn-db-sync'));
      return true;
    } catch (err: any) {
      console.error(`Supabase Delete Error (${table})`, err);
      throw new Error(err.message || `Failed to delete from ${table}`);
    }
  }

  private calculateStreak(sessions: Session[], quizzes: Quiz[]): number {
    const activityDates = new Set([
      ...sessions.map(s => s.started_at.split('T')[0]),
      ...quizzes.map(q => q.completed_at?.split('T')[0])
    ].filter(Boolean) as string[]);

    const sortedDates = Array.from(activityDates).sort((a, b) => new Date(b).getTime() - new Date(a).getTime());
    if (sortedDates.length === 0) return 0;

    let streak = 0;
    let today = new Date();
    today.setHours(0, 0, 0, 0);
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    const firstDate = new Date(sortedDates[0]);
    firstDate.setHours(0, 0, 0, 0);

    if (firstDate.getTime() !== today.getTime() && firstDate.getTime() !== yesterday.getTime()) {
      return 0;
    }

    for (let i = 0; i < sortedDates.length; i++) {
      const date = new Date(sortedDates[i]);
      const expectedDate = new Date(firstDate);
      expectedDate.setDate(expectedDate.getDate() - i);
      if (date.toISOString().split('T')[0] === expectedDate.toISOString().split('T')[0]) streak++;
      else break;
    }
    return streak;
  }

  async getDashboardStats(userId: string): Promise<DashboardStats> {
    try {
      const [sessionsRes, quizzesRes, notesRes] = await Promise.all([
        supabase.from('sessions').select('*').eq('user_id', userId),
        supabase.from('quizzes').select('*').eq('user_id', userId),
        supabase.from('notes').select('*').eq('user_id', userId)
      ]);

      const sessions = (sessionsRes.data || []) as Session[];
      const quizzes = (quizzesRes.data || []) as Quiz[];
      const notes = (notesRes.data || []) as Note[];

      const quizCount = quizzes.length;
      const avgQuizScore = quizCount > 0 ? Math.round(quizzes.reduce((a, b) => a + (b.score || 0), 0) / quizCount) : 0;
      const avgClarity = sessions.length > 0 ? sessions.reduce((a, b) => a + (b.clarity_score || 0), 0) / sessions.length : 0;
      const avgDepth = sessions.length > 0 ? sessions.reduce((a, b) => a + (b.depth_score || 0), 0) / sessions.length : 0;
      const avgConfidence = sessions.length > 0 ? sessions.reduce((a, b) => a + (b.confidence_score || 0), 0) / sessions.length : 0;
      const overallScore = Math.round((avgClarity + avgDepth + avgConfidence) / 3);

      return {
        quiz_stats: { count: quizCount, avg_score: avgQuizScore },
        overall_score: overallScore,
        clarity_avg: Math.round(avgClarity),
        depth_avg: Math.round(avgDepth),
        confidence_avg: Math.round(avgConfidence),
        recent_sessions_list: sessions
          .sort((a, b) => new Date(b.started_at).getTime() - new Date(a.started_at).getTime())
          .slice(0, 5)
          .map(s => ({
            id: s.id,
            topic: notes.find(n => n.id === s.note_id)?.title || "AI Tutoring",
            score: Math.round((s.clarity_score + s.depth_score + s.confidence_score) / 3),
            breakdown: { clarity: s.clarity_score, depth: s.depth_score, confidence: s.confidence_score },
            date: new Date(s.started_at).toLocaleDateString()
          })),
        clarity_trend: sessions.slice(-7).map(s => s.clarity_score),
        depth_trend: sessions.slice(-7).map(s => s.depth_score),
        confidence_trend: sessions.slice(-7).map(s => s.confidence_score),
        weak_topics: [],
        strong_topics: [],
        total_minutes: sessions.length * 15,
        streak_days: this.calculateStreak(sessions, quizzes),
        mastery_percentage: overallScore,
        total_quizzes: quizCount,
        visuals_generated: notes.filter(n => n.visual_url).map(n => ({ url: n.visual_url!, topic: n.title })),
        improvement_insights: sessions.length > 0 ? (sessions[sessions.length - 1].insights || []) : []
      };
    } catch (err: any) {
      console.error("Dashboard stats error", err);
      throw err;
    }
  }
}

export const db = new SupabaseService();
