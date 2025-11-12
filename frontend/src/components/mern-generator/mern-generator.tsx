'use client';

import { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { 
  Play, 
  Download, 
  Share, 
  Save, 
  Code, 
  FileText, 
  Folder,
  Loader2,
  CheckCircle,
  AlertCircle
} from 'lucide-react';
import { CodeEditor } from './code-editor';
import { FileTree } from './file-tree';
import { ProjectPreview } from './project-preview';
import { toast } from 'react-hot-toast';

interface GeneratedFile {
  path: string;
  content: string;
  language: string;
}

interface MERNProject {
  id: string;
  name: string;
  description: string;
  files: GeneratedFile[];
  status: 'generating' | 'ready' | 'error';
  createdAt: Date;
}

export function MERNGenerator() {
  const [project, setProject] = useState<MERNProject | null>(null);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [prompt, setPrompt] = useState('');

  const generateProject = useCallback(async () => {
    if (!prompt.trim()) {
      toast.error('Please enter a description for your project');
      return;
    }

    setIsGenerating(true);
    
    // Create initial project
    const newProject: MERNProject = {
      id: Date.now().toString(),
      name: 'New MERN Project',
      description: prompt,
      files: [],
      status: 'generating',
      createdAt: new Date(),
    };
    
    setProject(newProject);

    try {
      // Call the AI generation API
      const response = await fetch('/api/ai/generate/mern', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({
          description: prompt,
          features: ['user-auth', 'crud-operations', 'responsive-design'],
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to generate project');
      }

      const data = await response.json();
      
      // Convert response to file structure
      const files: GeneratedFile[] = Object.entries(data.files).map(([path, content]) => ({
        path,
        content: content as string,
        language: getLanguageFromPath(path),
      }));

      setProject(prev => prev ? {
        ...prev,
        files,
        status: 'ready',
        name: extractProjectName(prompt),
      } : null);

      setSelectedFile(files[0]?.path || null);
      toast.success('Project generated successfully!');

    } catch (error) {
      console.error('Generation error:', error);
      setProject(prev => prev ? { ...prev, status: 'error' } : null);
      toast.error('Failed to generate project. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  }, [prompt]);

  const downloadProject = useCallback(() => {
    if (!project) return;

    // Create a zip file with all project files
    const zip = new JSZip();
    
    project.files.forEach(file => {
      zip.file(file.path, file.content);
    });

    zip.generateAsync({ type: 'blob' }).then(content => {
      const url = URL.createObjectURL(content);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${project.name}.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    });

    toast.success('Project downloaded successfully!');
  }, [project]);

  const saveProject = useCallback(async () => {
    if (!project) return;

    try {
      const response = await fetch('/api/projects', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({
          name: project.name,
          description: project.description,
          files: project.files,
          type: 'mern',
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to save project');
      }

      toast.success('Project saved successfully!');
    } catch (error) {
      console.error('Save error:', error);
      toast.error('Failed to save project');
    }
  }, [project]);

  const getLanguageFromPath = (path: string): string => {
    const ext = path.split('.').pop()?.toLowerCase();
    const languageMap: Record<string, string> = {
      'js': 'javascript',
      'jsx': 'javascript',
      'ts': 'typescript',
      'tsx': 'typescript',
      'json': 'json',
      'css': 'css',
      'scss': 'scss',
      'html': 'html',
      'md': 'markdown',
      'py': 'python',
      'java': 'java',
      'cpp': 'cpp',
      'c': 'c',
    };
    return languageMap[ext || ''] || 'text';
  };

  const extractProjectName = (description: string): string => {
    // Simple extraction logic - in a real app, this would be more sophisticated
    const words = description.split(' ').slice(0, 3);
    return words.map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
  };

  const selectedFileContent = project?.files.find(f => f.path === selectedFile);

  return (
    <div className="h-screen flex flex-col bg-background">
      {/* Header */}
      <div className="border-b border-border p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <h1 className="text-2xl font-bold">MERN Stack Generator</h1>
            {project && (
              <div className="flex items-center space-x-2">
                {project.status === 'generating' && (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    <span className="text-sm text-muted-foreground">Generating...</span>
                  </>
                )}
                {project.status === 'ready' && (
                  <>
                    <CheckCircle className="h-4 w-4 text-green-500" />
                    <span className="text-sm text-green-600">Ready</span>
                  </>
                )}
                {project.status === 'error' && (
                  <>
                    <AlertCircle className="h-4 w-4 text-red-500" />
                    <span className="text-sm text-red-600">Error</span>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center space-x-2">
            {project && project.status === 'ready' && (
              <>
                <Button variant="outline" size="sm" onClick={saveProject}>
                  <Save className="h-4 w-4 mr-2" />
                  Save
                </Button>
                <Button variant="outline" size="sm" onClick={downloadProject}>
                  <Download className="h-4 w-4 mr-2" />
                  Download
                </Button>
                <Button variant="outline" size="sm">
                  <Share className="h-4 w-4 mr-2" />
                  Share
                </Button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar - File Tree */}
        <div className="w-64 border-r border-border bg-muted/30">
          <FileTree
            files={project?.files || []}
            selectedFile={selectedFile}
            onFileSelect={setSelectedFile}
          />
        </div>

        {/* Center - Code Editor */}
        <div className="flex-1 flex flex-col">
          {selectedFileContent ? (
            <CodeEditor
              file={selectedFileContent}
              onChange={(content) => {
                if (project) {
                  setProject({
                    ...project,
                    files: project.files.map(f =>
                      f.path === selectedFile ? { ...f, content } : f
                    ),
                  });
                }
              }}
            />
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <Code className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">No file selected</h3>
                <p className="text-muted-foreground">
                  Select a file from the tree to start editing
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Right Sidebar - Preview & Controls */}
        <div className="w-80 border-l border-border bg-muted/30">
          <div className="p-4">
            <h3 className="font-semibold mb-4">Project Preview</h3>
            {project ? (
              <ProjectPreview project={project} />
            ) : (
              <div className="text-center py-8">
                <FileText className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">
                  Generate a project to see preview
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Panel - Generation Input */}
      <div className="border-t border-border p-4">
        <div className="flex items-center space-x-4">
          <div className="flex-1">
            <input
              type="text"
              placeholder="Describe your MERN stack application..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && generateProject()}
              className="w-full px-4 py-2 border border-border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary"
              disabled={isGenerating}
            />
          </div>
          <Button
            onClick={generateProject}
            disabled={isGenerating || !prompt.trim()}
            className="px-6"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Play className="h-4 w-4 mr-2" />
                Generate
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
