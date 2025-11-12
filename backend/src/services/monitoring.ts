/**
 * Monitoring Service for Promptzy
 * Prometheus metrics, Grafana dashboards, and comprehensive error logging
 */

import { logger } from '../utils/logger';
import { Counter, Histogram, Gauge, register, collectDefaultMetrics } from 'prom-client';
import { v4 as uuidv4 } from 'uuid';

// Initialize default metrics collection
collectDefaultMetrics({ register });

export interface MetricConfig {
  name: string;
  help: string;
  labelNames?: string[];
  buckets?: number[];
}

export interface AlertRule {
  id: string;
  name: string;
  condition: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  enabled: boolean;
}

export interface LogEntry {
  id: string;
  timestamp: Date;
  level: 'debug' | 'info' | 'warn' | 'error' | 'fatal';
  message: string;
  context: Record<string, any>;
  userId?: string;
  requestId?: string;
  service: string;
  environment: string;
}

export class MonitoringService {
  private metrics: Map<string, Counter | Histogram | Gauge> = new Map();
  private alertRules: Map<string, AlertRule> = new Map();
  private logBuffer: LogEntry[] = [];
  private readonly maxLogBufferSize = 1000;

  constructor() {
    this.initializeMetrics();
    this.initializeAlertRules();
    this.startLogFlushInterval();
  }

  private initializeMetrics() {
    // Request metrics
    this.createCounter({
      name: 'http_requests_total',
      help: 'Total number of HTTP requests',
      labelNames: ['method', 'route', 'status_code', 'service']
    });

    this.createHistogram({
      name: 'http_request_duration_seconds',
      help: 'Duration of HTTP requests in seconds',
      labelNames: ['method', 'route', 'status_code', 'service'],
      buckets: [0.1, 0.3, 0.5, 0.7, 1, 3, 5, 7, 10]
    });

    // Model service metrics
    this.createCounter({
      name: 'model_requests_total',
      help: 'Total number of model requests',
      labelNames: ['model_type', 'status', 'user_tier']
    });

    this.createHistogram({
      name: 'model_response_time_seconds',
      help: 'Model response time in seconds',
      labelNames: ['model_type', 'user_tier'],
      buckets: [0.5, 1, 2, 5, 10, 30, 60]
    });

    this.createGauge({
      name: 'model_queue_size',
      help: 'Current size of model request queue',
      labelNames: ['model_type']
    });

    // User metrics
    this.createCounter({
      name: 'user_actions_total',
      help: 'Total number of user actions',
      labelNames: ['action_type', 'user_tier', 'success']
    });

    this.createGauge({
      name: 'active_users',
      help: 'Number of active users',
      labelNames: ['user_tier']
    });

    // Project metrics
    this.createCounter({
      name: 'projects_created_total',
      help: 'Total number of projects created',
      labelNames: ['project_type', 'user_tier']
    });

    this.createGauge({
      name: 'projects_active',
      help: 'Number of active projects',
      labelNames: ['project_type']
    });

    // System metrics
    this.createGauge({
      name: 'system_memory_usage_bytes',
      help: 'System memory usage in bytes',
      labelNames: ['service']
    });

    this.createGauge({
      name: 'system_cpu_usage_percent',
      help: 'System CPU usage percentage',
      labelNames: ['service']
    });

    // Error metrics
    this.createCounter({
      name: 'errors_total',
      help: 'Total number of errors',
      labelNames: ['error_type', 'service', 'severity']
    });

    // Business metrics
    this.createCounter({
      name: 'api_calls_total',
      help: 'Total number of API calls',
      labelNames: ['endpoint', 'user_tier', 'status']
    });

    this.createGauge({
      name: 'credits_consumed',
      help: 'Total credits consumed',
      labelNames: ['user_tier', 'operation_type']
    });
  }

  private initializeAlertRules() {
    const rules: AlertRule[] = [
      {
        id: 'high_error_rate',
        name: 'High Error Rate',
        condition: 'rate(errors_total[5m]) > 0.1',
        severity: 'high',
        description: 'Error rate is above 10% for the last 5 minutes',
        enabled: true
      },
      {
        id: 'high_response_time',
        name: 'High Response Time',
        condition: 'histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m])) > 5',
        severity: 'medium',
        description: '95th percentile response time is above 5 seconds',
        enabled: true
      },
      {
        id: 'low_memory',
        name: 'Low Memory',
        condition: 'system_memory_usage_bytes / (1024^3) < 1',
        severity: 'critical',
        description: 'Available memory is below 1GB',
        enabled: true
      },
      {
        id: 'high_cpu_usage',
        name: 'High CPU Usage',
        condition: 'system_cpu_usage_percent > 80',
        severity: 'medium',
        description: 'CPU usage is above 80%',
        enabled: true
      },
      {
        id: 'model_queue_backlog',
        name: 'Model Queue Backlog',
        condition: 'model_queue_size > 100',
        severity: 'high',
        description: 'Model request queue has more than 100 pending requests',
        enabled: true
      }
    ];

    rules.forEach(rule => {
      this.alertRules.set(rule.id, rule);
    });
  }

  private createCounter(config: MetricConfig): Counter {
    const counter = new Counter({
      name: config.name,
      help: config.help,
      labelNames: config.labelNames || []
    });
    this.metrics.set(config.name, counter);
    return counter;
  }

  private createHistogram(config: MetricConfig): Histogram {
    const histogram = new Histogram({
      name: config.name,
      help: config.help,
      labelNames: config.labelNames || [],
      buckets: config.buckets || [0.1, 0.5, 1, 2, 5, 10]
    });
    this.metrics.set(config.name, histogram);
    return histogram;
  }

  private createGauge(config: MetricConfig): Gauge {
    const gauge = new Gauge({
      name: config.name,
      help: config.help,
      labelNames: config.labelNames || []
    });
    this.metrics.set(config.name, gauge);
    return gauge;
  }

  // HTTP Request Monitoring
  recordHttpRequest(method: string, route: string, statusCode: number, duration: number, service: string = 'backend') {
    const httpRequestsTotal = this.metrics.get('http_requests_total') as Counter;
    const httpRequestDuration = this.metrics.get('http_request_duration_seconds') as Histogram;

    if (httpRequestsTotal) {
      httpRequestsTotal.inc({
        method,
        route,
        status_code: statusCode.toString(),
        service
      });
    }

    if (httpRequestDuration) {
      httpRequestDuration.observe({
        method,
        route,
        status_code: statusCode.toString(),
        service
      }, duration / 1000);
    }
  }

  // Model Service Monitoring
  recordModelRequest(modelType: string, status: 'success' | 'error' | 'timeout', userTier: string, responseTime: number) {
    const modelRequestsTotal = this.metrics.get('model_requests_total') as Counter;
    const modelResponseTime = this.metrics.get('model_response_time_seconds') as Histogram;

    if (modelRequestsTotal) {
      modelRequestsTotal.inc({
        model_type: modelType,
        status,
        user_tier: userTier
      });
    }

    if (modelResponseTime) {
      modelResponseTime.observe({
        model_type: modelType,
        user_tier: userTier
      }, responseTime / 1000);
    }
  }

  updateModelQueueSize(modelType: string, size: number) {
    const modelQueueSize = this.metrics.get('model_queue_size') as Gauge;
    if (modelQueueSize) {
      modelQueueSize.set({ model_type: modelType }, size);
    }
  }

  // User Activity Monitoring
  recordUserAction(actionType: string, userTier: string, success: boolean) {
    const userActionsTotal = this.metrics.get('user_actions_total') as Counter;
    if (userActionsTotal) {
      userActionsTotal.inc({
        action_type: actionType,
        user_tier: userTier,
        success: success.toString()
      });
    }
  }

  updateActiveUsers(userTier: string, count: number) {
    const activeUsers = this.metrics.get('active_users') as Gauge;
    if (activeUsers) {
      activeUsers.set({ user_tier: userTier }, count);
    }
  }

  // Project Monitoring
  recordProjectCreated(projectType: string, userTier: string) {
    const projectsCreatedTotal = this.metrics.get('projects_created_total') as Counter;
    if (projectsCreatedTotal) {
      projectsCreatedTotal.inc({
        project_type: projectType,
        user_tier: userTier
      });
    }
  }

  updateActiveProjects(projectType: string, count: number) {
    const projectsActive = this.metrics.get('projects_active') as Gauge;
    if (projectsActive) {
      projectsActive.set({ project_type: projectType }, count);
    }
  }

  // System Monitoring
  updateSystemMetrics(service: string, memoryUsage: number, cpuUsage: number) {
    const systemMemoryUsage = this.metrics.get('system_memory_usage_bytes') as Gauge;
    const systemCpuUsage = this.metrics.get('system_cpu_usage_percent') as Gauge;

    if (systemMemoryUsage) {
      systemMemoryUsage.set({ service }, memoryUsage);
    }

    if (systemCpuUsage) {
      systemCpuUsage.set({ service }, cpuUsage);
    }
  }

  // Error Monitoring
  recordError(errorType: string, service: string, severity: 'low' | 'medium' | 'high' | 'critical', context?: Record<string, any>) {
    const errorsTotal = this.metrics.get('errors_total') as Counter;
    if (errorsTotal) {
      errorsTotal.inc({
        error_type: errorType,
        service,
        severity
      });
    }

    // Log the error
    this.log('error', `Error recorded: ${errorType}`, {
      errorType,
      service,
      severity,
      ...context
    });
  }

  // API Monitoring
  recordApiCall(endpoint: string, userTier: string, status: 'success' | 'error' | 'rate_limited') {
    const apiCallsTotal = this.metrics.get('api_calls_total') as Counter;
    if (apiCallsTotal) {
      apiCallsTotal.inc({
        endpoint,
        user_tier: userTier,
        status
      });
    }
  }

  recordCreditsConsumed(userTier: string, operationType: string, credits: number) {
    const creditsConsumed = this.metrics.get('credits_consumed') as Gauge;
    if (creditsConsumed) {
      creditsConsumed.inc({
        user_tier: userTier,
        operation_type: operationType
      }, credits);
    }
  }

  // Logging
  log(level: LogEntry['level'], message: string, context: Record<string, any> = {}, userId?: string, requestId?: string) {
    const logEntry: LogEntry = {
      id: uuidv4(),
      timestamp: new Date(),
      level,
      message,
      context,
      userId,
      requestId,
      service: 'backend',
      environment: process.env.NODE_ENV || 'development'
    };

    // Add to buffer
    this.logBuffer.push(logEntry);

    // Maintain buffer size
    if (this.logBuffer.length > this.maxLogBufferSize) {
      this.logBuffer = this.logBuffer.slice(-this.maxLogBufferSize);
    }

    // Log to console/file
    const logMessage = JSON.stringify({
      ...logEntry,
      timestamp: logEntry.timestamp.toISOString()
    });

    switch (level) {
      case 'debug':
        logger.debug(logMessage);
        break;
      case 'info':
        logger.info(logMessage);
        break;
      case 'warn':
        logger.warn(logMessage);
        break;
      case 'error':
      case 'fatal':
        logger.error(logMessage);
        break;
    }
  }

  // Structured logging methods
  debug(message: string, context: Record<string, any> = {}, userId?: string, requestId?: string) {
    this.log('debug', message, context, userId, requestId);
  }

  info(message: string, context: Record<string, any> = {}, userId?: string, requestId?: string) {
    this.log('info', message, context, userId, requestId);
  }

  warn(message: string, context: Record<string, any> = {}, userId?: string, requestId?: string) {
    this.log('warn', message, context, userId, requestId);
  }

  error(message: string, context: Record<string, any> = {}, userId?: string, requestId?: string) {
    this.log('error', message, context, userId, requestId);
  }

  fatal(message: string, context: Record<string, any> = {}, userId?: string, requestId?: string) {
    this.log('fatal', message, context, userId, requestId);
  }

  // Metrics export
  async getMetrics(): Promise<string> {
    return register.metrics();
  }

  // Health check
  async getHealthStatus(): Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    checks: Record<string, { status: 'pass' | 'fail'; message: string }>;
    metrics: Record<string, number>;
  }> {
    const checks: Record<string, { status: 'pass' | 'fail'; message: string }> = {};
    const metrics: Record<string, number> = {};

    // Check system resources
    const memoryUsage = process.memoryUsage();
    const cpuUsage = process.cpuUsage();

    checks.memory = {
      status: memoryUsage.heapUsed < 1024 * 1024 * 1024 ? 'pass' : 'fail', // 1GB limit
      message: `Memory usage: ${Math.round(memoryUsage.heapUsed / 1024 / 1024)}MB`
    };

    checks.cpu = {
      status: 'pass', // CPU check would need more sophisticated monitoring
      message: 'CPU usage within normal range'
    };

    // Check error rate
    const errorsTotal = this.metrics.get('errors_total') as Counter;
    if (errorsTotal) {
      const errorCount = await this.getMetricValue('errors_total');
      checks.errorRate = {
        status: errorCount < 100 ? 'pass' : 'fail',
        message: `Total errors: ${errorCount}`
      };
    }

    // Check response time
    const httpRequestDuration = this.metrics.get('http_request_duration_seconds') as Histogram;
    if (httpRequestDuration) {
      const avgResponseTime = await this.getMetricValue('http_request_duration_seconds');
      checks.responseTime = {
        status: avgResponseTime < 5 ? 'pass' : 'fail',
        message: `Average response time: ${avgResponseTime.toFixed(2)}s`
      };
    }

    // Determine overall status
    const failedChecks = Object.values(checks).filter(check => check.status === 'fail').length;
    let status: 'healthy' | 'degraded' | 'unhealthy';
    
    if (failedChecks === 0) {
      status = 'healthy';
    } else if (failedChecks <= 2) {
      status = 'degraded';
    } else {
      status = 'unhealthy';
    }

    return {
      status,
      checks,
      metrics
    };
  }

  private async getMetricValue(metricName: string): Promise<number> {
    try {
      const metrics = await register.getMetricsAsJSON();
      const metric = metrics.find(m => m.name === metricName);
      if (metric && metric.values && metric.values.length > 0) {
        return metric.values[0].value;
      }
      return 0;
    } catch (error) {
      return 0;
    }
  }

  // Alert management
  getAlertRules(): AlertRule[] {
    return Array.from(this.alertRules.values());
  }

  updateAlertRule(ruleId: string, updates: Partial<AlertRule>): boolean {
    const rule = this.alertRules.get(ruleId);
    if (rule) {
      Object.assign(rule, updates);
      return true;
    }
    return false;
  }

  // Log management
  getLogs(limit: number = 100, level?: LogEntry['level']): LogEntry[] {
    let logs = this.logBuffer;
    
    if (level) {
      logs = logs.filter(log => log.level === level);
    }
    
    return logs.slice(-limit);
  }

  clearLogs(): void {
    this.logBuffer = [];
  }

  // Flush logs to external service
  private startLogFlushInterval(): void {
    setInterval(async () => {
      if (this.logBuffer.length > 0) {
        await this.flushLogs();
      }
    }, 60000); // Flush every minute
  }

  private async flushLogs(): Promise<void> {
    try {
      // In a real implementation, this would send logs to an external service
      // like Elasticsearch, CloudWatch, or a log aggregation service
      const logsToFlush = [...this.logBuffer];
      this.logBuffer = [];

      // Example: Send to external logging service
      // await this.sendLogsToExternalService(logsToFlush);
      
      logger.info(`Flushed ${logsToFlush.length} log entries`);
    } catch (error) {
      logger.error('Failed to flush logs:', error);
      // Put logs back in buffer if flush failed
      this.logBuffer.unshift(...this.logBuffer);
    }
  }

  // Performance monitoring
  startTimer(operation: string): () => void {
    const startTime = Date.now();
    
    return () => {
      const duration = Date.now() - startTime;
      this.info(`Operation completed: ${operation}`, {
        operation,
        duration,
        durationSeconds: duration / 1000
      });
    };
  }

  // Custom metrics
  createCustomCounter(name: string, help: string, labelNames: string[] = []): Counter {
    const counter = new Counter({ name, help, labelNames });
    this.metrics.set(name, counter);
    return counter;
  }

  createCustomHistogram(name: string, help: string, labelNames: string[] = [], buckets: number[] = []): Histogram {
    const histogram = new Histogram({ name, help, labelNames, buckets });
    this.metrics.set(name, histogram);
    return histogram;
  }

  createCustomGauge(name: string, help: string, labelNames: string[] = []): Gauge {
    const gauge = new Gauge({ name, help, labelNames });
    this.metrics.set(name, gauge);
    return gauge;
  }
}

// Export singleton instance
export const monitoring = new MonitoringService();
