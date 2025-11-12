/**
 * Authentication routes
 */

import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { createClient } from '@supabase/supabase-js';
import { logger, authLogger } from '../utils/logger';
import { asyncHandler, createError } from '../middleware/errorHandler';
import { getEnvConfig } from '../utils/validateEnv';

const router = Router();
const env = getEnvConfig();

// Initialize Supabase client
const supabase = createClient(
  env.SUPABASE_URL,
  env.SUPABASE_ANON_KEY
);

// Register validation
const validateRegister = [
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('name').isLength({ min: 1, max: 100 }).withMessage('Name is required')
];

// Login validation
const validateLogin = [
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
  body('password').notEmpty().withMessage('Password is required')
];

// Register endpoint
router.post('/register', validateRegister, asyncHandler(async (req: Request, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw createError.badRequest(errors.array()[0].msg);
  }

  const { email, password, name } = req.body;

  authLogger.info('Registration attempt', { email });

  try {
    // Check if user already exists
    const { data: existingUser } = await supabase
      .from('users')
      .select('id')
      .eq('email', email)
      .single();

    if (existingUser) {
      throw createError.conflict('User with this email already exists');
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Create user
    const { data: user, error } = await supabase
      .from('users')
      .insert({
        email,
        name,
        password: hashedPassword,
        credits: 1000,
        subscription_tier: 'free'
      })
      .select('id, email, name, credits, subscription_tier')
      .single();

    if (error) {
      authLogger.error('User creation failed', { error, email });
      throw createError.internalError('Failed to create user');
    }

    // Generate JWT token
    const token = jwt.sign(
      { sub: user.id, email: user.email },
      env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    authLogger.info('User registered successfully', { userId: user.id, email });

    res.status(201).json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        credits: user.credits,
        subscription_tier: user.subscription_tier
      },
      token,
      message: 'User registered successfully'
    });

  } catch (error) {
    if (error instanceof Error && error.message.includes('already exists')) {
      throw error;
    }
    authLogger.error('Registration failed', { error: error instanceof Error ? error.message : error, email });
    throw createError.internalError('Registration failed');
  }
}));

// Login endpoint
router.post('/login', validateLogin, asyncHandler(async (req: Request, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw createError.badRequest(errors.array()[0].msg);
  }

  const { email, password } = req.body;

  authLogger.info('Login attempt', { email });

  try {
    // Get user with password
    const { data: user, error } = await supabase
      .from('users')
      .select('id, email, name, password, credits, subscription_tier')
      .eq('email', email)
      .single();

    if (error || !user) {
      throw createError.unauthorized('Invalid email or password');
    }

    // Verify password
    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      throw createError.unauthorized('Invalid email or password');
    }

    // Generate JWT token
    const token = jwt.sign(
      { sub: user.id, email: user.email },
      env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    authLogger.info('User logged in successfully', { userId: user.id, email });

    res.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        credits: user.credits,
        subscription_tier: user.subscription_tier
      },
      token,
      message: 'Login successful'
    });

  } catch (error) {
    if (error instanceof Error && error.message.includes('Invalid email or password')) {
      throw error;
    }
    authLogger.error('Login failed', { error: error instanceof Error ? error.message : error, email });
    throw createError.internalError('Login failed');
  }
}));

// Google OAuth callback
router.post('/google', asyncHandler(async (req: Request, res: Response) => {
  const { idToken } = req.body;

  if (!idToken) {
    throw createError.badRequest('Google ID token is required');
  }

  try {
    // Verify Google token and get user info
    // This would typically involve calling Google's API
    // For now, we'll simulate the process
    
    authLogger.info('Google OAuth attempt', { idToken: idToken.substring(0, 20) + '...' });

    // In a real implementation, you would:
    // 1. Verify the ID token with Google
    // 2. Extract user information
    // 3. Create or update user in database
    // 4. Generate JWT token

    res.json({
      message: 'Google OAuth not fully implemented',
      note: 'This endpoint requires Google OAuth setup'
    });

  } catch (error) {
    authLogger.error('Google OAuth failed', { error: error instanceof Error ? error.message : error });
    throw createError.internalError('Google OAuth failed');
  }
}));

// Apple OAuth callback
router.post('/apple', asyncHandler(async (req: Request, res: Response) => {
  const { identityToken } = req.body;

  if (!identityToken) {
    throw createError.badRequest('Apple identity token is required');
  }

  try {
    // Verify Apple token and get user info
    // This would typically involve verifying the JWT with Apple's public keys
    
    authLogger.info('Apple OAuth attempt', { identityToken: identityToken.substring(0, 20) + '...' });

    // In a real implementation, you would:
    // 1. Verify the identity token with Apple
    // 2. Extract user information
    // 3. Create or update user in database
    // 4. Generate JWT token

    res.json({
      message: 'Apple OAuth not fully implemented',
      note: 'This endpoint requires Apple OAuth setup'
    });

  } catch (error) {
    authLogger.error('Apple OAuth failed', { error: error instanceof Error ? error.message : error });
    throw createError.internalError('Apple OAuth failed');
  }
}));

// Refresh token endpoint
router.post('/refresh', asyncHandler(async (req: Request, res: Response) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    throw createError.badRequest('Refresh token is required');
  }

  try {
    // Verify refresh token
    const decoded = jwt.verify(refreshToken, env.JWT_SECRET) as any;
    
    // Get user from database
    const { data: user, error } = await supabase
      .from('users')
      .select('id, email, name, credits, subscription_tier')
      .eq('id', decoded.sub)
      .single();

    if (error || !user) {
      throw createError.unauthorized('Invalid refresh token');
    }

    // Generate new access token
    const newToken = jwt.sign(
      { sub: user.id, email: user.email },
      env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      token: newToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        credits: user.credits,
        subscription_tier: user.subscription_tier
      }
    });

  } catch (error) {
    authLogger.error('Token refresh failed', { error: error instanceof Error ? error.message : error });
    throw createError.unauthorized('Invalid refresh token');
  }
}));

export default router;
