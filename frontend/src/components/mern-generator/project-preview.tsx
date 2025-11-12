'use client';

import { useState } from 'react';
import { 
  Play, 
  ExternalLink, 
  Package, 
  Database, 
  Globe,
  CheckCircle,
  AlertCircle,
  Clock
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MERNProject } from './mern-generator';

interface ProjectPreviewProps {
  project: MERNProject;
}

export function ProjectPreview({ project }: ProjectPreviewProps) {
  const [isRunning, setIsRunning] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const runProject = async () => {
    setIsRunning(true);
    
    try {
      // Simulate running the project
      await new Promise(resolve => setTimeout(resolve, 2000));
      setPreviewUrl('http://localhost:3000');
      setIsRunning(false);
    } catch (error) {
      console.error('Failed to run project:', error);
      setIsRunning(false);
    }
  };

  const getFileStats = () => {
    const stats = {
      total: project.files.length,
      js: project.files.filter(f => f.path.endsWith('.js') || f.path.endsWith('.jsx')).length,
      css: project.files.filter(f => f.path.endsWith('.css')).length,
      json: project.files.filter(f => f.path.endsWith('.json')).length,
    };
    return stats;
  };

  const getProjectType = () => {
    const hasReact = project.files.some(f => f.path.includes('react') || f.path.endsWith('.jsx'));
    const hasNode = project.files.some(f => f.path.includes('server') || f.path.endsWith('server.js'));
    const hasMongo = project.files.some(f => f.content.includes('mongodb') || f.content.includes('mongoose'));
    
    if (hasReact && hasNode && hasMongo) return 'Full MERN Stack';
    if (hasReact && hasNode) return 'React + Node.js';
    if (hasReact) return 'React App';
    if (hasNode) return 'Node.js API';
    return 'Web Application';
  };

  const stats = getFileStats();

  return (
    <div className="space-y-6">
      {/* Project Info */}
      <div className="bg-card p-4 rounded-lg border border-border">
        <h4 className="font-semibold mb-2">{project.name}</h4>
        <p className="text-sm text-muted-foreground mb-3">{project.description}</p>
        
        <div className="flex items-center space-x-2 mb-3">
          <span className="text-xs bg-primary/10 text-primary px-2 py-1 rounded">
            {getProjectType()}
          </span>
          <span className="text-xs text-muted-foreground">
            {stats.total} files
          </span>
        </div>

        <div className="text-xs text-muted-foreground">
          Created {project.createdAt.toLocaleDateString()}
        </div>
      </div>

      {/* File Statistics */}
      <div className="bg-card p-4 rounded-lg border border-border">
        <h5 className="font-medium mb-3 flex items-center">
          <Package className="h-4 w-4 mr-2" />
          File Statistics
        </h5>
        
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span>JavaScript/JSX</span>
            <span className="text-muted-foreground">{stats.js}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span>CSS</span>
            <span className="text-muted-foreground">{stats.css}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span>JSON</span>
            <span className="text-muted-foreground">{stats.json}</span>
          </div>
          <div className="flex justify-between text-sm font-medium">
            <span>Total</span>
            <span>{stats.total}</span>
          </div>
        </div>
      </div>

      {/* Dependencies */}
      <div className="bg-card p-4 rounded-lg border border-border">
        <h5 className="font-medium mb-3 flex items-center">
          <Database className="h-4 w-4 mr-2" />
          Dependencies
        </h5>
        
        <div className="space-y-2">
          {project.files.find(f => f.path === 'package.json') ? (
            <div className="flex items-center space-x-2 text-sm">
              <CheckCircle className="h-4 w-4 text-green-500" />
              <span>Package.json found</span>
            </div>
          ) : (
            <div className="flex items-center space-x-2 text-sm">
              <AlertCircle className="h-4 w-4 text-yellow-500" />
              <span>No package.json</span>
            </div>
          )}
          
          {project.files.some(f => f.content.includes('express')) && (
            <div className="flex items-center space-x-2 text-sm">
              <CheckCircle className="h-4 w-4 text-green-500" />
              <span>Express.js</span>
            </div>
          )}
          
          {project.files.some(f => f.content.includes('react')) && (
            <div className="flex items-center space-x-2 text-sm">
              <CheckCircle className="h-4 w-4 text-green-500" />
              <span>React</span>
            </div>
          )}
          
          {project.files.some(f => f.content.includes('mongodb')) && (
            <div className="flex items-center space-x-2 text-sm">
              <CheckCircle className="h-4 w-4 text-green-500" />
              <span>MongoDB</span>
            </div>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="space-y-3">
        <Button
          onClick={runProject}
          disabled={isRunning || project.status !== 'ready'}
          className="w-full"
        >
          {isRunning ? (
            <>
              <Clock className="h-4 w-4 mr-2 animate-spin" />
              Starting...
            </>
          ) : (
            <>
              <Play className="h-4 w-4 mr-2" />
              Run Project
            </>
          )}
        </Button>

        {previewUrl && (
          <Button
            variant="outline"
            className="w-full"
            onClick={() => window.open(previewUrl, '_blank')}
          >
            <ExternalLink className="h-4 w-4 mr-2" />
            Open Preview
          </Button>
        )}

        <Button
          variant="outline"
          className="w-full"
          onClick={() => {
            // TODO: Implement deployment
            console.log('Deploy project');
          }}
        >
          <Globe className="h-4 w-4 mr-2" />
          Deploy to Vercel
        </Button>
      </div>

      {/* Status */}
      <div className="bg-card p-4 rounded-lg border border-border">
        <h5 className="font-medium mb-3">Status</h5>
        
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span>Generation</span>
            <div className="flex items-center space-x-2">
              {project.status === 'ready' && (
                <>
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  <span className="text-green-600">Complete</span>
                </>
              )}
              {project.status === 'generating' && (
                <>
                  <Clock className="h-4 w-4 text-blue-500 animate-spin" />
                  <span className="text-blue-600">Generating</span>
                </>
              )}
              {project.status === 'error' && (
                <>
                  <AlertCircle className="h-4 w-4 text-red-500" />
                  <span className="text-red-600">Error</span>
                </>
              )}
            </div>
          </div>
          
          <div className="flex items-center justify-between text-sm">
            <span>Ready to run</span>
            <div className="flex items-center space-x-2">
              {project.status === 'ready' ? (
                <>
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  <span className="text-green-600">Yes</span>
                </>
              ) : (
                <>
                  <AlertCircle className="h-4 w-4 text-yellow-500" />
                  <span className="text-yellow-600">No</span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
