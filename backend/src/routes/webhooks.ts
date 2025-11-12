/**
 * Webhook routes for external services
 */

import { Router, Response } from 'express';
import { asyncHandler } from '../middleware/errorHandler';

const router = Router();

// Stripe webhook
router.post('/stripe', asyncHandler(async (req: any, res: Response) => {
  // TODO: Implement Stripe webhook handling
  res.json({
    message: 'Stripe webhook not implemented yet'
  });
}));

// GitHub webhook
router.post('/github', asyncHandler(async (req: any, res: Response) => {
  // TODO: Implement GitHub webhook handling
  res.json({
    message: 'GitHub webhook not implemented yet'
  });
}));

export default router;
