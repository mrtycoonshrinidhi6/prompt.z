'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { 
  Github, 
  GitBranch, 
  GitCommit, 
  GitPullRequest,
  Upload,
  Download,
  ExternalLink,
  CheckCircle,
  Clock,
  AlertCircle,
  Settings,
  Play,
  Code,
  Database,
  Globe,
  Cloud,
  Server
} from 'lucide-react';
import { toast } from 'react-hot-toast';

interface Repository {
  id: string;
  name: string;
  fullName: string;
  description: string;
  private: boolean;
  cloneUrl: string;
  createdAt: string;
  updatedAt: string;
  language: string;
  stars: number;
  forks: number;
}

interface Deployment {
  id: string;
  repositoryName: string;
  platform: 'vercel' | 'render' | 'aws' | 'netlify';
  environment: 'production' | 'staging' | 'development';
  status: 'deployed' | 'deploying' | 'failed' | 'pending';
  url?: string;
  deployedAt?: string;
  commitSha?: string;
}

interface CICDPipeline {
  id: string;
  repositoryName: string;
  platform: string;
  status: 'active' | 'inactive' | 'failed';
  lastRun?: string;
  nextRun?: string;
  steps: string[];
}

export function GitHubIntegration() {
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [deployments, setDeployments] = useState<Deployment[]>([]);
  const [pipelines, setPipelines] = useState<CICDPipeline[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedRepo, setSelectedRepo] = useState<string>('');
  const [showCreateRepo, setShowCreateRepo] = useState(false);
  const [showDeployModal, setShowDeployModal] = useState(false);

  useEffect(() => {
    loadGitHubData();
  }, []);

  const loadGitHubData = async () => {
    setIsLoading(true);
    try {
      const [reposResponse, deploymentsResponse, pipelinesResponse] = await Promise.all([
        fetch('/api/github/repositories'),
        fetch('/api/github/deployments'),
        fetch('/api/github/pipelines')
      ]);

      if (reposResponse.ok) {
        const reposData = await reposResponse.json();
        setRepositories(reposData.repositories || []);
      }

      if (deploymentsResponse.ok) {
        const deploymentsData = await deploymentsResponse.json();
        setDeployments(deploymentsData.deployments || []);
      }

      if (pipelinesResponse.ok) {
        const pipelinesData = await pipelinesResponse.json();
        setPipelines(pipelinesData.pipelines || []);
      }
    } catch (error) {
      console.error('Failed to load GitHub data:', error);
      toast.error('Failed to load GitHub data');
    } finally {
      setIsLoading(false);
    }
  };

  const createRepository = async (name: string, description: string, isPrivate: boolean) => {
    try {
      const response = await fetch('/api/github/repositories', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name,
          description,
          private: isPrivate
        })
      });

      if (response.ok) {
        const data = await response.json();
        setRepositories(prev => [data.repository, ...prev]);
        toast.success('Repository created successfully!');
        setShowCreateRepo(false);
      } else {
        toast.error('Failed to create repository');
      }
    } catch (error) {
      console.error('Failed to create repository:', error);
      toast.error('Failed to create repository');
    }
  };

  const commitProject = async (repositoryName: string, files: Record<string, string>, commitMessage: string) => {
    try {
      const response = await fetch('/api/github/commit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          repositoryName,
          files,
          commitMessage
        })
      });

      if (response.ok) {
        const data = await response.json();
        toast.success('Project committed successfully!');
        return data.commitSha;
      } else {
        toast.error('Failed to commit project');
      }
    } catch (error) {
      console.error('Failed to commit project:', error);
      toast.error('Failed to commit project');
    }
  };

  const deployToPlatform = async (repositoryName: string, platform: string, environment: string) => {
    try {
      const response = await fetch('/api/github/deploy', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          repositoryName,
          platform,
          environment
        })
      });

      if (response.ok) {
        const data = await response.json();
        setDeployments(prev => [data.deployment, ...prev]);
        toast.success(`Deployment to ${platform} initiated!`);
        setShowDeployModal(false);
      } else {
        toast.error('Failed to deploy project');
      }
    } catch (error) {
      console.error('Failed to deploy project:', error);
      toast.error('Failed to deploy project');
    }
  };

  const createCICDPipeline = async (repositoryName: string, platform: string) => {
    try {
      const response = await fetch('/api/github/pipelines', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          repositoryName,
          platform
        })
      });

      if (response.ok) {
        const data = await response.json();
        setPipelines(prev => [data.pipeline, ...prev]);
        toast.success('CI/CD pipeline created successfully!');
      } else {
        toast.error('Failed to create CI/CD pipeline');
      }
    } catch (error) {
      console.error('Failed to create CI/CD pipeline:', error);
      toast.error('Failed to create CI/CD pipeline');
    }
  };

  const getPlatformIcon = (platform: string) => {
    switch (platform) {
      case 'vercel':
        return <Globe className="h-4 w-4" />;
      case 'render':
        return <Cloud className="h-4 w-4" />;
      case 'aws':
        return <Server className="h-4 w-4" />;
      case 'netlify':
        return <Globe className="h-4 w-4" />;
      default:
        return <Cloud className="h-4 w-4" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'deployed':
        return 'text-green-600 bg-green-50 border-green-200';
      case 'deploying':
        return 'text-blue-600 bg-blue-50 border-blue-200';
      case 'failed':
        return 'text-red-600 bg-red-50 border-red-200';
      case 'pending':
        return 'text-yellow-600 bg-yellow-50 border-yellow-200';
      default:
        return 'text-gray-600 bg-gray-50 border-gray-200';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'deployed':
        return <CheckCircle className="h-4 w-4" />;
      case 'deploying':
        return <Clock className="h-4 w-4 animate-spin" />;
      case 'failed':
        return <AlertCircle className="h-4 w-4" />;
      case 'pending':
        return <Clock className="h-4 w-4" />;
      default:
        return <Clock className="h-4 w-4" />;
    }
  };

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading GitHub integration...</p>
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
              <Github className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">GitHub Integration</h1>
              <p className="text-muted-foreground">
                Manage repositories, commits, and deployments
              </p>
            </div>
          </div>
          
          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              onClick={() => setShowCreateRepo(true)}
            >
              <Github className="h-4 w-4 mr-2" />
              New Repository
            </Button>
            
            <Button
              onClick={loadGitHubData}
            >
              <Download className="h-4 w-4 mr-2" />
              Refresh
            </Button>
          </div>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* Repositories */}
        <div className="w-1/3 border-r border-border p-6">
          <h2 className="text-lg font-semibold mb-4">Repositories</h2>
          
          <div className="space-y-3">
            {repositories.map(repo => (
              <div
                key={repo.id}
                className={`border rounded-lg p-4 cursor-pointer transition-colors ${
                  selectedRepo === repo.name
                    ? 'border-primary bg-primary/5'
                    : 'border-border hover:border-primary/50'
                }`}
                onClick={() => setSelectedRepo(repo.name)}
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center space-x-2">
                    <Github className="h-4 w-4" />
                    <h3 className="font-medium">{repo.name}</h3>
                    {repo.private && (
                      <Lock className="h-3 w-3 text-muted-foreground" />
                    )}
                  </div>
                  
                  <div className="flex items-center space-x-1 text-sm text-muted-foreground">
                    <Star className="h-3 w-3" />
                    <span>{repo.stars}</span>
                  </div>
                </div>
                
                <p className="text-sm text-muted-foreground mb-2 line-clamp-2">
                  {repo.description}
                </p>
                
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>{repo.language}</span>
                  <span>Updated {new Date(repo.updatedAt).toLocaleDateString()}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Repository Details & Actions */}
        <div className="flex-1 p-6">
          {selectedRepo ? (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-semibold">{selectedRepo}</h2>
                  <p className="text-muted-foreground">Repository actions and deployment</p>
                </div>
                
                <div className="flex items-center space-x-2">
                  <Button
                    variant="outline"
                    onClick={() => setShowDeployModal(true)}
                  >
                    <Upload className="h-4 w-4 mr-2" />
                    Deploy
                  </Button>
                  
                  <Button
                    onClick={() => createCICDPipeline(selectedRepo, 'vercel')}
                  >
                    <Play className="h-4 w-4 mr-2" />
                    Setup CI/CD
                  </Button>
                </div>
              </div>

              {/* Recent Deployments */}
              <div>
                <h3 className="font-semibold mb-4">Recent Deployments</h3>
                <div className="space-y-3">
                  {deployments
                    .filter(d => d.repositoryName === selectedRepo)
                    .slice(0, 5)
                    .map(deployment => (
                      <div
                        key={deployment.id}
                        className={`border rounded-lg p-4 ${getStatusColor(deployment.status)}`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-3">
                            {getPlatformIcon(deployment.platform)}
                            <div>
                              <h4 className="font-medium capitalize">
                                {deployment.platform} - {deployment.environment}
                              </h4>
                              <p className="text-sm text-muted-foreground">
                                {deployment.deployedAt && 
                                  `Deployed ${new Date(deployment.deployedAt).toLocaleString()}`
                                }
                              </p>
                            </div>
                          </div>
                          
                          <div className="flex items-center space-x-2">
                            {getStatusIcon(deployment.status)}
                            <span className="text-sm font-medium capitalize">
                              {deployment.status}
                            </span>
                            {deployment.url && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => window.open(deployment.url, '_blank')}
                              >
                                <ExternalLink className="h-3 w-3" />
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              </div>

              {/* CI/CD Pipelines */}
              <div>
                <h3 className="font-semibold mb-4">CI/CD Pipelines</h3>
                <div className="space-y-3">
                  {pipelines
                    .filter(p => p.repositoryName === selectedRepo)
                    .map(pipeline => (
                      <div
                        key={pipeline.id}
                        className="border border-border rounded-lg p-4"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-3">
                            <Code className="h-4 w-4" />
                            <div>
                              <h4 className="font-medium">
                                {pipeline.platform} Pipeline
                              </h4>
                              <p className="text-sm text-muted-foreground">
                                {pipeline.steps.length} steps configured
                              </p>
                            </div>
                          </div>
                          
                          <div className="flex items-center space-x-2">
                            <span className={`text-xs px-2 py-1 rounded ${
                              pipeline.status === 'active' ? 'bg-green-100 text-green-700' :
                              pipeline.status === 'failed' ? 'bg-red-100 text-red-700' :
                              'bg-yellow-100 text-yellow-700'
                            }`}>
                              {pipeline.status}
                            </span>
                            {pipeline.lastRun && (
                              <span className="text-xs text-muted-foreground">
                                Last run: {new Date(pipeline.lastRun).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-12">
              <Github className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
              <h3 className="text-lg font-semibold mb-2">Select a Repository</h3>
              <p className="text-muted-foreground">
                Choose a repository from the left to view details and manage deployments
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Create Repository Modal */}
      {showCreateRepo && (
        <CreateRepositoryModal
          onClose={() => setShowCreateRepo(false)}
          onCreate={createRepository}
        />
      )}

      {/* Deploy Modal */}
      {showDeployModal && selectedRepo && (
        <DeployModal
          repositoryName={selectedRepo}
          onClose={() => setShowDeployModal(false)}
          onDeploy={deployToPlatform}
        />
      )}
    </div>
  );
}

// Create Repository Modal Component
function CreateRepositoryModal({ onClose, onCreate }: {
  onClose: () => void;
  onCreate: (name: string, description: string, isPrivate: boolean) => void;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isPrivate, setIsPrivate] = useState(true);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim()) {
      onCreate(name.trim(), description.trim(), isPrivate);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-background border border-border rounded-lg p-6 w-full max-w-md">
        <h2 className="text-lg font-semibold mb-4">Create New Repository</h2>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2">Repository Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 border border-border rounded-lg bg-background"
              placeholder="my-awesome-project"
              required
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium mb-2">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 border border-border rounded-lg bg-background resize-none"
              rows={3}
              placeholder="A brief description of your project"
            />
          </div>
          
          <div className="flex items-center space-x-2">
            <input
              type="checkbox"
              id="private"
              checked={isPrivate}
              onChange={(e) => setIsPrivate(e.target.checked)}
            />
            <label htmlFor="private" className="text-sm">
              Make this repository private
            </label>
          </div>
          
          <div className="flex items-center justify-end space-x-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">
              Create Repository
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Deploy Modal Component
function DeployModal({ repositoryName, onClose, onDeploy }: {
  repositoryName: string;
  onClose: () => void;
  onDeploy: (repositoryName: string, platform: string, environment: string) => void;
}) {
  const [platform, setPlatform] = useState('vercel');
  const [environment, setEnvironment] = useState('production');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onDeploy(repositoryName, platform, environment);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-background border border-border rounded-lg p-6 w-full max-w-md">
        <h2 className="text-lg font-semibold mb-4">Deploy {repositoryName}</h2>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2">Platform</label>
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              className="w-full px-3 py-2 border border-border rounded-lg bg-background"
            >
              <option value="vercel">Vercel</option>
              <option value="render">Render</option>
              <option value="aws">AWS</option>
              <option value="netlify">Netlify</option>
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium mb-2">Environment</label>
            <select
              value={environment}
              onChange={(e) => setEnvironment(e.target.value)}
              className="w-full px-3 py-2 border border-border rounded-lg bg-background"
            >
              <option value="production">Production</option>
              <option value="staging">Staging</option>
              <option value="development">Development</option>
            </select>
          </div>
          
          <div className="flex items-center justify-end space-x-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">
              Deploy
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
