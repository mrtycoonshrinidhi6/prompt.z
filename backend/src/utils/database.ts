/**
 * Database connection and utilities
 */

import { createClient } from '@supabase/supabase-js';
import { logger, dbLogger } from './logger';
import { getEnvConfig } from './validateEnv';

const env = getEnvConfig();

// Initialize Supabase client
export const supabase = createClient(
  env.SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY
);

export async function connectDatabase(): Promise<void> {
  try {
    // Test connection by querying a simple table
    const { data, error } = await supabase
      .from('users')
      .select('count')
      .limit(1);

    if (error) {
      throw error;
    }

    dbLogger.info('Database connected successfully');
  } catch (error) {
    dbLogger.error('Database connection failed', { error });
    throw error;
  }
}

// Database utility functions
export class DatabaseService {
  static async getUserById(userId: string) {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('id', userId)
      .single();

    if (error) {
      dbLogger.error('Failed to get user by ID', { userId, error });
      throw error;
    }

    return data;
  }

  static async updateUserCredits(userId: string, creditsUsed: number) {
    // Read-modify-write because supabase.raw is not available in this SDK version
    const { data: userData, error: readError } = await supabase
      .from('users')
      .select('credits')
      .eq('id', userId)
      .single();

    if (readError) {
      dbLogger.error('Failed to read user credits', { userId, readError });
      throw readError;
    }

    const currentCredits = (userData && (userData as any).credits) || 0;
    const newCredits = Math.max(0, currentCredits - creditsUsed);

    const { data, error } = await supabase
      .from('users')
      .update({ credits: newCredits })
      .eq('id', userId)
      .select('credits')
      .single();

    if (error) {
      dbLogger.error('Failed to update user credits', { userId, creditsUsed, error });
      throw error;
    }

    return data;
  }

  static async createWorkspace(workspaceData: any) {
    const { data, error } = await supabase
      .from('workspaces')
      .insert(workspaceData)
      .select()
      .single();

    if (error) {
      dbLogger.error('Failed to create workspace', { workspaceData, error });
      throw error;
    }

    return data;
  }

  static async createProject(projectData: any) {
    const { data, error } = await supabase
      .from('projects')
      .insert(projectData)
      .select()
      .single();

    if (error) {
      dbLogger.error('Failed to create project', { projectData, error });
      throw error;
    }

    return data;
  }

  static async logCreditUsage(usageData: any) {
    const { data, error } = await supabase
      .from('credit_usage')
      .insert(usageData)
      .select()
      .single();

    if (error) {
      dbLogger.error('Failed to log credit usage', { usageData, error });
      throw error;
    }

    return data;
  }
}
