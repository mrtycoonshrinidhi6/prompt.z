'use client';

import { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { 
  Bot, 
  Code, 
  Database, 
  Shield, 
  TestTube, 
  FileText,
  Settings,
  Play,
  CheckCircle,
  Clock,
  Users,
  Zap
} from 'lucide-react';
import { toast } from 'react-hot-toast';

interface Agent {
  id: string;
  name: string;
  role: string;
  icon: any;
  status: 'idle' | 'working' | 'completed' | 'error';
  progress: number;
  output?: string;
}

interface MultiAgentGeneratorProps {
  onProjectGenerated?: (project: any) => void;
}

export function MultiAgentGenerator({ onProjectGenerated }: MultiAgentGeneratorProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [agents, setAgents] = useState<Agent[]>([
    {
      id: 'project_manager',
      name: 'Project Manager',
      role: 'Orchestrates the entire development process',
      icon: Users,
      status: 'idle',
      progress: 0
    },
    {
      id: 'frontend_specialist',
      name: 'Frontend Specialist',
      role: 'Creates modern, responsive user interfaces',
      icon: Code,
      status: 'idle',
      progress: 0
    },
    {
      id: 'backend_specialist',
      name: 'Backend Specialist',
      role: 'Designs robust APIs and services',
      icon: Database,
      status: 'idle',
      progress: 0
    },
    {
      id: 'database_specialist',
      name: 'Database Architect',
      role: 'Designs optimal database schemas',
      icon: Database,
      status: 'idle',
      progress: 0
    },
    {
      id: 'devops_specialist',
      name: 'DevOps Engineer',
      role: 'Sets up deployment and infrastructure',
      icon: Settings,
      status: 'idle',
      progress: 0
    },
    {
      id: 'security_specialist',
      name: 'Security Engineer',
      role: 'Ensures security best practices',
      icon: Shield,
      status: 'idle',
      progress: 0
    },
    {
      id: 'testing_specialist',
      name: 'QA Engineer',
      role: 'Creates comprehensive test suites',
      icon: TestTube,
      status: 'idle',
      progress: 0
    },
    {
      id: 'documentation_specialist',
      name: 'Technical Writer',
      role: 'Creates comprehensive documentation',
      icon: FileText,
      status: 'idle',
      progress: 0
    }
  ]);
  
  const [projectDescription, setProjectDescription] = useState('');
  const [requirements, setRequirements] = useState<string[]>([]);
  const [newRequirement, setNewRequirement] = useState('');
  const [techStack, setTechStack] = useState({
    frontend: 'React',
    backend: 'Node.js',
    database: 'PostgreSQL',
    deployment: 'Docker'
  });
  
  const eventSourceRef = useRef<EventSource | null>(null);

  const addRequirement = () => {
    if (newRequirement.trim() && !requirements.includes(newRequirement.trim())) {
      setRequirements([...requirements, newRequirement.trim()]);
      setNewRequirement('');
    }
  };

  const removeRequirement = (index: number) => {
    setRequirements(requirements.filter((_, i) => i !== index));
  };

  const startGeneration = async () => {
    if (!projectDescription.trim()) {
      toast.error('Please provide a project description');
      return;
    }

    setIsGenerating(true);
    
    // Reset agent statuses
    setAgents(prev => prev.map(agent => ({
      ...agent,
      status: 'idle' as const,
      progress: 0,
      output: undefined
    })));

    try {
      // Start streaming generation
      const response = await fetch('/api/agents/generate-project/stream', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          description: projectDescription,
          requirements,
          tech_stack: techStack,
          user_preferences: {
            code_style: 'modern',
            testing: 'comprehensive',
            documentation: 'detailed'
          }
        })
      });

      if (!response.ok) {
        throw new Error('Failed to start project generation');
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) {
        throw new Error('No response body');
      }

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6));
              handleStreamData(data);
            } catch (e) {
              console.error('Failed to parse stream data:', e);
            }
          }
        }
      }

    } catch (error) {
      console.error('Generation failed:', error);
      toast.error('Failed to generate project');
      setAgents(prev => prev.map(agent => ({
        ...agent,
        status: 'error' as const
      })));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleStreamData = (data: any) => {
    switch (data.type) {
      case 'status':
        toast.info(data.message);
        break;
      
      case 'agent_progress':
        setAgents(prev => prev.map(agent => {
          if (agent.name === data.agent) {
            return {
              ...agent,
              status: 'working' as const,
              progress: data.progress,
              output: data.message
            };
          }
          return agent;
        }));
        break;
      
      case 'completed':
        toast.success('Project generation completed!');
        setAgents(prev => prev.map(agent => ({
          ...agent,
          status: 'completed' as const,
          progress: 100
        })));
        
        if (onProjectGenerated) {
          onProjectGenerated(data.result);
        }
        break;
      
      case 'error':
        toast.error(data.message);
        setAgents(prev => prev.map(agent => ({
          ...agent,
          status: 'error' as const
        })));
        break;
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'working':
        return <Clock className="h-4 w-4 animate-spin text-blue-500" />;
      case 'completed':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'error':
        return <div className="h-4 w-4 rounded-full bg-red-500" />;
      default:
        return <div className="h-4 w-4 rounded-full bg-gray-300" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'working':
        return 'border-blue-200 bg-blue-50';
      case 'completed':
        return 'border-green-200 bg-green-50';
      case 'error':
        return 'border-red-200 bg-red-50';
      default:
        return 'border-gray-200 bg-white';
    }
  };

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="border-b border-border p-6">
        <div className="flex items-center space-x-3 mb-4">
          <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
            <Zap className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Multi-Agent Project Generator</h1>
            <p className="text-muted-foreground">
              Specialized AI agents collaborate to create robust, production-ready applications
            </p>
          </div>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* Configuration Panel */}
        <div className="w-1/3 border-r border-border p-6 overflow-y-auto">
          <div className="space-y-6">
            {/* Project Description */}
            <div>
              <label className="block text-sm font-medium mb-2">Project Description</label>
              <textarea
                value={projectDescription}
                onChange={(e) => setProjectDescription(e.target.value)}
                placeholder="Describe the application you want to build..."
                className="w-full px-3 py-2 border border-border rounded-lg bg-background resize-none"
                rows={4}
                disabled={isGenerating}
              />
            </div>

            {/* Requirements */}
            <div>
              <label className="block text-sm font-medium mb-2">Requirements</label>
              <div className="space-y-2">
                {requirements.map((req, index) => (
                  <div key={index} className="flex items-center justify-between bg-muted/50 rounded-lg p-2">
                    <span className="text-sm">{req}</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeRequirement(index)}
                      disabled={isGenerating}
                    >
                      ×
                    </Button>
                  </div>
                ))}
                <div className="flex space-x-2">
                  <input
                    type="text"
                    value={newRequirement}
                    onChange={(e) => setNewRequirement(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && addRequirement()}
                    placeholder="Add a requirement..."
                    className="flex-1 px-3 py-2 border border-border rounded-lg bg-background text-sm"
                    disabled={isGenerating}
                  />
                  <Button onClick={addRequirement} disabled={isGenerating || !newRequirement.trim()}>
                    Add
                  </Button>
                </div>
              </div>
            </div>

            {/* Tech Stack */}
            <div>
              <label className="block text-sm font-medium mb-2">Technology Stack</label>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Frontend</label>
                  <select
                    value={techStack.frontend}
                    onChange={(e) => setTechStack(prev => ({ ...prev, frontend: e.target.value }))}
                    className="w-full px-3 py-2 border border-border rounded-lg bg-background text-sm"
                    disabled={isGenerating}
                  >
                    <option value="React">React</option>
                    <option value="Next.js">Next.js</option>
                    <option value="Vue.js">Vue.js</option>
                    <option value="Angular">Angular</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Backend</label>
                  <select
                    value={techStack.backend}
                    onChange={(e) => setTechStack(prev => ({ ...prev, backend: e.target.value }))}
                    className="w-full px-3 py-2 border border-border rounded-lg bg-background text-sm"
                    disabled={isGenerating}
                  >
                    <option value="Node.js">Node.js</option>
                    <option value="Python">Python</option>
                    <option value="Java">Java</option>
                    <option value="Go">Go</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Database</label>
                  <select
                    value={techStack.database}
                    onChange={(e) => setTechStack(prev => ({ ...prev, database: e.target.value }))}
                    className="w-full px-3 py-2 border border-border rounded-lg bg-background text-sm"
                    disabled={isGenerating}
                  >
                    <option value="PostgreSQL">PostgreSQL</option>
                    <option value="MongoDB">MongoDB</option>
                    <option value="MySQL">MySQL</option>
                    <option value="Redis">Redis</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Generate Button */}
            <Button
              onClick={startGeneration}
              disabled={isGenerating || !projectDescription.trim()}
              className="w-full"
              size="lg"
            >
              {isGenerating ? (
                <>
                  <Clock className="h-4 w-4 mr-2 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 mr-2" />
                  Start Multi-Agent Generation
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Agent Status Panel */}
        <div className="flex-1 p-6 overflow-y-auto">
          <h2 className="text-lg font-semibold mb-4">Agent Status</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {agents.map((agent) => {
              const Icon = agent.icon;
              return (
                <div
                  key={agent.id}
                  className={`border rounded-lg p-4 transition-colors ${getStatusColor(agent.status)}`}
                >
                  <div className="flex items-center space-x-3 mb-3">
                    <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center">
                      <Icon className="h-4 w-4 text-primary" />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-medium">{agent.name}</h3>
                      <p className="text-xs text-muted-foreground">{agent.role}</p>
                    </div>
                    {getStatusIcon(agent.status)}
                  </div>
                  
                  {agent.status === 'working' && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span>Progress</span>
                        <span>{agent.progress}%</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div
                          className="bg-primary h-2 rounded-full transition-all duration-300"
                          style={{ width: `${agent.progress}%` }}
                        />
                      </div>
                      {agent.output && (
                        <p className="text-xs text-muted-foreground">{agent.output}</p>
                      )}
                    </div>
                  )}
                  
                  {agent.status === 'completed' && (
                    <div className="text-sm text-green-600">
                      ✓ Task completed successfully
                    </div>
                  )}
                  
                  {agent.status === 'error' && (
                    <div className="text-sm text-red-600">
                      ✗ Task failed
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
