/**
 * Chat and conversation routes
 */

import { Router, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import { asyncHandler } from '../middleware/errorHandler';

const router = Router();

// Get conversations
router.get('/conversations', asyncHandler(async (_req: AuthenticatedRequest, res: Response) => {
  // TODO: Implement conversation listing
  res.json({
    conversations: [],
    message: 'Conversation listing not implemented yet'
  });
}));

// Create conversation
router.post('/conversations', asyncHandler(async (_req: AuthenticatedRequest, res: Response) => {
  // TODO: Implement conversation creation
  res.json({
    message: 'Conversation creation not implemented yet'
  });
}));

export default router;
