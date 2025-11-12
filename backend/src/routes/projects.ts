/**
 * Project management routes
 */

import { Router, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import { asyncHandler } from '../middleware/errorHandler';

const router = Router();

// Get user projects
router.get('/', asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  // TODO: Implement project listing
  res.json({
    projects: [],
    message: 'Project listing not implemented yet'
  });
}));

// Create project
router.post('/', asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  // TODO: Implement project creation
  res.json({
    message: 'Project creation not implemented yet'
  });
}));

export default router;
