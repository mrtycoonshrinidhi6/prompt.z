/**
 * AI-related routes for chat, generation, and agent functionality
 */

import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import axios from 'axios';
import { logger, aiLogger } from '../utils/logger';
import { AuthenticatedRequest, authMiddleware } from '../middleware/auth';
import { asyncHandler, createError } from '../middleware/errorHandler';
import { getEnvConfig } from '../utils/validateEnv';

const router = Router();
const env = getEnvConfig();

// Model service base URL
const MODEL_SERVICE_URL = env.MODEL_SERVICE_URL || 'http://localhost:8000';

// Validation middleware
const validateChatRequest = [
  body('message').isString().isLength({ min: 1, max: 4000 }).withMessage('Message must be between 1 and 4000 characters'),
  body('conversation_id').optional().isUUID().withMessage('Invalid conversation ID'),
  body('stream').optional().isBoolean().withMessage('Stream must be a boolean'),
  body('include_rag').optional().isBoolean().withMessage('Include RAG must be a boolean')
];

const validateGenerateRequest = [
  body('prompt').isString().isLength({ min: 1, max: 4000 }).withMessage('Prompt must be between 1 and 4000 characters'),
  body('max_tokens').optional().isInt({ min: 1, max: 2048 }).withMessage('Max tokens must be between 1 and 2048'),
  body('temperature').optional().isFloat({ min: 0, max: 2 }).withMessage('Temperature must be between 0 and 2'),
  body('stream').optional().isBoolean().withMessage('Stream must be a boolean')
];

const validateAgentRequest = [
  body('task').isString().isLength({ min: 1, max: 2000 }).withMessage('Task must be between 1 and 2000 characters'),
  body('context').optional().isObject().withMessage('Context must be an object')
];

// Chat endpoint
router.post('/chat', validateChatRequest, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw createError.badRequest(errors.array()[0].msg);
  }

  const { message, conversation_id, stream = false, include_rag = true } = req.body;
  const userId = req.user!.id;

  aiLogger.info('Chat request received', { userId, conversation_id, stream, include_rag });

  try {
    // Forward request to model service
    const response = await axios.post(`${MODEL_SERVICE_URL}/v1/generate`, {
      prompt: message,
      max_tokens: 512,
      temperature: 0.7,
      stream: stream,
      user_id: userId
    }, {
      headers: {
        'Authorization': `Bearer ${process.env.MODEL_SERVICE_API_KEY || 'dev-key'}`,
        'Content-Type': 'application/json'
      },
      timeout: 30000
    });

    if (stream) {
      // Handle streaming response
      res.setHeader('Content-Type', 'text/plain');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      
      // Stream the response
      response.data.pipe(res);
    } else {
      // Handle regular response
      res.json({
        response: response.data.response,
        conversation_id: conversation_id,
        user_id: userId,
        timestamp: new Date().toISOString()
      });
    }

  } catch (error) {
    aiLogger.error('Chat request failed', { error: error instanceof Error ? error.message : error, userId });
    
    if (axios.isAxiosError(error)) {
      if (error.response?.status === 429) {
        throw createError.tooManyRequests('Rate limit exceeded. Please try again later.');
      } else if (error.response?.status === 503) {
        throw createError.serviceUnavailable('AI service is temporarily unavailable.');
      }
    }
    
    throw createError.internalError('Failed to process chat request');
  }
}));

// Code generation endpoint
router.post('/generate', validateGenerateRequest, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw createError.badRequest(errors.array()[0].msg);
  }

  const { prompt, max_tokens = 512, temperature = 0.7, stream = false } = req.body;
  const userId = req.user!.id;

  aiLogger.info('Code generation request received', { userId, max_tokens, temperature });

  try {
    const response = await axios.post(`${MODEL_SERVICE_URL}/v1/generate`, {
      prompt: prompt,
      max_tokens: max_tokens,
      temperature: temperature,
      stream: stream,
      user_id: userId
    }, {
      headers: {
        'Authorization': `Bearer ${process.env.MODEL_SERVICE_API_KEY || 'dev-key'}`,
        'Content-Type': 'application/json'
      },
      timeout: 60000
    });

    res.json({
      generated_code: response.data.response,
      prompt: prompt,
      user_id: userId,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    aiLogger.error('Code generation failed', { error: error instanceof Error ? error.message : error, userId });
    throw createError.internalError('Failed to generate code');
  }
}));

// MERN stack generation endpoint
router.post('/generate/mern', [
  body('description').isString().isLength({ min: 1, max: 1000 }).withMessage('Description must be between 1 and 1000 characters'),
  body('features').isArray().withMessage('Features must be an array'),
  body('features.*').isString().withMessage('Each feature must be a string')
], asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw createError.badRequest(errors.array()[0].msg);
  }

  const { description, features } = req.body;
  const userId = req.user!.id;

  aiLogger.info('MERN generation request received', { userId, features: features.length });

  try {
    // Use the AI agent to generate MERN stack
    const response = await axios.post(`${MODEL_SERVICE_URL}/v1/agent/run`, {
      task: `Generate a complete MERN stack application with the following description: ${description}. Features: ${features.join(', ')}`,
      context: {
        type: 'mern_generation',
        description,
        features
      },
      user_id: userId
    }, {
      headers: {
        'Authorization': `Bearer ${process.env.MODEL_SERVICE_API_KEY || 'dev-key'}`,
        'Content-Type': 'application/json'
      },
      timeout: 120000
    });

    res.json({
      files: response.data.result.files || {},
      description: description,
      features: features,
      user_id: userId,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    aiLogger.error('MERN generation failed', { error: error instanceof Error ? error.message : error, userId });
    throw createError.internalError('Failed to generate MERN stack application');
  }
}));

// AI Agent endpoint
router.post('/agent', validateAgentRequest, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw createError.badRequest(errors.array()[0].msg);
  }

  const { task, context = {} } = req.body;
  const userId = req.user!.id;

  aiLogger.info('Agent request received', { userId, task: task.substring(0, 100) });

  try {
    const response = await axios.post(`${MODEL_SERVICE_URL}/v1/agent/run`, {
      task: task,
      context: context,
      user_id: userId
    }, {
      headers: {
        'Authorization': `Bearer ${process.env.MODEL_SERVICE_API_KEY || 'dev-key'}`,
        'Content-Type': 'application/json'
      },
      timeout: 120000
    });

    res.json({
      result: response.data.result,
      task: task,
      user_id: userId,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    aiLogger.error('Agent execution failed', { error: error instanceof Error ? error.message : error, userId });
    throw createError.internalError('Failed to execute agent task');
  }
}));

// Document indexing endpoint
// Single document indexing
router.post('/index', [
  body('content').isString().isLength({ min: 1, max: 10000 }).withMessage('Content must be between 1 and 10000 characters'),
  body('metadata').optional().isObject().withMessage('Metadata must be an object')
], asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw createError.badRequest(errors.array()[0].msg);
  }

  const { content, metadata = {} } = req.body;
  const userId = req.user!.id;

  aiLogger.info('Document indexing request received', { userId, contentLength: content.length });

  try {
    const response = await axios.post(`${MODEL_SERVICE_URL}/v1/index/doc`, {
      content: content,
      metadata: metadata,
      user_id: userId
    }, {
      headers: {
        'Authorization': `Bearer ${process.env.MODEL_SERVICE_API_KEY || 'dev-key'}`,
        'Content-Type': 'application/json'
      },
      timeout: 30000
    });

    res.json({
      document_id: response.data.document_id,
      status: 'indexed',
      user_id: userId,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    aiLogger.error('Document indexing failed', { error: error instanceof Error ? error.message : error, userId });
    throw createError.internalError('Failed to index document');
  }
}));

// Bulk document indexing
router.post('/bulk-index', [
  body('documents').isArray().withMessage('Documents must be an array'),
  body('documents.*.content').isString().isLength({ min: 1, max: 10000 }).withMessage('Content must be between 1 and 10000 characters'),
  body('documents.*.metadata').optional().isObject().withMessage('Metadata must be an object')
], asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw createError.badRequest(errors.array()[0].msg);
  }

  const { documents } = req.body;
  const userId = req.user!.id;

  aiLogger.info('Bulk indexing request received', { userId, documentCount: documents.length });

  try {
    const response = await axios.post(`${MODEL_SERVICE_URL}/v1/rag/bulk-index`, {
      documents: documents,
      user_id: userId
    }, {
      headers: {
        'Authorization': `Bearer ${process.env.MODEL_SERVICE_API_KEY || 'dev-key'}`,
        'Content-Type': 'application/json'
      },
      timeout: 60000
    });

    res.json({
      indexed_documents: response.data.indexed_documents,
      total: response.data.total,
      successful: response.data.successful,
      failed: response.data.failed,
      user_id: userId,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    aiLogger.error('Bulk indexing failed', { error: error instanceof Error ? error.message : error, userId });
    throw createError.internalError('Failed to bulk index documents');
  }
}));

// Document retrieval endpoint
router.post('/retrieve', [
  body('query').isString().isLength({ min: 1, max: 500 }).withMessage('Query must be between 1 and 500 characters'),
  body('top_k').optional().isInt({ min: 1, max: 20 }).withMessage('Top K must be between 1 and 20'),
  body('filters').optional().isObject().withMessage('Filters must be an object'),
  body('min_similarity').optional().isFloat({ min: 0, max: 1 }).withMessage('Minimum similarity must be between 0 and 1')
], asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw createError.badRequest(errors.array()[0].msg);
  }

  const { query, top_k = 5, filters = {}, min_similarity = 0.7 } = req.body;
  const userId = req.user!.id;

  aiLogger.info('Document retrieval request received', {
    userId,
    query: query.substring(0, 100),
    filters: Object.keys(filters),
    min_similarity
  });

  try {
    const response = await axios.post(`${MODEL_SERVICE_URL}/v1/rag/retrieve-filtered`, {
      query: query,
      top_k: top_k,
      filters: filters,
      min_similarity: min_similarity,
      user_id: userId
    }, {
      headers: {
        'Authorization': `Bearer ${process.env.MODEL_SERVICE_API_KEY || 'dev-key'}`,
        'Content-Type': 'application/json'
      },
      timeout: 30000
    });

    res.json({
      documents: response.data.documents,
      query: query,
      filters_applied: filters,
      total: response.data.total,
      user_id: userId,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    aiLogger.error('Document retrieval failed', { error: error instanceof Error ? error.message : error, userId });
    throw createError.internalError('Failed to retrieve documents');
  }
}));

// Batch processing endpoint
router.post('/batch/generate', [
  body('requests').isArray().isLength({ min: 1, max: 10 }).withMessage('Requests must be an array with 1-10 items'),
  body('requests.*.prompt').isString().isLength({ min: 1, max: 2000 }).withMessage('Each prompt must be between 1 and 2000 characters')
], asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw createError.badRequest(errors.array()[0].msg);
  }

  const { requests } = req.body;
  const userId = req.user!.id;

  aiLogger.info('Batch generation request received', { userId, requestCount: requests.length });

  try {
    const response = await axios.post(`${MODEL_SERVICE_URL}/v1/batch/generate`, {
      requests: requests.map((req: any) => ({
        ...req,
        user_id: userId
      }))
    }, {
      headers: {
        'Authorization': `Bearer ${process.env.MODEL_SERVICE_API_KEY || 'dev-key'}`,
        'Content-Type': 'application/json'
      },
      timeout: 120000
    });

    res.json({
      results: response.data.results,
      count: response.data.count,
      user_id: userId,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    aiLogger.error('Batch generation failed', { error: error instanceof Error ? error.message : error, userId });
    throw createError.internalError('Failed to process batch generation');
  }
}));

export default router;
