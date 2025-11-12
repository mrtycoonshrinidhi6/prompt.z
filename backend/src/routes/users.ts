/**
 * User management routes
 */

import { Router, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import { asyncHandler } from '../middleware/errorHandler';

const router = Router();

// Get current user profile
router.get('/profile', asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  res.json({
    user: req.user,
    message: 'User profile retrieved successfully'
  });
}));

// Update user profile
router.put('/profile', asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  // TODO: Implement profile update
  res.json({
    message: 'Profile update not implemented yet'
  });
}));

// Get user credits
router.get('/credits', asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  res.json({
    credits: req.user?.credits || 0,
    message: 'Credits retrieved successfully'
  });
}));

export default router;
