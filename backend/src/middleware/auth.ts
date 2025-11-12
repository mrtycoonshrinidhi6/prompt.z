/**
 * Authentication middleware
 */

import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { createClient } from '@supabase/supabase-js';
import { logger, authLogger } from '../utils/logger';
import { getEnvConfig } from '../utils/validateEnv';

const env = getEnvConfig();

// Initialize Supabase client
const supabase = createClient(
  env.SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY
);

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    name: string;
    avatar_url?: string;
    credits: number;
    subscription_tier: string;
  };
}

export async function authMiddleware(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        error: 'Authorization header missing or invalid',
        code: 'MISSING_AUTH_HEADER'
      });
      return;
    }

    const token = authHeader.substring(7); // Remove 'Bearer ' prefix

    // Verify JWT token
    const decoded = jwt.verify(token, env.JWT_SECRET) as any;
    
    if (!decoded.sub) {
      res.status(401).json({
        error: 'Invalid token payload',
        code: 'INVALID_TOKEN_PAYLOAD'
      });
      return;
    }

    // Get user from Supabase
    const { data: user, error } = await supabase
      .from('users')
      .select('id, email, name, avatar_url, credits, subscription_tier')
      .eq('id', decoded.sub)
      .single();

    if (error || !user) {
      authLogger.warn('User not found in database', { userId: decoded.sub, error });
      res.status(401).json({
        error: 'User not found',
        code: 'USER_NOT_FOUND'
      });
      return;
    }

    // Attach user to request
    req.user = user;
    
    authLogger.debug('User authenticated successfully', { userId: user.id, email: user.email });
    next();

  } catch (error) {
    authLogger.error('Authentication failed', { error: error instanceof Error ? error.message : error });
    
    if (error instanceof jwt.JsonWebTokenError) {
      res.status(401).json({
        error: 'Invalid token',
        code: 'INVALID_TOKEN'
      });
    } else if (error instanceof jwt.TokenExpiredError) {
      res.status(401).json({
        error: 'Token expired',
        code: 'TOKEN_EXPIRED'
      });
    } else {
      res.status(500).json({
        error: 'Authentication error',
        code: 'AUTH_ERROR'
      });
    }
  }
}

export async function optionalAuthMiddleware(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      // No auth header, continue without user
      next();
      return;
    }

    const token = authHeader.substring(7);
    const decoded = jwt.verify(token, env.JWT_SECRET) as any;
    
    if (decoded.sub) {
      const { data: user } = await supabase
        .from('users')
        .select('id, email, name, avatar_url, credits, subscription_tier')
        .eq('id', decoded.sub)
        .single();

      if (user) {
        req.user = user;
      }
    }

    next();

  } catch (error) {
    // For optional auth, we don't fail on token errors
    authLogger.debug('Optional auth failed, continuing without user', { error });
    next();
  }
}

export function requireRole(roles: string[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        error: 'Authentication required',
        code: 'AUTH_REQUIRED'
      });
      return;
    }

    // Check if user has required role
    // For now, we'll use subscription_tier as role
    if (!roles.includes(req.user.subscription_tier)) {
      res.status(403).json({
        error: 'Insufficient permissions',
        code: 'INSUFFICIENT_PERMISSIONS',
        required: roles,
        current: req.user.subscription_tier
      });
      return;
    }

    next();
  };
}

export function requireCredits(creditsNeeded: number) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        error: 'Authentication required',
        code: 'AUTH_REQUIRED'
      });
      return;
    }

    if (req.user.credits < creditsNeeded) {
      res.status(402).json({
        error: 'Insufficient credits',
        code: 'INSUFFICIENT_CREDITS',
        required: creditsNeeded,
        current: req.user.credits
      });
      return;
    }

    next();
  };
}
