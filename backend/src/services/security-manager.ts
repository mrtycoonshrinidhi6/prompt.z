/**
 * Enhanced Security Manager for Promptzy
 * JWT authentication, API key management, rate limiting, and security policies
 */

import { logger } from '../utils/logger';
import { monitoring } from './monitoring';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import { Redis } from 'ioredis';

export interface User {
  id: string;
  email: string;
  name: string;
  tier: 'free' | 'pro' | 'enterprise';
  isActive: boolean;
  createdAt: Date;
  lastLoginAt?: Date;
  failedLoginAttempts: number;
  lockedUntil?: Date;
  twoFactorEnabled: boolean;
  twoFactorSecret?: string;
}

export interface APIKey {
  id: string;
  userId: string;
  name: string;
  keyHash: string;
  keyPrefix: string;
  permissions: string[];
  rateLimit: {
    requests: number;
    window: number; // in seconds
  };
  isActive: boolean;
  lastUsedAt?: Date;
  expiresAt?: Date;
  createdAt: Date;
  metadata: Record<string, any>;
}

export interface SecurityPolicy {
  id: string;
  name: string;
  description: string;
  rules: SecurityRule[];
  isActive: boolean;
  priority: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface SecurityRule {
  id: string;
  type: 'ip_whitelist' | 'ip_blacklist' | 'user_agent' | 'rate_limit' | 'geo_block' | 'time_restriction';
  condition: string;
  action: 'allow' | 'deny' | 'rate_limit' | 'log';
  parameters: Record<string, any>;
}

export interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
  skipSuccessfulRequests?: boolean;
  skipFailedRequests?: boolean;
  keyGenerator?: (req: any) => string;
}

export interface SecurityEvent {
  id: string;
  type: 'login_attempt' | 'api_access' | 'rate_limit_exceeded' | 'suspicious_activity' | 'policy_violation';
  severity: 'low' | 'medium' | 'high' | 'critical';
  userId?: string;
  ipAddress: string;
  userAgent: string;
  details: Record<string, any>;
  timestamp: Date;
  resolved: boolean;
}

export class SecurityManager {
  private redis: Redis;
  private jwtSecret: string;
  private jwtExpiresIn: string;
  private refreshTokenExpiresIn: string;
  private apiKeyExpiresIn: string;
  private securityPolicies: Map<string, SecurityPolicy> = new Map();
  private rateLimitConfigs: Map<string, RateLimitConfig> = new Map();

  constructor(redisClient: Redis) {
    this.redis = redisClient;
    this.jwtSecret = process.env.JWT_SECRET || this.generateSecret();
    this.jwtExpiresIn = process.env.JWT_EXPIRES_IN || '15m';
    this.refreshTokenExpiresIn = process.env.REFRESH_TOKEN_EXPIRES_IN || '7d';
    this.apiKeyExpiresIn = process.env.API_KEY_EXPIRES_IN || '1y';

    this.initializeSecurityPolicies();
    this.initializeRateLimits();
  }

  private generateSecret(): string {
    return crypto.randomBytes(64).toString('hex');
  }

  private initializeSecurityPolicies() {
    const policies: SecurityPolicy[] = [
      {
        id: 'default_security_policy',
        name: 'Default Security Policy',
        description: 'Basic security rules for all users',
        rules: [
          {
            id: 'rate_limit_global',
            type: 'rate_limit',
            condition: 'all',
            action: 'rate_limit',
            parameters: { requests: 1000, window: 3600 }
          },
          {
            id: 'block_suspicious_user_agents',
            type: 'user_agent',
            condition: 'contains',
            action: 'deny',
            parameters: { patterns: ['bot', 'crawler', 'scanner'] }
          }
        ],
        isActive: true,
        priority: 100,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: 'enterprise_security_policy',
        name: 'Enterprise Security Policy',
        description: 'Enhanced security for enterprise users',
        rules: [
          {
            id: 'ip_whitelist',
            type: 'ip_whitelist',
            condition: 'enterprise',
            action: 'allow',
            parameters: { ips: [] }
          },
          {
            id: 'time_restriction',
            type: 'time_restriction',
            condition: 'business_hours',
            action: 'allow',
            parameters: { start: '09:00', end: '17:00', timezone: 'UTC' }
          }
        ],
        isActive: true,
        priority: 200,
        createdAt: new Date(),
        updatedAt: new Date()
      }
    ];

    policies.forEach(policy => {
      this.securityPolicies.set(policy.id, policy);
    });
  }

  private initializeRateLimits() {
    const configs: Record<string, RateLimitConfig> = {
      'global': {
        windowMs: 15 * 60 * 1000, // 15 minutes
        maxRequests: 1000
      },
      'auth': {
        windowMs: 15 * 60 * 1000, // 15 minutes
        maxRequests: 5
      },
      'api': {
        windowMs: 60 * 1000, // 1 minute
        maxRequests: 100
      },
      'model_generation': {
        windowMs: 60 * 1000, // 1 minute
        maxRequests: 10
      },
      'free_tier': {
        windowMs: 60 * 60 * 1000, // 1 hour
        maxRequests: 100
      },
      'pro_tier': {
        windowMs: 60 * 60 * 1000, // 1 hour
        maxRequests: 1000
      },
      'enterprise_tier': {
        windowMs: 60 * 60 * 1000, // 1 hour
        maxRequests: 10000
      }
    };

    Object.entries(configs).forEach(([key, config]) => {
      this.rateLimitConfigs.set(key, config);
    });
  }

  // JWT Authentication
  generateTokens(user: User): { accessToken: string; refreshToken: string } {
    const payload = {
      userId: user.id,
      email: user.email,
      tier: user.tier,
      permissions: this.getUserPermissions(user)
    };

    const accessToken = jwt.sign(payload as any, this.jwtSecret as any, {
      expiresIn: this.jwtExpiresIn as any,
      issuer: 'Promptzy',
      audience: 'Promptzy-api'
    } as any);

    const refreshToken = jwt.sign({ userId: user.id, type: 'refresh' } as any, this.jwtSecret as any, {
      expiresIn: this.refreshTokenExpiresIn as any,
      issuer: 'Promptzy',
      audience: 'Promptzy-refresh'
    } as any);

    // Store refresh token in Redis
    this.redis.setex(`refresh_token:${user.id}`, 7 * 24 * 60 * 60, refreshToken);

    monitoring.recordUserAction('token_generated', user.tier, true);

    return { accessToken, refreshToken };
  }

  async verifyToken(token: string): Promise<{ valid: boolean; payload?: any; error?: string }> {
    try {
      const payload = jwt.verify(token, this.jwtSecret, {
        issuer: 'Promptzy',
        audience: 'Promptzy-api'
      });

      // Check if token is blacklisted
      const isBlacklisted = await this.redis.get(`blacklist:${token}`);
      if (isBlacklisted) {
        return { valid: false, error: 'Token is blacklisted' };
      }

      return { valid: true, payload };
    } catch (error) {
      monitoring.recordError('token_verification_failed', 'security', 'medium', { error: error.message });
      return { valid: false, error: error.message };
    }
  }

  async refreshToken(refreshToken: string): Promise<{ accessToken?: string; error?: string }> {
    try {
      const payload = jwt.verify(refreshToken, this.jwtSecret, {
        issuer: 'Promptzy',
        audience: 'Promptzy-refresh'
      });

      // Verify refresh token exists in Redis
  const p: any = payload as any;
  const storedToken = await this.redis.get(`refresh_token:${p.userId}`);
      if (storedToken !== refreshToken) {
        return { error: 'Invalid refresh token' };
      }

      // Generate new access token
  const user = await this.getUserById(p.userId);
      if (!user) {
        return { error: 'User not found' };
      }

      const { accessToken } = this.generateTokens(user);
      return { accessToken };

    } catch (error) {
      monitoring.recordError('refresh_token_failed', 'security', 'medium', { error: error.message });
      return { error: error.message };
    }
  }

  async revokeToken(token: string): Promise<void> {
    try {
      const payload = jwt.decode(token) as any;
      if (payload && payload.exp) {
        const ttl = payload.exp - Math.floor(Date.now() / 1000);
        if (ttl > 0) {
          await this.redis.setex(`blacklist:${token}`, ttl, '1');
        }
      }
    } catch (error) {
      logger.error('Failed to revoke token:', error);
    }
  }

  // API Key Management
  async createAPIKey(userId: string, name: string, permissions: string[], rateLimit?: { requests: number; window: number }): Promise<{ apiKey: string; keyId: string }> {
    const keyId = uuidv4();
    const apiKey = `pk_${crypto.randomBytes(32).toString('hex')}`;
    const keyHash = await bcrypt.hash(apiKey, 12);
    const keyPrefix = apiKey.substring(0, 8);

    const apiKeyRecord: APIKey = {
      id: keyId,
      userId,
      name,
      keyHash,
      keyPrefix,
      permissions,
      rateLimit: rateLimit || { requests: 1000, window: 3600 },
      isActive: true,
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year
      metadata: {}
    };

    // Store in Redis
    await this.redis.hset(`api_key:${keyId}`, apiKeyRecord);
    await this.redis.sadd(`user_api_keys:${userId}`, keyId);

    monitoring.recordUserAction('api_key_created', 'unknown', true);

    return { apiKey, keyId };
  }

  async verifyAPIKey(apiKey: string): Promise<{ valid: boolean; keyData?: APIKey; error?: string }> {
    try {
      // Get all API keys and check against the provided key
      const keys = await this.redis.keys('api_key:*');
      
      for (const key of keys) {
        const keyData = await this.redis.hgetall(key);
        if (keyData && keyData.keyHash) {
          const isValid = await bcrypt.compare(apiKey, keyData.keyHash);
          if (isValid) {
            // Check if key is active and not expired
            if (keyData.isActive === 'true' && (!keyData.expiresAt || new Date(keyData.expiresAt) > new Date())) {
              // Update last used timestamp
              await this.redis.hset(key, 'lastUsedAt', new Date().toISOString());
              
              return { valid: true, keyData: keyData as unknown as APIKey };
            }
          }
        }
      }

      return { valid: false, error: 'Invalid API key' };

    } catch (error) {
      monitoring.recordError('api_key_verification_failed', 'security', 'medium', { error: error.message });
      return { valid: false, error: 'API key verification failed' };
    }
  }

  async revokeAPIKey(keyId: string, userId: string): Promise<boolean> {
    try {
      // Verify ownership
      const isOwner = await this.redis.sismember(`user_api_keys:${userId}`, keyId);
      if (!isOwner) {
        return false;
      }

      // Deactivate key
      await this.redis.hset(`api_key:${keyId}`, 'isActive', 'false');
      await this.redis.srem(`user_api_keys:${userId}`, keyId);

      monitoring.recordUserAction('api_key_revoked', 'unknown', true);
      return true;

    } catch (error) {
      logger.error('Failed to revoke API key:', error);
      return false;
    }
  }

  // Rate Limiting
  async checkRateLimit(identifier: string, limitType: string, customLimit?: RateLimitConfig): Promise<{ allowed: boolean; remaining: number; resetTime: number }> {
    const config = customLimit || this.rateLimitConfigs.get(limitType);
    if (!config) {
      return { allowed: true, remaining: Infinity, resetTime: 0 };
    }

    const key = `rate_limit:${limitType}:${identifier}`;
    const window = Math.floor(Date.now() / config.windowMs);
    const windowKey = `${key}:${window}`;

    try {
      const current = await this.redis.incr(windowKey);
      
      if (current === 1) {
        await this.redis.expire(windowKey, Math.ceil(config.windowMs / 1000));
      }

      const remaining = Math.max(0, config.maxRequests - current);
      const allowed = current <= config.maxRequests;
      const resetTime = (window + 1) * config.windowMs;

      if (!allowed) {
        monitoring.recordError('rate_limit_exceeded', 'security', 'medium', {
          limitType,
          current,
          maxRequests: config.maxRequests,
          window: config.windowMs
        });
      }

      return { allowed, remaining, resetTime };

    } catch (error) {
      logger.error('Rate limit check failed:', error);
      return { allowed: true, remaining: Infinity, resetTime: 0 };
    }
  }

  // Security Policies
  async evaluateSecurityPolicies(userId: string, ipAddress: string, userAgent: string, action: string): Promise<{ allowed: boolean; reason?: string }> {
    const user = await this.getUserById(userId);
    if (!user) {
      return { allowed: false, reason: 'User not found' };
    }

    // Get applicable policies (ordered by priority)
    const policies = Array.from(this.securityPolicies.values())
      .filter(policy => policy.isActive)
      .sort((a, b) => b.priority - a.priority);

    for (const policy of policies) {
      for (const rule of policy.rules) {
        const result = await this.evaluateRule(rule, user, ipAddress, userAgent, action);
        if (result.action === 'deny') {
          monitoring.recordError('policy_violation', 'security', 'high', {
            policyId: policy.id,
            ruleId: rule.id,
            action,
            reason: result.reason
          });
          return { allowed: false, reason: result.reason };
        }
      }
    }

    return { allowed: true };
  }

  private async evaluateRule(rule: SecurityRule, user: User, ipAddress: string, userAgent: string, action: string): Promise<{ action: string; reason?: string }> {
    switch (rule.type) {
      case 'ip_whitelist': {
        const allowedIPs = rule.parameters.ips || [];
        if (allowedIPs.length > 0 && !allowedIPs.includes(ipAddress)) {
          return { action: 'deny', reason: 'IP address not whitelisted' };
        }
        break;
      }

      case 'ip_blacklist': {
        const blockedIPs = rule.parameters.ips || [];
        if (blockedIPs.includes(ipAddress)) {
          return { action: 'deny', reason: 'IP address is blacklisted' };
        }
        break;
      }

      case 'user_agent': {
        const patterns = rule.parameters.patterns || [];
        if (patterns.some((pattern: string) => userAgent.toLowerCase().includes(pattern.toLowerCase()))) {
          return { action: 'deny', reason: 'User agent is blocked' };
        }
        break;
      }

      case 'time_restriction': {
        const now = new Date();
        const start = rule.parameters.start;
        const end = rule.parameters.end;
        const timezone = rule.parameters.timezone || 'UTC';
        
        // Simple time check (would need proper timezone handling in production)
        const currentHour = now.getUTCHours();
        const startHour = parseInt(start.split(':')[0]);
        const endHour = parseInt(end.split(':')[0]);
        
        if (currentHour < startHour || currentHour >= endHour) {
          return { action: 'deny', reason: 'Access outside allowed hours' };
        }
        break;
      }
    }
  return { action: 'allow' };
  }

  // Security Events
  async recordSecurityEvent(
    type: SecurityEvent['type'],
    severity: SecurityEvent['severity'],
    userId?: string,
    ipAddress?: string,
    userAgent?: string,
    details: Record<string, any> = {}
  ): Promise<void> {
    const event: SecurityEvent = {
      id: uuidv4(),
      type,
      severity,
      userId,
      ipAddress: ipAddress || 'unknown',
      userAgent: userAgent || 'unknown',
      details,
      timestamp: new Date(),
      resolved: false
    };

    // Store in Redis
    await this.redis.lpush('security_events', JSON.stringify(event));
    await this.redis.ltrim('security_events', 0, 9999); // Keep last 10k events

    // Record in monitoring
    monitoring.recordError(`security_${type}`, 'security', severity, details);

    // Alert if critical
    if (severity === 'critical') {
      await this.sendSecurityAlert(event);
    }
  }

  private async sendSecurityAlert(event: SecurityEvent): Promise<void> {
    // In a real implementation, this would send alerts via email, Slack, etc.
    logger.error('CRITICAL SECURITY EVENT:', event);
  }

  // User Management
  private async getUserById(userId: string): Promise<User | null> {
    // In a real implementation, this would fetch from database
    // For now, return a mock user
    return {
      id: userId,
      email: 'user@example.com',
      name: 'Test User',
      tier: 'pro',
      isActive: true,
      createdAt: new Date(),
      failedLoginAttempts: 0,
      twoFactorEnabled: false
    };
  }

  private getUserPermissions(user: User): string[] {
    const basePermissions = ['read:profile', 'update:profile'];
    
    switch (user.tier) {
      case 'free':
        return [...basePermissions, 'create:project', 'read:project'];
      case 'pro':
        return [...basePermissions, 'create:project', 'read:project', 'update:project', 'delete:project', 'create:api_key'];
      case 'enterprise':
        return [...basePermissions, '*']; // All permissions
      default:
        return basePermissions;
    }
  }

  // Password Security
  async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, 12);
  }

  async verifyPassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  // Account Lockout
  async recordFailedLogin(userId: string, ipAddress: string): Promise<void> {
    const key = `failed_logins:${userId}`;
    const count = await this.redis.incr(key);
    
    if (count === 1) {
      await this.redis.expire(key, 15 * 60); // 15 minutes
    }

    if (count >= 5) {
      // Lock account for 30 minutes
      await this.redis.setex(`account_locked:${userId}`, 30 * 60, '1');
      
      monitoring.recordError('account_locked', 'security', 'high', {
        failedAttempts: count
      });
    }
  }

  async isAccountLocked(userId: string): Promise<boolean> {
    const locked = await this.redis.get(`account_locked:${userId}`);
    return locked !== null;
  }

  async clearFailedLogins(userId: string): Promise<void> {
    await this.redis.del(`failed_logins:${userId}`);
    await this.redis.del(`account_locked:${userId}`);
  }

  // Security Analytics
  async getSecurityMetrics(timeRange: string = '24h'): Promise<Record<string, number>> {
    const events = await this.redis.lrange('security_events', 0, -1);
    const now = Date.now();
    const timeRangeMs = this.parseTimeRange(timeRange);
    const cutoff = now - timeRangeMs;

    const metrics = {
      total_events: 0,
      critical_events: 0,
      high_events: 0,
      medium_events: 0,
      low_events: 0,
      login_attempts: 0,
      rate_limit_violations: 0,
      policy_violations: 0
    };

    for (const eventStr of events) {
      try {
        const event: SecurityEvent = JSON.parse(eventStr);
        if (event.timestamp.getTime() < cutoff) continue;

        metrics.total_events++;
        
        switch (event.severity) {
          case 'critical': metrics.critical_events++; break;
          case 'high': metrics.high_events++; break;
          case 'medium': metrics.medium_events++; break;
          case 'low': metrics.low_events++; break;
        }

        switch (event.type) {
          case 'login_attempt': metrics.login_attempts++; break;
          case 'rate_limit_exceeded': metrics.rate_limit_violations++; break;
          case 'policy_violation': metrics.policy_violations++; break;
        }
      } catch (error) {
        logger.error('Failed to parse security event:', error);
      }
    }

    return metrics;
  }

  private parseTimeRange(timeRange: string): number {
    const unit = timeRange.slice(-1);
    const value = parseInt(timeRange.slice(0, -1));

    switch (unit) {
      case 'h': return value * 60 * 60 * 1000;
      case 'd': return value * 24 * 60 * 60 * 1000;
      case 'w': return value * 7 * 24 * 60 * 60 * 1000;
      default: return 24 * 60 * 60 * 1000; // Default to 24 hours
    }
  }
}
