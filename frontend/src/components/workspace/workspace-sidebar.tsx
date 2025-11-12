'use client';

import { 
  ChevronLeft, 
  ChevronRight, 
  Users, 
  Settings,
  LogOut,
  CreditCard
} from 'lucide-react';
import { Button } from '@/components/ui/button';

interface View {
  id: string;
  name: string;
  icon: any;
  description: string;
}

interface WorkspaceSidebarProps {
  views: View[];
  activeView: string;
  onViewChange: (view: string) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export function WorkspaceSidebar({
  views,
  activeView,
  onViewChange,
  collapsed,
  onToggleCollapse
}: WorkspaceSidebarProps) {
  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-border">
        <div className="flex items-center justify-between">
          {!collapsed && (
            <div>
              <h2 className="font-semibold">Demo Workspace</h2>
              <p className="text-xs text-muted-foreground">Personal workspace</p>
            </div>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={onToggleCollapse}
            className="h-8 w-8 p-0"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </Button>
        </div>
      </div>

      {/* Navigation */}
      <div className="flex-1 p-4">
        <nav className="space-y-2">
          {views.map((view) => {
            const Icon = view.icon;
            const isActive = activeView === view.id;
            
            return (
              <button
                key={view.id}
                onClick={() => onViewChange(view.id)}
                className={`w-full flex items-center space-x-3 px-3 py-2 rounded-lg text-left transition-colors ${
                  isActive
                    ? 'bg-primary text-primary-foreground'
                    : 'hover:bg-muted'
                }`}
                title={collapsed ? view.name : undefined}
              >
                <Icon className="h-4 w-4 flex-shrink-0" />
                {!collapsed && (
                  <div className="flex-1 min-w-0">
                    <div className="font-medium">{view.name}</div>
                    <div className="text-xs opacity-70 truncate">
                      {view.description}
                    </div>
                  </div>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* User Info & Actions */}
      <div className="p-4 border-t border-border">
        {!collapsed && (
          <div className="space-y-4">
            {/* Credits */}
            <div className="bg-muted/50 rounded-lg p-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium">Credits</span>
                <CreditCard className="h-4 w-4" />
              </div>
              <div className="text-lg font-bold">1,000</div>
              <div className="text-xs text-muted-foreground">
                Used 150 today
              </div>
            </div>

            {/* User Profile */}
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center">
                <span className="text-primary-foreground text-sm font-medium">D</span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium truncate">Demo User</div>
                <div className="text-xs text-muted-foreground truncate">
                  demo@prompt.z
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="space-y-2">
              <Button variant="outline" size="sm" className="w-full">
                <Settings className="h-4 w-4 mr-2" />
                Settings
              </Button>
              <Button variant="outline" size="sm" className="w-full">
                <LogOut className="h-4 w-4 mr-2" />
                Sign Out
              </Button>
            </div>
          </div>
        )}

        {collapsed && (
          <div className="space-y-2">
            <Button variant="ghost" size="sm" className="w-full h-8 p-0">
              <div className="w-6 h-6 bg-primary rounded-full flex items-center justify-center">
                <span className="text-primary-foreground text-xs font-medium">D</span>
              </div>
            </Button>
            <Button variant="ghost" size="sm" className="w-full h-8 p-0">
              <Settings className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="sm" className="w-full h-8 p-0">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
