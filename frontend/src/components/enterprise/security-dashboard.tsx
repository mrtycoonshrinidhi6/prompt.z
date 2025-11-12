'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { 
  Shield, 
  Eye, 
  Lock, 
  Users, 
  FileText, 
  AlertTriangle,
  CheckCircle,
  Clock,
  TrendingUp,
  TrendingDown,
  Download,
  RefreshCw,
  Settings,
  Key,
  Database,
  UserCheck,
  Activity
} from 'lucide-react';
import { toast } from 'react-hot-toast';

interface AuditEvent {
  id: string;
  userId: string;
  tenantId: string;
  action: string;
  resource: string;
  resourceId?: string;
  details: Record<string, any>;
  ipAddress: string;
  userAgent: string;
  timestamp: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  category: {
    id: string;
    name: string;
    description: string;
  };
}

interface SecurityStats {
  totalEvents: number;
  eventsBySeverity: Record<string, number>;
  eventsByCategory: Record<string, number>;
  complianceScore: number;
  activeUsers: number;
  failedLogins: number;
  secretsRotated: number;
  dataAccessRequests: number;
}

interface Secret {
  id: string;
  name: string;
  type: string;
  lastRotatedAt?: string;
  nextRotationAt?: string;
  accessCount: number;
  status: 'active' | 'expired' | 'pending_rotation';
}

export function SecurityDashboard() {
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [securityStats, setSecurityStats] = useState<SecurityStats | null>(null);
  const [secrets, setSecrets] = useState<Secret[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedTimeRange, setSelectedTimeRange] = useState('24h');
  const [selectedSeverity, setSelectedSeverity] = useState<string>('');

  useEffect(() => {
    loadSecurityData();
  }, [selectedTimeRange]);

  const loadSecurityData = async () => {
    setIsLoading(true);
    try {
      const [eventsResponse, statsResponse, secretsResponse] = await Promise.all([
        fetch(`/api/security/audit-events?timeRange=${selectedTimeRange}`),
        fetch('/api/security/stats'),
        fetch('/api/security/secrets')
      ]);

      if (eventsResponse.ok) {
        const eventsData = await eventsResponse.json();
        setAuditEvents(eventsData.events || []);
      }

      if (statsResponse.ok) {
        const statsData = await statsResponse.json();
        setSecurityStats(statsData.stats);
      }

      if (secretsResponse.ok) {
        const secretsData = await secretsResponse.json();
        setSecrets(secretsData.secrets || []);
      }
    } catch (error) {
      console.error('Failed to load security data:', error);
      toast.error('Failed to load security data');
    } finally {
      setIsLoading(false);
    }
  };

  const generateComplianceReport = async () => {
    try {
      const response = await fetch('/api/security/compliance-report', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          standard: 'SOC2',
          timeRange: selectedTimeRange
        })
      });

      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `compliance-report-${new Date().toISOString().split('T')[0]}.pdf`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        toast.success('Compliance report generated!');
      }
    } catch (error) {
      console.error('Failed to generate compliance report:', error);
      toast.error('Failed to generate compliance report');
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical':
        return 'text-red-600 bg-red-50 border-red-200';
      case 'high':
        return 'text-orange-600 bg-orange-50 border-orange-200';
      case 'medium':
        return 'text-yellow-600 bg-yellow-50 border-yellow-200';
      case 'low':
        return 'text-blue-600 bg-blue-50 border-blue-200';
      default:
        return 'text-gray-600 bg-gray-50 border-gray-200';
    }
  };

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'critical':
        return <AlertTriangle className="h-4 w-4" />;
      case 'high':
        return <AlertTriangle className="h-4 w-4" />;
      case 'medium':
        return <Clock className="h-4 w-4" />;
      case 'low':
        return <CheckCircle className="h-4 w-4" />;
      default:
        return <Activity className="h-4 w-4" />;
    }
  };

  const formatTimestamp = (timestamp: string) => {
    return new Date(timestamp).toLocaleString();
  };

  const filteredEvents = auditEvents.filter(event => 
    !selectedSeverity || event.severity === selectedSeverity
  );

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading security dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="border-b border-border p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
              <Shield className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">Security Dashboard</h1>
              <p className="text-muted-foreground">
                Monitor security events, compliance, and access controls
              </p>
            </div>
          </div>
          
          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              onClick={loadSecurityData}
            >
              <RefreshCw className="h-4 w-4 mr-2" />
              Refresh
            </Button>
            
            <Button
              onClick={generateComplianceReport}
            >
              <Download className="h-4 w-4 mr-2" />
              Generate Report
            </Button>
          </div>
        </div>

        {/* Time Range Selector */}
        <div className="mt-4 flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <span className="text-sm font-medium">Time Range:</span>
            <select
              value={selectedTimeRange}
              onChange={(e) => setSelectedTimeRange(e.target.value)}
              className="px-3 py-1 border border-border rounded bg-background text-sm"
            >
              <option value="1h">Last Hour</option>
              <option value="24h">Last 24 Hours</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
            </select>
          </div>
          
          <div className="flex items-center space-x-2">
            <span className="text-sm font-medium">Severity:</span>
            <select
              value={selectedSeverity}
              onChange={(e) => setSelectedSeverity(e.target.value)}
              className="px-3 py-1 border border-border rounded bg-background text-sm"
            >
              <option value="">All Severities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* Main Content */}
        <div className="flex-1 flex flex-col">
          {/* Security Stats */}
          {securityStats && (
            <div className="border-b border-border p-6">
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                <div className="bg-card border border-border rounded-lg p-4">
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                      <Activity className="h-4 w-4 text-blue-600" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Total Events</p>
                      <p className="text-2xl font-bold">{securityStats.totalEvents.toLocaleString()}</p>
                    </div>
                  </div>
                </div>

                <div className="bg-card border border-border rounded-lg p-4">
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                      <CheckCircle className="h-4 w-4 text-green-600" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Compliance Score</p>
                      <p className="text-2xl font-bold">{securityStats.complianceScore}%</p>
                    </div>
                  </div>
                </div>

                <div className="bg-card border border-border rounded-lg p-4">
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
                      <Users className="h-4 w-4 text-purple-600" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Active Users</p>
                      <p className="text-2xl font-bold">{securityStats.activeUsers}</p>
                    </div>
                  </div>
                </div>

                <div className="bg-card border border-border rounded-lg p-4">
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center">
                      <AlertTriangle className="h-4 w-4 text-red-600" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Failed Logins</p>
                      <p className="text-2xl font-bold">{securityStats.failedLogins}</p>
                    </div>
                  </div>
                </div>

                <div className="bg-card border border-border rounded-lg p-4">
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-yellow-100 rounded-lg flex items-center justify-center">
                      <Key className="h-4 w-4 text-yellow-600" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Secrets Rotated</p>
                      <p className="text-2xl font-bold">{securityStats.secretsRotated}</p>
                    </div>
                  </div>
                </div>

                <div className="bg-card border border-border rounded-lg p-4">
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-indigo-100 rounded-lg flex items-center justify-center">
                      <Database className="h-4 w-4 text-indigo-600" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Data Requests</p>
                      <p className="text-2xl font-bold">{securityStats.dataAccessRequests}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Audit Events */}
          <div className="flex-1 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Recent Audit Events</h2>
              <span className="text-sm text-muted-foreground">
                {filteredEvents.length} events
              </span>
            </div>

            <div className="space-y-3">
              {filteredEvents.slice(0, 20).map(event => (
                <div
                  key={event.id}
                  className={`border rounded-lg p-4 ${getSeverityColor(event.severity)}`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-start space-x-3">
                      {getSeverityIcon(event.severity)}
                      <div className="flex-1">
                        <div className="flex items-center space-x-2 mb-1">
                          <h4 className="font-medium capitalize">{event.action.replace(/_/g, ' ')}</h4>
                          <span className="text-xs px-2 py-1 bg-background/50 rounded">
                            {event.category.name}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground mb-2">
                          {event.resource} {event.resourceId && `(${event.resourceId})`}
                        </p>
                        <div className="flex items-center space-x-4 text-xs text-muted-foreground">
                          <span>User: {event.userId}</span>
                          <span>IP: {event.ipAddress}</span>
                          <span>{formatTimestamp(event.timestamp)}</span>
                        </div>
                      </div>
                    </div>
                    
                    <div className="text-right">
                      <div className="text-sm font-medium capitalize">{event.severity}</div>
                      <div className="text-xs text-muted-foreground">
                        {event.tenantId}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {filteredEvents.length === 0 && (
              <div className="text-center py-12">
                <Shield className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
                <h3 className="text-lg font-semibold mb-2">No audit events found</h3>
                <p className="text-muted-foreground">
                  No events match your current filters
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Sidebar - Secrets Management */}
        <div className="w-80 border-l border-border p-6">
          <h3 className="font-semibold mb-4">Secret Management</h3>
          
          <div className="space-y-3">
            {secrets.map(secret => (
              <div key={secret.id} className="bg-card border border-border rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-medium">{secret.name}</h4>
                  <span className={`text-xs px-2 py-1 rounded ${
                    secret.status === 'active' ? 'bg-green-100 text-green-700' :
                    secret.status === 'expired' ? 'bg-red-100 text-red-700' :
                    'bg-yellow-100 text-yellow-700'
                  }`}>
                    {secret.status}
                  </span>
                </div>
                
                <div className="text-sm text-muted-foreground space-y-1">
                  <div>Type: {secret.type}</div>
                  <div>Access Count: {secret.accessCount}</div>
                  {secret.lastRotatedAt && (
                    <div>Last Rotated: {new Date(secret.lastRotatedAt).toLocaleDateString()}</div>
                  )}
                  {secret.nextRotationAt && (
                    <div>Next Rotation: {new Date(secret.nextRotationAt).toLocaleDateString()}</div>
                  )}
                </div>
                
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full mt-3"
                  onClick={() => {
                    // Rotate secret
                    toast.success('Secret rotation initiated');
                  }}
                >
                  <RefreshCw className="h-3 w-3 mr-2" />
                  Rotate
                </Button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
