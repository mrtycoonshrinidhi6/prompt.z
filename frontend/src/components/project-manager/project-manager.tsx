'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { 
  Save, 
  Download, 
  Edit, 
  Share, 
  Trash2, 
  Copy, 
  Archive,
  Star,
  Eye,
  Clock,
  User,
  Folder,
  FileText,
  Code,
  Database,
  Globe,
  Settings,
  History,
  Tag,
  Search,
  Filter,
  SortAsc,
  Grid,
  List,
  MoreVertical
} from 'lucide-react';
import { toast } from 'react-hot-toast';

interface Project {
  id: string;
  name: string;
  description: string;
  type: 'mern' | 'react' | 'node' | 'fullstack';
  status: 'draft' | 'published' | 'archived';
  files: ProjectFile[];
  metadata: {
    createdAt: string;
    updatedAt: string;
    author: string;
    tags: string[];
    isPublic: boolean;
    isStarred: boolean;
    viewCount: number;
    downloadCount: number;
    lastAccessed: string;
  };
  settings: {
    framework: string;
    database: string;
    deployment: string;
    features: string[];
  };
}

interface ProjectFile {
  id: string;
  name: string;
  path: string;
  content: string;
  type: 'file' | 'folder';
  size: number;
  lastModified: string;
}

interface ProjectManagerProps {
  projects: Project[];
  onProjectSelect: (project: Project) => void;
  onProjectSave: (project: Project) => void;
  onProjectDelete: (projectId: string) => void;
  onProjectExport: (project: Project, format: 'zip' | 'tar' | 'git') => void;
  onProjectShare: (project: Project) => void;
}

export function ProjectManager({ 
  projects, 
  onProjectSelect, 
  onProjectSave, 
  onProjectDelete, 
  onProjectExport, 
  onProjectShare 
}: ProjectManagerProps) {
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [sortBy, setSortBy] = useState<'name' | 'date' | 'size' | 'views'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterType, setFilterType] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProjects, setSelectedProjects] = useState<string[]>([]);
  const [showFilters, setShowFilters] = useState(false);

  const filteredProjects = projects
    .filter(project => {
      const matchesSearch = project.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                           project.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
                           project.metadata.tags.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()));
      
      const matchesStatus = filterStatus === 'all' || project.status === filterStatus;
      const matchesType = filterType === 'all' || project.type === filterType;
      
      return matchesSearch && matchesStatus && matchesType;
    })
    .sort((a, b) => {
      let comparison = 0;
      
      switch (sortBy) {
        case 'name':
          comparison = a.name.localeCompare(b.name);
          break;
        case 'date':
          comparison = new Date(a.metadata.updatedAt).getTime() - new Date(b.metadata.updatedAt).getTime();
          break;
        case 'size':
          comparison = a.files.reduce((sum, file) => sum + file.size, 0) - b.files.reduce((sum, file) => sum + file.size, 0);
          break;
        case 'views':
          comparison = a.metadata.viewCount - b.metadata.viewCount;
          break;
      }
      
      return sortOrder === 'asc' ? comparison : -comparison;
    });

  const handleProjectAction = async (action: string, project: Project) => {
    switch (action) {
      case 'save':
        onProjectSave(project);
        toast.success('Project saved successfully!');
        break;
      case 'export':
        onProjectExport(project, 'zip');
        toast.success('Project exported successfully!');
        break;
      case 'share':
        onProjectShare(project);
        toast.success('Share link copied to clipboard!');
        break;
      case 'duplicate':
        const duplicatedProject = {
          ...project,
          id: `project_${Date.now()}`,
          name: `${project.name} (Copy)`,
          metadata: {
            ...project.metadata,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            viewCount: 0,
            downloadCount: 0
          }
        };
        onProjectSave(duplicatedProject);
        toast.success('Project duplicated successfully!');
        break;
      case 'archive':
        const archivedProject = { ...project, status: 'archived' as const };
        onProjectSave(archivedProject);
        toast.success('Project archived!');
        break;
      case 'delete':
        if (confirm('Are you sure you want to delete this project?')) {
          onProjectDelete(project.id);
          toast.success('Project deleted!');
        }
        break;
    }
  };

  const handleBulkAction = async (action: string) => {
    if (selectedProjects.length === 0) {
      toast.error('Please select projects first');
      return;
    }

    switch (action) {
      case 'delete':
        if (confirm(`Are you sure you want to delete ${selectedProjects.length} projects?`)) {
          selectedProjects.forEach(projectId => onProjectDelete(projectId));
          setSelectedProjects([]);
          toast.success(`${selectedProjects.length} projects deleted!`);
        }
        break;
      case 'archive':
        selectedProjects.forEach(projectId => {
          const project = projects.find(p => p.id === projectId);
          if (project) {
            const archivedProject = { ...project, status: 'archived' as const };
            onProjectSave(archivedProject);
          }
        });
        setSelectedProjects([]);
        toast.success(`${selectedProjects.length} projects archived!`);
        break;
      case 'export':
        selectedProjects.forEach(projectId => {
          const project = projects.find(p => p.id === projectId);
          if (project) {
            onProjectExport(project, 'zip');
          }
        });
        toast.success(`${selectedProjects.length} projects exported!`);
        break;
    }
  };

  const toggleProjectSelection = (projectId: string) => {
    setSelectedProjects(prev => 
      prev.includes(projectId) 
        ? prev.filter(id => id !== projectId)
        : [...prev, projectId]
    );
  };

  const selectAllProjects = () => {
    setSelectedProjects(filteredProjects.map(p => p.id));
  };

  const clearSelection = () => {
    setSelectedProjects([]);
  };

  const getProjectIcon = (type: string) => {
    switch (type) {
      case 'mern': return <Database className="h-5 w-5" />;
      case 'react': return <Code className="h-5 w-5" />;
      case 'node': return <FileText className="h-5 w-5" />;
      case 'fullstack': return <Globe className="h-5 w-5" />;
      default: return <Folder className="h-5 w-5" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'draft': return 'bg-yellow-100 text-yellow-800';
      case 'published': return 'bg-green-100 text-green-800';
      case 'archived': return 'bg-gray-100 text-gray-800';
      default: return 'bg-blue-100 text-blue-800';
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="border-b border-border p-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Project Manager</h1>
            <p className="text-muted-foreground">
              Manage, save, and export your generated projects
            </p>
          </div>
          
          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              onClick={() => setShowFilters(!showFilters)}
            >
              <Filter className="h-4 w-4 mr-2" />
              Filters
            </Button>
            
            <div className="flex items-center border border-border rounded-lg">
              <Button
                variant={viewMode === 'grid' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setViewMode('grid')}
              >
                <Grid className="h-4 w-4" />
              </Button>
              <Button
                variant={viewMode === 'list' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setViewMode('list')}
              >
                <List className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* Search and Filters */}
        <div className="mt-6 space-y-4">
          <div className="flex space-x-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search projects..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-border rounded-lg bg-background"
              />
            </div>
            
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="px-4 py-2 border border-border rounded-lg bg-background"
            >
              <option value="date">Sort by Date</option>
              <option value="name">Sort by Name</option>
              <option value="size">Sort by Size</option>
              <option value="views">Sort by Views</option>
            </select>
            
            <Button
              variant="outline"
              onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
            >
              <SortAsc className={`h-4 w-4 ${sortOrder === 'desc' ? 'rotate-180' : ''}`} />
            </Button>
          </div>

          {showFilters && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-muted/50 rounded-lg">
              <div>
                <label className="block text-sm font-medium mb-2">Status</label>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="w-full px-3 py-2 border border-border rounded-lg bg-background"
                >
                  <option value="all">All Status</option>
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-2">Type</label>
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value)}
                  className="w-full px-3 py-2 border border-border rounded-lg bg-background"
                >
                  <option value="all">All Types</option>
                  <option value="mern">MERN Stack</option>
                  <option value="react">React</option>
                  <option value="node">Node.js</option>
                  <option value="fullstack">Full Stack</option>
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Bulk Actions */}
        {selectedProjects.length > 0 && (
          <div className="mt-4 p-4 bg-primary/10 rounded-lg">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">
                {selectedProjects.length} project{selectedProjects.length > 1 ? 's' : ''} selected
              </span>
              
              <div className="flex items-center space-x-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={clearSelection}
                >
                  Clear
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleBulkAction('export')}
                >
                  <Download className="h-4 w-4 mr-2" />
                  Export
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleBulkAction('archive')}
                >
                  <Archive className="h-4 w-4 mr-2" />
                  Archive
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => handleBulkAction('delete')}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Projects List */}
      <div className="flex-1 overflow-y-auto p-6">
        {filteredProjects.length === 0 ? (
          <div className="text-center py-12">
            <Folder className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
            <h3 className="text-lg font-semibold mb-2">No projects found</h3>
            <p className="text-muted-foreground">
              {searchQuery ? 'Try adjusting your search criteria' : 'Create your first project to get started'}
            </p>
          </div>
        ) : (
          <div className={viewMode === 'grid' ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6' : 'space-y-4'}>
            {filteredProjects.map(project => (
              <div
                key={project.id}
                className={`bg-card border border-border rounded-lg p-6 hover:border-primary/50 transition-colors ${
                  selectedProjects.includes(project.id) ? 'ring-2 ring-primary' : ''
                }`}
              >
                {viewMode === 'grid' ? (
                  <ProjectCard
                    project={project}
                    isSelected={selectedProjects.includes(project.id)}
                    onSelect={() => toggleProjectSelection(project.id)}
                    onAction={(action) => handleProjectAction(action, project)}
                    onProjectClick={() => onProjectSelect(project)}
                    getProjectIcon={getProjectIcon}
                    getStatusColor={getStatusColor}
                    formatFileSize={formatFileSize}
                    formatDate={formatDate}
                  />
                ) : (
                  <ProjectListItem
                    project={project}
                    isSelected={selectedProjects.includes(project.id)}
                    onSelect={() => toggleProjectSelection(project.id)}
                    onAction={(action) => handleProjectAction(action, project)}
                    onProjectClick={() => onProjectSelect(project)}
                    getProjectIcon={getProjectIcon}
                    getStatusColor={getStatusColor}
                    formatFileSize={formatFileSize}
                    formatDate={formatDate}
                  />
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// Project Card Component (Grid View)
function ProjectCard({ 
  project, 
  isSelected, 
  onSelect, 
  onAction, 
  onProjectClick,
  getProjectIcon,
  getStatusColor,
  formatFileSize,
  formatDate
}: {
  project: Project;
  isSelected: boolean;
  onSelect: () => void;
  onAction: (action: string) => void;
  onProjectClick: () => void;
  getProjectIcon: (type: string) => React.ReactNode;
  getStatusColor: (status: string) => string;
  formatFileSize: (bytes: number) => string;
  formatDate: (dateString: string) => string;
}) {
  const totalSize = project.files.reduce((sum, file) => sum + file.size, 0);

  return (
    <>
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center space-x-3">
          <input
            type="checkbox"
            checked={isSelected}
            onChange={onSelect}
            className="rounded border-border"
          />
          <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
            {getProjectIcon(project.type)}
          </div>
          <div>
            <h3 className="font-semibold cursor-pointer hover:text-primary" onClick={onProjectClick}>
              {project.name}
            </h3>
            <p className="text-sm text-muted-foreground">{project.description}</p>
          </div>
        </div>
        
        <div className="flex items-center space-x-1">
          <span className={`text-xs px-2 py-1 rounded ${getStatusColor(project.status)}`}>
            {project.status}
          </span>
          <Button variant="ghost" size="sm">
            <MoreVertical className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-1">
              <FileText className="h-3 w-3" />
              <span>{project.files.length} files</span>
            </div>
            <div className="flex items-center space-x-1">
              <Database className="h-3 w-3" />
              <span>{formatFileSize(totalSize)}</span>
            </div>
          </div>
          
          <div className="flex items-center space-x-1">
            <Eye className="h-3 w-3" />
            <span>{project.metadata.viewCount}</span>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>Updated {formatDate(project.metadata.updatedAt)}</span>
          <div className="flex items-center space-x-2">
            {project.metadata.tags.slice(0, 2).map(tag => (
              <span key={tag} className="px-2 py-1 bg-muted rounded text-xs">
                {tag}
              </span>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-border">
          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onAction('save')}
            >
              <Save className="h-3 w-3 mr-1" />
              Save
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onAction('export')}
            >
              <Download className="h-3 w-3 mr-1" />
              Export
            </Button>
          </div>
          
          <div className="flex items-center space-x-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onAction('share')}
            >
              <Share className="h-3 w-3" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onAction('duplicate')}
            >
              <Copy className="h-3 w-3" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onAction('delete')}
            >
              <Trash2 className="h-3 w-3" />
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}

// Project List Item Component (List View)
function ProjectListItem({ 
  project, 
  isSelected, 
  onSelect, 
  onAction, 
  onProjectClick,
  getProjectIcon,
  getStatusColor,
  formatFileSize,
  formatDate
}: {
  project: Project;
  isSelected: boolean;
  onSelect: () => void;
  onAction: (action: string) => void;
  onProjectClick: () => void;
  getProjectIcon: (type: string) => React.ReactNode;
  getStatusColor: (status: string) => string;
  formatFileSize: (bytes: number) => string;
  formatDate: (dateString: string) => string;
}) {
  const totalSize = project.files.reduce((sum, file) => sum + file.size, 0);

  return (
    <div className="flex items-center space-x-4">
      <input
        type="checkbox"
        checked={isSelected}
        onChange={onSelect}
        className="rounded border-border"
      />
      
      <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center">
        {getProjectIcon(project.type)}
      </div>
      
      <div className="flex-1 min-w-0">
        <div className="flex items-center space-x-3">
          <h3 className="font-semibold cursor-pointer hover:text-primary truncate" onClick={onProjectClick}>
            {project.name}
          </h3>
          <span className={`text-xs px-2 py-1 rounded ${getStatusColor(project.status)}`}>
            {project.status}
          </span>
        </div>
        <p className="text-sm text-muted-foreground truncate">{project.description}</p>
      </div>
      
      <div className="flex items-center space-x-6 text-sm text-muted-foreground">
        <div className="flex items-center space-x-1">
          <FileText className="h-4 w-4" />
          <span>{project.files.length}</span>
        </div>
        <div className="flex items-center space-x-1">
          <Database className="h-4 w-4" />
          <span>{formatFileSize(totalSize)}</span>
        </div>
        <div className="flex items-center space-x-1">
          <Eye className="h-4 w-4" />
          <span>{project.metadata.viewCount}</span>
        </div>
        <div className="flex items-center space-x-1">
          <Clock className="h-4 w-4" />
          <span>{formatDate(project.metadata.updatedAt)}</span>
        </div>
      </div>
      
      <div className="flex items-center space-x-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onAction('save')}
        >
          <Save className="h-4 w-4" />
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onAction('export')}
        >
          <Download className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onAction('share')}
        >
          <Share className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
        >
          <MoreVertical className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
