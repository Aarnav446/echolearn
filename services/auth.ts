import { supabase } from '../supabaseClient';
import { UserProfile } from '../types';
class AuthService {
  /**
   * Normalizes email to prevent "Account not found" issues caused by 
   * case sensitivity or accidental whitespace.
   */
  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }
  async signUp(email: string, password: string, fullName: string) {
    const cleanEmail = this.normalizeEmail(email);
    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        data: {
          full_name: fullName
        }
      }
    });
    if (error) throw error;
    // Check if user already exists (Supabase sometimes returns a user with no identities if it's a dupe)
    if (data.user && data.user.identities && data.user.identities.length === 0) {
      throw new Error("This email is already in use.");
    }
    return data.user;
  }
  async signIn(email: string, password: string) {
    const cleanEmail = this.normalizeEmail(email);
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password
    });
    if (error) {
      if (error.message.includes("Invalid login credentials")) {
        throw new Error("Incorrect email or password. Please try again.");
      }
      throw error;
    }
    return data.user;
  }
  async googleLogin() {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin
      }
    });
    if (error) throw error;
    return data;
  }
  async signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    window.dispatchEvent(new Event('echolearn-db-sync'));
  }
  async getCurrentUser(): Promise<UserProfile | null> {
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !session?.user) return null;
    const user = session.user;
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();
    return {
      id: user.id,
      email: user.email!,
      full_name: profile?.full_name || user.user_metadata?.full_name || user.email?.split('@')[0],
      study_category: profile?.study_category || null,
      created_at: profile?.created_at || user.created_at,
      verified: !!user.email_confirmed_at,
      auth_provider: user.app_metadata.provider || 'email'
    } as UserProfile;
  }
  async updateProfile(updates: Partial<UserProfile>) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;
    const { data, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', user.id)
      .select()
      .single();
    if (error) {
      const { data: upserted, error: upsertError } = await supabase
        .from('profiles')
        .upsert({ id: user.id, ...updates })
        .select()
        .single();
      if (upsertError) throw upsertError;
      return upserted as UserProfile;
    }
    return data as UserProfile;
  }
}
export const auth = new AuthService();
