'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { 
  TrendingUp, 
  BarChart3, 
  Users, 
  Clock,
  CheckCircle,
  AlertCircle,
  Brain,
  Zap,
  Target,
  Activity
} from 'lucide-react';

interface FeedbackStats {
  total_edits: number;
  high_quality_edits: number;
  recent_edits: number;
  quality_rate: number;
  last_updated: string;
}

interface ModelImprovement {
  improvement_id: string;
  model_version: string;
  baseline_metrics: Record<string, number>;
  improved_metrics: Record<string, number>;
  improvement_percentage: Record<string, number>;
  feedback_samples_used: number;
  created_at: string;
}

export function FeedbackCollector() {
  const [stats, setStats] = useState<FeedbackStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRunningCycle, setIsRunningCycle] = useState(false);
  const [lastImprovement, setLastImprovement] = useState<ModelImprovement | null>(null);

  useEffect(() => {
    loadFeedbackStats();
  }, []);

  const loadFeedbackStats = async () => {
    try {
      const response = await fetch('/api/agents/feedback/stats');
      if (response.ok) {
        const data = await response.json();
        setStats(data);
      }
    } catch (error) {
      console.error('Failed to load feedback stats:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const runFeedbackCycle = async () => {
    setIsRunningCycle(true);
    
    try {
      const response = await fetch('/api/agents/feedback/cycle', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          min_edits: 100,
          min_quality_threshold: 0.7
        })
      });

      if (response.ok) {
        const result = await response.json();
        console.log('Feedback cycle started:', result);
        // In a real implementation, you'd poll for status or use WebSockets
        setTimeout(() => {
          setIsRunningCycle(false);
          loadFeedbackStats();
        }, 5000);
      }
    } catch (error) {
      console.error('Failed to run feedback cycle:', error);
      setIsRunningCycle(false);
    }
  };

  const collectUserEdit = async (editData: {
    project_id: string;
    file_path: string;
    original_content: string;
    edited_content: string;
    edit_type: string;
    context: Record<string, any>;
  }) => {
    try {
      const response = await fetch('/api/agents/feedback/collect', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(editData)
      });

      if (response.ok) {
        const result = await response.json();
        console.log('Edit collected:', result);
        return result;
      }
    } catch (error) {
      console.error('Failed to collect edit:', error);
    }
  };

  const formatPercentage = (value: number) => {
    return `${(value * 100).toFixed(1)}%`;
  };

  const formatNumber = (value: number) => {
    return value.toLocaleString();
  };

  const getQualityColor = (rate: number) => {
    if (rate >= 0.8) return 'text-green-600';
    if (rate >= 0.6) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getImprovementColor = (percentage: number) => {
    if (percentage > 0) return 'text-green-600';
    if (percentage < 0) return 'text-red-600';
    return 'text-gray-600';
  };

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center">
          <Activity className="h-8 w-8 animate-spin mx-auto mb-4 text-primary" />
          <p className="text-muted-foreground">Loading feedback statistics...</p>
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
              <Brain className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">AI Feedback Loop</h1>
              <p className="text-muted-foreground">
                Continuous learning from user interactions to improve AI performance
              </p>
            </div>
          </div>
          
          <Button
            onClick={runFeedbackCycle}
            disabled={isRunningCycle || !stats || stats.high_quality_edits < 100}
            className="flex items-center space-x-2"
          >
            {isRunningCycle ? (
              <>
                <Activity className="h-4 w-4 animate-spin" />
                <span>Running Cycle...</span>
              </>
            ) : (
              <>
                <Zap className="h-4 w-4" />
                <span>Run Feedback Cycle</span>
              </>
            )}
          </Button>
        </div>
      </div>

      <div className="flex-1 p-6 overflow-y-auto">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Feedback Statistics */}
          <div className="space-y-6">
            <h2 className="text-lg font-semibold">Feedback Statistics</h2>
            
            {stats && (
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-card border border-border rounded-lg p-4">
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                      <BarChart3 className="h-4 w-4 text-blue-600" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Total Edits</p>
                      <p className="text-2xl font-bold">{formatNumber(stats.total_edits)}</p>
                    </div>
                  </div>
                </div>

                <div className="bg-card border border-border rounded-lg p-4">
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                      <CheckCircle className="h-4 w-4 text-green-600" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">High Quality</p>
                      <p className="text-2xl font-bold">{formatNumber(stats.high_quality_edits)}</p>
                    </div>
                  </div>
                </div>

                <div className="bg-card border border-border rounded-lg p-4">
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
                      <Clock className="h-4 w-4 text-purple-600" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Recent (24h)</p>
                      <p className="text-2xl font-bold">{formatNumber(stats.recent_edits)}</p>
                    </div>
                  </div>
                </div>

                <div className="bg-card border border-border rounded-lg p-4">
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-yellow-100 rounded-lg flex items-center justify-center">
                      <Target className="h-4 w-4 text-yellow-600" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Quality Rate</p>
                      <p className={`text-2xl font-bold ${getQualityColor(stats.quality_rate)}`}>
                        {formatPercentage(stats.quality_rate)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Quality Insights */}
            <div className="bg-card border border-border rounded-lg p-6">
              <h3 className="font-semibold mb-4">Quality Insights</h3>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm">Code Quality Score</span>
                  <div className="flex items-center space-x-2">
                    <div className="w-24 bg-gray-200 rounded-full h-2">
                      <div 
                        className="bg-green-500 h-2 rounded-full" 
                        style={{ width: `${(stats?.quality_rate || 0) * 100}%` }}
                      />
                    </div>
                    <span className="text-sm font-medium">{formatPercentage(stats?.quality_rate || 0)}</span>
                  </div>
                </div>
                
                <div className="flex items-center justify-between">
                  <span className="text-sm">Learning Progress</span>
                  <div className="flex items-center space-x-2">
                    <div className="w-24 bg-gray-200 rounded-full h-2">
                      <div 
                        className="bg-blue-500 h-2 rounded-full" 
                        style={{ width: `${Math.min((stats?.high_quality_edits || 0) / 1000 * 100, 100)}%` }}
                      />
                    </div>
                    <span className="text-sm font-medium">
                      {Math.min(Math.floor((stats?.high_quality_edits || 0) / 1000 * 100), 100)}%
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Model Improvements */}
          <div className="space-y-6">
            <h2 className="text-lg font-semibold">Model Improvements</h2>
            
            {lastImprovement ? (
              <div className="bg-card border border-border rounded-lg p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold">Latest Improvement</h3>
                  <span className="text-sm text-muted-foreground">
                    {new Date(lastImprovement.created_at).toLocaleDateString()}
                  </span>
                </div>
                
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm">Model Version</span>
                    <span className="font-mono text-sm">{lastImprovement.model_version}</span>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <span className="text-sm">Samples Used</span>
                    <span className="font-medium">{formatNumber(lastImprovement.feedback_samples_used)}</span>
                  </div>
                  
                  <div className="space-y-3">
                    <h4 className="font-medium text-sm">Improvement Metrics</h4>
                    {Object.entries(lastImprovement.improvement_percentage).map(([metric, percentage]) => (
                      <div key={metric} className="flex items-center justify-between">
                        <span className="text-sm capitalize">{metric.replace('_', ' ')}</span>
                        <span className={`font-medium ${getImprovementColor(percentage)}`}>
                          {percentage > 0 ? '+' : ''}{percentage.toFixed(1)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-card border border-border rounded-lg p-6">
                <div className="text-center text-muted-foreground">
                  <Brain className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No model improvements yet</p>
                  <p className="text-sm">Run a feedback cycle to see improvements</p>
                </div>
              </div>
            )}

            {/* Feedback Cycle Status */}
            <div className="bg-card border border-border rounded-lg p-6">
              <h3 className="font-semibold mb-4">Feedback Cycle Status</h3>
              
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm">Ready for Cycle</span>
                  <div className="flex items-center space-x-2">
                    {stats && stats.high_quality_edits >= 100 ? (
                      <CheckCircle className="h-4 w-4 text-green-500" />
                    ) : (
                      <AlertCircle className="h-4 w-4 text-yellow-500" />
                    )}
                    <span className="text-sm">
                      {stats && stats.high_quality_edits >= 100 ? 'Yes' : 'No'}
                    </span>
                  </div>
                </div>
                
                <div className="flex items-center justify-between">
                  <span className="text-sm">High Quality Edits</span>
                  <span className="text-sm font-medium">
                    {formatNumber(stats?.high_quality_edits || 0)} / 100
                  </span>
                </div>
                
                <div className="flex items-center justify-between">
                  <span className="text-sm">Last Updated</span>
                  <span className="text-sm text-muted-foreground">
                    {stats ? new Date(stats.last_updated).toLocaleString() : 'Never'}
                  </span>
                </div>
              </div>
            </div>

            {/* How It Works */}
            <div className="bg-card border border-border rounded-lg p-6">
              <h3 className="font-semibold mb-4">How It Works</h3>
              <div className="space-y-3 text-sm text-muted-foreground">
                <div className="flex items-start space-x-3">
                  <div className="w-6 h-6 bg-primary/10 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-xs font-medium text-primary">1</span>
                  </div>
                  <p>Users edit generated code in the Monaco editor</p>
                </div>
                <div className="flex items-start space-x-3">
                  <div className="w-6 h-6 bg-primary/10 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-xs font-medium text-primary">2</span>
                  </div>
                  <p>AI analyzes edit quality and patterns</p>
                </div>
                <div className="flex items-start space-x-3">
                  <div className="w-6 h-6 bg-primary/10 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-xs font-medium text-primary">3</span>
                  </div>
                  <p>High-quality edits are used for fine-tuning</p>
                </div>
                <div className="flex items-start space-x-3">
                  <div className="w-6 h-6 bg-primary/10 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-xs font-medium text-primary">4</span>
                  </div>
                  <p>Model improves and generates better code</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Hook for collecting user edits
export function useFeedbackCollector() {
  const collectEdit = async (editData: {
    project_id: string;
    file_path: string;
    original_content: string;
    edited_content: string;
    edit_type: string;
    context: Record<string, any>;
  }) => {
    try {
      const response = await fetch('/api/agents/feedback/collect', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(editData)
      });

      if (response.ok) {
        const result = await response.json();
        return result;
      }
    } catch (error) {
      console.error('Failed to collect edit:', error);
    }
  };

  return { collectEdit };
}
