'use client';

import React, { useState } from 'react';
import { MERNGenerator } from '@/components/mern-generator/mern-generator';
import { ChatInterface } from '@/components/chat/chat-interface';
import { WorkspaceSidebar } from '@/components/workspace/workspace-sidebar';
import { MultiAgentGenerator } from '@/components/agents/multi-agent-generator';
import { SandboxRunner } from '@/components/sandbox/sandbox-runner';
import { FeedbackCollector } from '@/components/feedback/feedback-collector';
import { AIPairProgrammer } from '@/components/ai-pair-programmer/ai-pair-programmer';
import { PluginMarketplace } from '@/components/marketplace/plugin-marketplace';
import { SecurityDashboard } from '@/components/enterprise/security-dashboard';
import { GitHubIntegration } from '@/components/github/github-integration';
import { ProjectManager } from '@/components/project-manager/project-manager';
import { Button } from '@/components/ui/button';
import { 
  Code, 
  MessageSquare, 
  Settings, 
  Users,
  FileText,
  Database
} from 'lucide-react';

type WorkspaceView = 'chat' | 'generator' | 'multi-agent' | 'sandbox' | 'feedback' | 'ai-pair-programmer' | 'marketplace' | 'security' | 'github' | 'projects' | 'settings';

export default function WorkspacePage() {
  const [activeView, setActiveView] = useState<WorkspaceView>('chat');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const views = [
    {
      id: 'chat' as const,
      name: 'Chat',
      icon: MessageSquare,
      description: 'Chat with AI to generate code and get help'
    },
    {
      id: 'generator' as const,
      name: 'MERN Generator',
      icon: Code,
      description: 'Generate complete MERN stack applications'
    },
    {
      id: 'multi-agent' as const,
      name: 'Multi-Agent',
      icon: Users,
      description: 'Specialized AI agents collaborate on projects'
    },
    {
      id: 'sandbox' as const,
      name: 'Sandbox',
      icon: Database,
      description: 'Test code in secure, isolated environments'
    },
    {
      id: 'feedback' as const,
      name: 'AI Learning',
      icon: Settings,
      description: 'Monitor AI improvement from user feedback'
    },
    {
      id: 'ai-pair-programmer' as const,
      name: 'AI Pair Programmer',
      icon: Code,
      description: 'Real-time AI coding assistance'
    },
    {
      id: 'marketplace' as const,
      name: 'Marketplace',
      icon: Database,
      description: 'Browse and install plugins'
    },
    {
      id: 'security' as const,
      name: 'Security',
      icon: Users,
      description: 'Enterprise security and compliance'
    },
    {
      id: 'github' as const,
      name: 'GitHub',
      icon: FileText,
      description: 'Repository and deployment management'
    },
    {
      id: 'projects' as const,
      name: 'Projects',
      icon: FileText,
      description: 'Manage your generated projects'
    },
    {
      id: 'settings' as const,
      name: 'Settings',
      icon: Settings,
      description: 'Workspace and user settings'
    }
  ];

  const renderActiveView = () => {
    switch (activeView) {
      case 'chat':
        return <ChatInterface />;
      case 'generator':
        return <MERNGenerator />;
      case 'multi-agent':
        return <MultiAgentGenerator />;
      case 'sandbox':
        return <SandboxRunner projectFiles={{}} />;
      case 'feedback':
        return <FeedbackCollector />;
      case 'ai-pair-programmer':
        return <AIPairProgrammer code="" language="javascript" filePath="" onCodeChange={() => {}} onSuggestionAccept={() => {}} />;
      case 'marketplace':
        return <PluginMarketplace />;
      case 'security':
        return <SecurityDashboard />;
      case 'github':
        return <GitHubIntegration />;
      case 'projects':
        return <ProjectManager projects={[]} onProjectSelect={() => {}} onProjectSave={() => {}} onProjectDelete={() => {}} onProjectExport={() => {}} onProjectShare={() => {}} />;
      case 'settings':
        return <SettingsView />;
      default:
        return <ChatInterface />;
    }
  };

  return (
    <div className="h-screen flex bg-background">
      {/* Sidebar */}
      <div className={`${sidebarCollapsed ? 'w-16' : 'w-64'} transition-all duration-300 border-r border-border bg-card`}>
        <WorkspaceSidebar
          views={views}
          activeView={activeView}
          onViewChange={setActiveView}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        />
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {renderActiveView()}
      </div>
    </div>
  );
}

function ProjectsView() {
  return (
    <div className="h-full flex flex-col">
      <div className="border-b border-border p-6">
        <h1 className="text-2xl font-bold mb-2">Projects</h1>
        <p className="text-muted-foreground">
          Manage your generated MERN stack applications and projects
        </p>
      </div>
      
      <div className="flex-1 p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Sample project cards */}
          <div className="bg-card border border-border rounded-lg p-6 hover:border-primary/50 transition-colors">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
                <Code className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h3 className="font-semibold">E-commerce Platform</h3>
                <p className="text-sm text-muted-foreground">MERN Stack</p>
              </div>
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              A full-stack e-commerce platform with user authentication, product catalog, and payment integration.
            </p>
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">2 days ago</span>
              <Button size="sm" variant="outline">
                Open
              </Button>
            </div>
          </div>

          <div className="bg-card border border-border rounded-lg p-6 hover:border-primary/50 transition-colors">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
                <Database className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h3 className="font-semibold">Task Manager</h3>
                <p className="text-sm text-muted-foreground">MERN Stack</p>
              </div>
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              A collaborative task management application with real-time updates and team collaboration.
            </p>
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">1 week ago</span>
              <Button size="sm" variant="outline">
                Open
              </Button>
            </div>
          </div>

          <div className="bg-card border border-border rounded-lg p-6 hover:border-primary/50 transition-colors">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
                <FileText className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h3 className="font-semibold">Blog CMS</h3>
                <p className="text-sm text-muted-foreground">MERN Stack</p>
              </div>
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              A content management system for blogs with admin dashboard and rich text editor.
            </p>
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">2 weeks ago</span>
              <Button size="sm" variant="outline">
                Open
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SettingsView() {
  return (
    <div className="h-full flex flex-col">
      <div className="border-b border-border p-6">
        <h1 className="text-2xl font-bold mb-2">Settings</h1>
        <p className="text-muted-foreground">
          Manage your workspace settings and preferences
        </p>
      </div>
      
      <div className="flex-1 p-6">
        <div className="max-w-2xl space-y-8">
          {/* User Profile */}
          <div className="bg-card border border-border rounded-lg p-6">
            <h3 className="text-lg font-semibold mb-4">Profile</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Name</label>
                <input
                  type="text"
                  defaultValue="Demo User"
                  className="w-full px-3 py-2 border border-border rounded-lg bg-background"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Email</label>
                <input
                  type="email"
                  defaultValue="demo@prompt.z"
                  className="w-full px-3 py-2 border border-border rounded-lg bg-background"
                />
              </div>
              <Button>Save Changes</Button>
            </div>
          </div>

          {/* Workspace Settings */}
          <div className="bg-card border border-border rounded-lg p-6">
            <h3 className="text-lg font-semibold mb-4">Workspace</h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-medium">Include unprotected database samples</h4>
                  <p className="text-sm text-muted-foreground">
                    Allow AI to use public database samples in generation
                  </p>
                </div>
                <input type="checkbox" defaultChecked className="rounded" />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-medium">Allow editors to invite (Pro)</h4>
                  <p className="text-sm text-muted-foreground">
                    Let workspace editors invite new members
                  </p>
                </div>
                <input type="checkbox" className="rounded" />
              </div>
            </div>
          </div>

          {/* Credits */}
          <div className="bg-card border border-border rounded-lg p-6">
            <h3 className="text-lg font-semibold mb-4">Credits</h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span>Available Credits</span>
                <span className="font-semibold">1,000</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Credits Used Today</span>
                <span className="font-semibold">150</span>
              </div>
              <div className="flex space-x-2">
                <Button variant="outline">Reset Daily</Button>
                <Button>Upgrade Plan</Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
