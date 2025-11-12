/**
 * Enterprise Security & Compliance Service
 * Handles SOC2/GDPR compliance, audit trails, RBAC, and secret management
 */

import { logger } from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';
import crypto from 'crypto';

export interface AuditEvent {
  id: string;
  userId: string;
  tenantId: string;
  action: string;
  resource: string;
  resourceId?: string;
  details: Record<string, any>;
  ipAddress: string;
  userAgent: string;
  timestamp: Date;
  severity: 'low' | 'medium' | 'high' | 'critical';
  category: AuditCategory;
  compliance: ComplianceRequirement[];
}

export interface AuditCategory {
  id: string;
  name: string;
  description: string;
  requirements: ComplianceRequirement[];
}

export interface ComplianceRequirement {
  id: string;
  name: string;
  standard: 'SOC2' | 'GDPR' | 'HIPAA' | 'PCI-DSS' | 'ISO27001';
  description: string;
  controls: string[];
}

export interface Role {
  id: string;
  name: string;
  description: string;
  permissions: Permission[];
  tenantId: string;
  isSystem: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Permission {
  id: string;
  name: string;
  resource: string;
  actions: string[];
  conditions?: Record<string, any>;
}

export interface UserRole {
  userId: string;
  roleId: string;
  tenantId: string;
  assignedBy: string;
  assignedAt: Date;
  expiresAt?: Date;
}

export interface Secret {
  id: string;
  name: string;
  description: string;
  type: 'api_key' | 'password' | 'certificate' | 'token' | 'database_url';
  encryptedValue: string;
  tenantId: string;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
  lastRotatedAt?: Date;
  nextRotationAt?: Date;
  rotationInterval: number; // days
  tags: string[];
  accessLog: SecretAccess[];
}

export interface SecretAccess {
  id: string;
  userId: string;
  action: 'read' | 'write' | 'rotate' | 'delete';
  timestamp: Date;
  ipAddress: string;
  userAgent: string;
  success: boolean;
  reason?: string;
}

export interface DataSubject {
  id: string;
  email: string;
  tenantId: string;
  dataTypes: string[];
  consentGiven: boolean;
  consentDate?: Date;
  dataRetentionUntil?: Date;
  lastAccessed?: Date;
  accessCount: number;
}

export class EnterpriseSecurityService {
  private auditEvents: Map<string, AuditEvent> = new Map();
  private roles: Map<string, Role> = new Map();
  private userRoles: Map<string, UserRole[]> = new Map();
  private secrets: Map<string, Secret> = new Map();
  private dataSubjects: Map<string, DataSubject> = new Map();
  private encryptionKey: string;

  constructor() {
    this.encryptionKey = process.env.ENCRYPTION_KEY || this.generateEncryptionKey();
    this.initializeDefaultRoles();
    this.initializeComplianceRequirements();
  }

  private generateEncryptionKey(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  private initializeDefaultRoles() {
    const defaultRoles: Role[] = [
      {
        id: 'super-admin',
        name: 'Super Administrator',
        description: 'Full system access across all tenants',
        permissions: [
          {
            id: 'all-permissions',
            name: 'All Permissions',
            resource: '*',
            actions: ['*']
          }
        ],
        tenantId: 'system',
        isSystem: true,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: 'tenant-admin',
        name: 'Tenant Administrator',
        description: 'Full access within tenant',
        permissions: [
          {
            id: 'tenant-management',
            name: 'Tenant Management',
            resource: 'tenant',
            actions: ['read', 'write', 'delete']
          },
          {
            id: 'user-management',
            name: 'User Management',
            resource: 'users',
            actions: ['read', 'write', 'delete']
          },
          {
            id: 'project-management',
            name: 'Project Management',
            resource: 'projects',
            actions: ['read', 'write', 'delete']
          }
        ],
        tenantId: 'system',
        isSystem: true,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: 'developer',
        name: 'Developer',
        description: 'Can create and manage projects',
        permissions: [
          {
            id: 'project-read',
            name: 'Read Projects',
            resource: 'projects',
            actions: ['read']
          },
          {
            id: 'project-write',
            name: 'Write Projects',
            resource: 'projects',
            actions: ['read', 'write']
          }
        ],
        tenantId: 'system',
        isSystem: true,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: 'viewer',
        name: 'Viewer',
        description: 'Read-only access to projects',
        permissions: [
          {
            id: 'project-read-only',
            name: 'Read Only Projects',
            resource: 'projects',
            actions: ['read']
          }
        ],
        tenantId: 'system',
        isSystem: true,
        createdAt: new Date(),
        updatedAt: new Date()
      }
    ];

    defaultRoles.forEach(role => {
      this.roles.set(role.id, role);
    });
  }

  private initializeComplianceRequirements() {
    // This would initialize compliance requirements for SOC2, GDPR, etc.
  }

  async logAuditEvent(event: Omit<AuditEvent, 'id' | 'timestamp'>): Promise<AuditEvent> {
    const auditEvent: AuditEvent = {
      ...event,
      id: uuidv4(),
      timestamp: new Date()
    };

    this.auditEvents.set(auditEvent.id, auditEvent);

    // Log to external audit system
    await this.sendToAuditSystem(auditEvent);

    logger.info('Audit event logged', {
      eventId: auditEvent.id,
      userId: auditEvent.userId,
      action: auditEvent.action,
      resource: auditEvent.resource,
      severity: auditEvent.severity
    });

    return auditEvent;
  }

  async getAuditEvents(filters?: {
    userId?: string;
    tenantId?: string;
    action?: string;
    resource?: string;
    severity?: string;
    startDate?: Date;
    endDate?: Date;
    limit?: number;
    offset?: number;
  }): Promise<AuditEvent[]> {
    let events = Array.from(this.auditEvents.values());

    if (filters) {
      if (filters.userId) {
        events = events.filter(e => e.userId === filters.userId);
      }
      if (filters.tenantId) {
        events = events.filter(e => e.tenantId === filters.tenantId);
      }
      if (filters.action) {
        events = events.filter(e => e.action === filters.action);
      }
      if (filters.resource) {
        events = events.filter(e => e.resource === filters.resource);
      }
      if (filters.severity) {
        events = events.filter(e => e.severity === filters.severity);
      }
      if (filters.startDate) {
        events = events.filter(e => e.timestamp >= filters.startDate!);
      }
      if (filters.endDate) {
        events = events.filter(e => e.timestamp <= filters.endDate!);
      }
    }

    // Sort by timestamp descending
    events.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

    // Apply pagination
    if (filters?.offset) {
      events = events.slice(filters.offset);
    }
    if (filters?.limit) {
      events = events.slice(0, filters.limit);
    }

    return events;
  }

  async checkPermission(
    userId: string,
    tenantId: string,
    resource: string,
    action: string
  ): Promise<boolean> {
    const userRoles = this.userRoles.get(userId) || [];
    const tenantRoles = userRoles.filter(ur => ur.tenantId === tenantId);

    for (const userRole of tenantRoles) {
      const role = this.roles.get(userRole.roleId);
      if (!role) continue;

      for (const permission of role.permissions) {
        if (this.matchesPermission(permission, resource, action)) {
          return true;
        }
      }
    }

    // Log unauthorized access attempt
    await this.logAuditEvent({
      userId,
      tenantId,
      action: 'unauthorized_access_attempt',
      resource,
      details: { attemptedAction: action },
      ipAddress: 'unknown',
      userAgent: 'unknown',
      severity: 'high',
      category: { id: 'security', name: 'Security', description: 'Security events', requirements: [] },
      compliance: []
    });

    return false;
  }

  private matchesPermission(permission: Permission, resource: string, action: string): boolean {
    // Check resource match
    if (permission.resource !== '*' && permission.resource !== resource) {
      return false;
    }

    // Check action match
    if (!permission.actions.includes('*') && !permission.actions.includes(action)) {
      return false;
    }

    return true;
  }

  async assignRole(userId: string, roleId: string, tenantId: string, assignedBy: string): Promise<UserRole> {
    const role = this.roles.get(roleId);
    if (!role) {
      throw new Error('Role not found');
    }

    const userRole: UserRole = {
      userId,
      roleId,
      tenantId,
      assignedBy,
      assignedAt: new Date()
    };

    const existingRoles = this.userRoles.get(userId) || [];
    existingRoles.push(userRole);
    this.userRoles.set(userId, existingRoles);

    await this.logAuditEvent({
      userId: assignedBy,
      tenantId,
      action: 'role_assigned',
      resource: 'user_roles',
      resourceId: userId,
      details: { roleId, roleName: role.name },
      ipAddress: 'unknown',
      userAgent: 'unknown',
      severity: 'medium',
      category: { id: 'user_management', name: 'User Management', description: 'User management events', requirements: [] },
      compliance: []
    });

    return userRole;
  }

  async createSecret(
    name: string,
    value: string,
    type: Secret['type'],
    tenantId: string,
    createdBy: string,
    description?: string,
    rotationInterval?: number
  ): Promise<Secret> {
    const encryptedValue = this.encrypt(value);
    
    const secret: Secret = {
      id: uuidv4(),
      name,
      description: description || '',
      type,
      encryptedValue,
      tenantId,
      createdBy,
      createdAt: new Date(),
      updatedAt: new Date(),
      rotationInterval: rotationInterval || 90, // 90 days default
      nextRotationAt: new Date(Date.now() + (rotationInterval || 90) * 24 * 60 * 60 * 1000),
      tags: [],
      accessLog: []
    };

    this.secrets.set(secret.id, secret);

    await this.logAuditEvent({
      userId: createdBy,
      tenantId,
      action: 'secret_created',
      resource: 'secrets',
      resourceId: secret.id,
      details: { secretName: name, secretType: type },
      ipAddress: 'unknown',
      userAgent: 'unknown',
      severity: 'high',
      category: { id: 'secret_management', name: 'Secret Management', description: 'Secret management events', requirements: [] },
      compliance: []
    });

    return secret;
  }

  async getSecret(secretId: string, userId: string, tenantId: string): Promise<string | null> {
    const secret = this.secrets.get(secretId);
    if (!secret) {
      return null;
    }

    // Check permissions
    const hasPermission = await this.checkPermission(userId, tenantId, 'secrets', 'read');
    if (!hasPermission) {
      return null;
    }

    // Log access
    const access: SecretAccess = {
      id: uuidv4(),
      userId,
      action: 'read',
      timestamp: new Date(),
      ipAddress: 'unknown',
      userAgent: 'unknown',
      success: true
    };

    secret.accessLog.push(access);
    this.secrets.set(secretId, secret);

    await this.logAuditEvent({
      userId,
      tenantId,
      action: 'secret_accessed',
      resource: 'secrets',
      resourceId: secretId,
      details: { secretName: secret.name },
      ipAddress: 'unknown',
      userAgent: 'unknown',
      severity: 'medium',
      category: { id: 'secret_management', name: 'Secret Management', description: 'Secret management events', requirements: [] },
      compliance: []
    });

    return this.decrypt(secret.encryptedValue);
  }

  async rotateSecret(secretId: string, newValue: string, rotatedBy: string): Promise<boolean> {
    const secret = this.secrets.get(secretId);
    if (!secret) {
      return false;
    }

    const hasPermission = await this.checkPermission(rotatedBy, secret.tenantId, 'secrets', 'write');
    if (!hasPermission) {
      return false;
    }

    const oldValue = this.decrypt(secret.encryptedValue);
    secret.encryptedValue = this.encrypt(newValue);
    secret.lastRotatedAt = new Date();
    secret.updatedAt = new Date();
    secret.nextRotationAt = new Date(Date.now() + secret.rotationInterval * 24 * 60 * 60 * 1000);

    this.secrets.set(secretId, secret);

    await this.logAuditEvent({
      userId: rotatedBy,
      tenantId: secret.tenantId,
      action: 'secret_rotated',
      resource: 'secrets',
      resourceId: secretId,
      details: { secretName: secret.name },
      ipAddress: 'unknown',
      userAgent: 'unknown',
      severity: 'high',
      category: { id: 'secret_management', name: 'Secret Management', description: 'Secret management events', requirements: [] },
      compliance: []
    });

    return true;
  }

  async registerDataSubject(
    email: string,
    tenantId: string,
    dataTypes: string[],
    consentGiven: boolean = false
  ): Promise<DataSubject> {
    const dataSubject: DataSubject = {
      id: uuidv4(),
      email,
      tenantId,
      dataTypes,
      consentGiven,
      consentDate: consentGiven ? new Date() : undefined,
      dataRetentionUntil: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year default
      accessCount: 0
    };

    this.dataSubjects.set(dataSubject.id, dataSubject);

    await this.logAuditEvent({
      userId: 'system',
      tenantId,
      action: 'data_subject_registered',
      resource: 'data_subjects',
      resourceId: dataSubject.id,
      details: { email, dataTypes, consentGiven },
      ipAddress: 'unknown',
      userAgent: 'unknown',
      severity: 'medium',
      category: { id: 'gdpr', name: 'GDPR', description: 'GDPR compliance events', requirements: [] },
      compliance: []
    });

    return dataSubject;
  }

  async accessDataSubject(dataSubjectId: string, userId: string): Promise<DataSubject | null> {
    const dataSubject = this.dataSubjects.get(dataSubjectId);
    if (!dataSubject) {
      return null;
    }

    dataSubject.lastAccessed = new Date();
    dataSubject.accessCount++;
    this.dataSubjects.set(dataSubjectId, dataSubject);

    await this.logAuditEvent({
      userId,
      tenantId: dataSubject.tenantId,
      action: 'data_subject_accessed',
      resource: 'data_subjects',
      resourceId: dataSubjectId,
      details: { email: dataSubject.email },
      ipAddress: 'unknown',
      userAgent: 'unknown',
      severity: 'medium',
      category: { id: 'gdpr', name: 'GDPR', description: 'GDPR compliance events', requirements: [] },
      compliance: []
    });

    return dataSubject;
  }

  async deleteDataSubject(dataSubjectId: string, userId: string): Promise<boolean> {
    const dataSubject = this.dataSubjects.get(dataSubjectId);
    if (!dataSubject) {
      return false;
    }

    this.dataSubjects.delete(dataSubjectId);

    await this.logAuditEvent({
      userId,
      tenantId: dataSubject.tenantId,
      action: 'data_subject_deleted',
      resource: 'data_subjects',
      resourceId: dataSubjectId,
      details: { email: dataSubject.email },
      ipAddress: 'unknown',
      userAgent: 'unknown',
      severity: 'high',
      category: { id: 'gdpr', name: 'GDPR', description: 'GDPR compliance events', requirements: [] },
      compliance: []
    });

    return true;
  }

  async generateComplianceReport(
    tenantId: string,
    standard: ComplianceRequirement['standard'],
    startDate: Date,
    endDate: Date
  ): Promise<any> {
    const events = await this.getAuditEvents({
      tenantId,
      startDate,
      endDate
    });

    const report = {
      tenantId,
      standard,
      period: { startDate, endDate },
      generatedAt: new Date(),
      summary: {
        totalEvents: events.length,
        eventsBySeverity: this.groupEventsBySeverity(events),
        eventsByCategory: this.groupEventsByCategory(events),
        complianceScore: this.calculateComplianceScore(events, standard)
      },
      events: events.map(event => ({
        id: event.id,
        timestamp: event.timestamp,
        action: event.action,
        resource: event.resource,
        severity: event.severity,
        category: event.category.name
      }))
    };

    await this.logAuditEvent({
      userId: 'system',
      tenantId,
      action: 'compliance_report_generated',
      resource: 'compliance_reports',
      details: { standard, startDate, endDate },
      ipAddress: 'unknown',
      userAgent: 'unknown',
      severity: 'low',
      category: { id: 'compliance', name: 'Compliance', description: 'Compliance reporting', requirements: [] },
      compliance: []
    });

    return report;
  }

  private encrypt(text: string): string {
    const cipher = crypto.createCipher('aes-256-cbc', this.encryptionKey);
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    return encrypted;
  }

  private decrypt(encryptedText: string): string {
    const decipher = crypto.createDecipher('aes-256-cbc', this.encryptionKey);
    let decrypted = decipher.update(encryptedText, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  }

  private async sendToAuditSystem(event: AuditEvent): Promise<void> {
    // This would send to external audit system (e.g., Splunk, ELK, etc.)
    logger.info('Sending to external audit system', { eventId: event.id });
  }

  private groupEventsBySeverity(events: AuditEvent[]): Record<string, number> {
    return events.reduce((acc, event) => {
      acc[event.severity] = (acc[event.severity] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
  }

  private groupEventsByCategory(events: AuditEvent[]): Record<string, number> {
    return events.reduce((acc, event) => {
      acc[event.category.name] = (acc[event.category.name] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
  }

  private calculateComplianceScore(events: AuditEvent[], standard: ComplianceRequirement['standard']): number {
    // Simplified compliance score calculation
    const criticalEvents = events.filter(e => e.severity === 'critical').length;
    const highEvents = events.filter(e => e.severity === 'high').length;
    
    // Base score of 100, deduct points for high/critical events
    const score = Math.max(0, 100 - (criticalEvents * 20) - (highEvents * 5));
    return Math.round(score);
  }
}
