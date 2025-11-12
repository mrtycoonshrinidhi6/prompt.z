'use client';

import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { 
  Play, 
  Square, 
  RefreshCw, 
  Terminal, 
  ExternalLink,
  AlertCircle,
  CheckCircle,
  Clock,
  Cpu,
  HardDrive,
  Wifi,
  WifiOff
} from 'lucide-react';
import { toast } from 'react-hot-toast';

interface SandboxStatus {
  sandbox_id: string;
  type: string;
  project_type: string;
  status: string;
  created_at: string;
  uptime: number;
}

interface ExecutionResult {
  success: boolean;
  output: string;
  error?: string;
  exit_code: number;
  execution_time: number;
  memory_used: number;
  logs: string[];
}

interface SandboxRunnerProps {
  projectFiles: Record<string, string>;
  projectType?: string;
  onSandboxCreated?: (sandboxId: string) => void;
}

export function SandboxRunner({ 
  projectFiles, 
  projectType = 'mern',
  onSandboxCreated 
}: SandboxRunnerProps) {
  const [sandboxId, setSandboxId] = useState<string | null>(null);
  const [sandboxStatus, setSandboxStatus] = useState<SandboxStatus | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [executionResult, setExecutionResult] = useState<ExecutionResult | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [command, setCommand] = useState('npm start');
  const [sandboxType, setSandboxType] = useState<'docker' | 'webcontainer'>('docker');
  
  const logsEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs]);

  const createSandbox = async () => {
    if (!projectFiles || Object.keys(projectFiles).length === 0) {
      toast.error('No project files to run');
      return;
    }

    setIsCreating(true);
    setLogs([]);

    try {
      const response = await fetch('/api/agents/sandbox/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          project_files: projectFiles,
          project_type: projectType,
          sandbox_type: sandboxType
        })
      });

      if (!response.ok) {
        throw new Error('Failed to create sandbox');
      }

      const result = await response.json();
      setSandboxId(result.sandbox_id);
      setSandboxStatus({
        sandbox_id: result.sandbox_id,
        type: result.type,
        project_type: result.project_type,
        status: result.status,
        created_at: result.created_at,
        uptime: 0
      });

      addLog(`Sandbox created: ${result.sandbox_id}`);
      toast.success('Sandbox created successfully');

      if (onSandboxCreated) {
        onSandboxCreated(result.sandbox_id);
      }

    } catch (error) {
      console.error('Failed to create sandbox:', error);
      toast.error('Failed to create sandbox');
      addLog(`Error: ${error}`);
    } finally {
      setIsCreating(false);
    }
  };

  const runProject = async () => {
    if (!sandboxId) {
      toast.error('No sandbox available');
      return;
    }

    setIsRunning(true);
    addLog('Starting project execution...');

    try {
      const response = await fetch(`/api/agents/sandbox/${sandboxId}/run`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        }
      });

      if (!response.ok) {
        throw new Error('Failed to run project');
      }

      const result = await response.json();
      setExecutionResult(result);

      if (result.success) {
        addLog('Project started successfully!');
        toast.success('Project is running');
      } else {
        addLog(`Project failed: ${result.error}`);
        toast.error('Project failed to start');
      }

    } catch (error) {
      console.error('Failed to run project:', error);
      toast.error('Failed to run project');
      addLog(`Error: ${error}`);
    } finally {
      setIsRunning(false);
    }
  };

  const executeCommand = async () => {
    if (!sandboxId || !command.trim()) {
      toast.error('No sandbox or command specified');
      return;
    }

    addLog(`Executing: ${command}`);

    try {
      const response = await fetch(`/api/agents/sandbox/${sandboxId}/execute`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          command: command.trim()
        })
      });

      if (!response.ok) {
        throw new Error('Failed to execute command');
      }

      const result = await response.json();
      setExecutionResult(result);

      if (result.success) {
        addLog(`Command executed successfully (${result.execution_time}s)`);
        if (result.output) {
          addLog(`Output: ${result.output}`);
        }
      } else {
        addLog(`Command failed: ${result.error}`);
      }

    } catch (error) {
      console.error('Failed to execute command:', error);
      toast.error('Failed to execute command');
      addLog(`Error: ${error}`);
    }
  };

  const getSandboxStatus = async () => {
    if (!sandboxId) return;

    try {
      const response = await fetch(`/api/agents/sandbox/${sandboxId}/status`);
      if (response.ok) {
        const status = await response.json();
        setSandboxStatus(status);
      }
    } catch (error) {
      console.error('Failed to get sandbox status:', error);
    }
  };

  const cleanupSandbox = async () => {
    if (!sandboxId) return;

    try {
      const response = await fetch(`/api/agents/sandbox/${sandboxId}`, {
        method: 'DELETE'
      });

      if (response.ok) {
        addLog('Sandbox cleaned up');
        setSandboxId(null);
        setSandboxStatus(null);
        setExecutionResult(null);
        toast.success('Sandbox cleaned up');
      }
    } catch (error) {
      console.error('Failed to cleanup sandbox:', error);
      toast.error('Failed to cleanup sandbox');
    }
  };

  const addLog = (message: string) => {
    const timestamp = new Date().toLocaleTimeString();
    setLogs(prev => [...prev, `[${timestamp}] ${message}`]);
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'ready':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'running':
        return <Clock className="h-4 w-4 text-blue-500 animate-pulse" />;
      case 'error':
        return <AlertCircle className="h-4 w-4 text-red-500" />;
      default:
        return <div className="h-4 w-4 rounded-full bg-gray-300" />;
    }
  };

  const formatUptime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    return `${hours}h ${minutes}m ${secs}s`;
  };

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="border-b border-border p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center">
              <Terminal className="h-4 w-4 text-primary" />
            </div>
            <div>
              <h2 className="font-semibold">Sandbox Runner</h2>
              <p className="text-sm text-muted-foreground">
                Test your code in a secure, isolated environment
              </p>
            </div>
          </div>
          
          <div className="flex items-center space-x-2">
            {sandboxId && (
              <Button
                variant="outline"
                size="sm"
                onClick={getSandboxStatus}
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Refresh
              </Button>
            )}
            
            {sandboxId && (
              <Button
                variant="outline"
                size="sm"
                onClick={cleanupSandbox}
              >
                <Square className="h-4 w-4 mr-2" />
                Cleanup
              </Button>
            )}
          </div>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* Control Panel */}
        <div className="w-1/3 border-r border-border p-4 space-y-4">
          {/* Sandbox Type */}
          <div>
            <label className="block text-sm font-medium mb-2">Sandbox Type</label>
            <div className="flex space-x-2">
              <Button
                variant={sandboxType === 'docker' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSandboxType('docker')}
                disabled={isCreating || !!sandboxId}
              >
                <HardDrive className="h-4 w-4 mr-2" />
                Docker
              </Button>
              <Button
                variant={sandboxType === 'webcontainer' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSandboxType('webcontainer')}
                disabled={isCreating || !!sandboxId}
              >
                <Wifi className="h-4 w-4 mr-2" />
                WebContainer
              </Button>
            </div>
          </div>

          {/* Create Sandbox */}
          <div>
            <Button
              onClick={createSandbox}
              disabled={isCreating || !!sandboxId}
              className="w-full"
            >
              {isCreating ? (
                <>
                  <Clock className="h-4 w-4 mr-2 animate-spin" />
                  Creating Sandbox...
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 mr-2" />
                  Create Sandbox
                </>
              )}
            </Button>
          </div>

          {/* Sandbox Status */}
          {sandboxStatus && (
            <div className="bg-muted/50 rounded-lg p-4">
              <h3 className="font-medium mb-3">Sandbox Status</h3>
              <div className="space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span>Status:</span>
                  <div className="flex items-center space-x-2">
                    {getStatusIcon(sandboxStatus.status)}
                    <span className="capitalize">{sandboxStatus.status}</span>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span>Type:</span>
                  <span className="capitalize">{sandboxStatus.type}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Project:</span>
                  <span className="capitalize">{sandboxStatus.project_type}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Uptime:</span>
                  <span>{formatUptime(sandboxStatus.uptime)}</span>
                </div>
              </div>
            </div>
          )}

          {/* Run Project */}
          {sandboxId && (
            <div>
              <Button
                onClick={runProject}
                disabled={isRunning}
                className="w-full"
              >
                {isRunning ? (
                  <>
                    <Clock className="h-4 w-4 mr-2 animate-spin" />
                    Starting Project...
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4 mr-2" />
                    Run Project
                  </>
                )}
              </Button>
            </div>
          )}

          {/* Custom Command */}
          {sandboxId && (
            <div>
              <label className="block text-sm font-medium mb-2">Custom Command</label>
              <div className="flex space-x-2">
                <input
                  type="text"
                  value={command}
                  onChange={(e) => setCommand(e.target.value)}
                  placeholder="Enter command..."
                  className="flex-1 px-3 py-2 border border-border rounded-lg bg-background text-sm"
                  onKeyPress={(e) => e.key === 'Enter' && executeCommand()}
                />
                <Button
                  onClick={executeCommand}
                  disabled={!command.trim()}
                  size="sm"
                >
                  Run
                </Button>
              </div>
            </div>
          )}

          {/* Execution Result */}
          {executionResult && (
            <div className="bg-muted/50 rounded-lg p-4">
              <h3 className="font-medium mb-3">Last Execution</h3>
              <div className="space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span>Status:</span>
                  <div className="flex items-center space-x-2">
                    {executionResult.success ? (
                      <CheckCircle className="h-4 w-4 text-green-500" />
                    ) : (
                      <AlertCircle className="h-4 w-4 text-red-500" />
                    )}
                    <span>{executionResult.success ? 'Success' : 'Failed'}</span>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span>Exit Code:</span>
                  <span>{executionResult.exit_code}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Time:</span>
                  <span>{executionResult.execution_time.toFixed(2)}s</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Memory:</span>
                  <span>{(executionResult.memory_used / 1024 / 1024).toFixed(1)}MB</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Logs Panel */}
        <div className="flex-1 flex flex-col">
          <div className="border-b border-border p-4">
            <h3 className="font-medium">Execution Logs</h3>
          </div>
          
          <div className="flex-1 p-4 overflow-y-auto bg-black text-green-400 font-mono text-sm">
            {logs.length === 0 ? (
              <div className="text-gray-500">No logs yet. Create a sandbox to get started.</div>
            ) : (
              <div className="space-y-1">
                {logs.map((log, index) => (
                  <div key={index} className="whitespace-pre-wrap">{log}</div>
                ))}
                <div ref={logsEndRef} />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
