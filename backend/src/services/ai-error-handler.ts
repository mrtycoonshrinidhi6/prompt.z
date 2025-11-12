/**
 * AI-powered error handling service
 * Provides error analysis, suggestions, and fallback options
 */

import axios from 'axios';
import { getEnvConfig } from '../utils/validateEnv';
import { logger, aiLogger } from '../utils/logger';
import { AppError } from '../middleware/errorHandler';

const env = getEnvConfig();
const MODEL_SERVICE_URL = env.MODEL_SERVICE_URL || 'http://localhost:8000';

interface ErrorAnalysis {
  errorType: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  suggestedActions: string[];
  fallbackOptions?: any;
}

interface ErrorResolution {
  success: boolean;
  resolution?: any;
  fallbackApplied: boolean;
  message: string;
}

export class AIErrorHandler {
  private static instance: AIErrorHandler;
  
  private constructor() {}

  static getInstance(): AIErrorHandler {
    if (!AIErrorHandler.instance) {
      AIErrorHandler.instance = new AIErrorHandler();
    }
    return AIErrorHandler.instance;
  }

  /**
   * Analyze error using AI and provide suggested actions
   */
  async analyzeError(error: AppError, context: any = {}): Promise<ErrorAnalysis> {
    try {
      const response = await axios.post(`${MODEL_SERVICE_URL}/v1/analyze/error`, {
        error: {
          message: error.message,
          stack: error.stack,
          code: error.code,
          statusCode: error.statusCode,
        },
        context,
      }, {
        headers: {
          'Authorization': `Bearer ${process.env.MODEL_SERVICE_API_KEY || 'dev-key'}`,
          'Content-Type': 'application/json'
        },
        timeout: 5000
      });

      return response.data.analysis;
    } catch (e) {
      // Fallback to basic error analysis if AI service fails
      aiLogger.error('AI error analysis failed', { error: e instanceof Error ? e.message : e });
      return this.basicErrorAnalysis(error);
    }
  }

  /**
   * Attempt to resolve error using AI fallback
   */
  async resolveError(error: AppError, context: any = {}): Promise<ErrorResolution> {
    const analysis = await this.analyzeError(error, context);
    
    if (analysis.fallbackOptions) {
      try {
        const response = await axios.post(`${MODEL_SERVICE_URL}/v1/resolve/error`, {
          error: {
            message: error.message,
            stack: error.stack,
            code: error.code,
            statusCode: error.statusCode,
          },
          analysis,
          context,
        }, {
          headers: {
            'Authorization': `Bearer ${process.env.MODEL_SERVICE_API_KEY || 'dev-key'}`,
            'Content-Type': 'application/json'
          },
          timeout: 10000
        });

        return {
          success: true,
          resolution: response.data.resolution,
          fallbackApplied: true,
          message: 'Error resolved using AI fallback'
        };
      } catch (e) {
        aiLogger.error('AI error resolution failed', { error: e instanceof Error ? e.message : e });
      }
    }

    // Return unresolved if no fallback or resolution failed
    return {
      success: false,
      fallbackApplied: false,
      message: analysis.description
    };
  }

  /**
   * Basic error analysis when AI service is unavailable
   */
  private basicErrorAnalysis(error: AppError): ErrorAnalysis {
    let severity: 'low' | 'medium' | 'high' | 'critical' = 'medium';
    let suggestedActions: string[] = [];

    // Determine severity based on status code
    if (error.statusCode) {
      if (error.statusCode >= 500) {
        severity = 'critical';
        suggestedActions.push('Check server logs for detailed error information');
        suggestedActions.push('Verify system dependencies and services');
      } else if (error.statusCode >= 400) {
        severity = error.statusCode === 401 || error.statusCode === 403 ? 'high' : 'medium';
        suggestedActions.push('Verify request parameters and authentication');
      }
    }

    // Add common suggestions
    suggestedActions.push('Contact support if the issue persists');

    return {
      errorType: error.code || 'UNKNOWN_ERROR',
      severity,
      description: error.message || 'An unknown error occurred',
      suggestedActions
    };
  }

  /**
   * Get user-friendly error message
   */
  getUserFriendlyMessage(error: AppError, analysis: ErrorAnalysis): string {
    if (error.isOperational) {
      return error.message;
    }

    // Sanitize internal error details for non-operational errors
    switch (analysis.severity) {
      case 'low':
        return 'A minor issue occurred. Please try again.';
      case 'medium':
        return 'We encountered an issue processing your request. Please try again later.';
      case 'high':
      case 'critical':
        return 'We are experiencing technical difficulties. Our team has been notified.';
      default:
        return 'An unexpected error occurred.';
    }
  }

  /**
   * Determine if error can be automatically retried
   */
  canRetry(error: AppError, analysis: ErrorAnalysis): boolean {
    // Don't retry user errors
    if (error.statusCode && error.statusCode < 500) {
      return false;
    }

    // Don't retry critical errors that need investigation
    if (analysis.severity === 'critical') {
      return false;
    }

    // Check for specific error types that are safe to retry
    const retryableCodes = ['TIMEOUT', 'NETWORK_ERROR', 'SERVICE_UNAVAILABLE'];
    return retryableCodes.includes(error.code || '');
  }
}

export const aiErrorHandler = AIErrorHandler.getInstance();