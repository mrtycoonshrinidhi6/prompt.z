process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'http://localhost:54321';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-service-role';
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://postgres:password@localhost:5432/Promptzy_test';
process.env.REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';
process.env.MODEL_SERVICE_API_KEY = process.env.MODEL_SERVICE_API_KEY || 'test-model-key';

// Minimal mocking for Supabase client to avoid network calls during unit tests
// Simple in-memory fake Supabase client for tests
jest.mock('@supabase/supabase-js', () => {
  const db: Record<string, any[]> = { users: [] };

  function clone(obj: any) {
    return obj == null ? obj : JSON.parse(JSON.stringify(obj));
  }

  function from(table: string) {
    return {
      select: (cols?: string) => ({
        limit: async (n?: number) => {
          const data = db[table] ? db[table].slice(0, n || undefined) : [];
          return { data: clone(data), error: null };
        },
        eq: (col?: string, val?: any) => ({
          single: async () => {
            const row = (db[table] || []).find((r: any) => r[col] === val) || null;
            return { data: clone(row), error: null };
          }
        }),
        single: async () => {
          const rows = db[table] || [];
          return { data: clone(rows[0] || null), error: null };
        }
      }),

      insert: (payload: any) => ({
        select: () => ({
          single: async () => {
            // emulate auto-id assignment
            const id = `user_${Date.now()}_${Math.floor(Math.random()*1000)}`;
            const row = { id, ...payload };
            db[table] = db[table] || [];
            db[table].push(row);
            return { data: clone(row), error: null };
          }
        })
      }),

      update: (payload: any) => ({
        eq: (col?: string, val?: any) => ({
          select: () => ({
            single: async () => {
              const rows = db[table] || [];
              const idx = rows.findIndex((r: any) => r[col] === val);
              if (idx === -1) return { data: null, error: null };
              rows[idx] = { ...rows[idx], ...payload };
              return { data: clone(rows[idx]), error: null };
            }
          })
        })
      })
    };
  }

  return {
    createClient: () => ({ from })
  };
});

// Mock ioredis so tests don't attempt a real Redis connection
jest.mock('ioredis', () => {
  return jest.fn().mockImplementation(() => ({
    on: (_event: string, _cb: (...args: any[]) => void) => {},
    ping: async () => 'PONG',
    quit: async () => {},
  }));
});
