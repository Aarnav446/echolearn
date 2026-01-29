
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = "https://uahenfhuiazyrtsofoyo.supabase.co";
const supabaseAnonKey = "sb_publishable_RaXE3Rj1XnUWbUVeTuki9Q_x1Kx1mmE";

if (!supabaseUrl || !supabaseAnonKey) {
  console.error("Missing Supabase credentials in .env.local");
}

export const supabase = createClient(supabaseUrl || '', supabaseAnonKey || '');

// Exporting db as a compatibility layer or null, but prefer direct usage.
// The rest of the app relies on 'db' from services/db.ts, not this export.
// However, the original file exported 'db' as LocalDB instance.
// We will rely on services/db.ts to handle data access, so we don't need to export a fake db here.
// But we should check where 'db' is successfully imported from.
// It seems to be imported from './services/db' in App.tsx.
// Check supabaseClient.ts original exports: export const db = new LocalDB(); export const api = db; export const supabase = ...
// We need to maintain some compatibility if other files import 'db' from here, but ideally we refactor them.
// Let's remove LocalDB entirely. Use services/db.ts for data operations.
