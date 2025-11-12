/**
 * Plugin Marketplace Service
 * Manages third-party plugins and extensions for Promptzy
 */

import { logger } from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';

export interface Plugin {
  id: string;
  name: string;
  displayName: string;
  description: string;
  version: string;
  author: {
    name: string;
    email: string;
    github?: string;
  };
  category: PluginCategory;
  tags: string[];
  icon?: string;
  screenshots?: string[];
  price: number; // 0 for free
  currency: string;
  downloads: number;
  rating: number;
  reviews: PluginReview[];
  compatibility: {
    minVersion: string;
    maxVersion?: string;
    platforms: string[];
  };
  permissions: PluginPermission[];
  files: PluginFile[];
  installation: PluginInstallation;
  status: 'active' | 'inactive' | 'pending' | 'rejected';
  createdAt: Date;
  updatedAt: Date;
  publishedAt?: Date;
}

export interface PluginCategory {
  id: string;
  name: string;
  description: string;
  icon: string;
}

export interface PluginReview {
  id: string;
  userId: string;
  rating: number;
  comment: string;
  helpful: number;
  createdAt: Date;
}

export interface PluginPermission {
  id: string;
  name: string;
  description: string;
  required: boolean;
  scope: 'read' | 'write' | 'execute';
  resource: string;
}

export interface PluginFile {
  name: string;
  type: 'javascript' | 'typescript' | 'python' | 'json' | 'yaml' | 'markdown' | 'graphql';
  content: string;
  path: string;
  size: number;
}

export interface PluginInstallation {
  commands: string[];
  dependencies: string[];
  postInstall?: string[];
  uninstall?: string[];
}

export interface PluginExecution {
  id: string;
  pluginId: string;
  userId: string;
  projectId: string;
  action: string;
  parameters: Record<string, any>;
  result?: any;
  status: 'running' | 'completed' | 'failed';
  startedAt: Date;
  completedAt?: Date;
  error?: string;
}

export class PluginMarketplaceService {
  private plugins: Map<string, Plugin> = new Map();
  private categories: Map<string, PluginCategory> = new Map();
  private executions: Map<string, PluginExecution> = new Map();

  constructor() {
    this.initializeDefaultCategories();
    this.initializeDefaultPlugins();
  }

  private initializeDefaultCategories() {
    const defaultCategories: PluginCategory[] = [
      {
        id: 'integrations',
        name: 'Integrations',
        description: 'Third-party service integrations',
        icon: '🔌'
      },
      {
        id: 'authentication',
        name: 'Authentication',
        description: 'Authentication and authorization plugins',
        icon: '🔐'
      },
      {
        id: 'database',
        name: 'Database',
        description: 'Database and data management plugins',
        icon: '🗄️'
      },
      {
        id: 'ui-components',
        name: 'UI Components',
        description: 'Reusable UI components and templates',
        icon: '🎨'
      },
      {
        id: 'deployment',
        name: 'Deployment',
        description: 'Deployment and DevOps plugins',
        icon: '🚀'
      },
      {
        id: 'testing',
        name: 'Testing',
        description: 'Testing frameworks and utilities',
        icon: '🧪'
      },
      {
        id: 'analytics',
        name: 'Analytics',
        description: 'Analytics and monitoring plugins',
        icon: '📊'
      },
      {
        id: 'productivity',
        name: 'Productivity',
        description: 'Developer productivity tools',
        icon: '⚡'
      }
    ];

    defaultCategories.forEach(category => {
      this.categories.set(category.id, category);
    });
  }

  private initializeDefaultPlugins() {
    const defaultPlugins: Plugin[] = [
      {
        id: 'stripe-integration',
        name: 'stripe-integration',
        displayName: 'Stripe Payment Integration',
        description: 'Complete Stripe payment integration with webhooks, subscriptions, and billing management.',
        version: '1.0.0',
        author: {
          name: 'Promptzy Team',
          email: 'team@prompt.z',
          github: 'Promptzy'
        },
        category: this.categories.get('integrations')!,
        tags: ['payments', 'stripe', 'billing', 'subscriptions'],
        icon: '💳',
        price: 0,
        currency: 'USD',
        downloads: 1250,
        rating: 4.8,
        reviews: [],
        compatibility: {
          minVersion: '1.0.0',
          platforms: ['react', 'nextjs', 'nodejs']
        },
        permissions: [
          {
            id: 'read-env',
            name: 'Read Environment Variables',
            description: 'Access to environment variables for API keys',
            required: true,
            scope: 'read',
            resource: 'env'
          }
        ],
        files: [
          {
            name: 'stripe-config.js',
            type: 'javascript',
            content: `// Stripe configuration
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

module.exports = {
  stripe,
  webhookSecret: process.env.STRIPE_WEBHOOK_SECRET
};`,
            path: '/config/stripe-config.js',
            size: 245
          }
        ],
        installation: {
          commands: ['npm install stripe'],
          dependencies: ['stripe'],
          postInstall: ['Configure environment variables']
        },
        status: 'active',
        createdAt: new Date(),
        updatedAt: new Date(),
        publishedAt: new Date()
      },
      {
        id: 'nextauth-boilerplate',
        name: 'nextauth-boilerplate',
        displayName: 'NextAuth.js Boilerplate',
        description: 'Complete NextAuth.js setup with multiple providers, database integration, and custom pages.',
        version: '1.2.0',
        author: {
          name: 'Auth Expert',
          email: 'auth@example.com',
          github: 'authexpert'
        },
        category: this.categories.get('authentication')!,
        tags: ['auth', 'nextauth', 'oauth', 'sessions'],
        icon: '🔑',
        price: 0,
        currency: 'USD',
        downloads: 2100,
        rating: 4.9,
        reviews: [],
        compatibility: {
          minVersion: '1.0.0',
          platforms: ['nextjs', 'react']
        },
        permissions: [
          {
            id: 'read-db',
            name: 'Database Access',
            description: 'Access to user database for authentication',
            required: true,
            scope: 'read',
            resource: 'database'
          }
        ],
        files: [
          {
            name: 'auth-config.js',
            type: 'javascript',
            content: `// NextAuth configuration
import NextAuth from 'next-auth';
import GoogleProvider from 'next-auth/providers/google';
import GitHubProvider from 'next-auth/providers/github';

export default NextAuth({
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    }),
    GitHubProvider({
      clientId: process.env.GITHUB_ID,
      clientSecret: process.env.GITHUB_SECRET,
    }),
  ],
  // ... rest of configuration
});`,
            path: '/pages/api/auth/[...nextauth].js',
            size: 512
          }
        ],
        installation: {
          commands: ['npm install next-auth'],
          dependencies: ['next-auth'],
          postInstall: ['Configure OAuth providers']
        },
        status: 'active',
        createdAt: new Date(),
        updatedAt: new Date(),
        publishedAt: new Date()
      },
      {
        id: 'graphql-backend',
        name: 'graphql-backend',
        displayName: 'GraphQL Backend Module',
        description: 'Complete GraphQL backend with Apollo Server, type definitions, resolvers, and database integration.',
        version: '2.1.0',
        author: {
          name: 'GraphQL Pro',
          email: 'graphql@example.com',
          github: 'graphqlpro'
        },
        category: this.categories.get('database')!,
        tags: ['graphql', 'apollo', 'backend', 'api'],
        icon: '🔗',
        price: 15.99,
        currency: 'USD',
        downloads: 850,
        rating: 4.7,
        reviews: [],
        compatibility: {
          minVersion: '1.0.0',
          platforms: ['nodejs', 'express']
        },
        permissions: [
          {
            id: 'read-db',
            name: 'Database Access',
            description: 'Access to database for GraphQL operations',
            required: true,
            scope: 'read',
            resource: 'database'
          }
        ],
        files: [
          {
            name: 'schema.graphql',
            type: 'graphql',
            content: `type User {
  id: ID!
  name: String!
  email: String!
  createdAt: String!
}

type Query {
  users: [User!]!
  user(id: ID!): User
}

type Mutation {
  createUser(name: String!, email: String!): User!
  updateUser(id: ID!, name: String, email: String): User!
  deleteUser(id: ID!): Boolean!
}`,
            path: '/graphql/schema.graphql',
            size: 324
          }
        ],
        installation: {
          commands: ['npm install apollo-server graphql'],
          dependencies: ['apollo-server', 'graphql'],
          postInstall: ['Configure database connection']
        },
        status: 'active',
        createdAt: new Date(),
        updatedAt: new Date(),
        publishedAt: new Date()
      }
    ];

    defaultPlugins.forEach(plugin => {
      this.plugins.set(plugin.id, plugin);
    });
  }

  async getPlugins(filters?: {
    category?: string;
    search?: string;
    priceRange?: { min: number; max: number };
    rating?: number;
    sortBy?: 'popularity' | 'rating' | 'newest' | 'price';
  }): Promise<Plugin[]> {
    let plugins = Array.from(this.plugins.values());

    if (filters) {
      if (filters.category) {
        plugins = plugins.filter(p => p.category.id === filters.category);
      }

      if (filters.search) {
        const searchLower = filters.search.toLowerCase();
        plugins = plugins.filter(p => 
          p.displayName.toLowerCase().includes(searchLower) ||
          p.description.toLowerCase().includes(searchLower) ||
          p.tags.some(tag => tag.toLowerCase().includes(searchLower))
        );
      }

      if (filters.priceRange) {
        plugins = plugins.filter(p => 
          p.price >= filters.priceRange!.min && 
          p.price <= filters.priceRange!.max
        );
      }

      if (filters.rating) {
        plugins = plugins.filter(p => p.rating >= filters.rating!);
      }

      // Sort
      if (filters.sortBy) {
        switch (filters.sortBy) {
          case 'popularity':
            plugins.sort((a, b) => b.downloads - a.downloads);
            break;
          case 'rating':
            plugins.sort((a, b) => b.rating - a.rating);
            break;
          case 'newest':
            plugins.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
            break;
          case 'price':
            plugins.sort((a, b) => a.price - b.price);
            break;
        }
      }
    }

    return plugins;
  }

  async getPlugin(id: string): Promise<Plugin | null> {
    return this.plugins.get(id) || null;
  }

  async getCategories(): Promise<PluginCategory[]> {
    return Array.from(this.categories.values());
  }

  async installPlugin(pluginId: string, userId: string, projectId: string): Promise<boolean> {
    const plugin = this.plugins.get(pluginId);
    if (!plugin) {
      throw new Error('Plugin not found');
    }

    try {
      // Install dependencies
      for (const command of plugin.installation.commands) {
        await this.executeCommand(command, projectId);
      }

      // Copy plugin files
      for (const file of plugin.files) {
        await this.writeFile(projectId, file.path, file.content);
      }

      // Run post-install commands
      if (plugin.installation.postInstall) {
        for (const command of plugin.installation.postInstall) {
          await this.executeCommand(command, projectId);
        }
      }

      // Update download count
      plugin.downloads++;

      logger.info('Plugin installed successfully', {
        pluginId,
        userId,
        projectId,
        pluginName: plugin.displayName
      });

      return true;
    } catch (error) {
      logger.error('Failed to install plugin', {
        error,
        pluginId,
        userId,
        projectId
      });
      throw error;
    }
  }

  async executePlugin(
    pluginId: string,
    userId: string,
    projectId: string,
    action: string,
    parameters: Record<string, any>
  ): Promise<any> {
    const plugin = this.plugins.get(pluginId);
    if (!plugin) {
      throw new Error('Plugin not found');
    }

    const executionId = uuidv4();
    const execution: PluginExecution = {
      id: executionId,
      pluginId,
      userId,
      projectId,
      action,
      parameters,
      status: 'running',
      startedAt: new Date()
    };

    this.executions.set(executionId, execution);

    try {
      // Execute plugin action
      const result = await this.executePluginAction(plugin, action, parameters, projectId);
      
      execution.status = 'completed';
      execution.result = result;
      execution.completedAt = new Date();

      logger.info('Plugin executed successfully', {
        executionId,
        pluginId,
        action,
        userId,
        projectId
      });

      return result;
    } catch (error) {
      execution.status = 'failed';
      execution.error = error instanceof Error ? error.message : 'Unknown error';
      execution.completedAt = new Date();

      logger.error('Plugin execution failed', {
        error,
        executionId,
        pluginId,
        action,
        userId,
        projectId
      });

      throw error;
    }
  }

  async createPlugin(plugin: Omit<Plugin, 'id' | 'createdAt' | 'updatedAt' | 'downloads' | 'reviews'>): Promise<Plugin> {
    const newPlugin: Plugin = {
      ...plugin,
      id: uuidv4(),
      downloads: 0,
      reviews: [],
      createdAt: new Date(),
      updatedAt: new Date(),
      status: 'pending'
    };

    this.plugins.set(newPlugin.id, newPlugin);

    logger.info('Plugin created', {
      pluginId: newPlugin.id,
      name: newPlugin.displayName,
      author: newPlugin.author.name
    });

    return newPlugin;
  }

  async updatePlugin(id: string, updates: Partial<Plugin>): Promise<Plugin | null> {
    const plugin = this.plugins.get(id);
    if (!plugin) {
      return null;
    }

    const updatedPlugin = {
      ...plugin,
      ...updates,
      updatedAt: new Date()
    };

    this.plugins.set(id, updatedPlugin);

    logger.info('Plugin updated', {
      pluginId: id,
      updates: Object.keys(updates)
    });

    return updatedPlugin;
  }

  async deletePlugin(id: string): Promise<boolean> {
    const deleted = this.plugins.delete(id);
    
    if (deleted) {
      logger.info('Plugin deleted', { pluginId: id });
    }

    return deleted;
  }

  async getPluginExecutions(pluginId: string, userId: string): Promise<PluginExecution[]> {
    return Array.from(this.executions.values())
      .filter(execution => execution.pluginId === pluginId && execution.userId === userId);
  }

  private async executeCommand(command: string, projectId: string): Promise<void> {
    // This would integrate with the sandbox executor
    logger.info('Executing command', { command, projectId });
  }

  private async writeFile(projectId: string, path: string, content: string): Promise<void> {
    // This would integrate with the file system
    logger.info('Writing file', { projectId, path, size: content.length });
  }

  private async executePluginAction(
    plugin: Plugin,
    action: string,
    parameters: Record<string, any>,
    projectId: string
  ): Promise<any> {
    // This would execute the actual plugin logic
    // For now, return a mock result
    return {
      success: true,
      action,
      plugin: plugin.displayName,
      result: `Plugin ${plugin.displayName} executed action ${action} successfully`
    };
  }
}
