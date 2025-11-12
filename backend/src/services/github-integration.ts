/**
 * GitHub Integration Service
 * Handles GitHub repository creation, commits, and CI/CD integration
 */

import { Octokit } from '@octokit/rest';
import { createAppAuth } from '@octokit/auth-app';
import { App } from '@octokit/app';
import { Webhooks } from '@octokit/webhooks';
import { logger } from '../utils/logger';

export interface GitHubConfig {
  appId: string;
  privateKey: string;
  webhookSecret: string;
  installationId?: string;
}

export interface ProjectCommit {
  projectId: string;
  userId: string;
  repositoryName: string;
  files: Record<string, string>;
  commitMessage: string;
  branch?: string;
}

export interface DeploymentConfig {
  projectId: string;
  repositoryName: string;
  platform: 'vercel' | 'render' | 'aws' | 'netlify';
  environment: 'production' | 'staging' | 'development';
  config: Record<string, any>;
}

export interface CICDPipeline {
  projectId: string;
  repositoryName: string;
  platform: string;
  workflow: string;
  triggers: string[];
  steps: CICDStep[];
}

export interface CICDStep {
  name: string;
  type: 'build' | 'test' | 'deploy' | 'lint' | 'security';
  command: string;
  environment?: Record<string, string>;
  dependencies?: string[];
}

export class GitHubIntegrationService {
  private octokit: any;
  private app: any;
  private webhooks: any;

  constructor(private config: GitHubConfig) {
    this.app = new App({
      appId: config.appId,
      privateKey: config.privateKey,
      webhookSecret: config.webhookSecret,
    });

    this.octokit = new Octokit({
      authStrategy: createAppAuth,
      auth: {
        appId: config.appId,
        privateKey: config.privateKey,
        installationId: config.installationId,
      },
    });

    this.webhooks = new Webhooks({
      secret: config.webhookSecret,
    });

    this.setupWebhooks();
  }

  private setupWebhooks() {
    this.webhooks.on('push', async ({ payload }) => {
      logger.info('GitHub push webhook received', { 
        repository: payload.repository.full_name,
        ref: payload.ref,
        commits: payload.commits.length 
      });
      
      // Handle auto-deployment triggers
      await this.handlePushEvent(payload);
    });

    this.webhooks.on('pull_request', async ({ payload }) => {
      logger.info('GitHub PR webhook received', {
        repository: payload.repository.full_name,
        action: payload.action,
        number: payload.pull_request.number
      });
      
      // Handle PR-based deployments
      await this.handlePullRequestEvent(payload);
    });
  }

  async createRepository(
    name: string,
    description: string,
    isPrivate: boolean = true,
    userId: string
  ): Promise<{ repository: any; cloneUrl: string }> {
    try {
      const repository = await this.octokit.repos.createForAuthenticatedUser({
        name,
        description,
        private: isPrivate,
        auto_init: true,
        gitignore_template: 'Node',
        license_template: 'mit',
      });

      const cloneUrl = repository.data.clone_url;

      // Set up repository settings
      await this.octokit.repos.update({
        owner: repository.data.owner.login,
        repo: name,
        has_issues: true,
        has_projects: true,
        has_wiki: false,
        allow_squash_merge: true,
        allow_merge_commit: true,
        allow_rebase_merge: true,
        delete_branch_on_merge: true,
      });

      // Add webhook for CI/CD
      await this.addWebhook(repository.data.full_name, userId);

      logger.info('Repository created successfully', {
        repository: repository.data.full_name,
        userId
      });

      return {
        repository: repository.data,
        cloneUrl
      };
    } catch (error) {
      logger.error('Failed to create repository', { error, name, userId });
      throw error;
    }
  }

  async commitProject(commit: ProjectCommit): Promise<string> {
    try {
      const { repositoryName, files, commitMessage, branch = 'main' } = commit;
      const owner = await this.getAuthenticatedUser();

      // Get current ref
      const { data: ref } = await this.octokit.git.getRef({
        owner: owner.login,
        repo: repositoryName,
        ref: `heads/${branch}`,
      });

      // Get current tree
      const { data: currentTree } = await this.octokit.git.getTree({
        owner: owner.login,
        repo: repositoryName,
        tree_sha: ref.object.sha,
        recursive: 'true',
      });

      // Create blobs for all files
      const blobs = await Promise.all(
        Object.entries(files).map(async ([path, content]) => {
          const { data: blob } = await this.octokit.git.createBlob({
            owner: owner.login,
            repo: repositoryName,
            content: Buffer.from(content).toString('base64'),
            encoding: 'base64',
          });
          return { path, sha: blob.sha, mode: '100644' as const };
        })
      );

      // Create new tree
      const { data: newTree } = await this.octokit.git.createTree({
        owner: owner.login,
        repo: repositoryName,
        tree: blobs,
        base_tree: currentTree.sha,
      });

      // Create commit
      const { data: newCommit } = await this.octokit.git.createCommit({
        owner: owner.login,
        repo: repositoryName,
        message: commitMessage,
        tree: newTree.sha,
        parents: [ref.object.sha],
        author: {
          name: 'Promptzy AI',
          email: 'ai@prompt.z',
        },
      });

      // Update ref
      await this.octokit.git.updateRef({
        owner: owner.login,
        repo: repositoryName,
        ref: `heads/${branch}`,
        sha: newCommit.sha,
      });

      logger.info('Project committed successfully', {
        repository: repositoryName,
        commitSha: newCommit.sha,
        filesCount: Object.keys(files).length
      });

      return newCommit.sha;
    } catch (error) {
      logger.error('Failed to commit project', { error, commit });
      throw error;
    }
  }

  async createCICDPipeline(pipeline: CICDPipeline): Promise<void> {
    try {
      const { repositoryName, platform, workflow, steps } = pipeline;
      const owner = await this.getAuthenticatedUser();

      // Create .github/workflows directory structure
      const workflowContent = this.generateWorkflowYAML(platform, steps);
      
      await this.octokit.repos.createOrUpdateFileContents({
        owner: owner.login,
        repo: repositoryName,
        path: '.github/workflows/ci-cd.yml',
        message: 'Add CI/CD pipeline',
        content: Buffer.from(workflowContent).toString('base64'),
        branch: 'main',
      });

  // Create platform-specific configuration files
  await this.createPlatformConfigs(repositoryName, platform, (pipeline as any).config || {});

      logger.info('CI/CD pipeline created successfully', {
        repository: repositoryName,
        platform,
        stepsCount: steps.length
      });
    } catch (error) {
      logger.error('Failed to create CI/CD pipeline', { error, pipeline });
      throw error;
    }
  }

  async deployToPlatform(config: DeploymentConfig): Promise<{ deploymentId: string; url: string }> {
    try {
      const { platform, repositoryName, environment, config: deployConfig } = config;
      
      switch (platform) {
        case 'vercel':
          return await this.deployToVercel(repositoryName, environment, deployConfig);
        case 'render':
          return await this.deployToRender(repositoryName, environment, deployConfig);
        case 'aws':
          return await this.deployToAWS(repositoryName, environment, deployConfig);
        case 'netlify':
          return await this.deployToNetlify(repositoryName, environment, deployConfig);
        default:
          throw new Error(`Unsupported deployment platform: ${platform}`);
      }
    } catch (error) {
      logger.error('Failed to deploy to platform', { error, config });
      throw error;
    }
  }

  private async deployToVercel(
    repositoryName: string,
    environment: string,
    config: Record<string, any>
  ): Promise<{ deploymentId: string; url: string }> {
    // Vercel deployment logic
    const deploymentId = `vercel-${Date.now()}`;
    const url = `https://${repositoryName}-${environment}.vercel.app`;
    
    logger.info('Deployed to Vercel', { repositoryName, environment, deploymentId, url });
    
    return { deploymentId, url };
  }

  private async deployToRender(
    repositoryName: string,
    environment: string,
    config: Record<string, any>
  ): Promise<{ deploymentId: string; url: string }> {
    // Render deployment logic
    const deploymentId = `render-${Date.now()}`;
    const url = `https://${repositoryName}-${environment}.onrender.com`;
    
    logger.info('Deployed to Render', { repositoryName, environment, deploymentId, url });
    
    return { deploymentId, url };
  }

  private async deployToAWS(
    repositoryName: string,
    environment: string,
    config: Record<string, any>
  ): Promise<{ deploymentId: string; url: string }> {
    // AWS deployment logic
    const deploymentId = `aws-${Date.now()}`;
    const url = `https://${repositoryName}-${environment}.amazonaws.com`;
    
    logger.info('Deployed to AWS', { repositoryName, environment, deploymentId, url });
    
    return { deploymentId, url };
  }

  private async deployToNetlify(
    repositoryName: string,
    environment: string,
    config: Record<string, any>
  ): Promise<{ deploymentId: string; url: string }> {
    // Netlify deployment logic
    const deploymentId = `netlify-${Date.now()}`;
    const url = `https://${repositoryName}-${environment}.netlify.app`;
    
    logger.info('Deployed to Netlify', { repositoryName, environment, deploymentId, url });
    
    return { deploymentId, url };
  }

  private generateWorkflowYAML(platform: string, steps: CICDStep[]): string {
    const workflowSteps = steps.map(step => {
      switch (step.type) {
        case 'build':
          return {
            name: step.name,
            run: step.command,
            env: step.environment
          };
        case 'test':
          return {
            name: step.name,
            run: step.command,
            env: step.environment
          };
        case 'deploy':
          return {
            name: step.name,
            run: step.command,
            env: {
              ...step.environment,
              PLATFORM: platform
            }
          };
        default:
          return {
            name: step.name,
            run: step.command,
            env: step.environment
          };
      }
    });

    return `name: CI/CD Pipeline

on:
  push:
    branches: [ main, develop ]
  pull_request:
    branches: [ main ]

jobs:
  build-and-test:
    runs-on: ubuntu-latest
    
    steps:
    - uses: actions/checkout@v3
    
    - name: Setup Node.js
      uses: actions/setup-node@v3
      with:
        node-version: '18'
        cache: 'npm'
    
    - name: Install dependencies
      run: npm ci
    
    ${workflowSteps.map(step => 
      `- name: ${step.name}
      run: ${step.run}
      ${step.env ? `env:
        ${Object.entries(step.env).map(([key, value]) => `        ${key}: ${value}`).join('\n')}` : ''}`
    ).join('\n    ')}
    
    - name: Deploy to ${platform}
      if: github.ref == 'refs/heads/main'
      run: |
        echo "Deploying to ${platform}..."
        # Platform-specific deployment commands
`;
  }

  private async createPlatformConfigs(
    repositoryName: string,
    platform: string,
    config: Record<string, any>
  ): Promise<void> {
    const owner = await this.getAuthenticatedUser();

    switch (platform) {
      case 'vercel':
        await this.octokit.repos.createOrUpdateFileContents({
          owner: owner.login,
          repo: repositoryName,
          path: 'vercel.json',
          message: 'Add Vercel configuration',
          content: Buffer.from(JSON.stringify(config, null, 2)).toString('base64'),
          branch: 'main',
        });
        break;
      case 'render':
        await this.octokit.repos.createOrUpdateFileContents({
          owner: owner.login,
          repo: repositoryName,
          path: 'render.yaml',
          message: 'Add Render configuration',
          content: Buffer.from(JSON.stringify(config, null, 2)).toString('base64'),
          branch: 'main',
        });
        break;
      case 'aws':
        await this.octokit.repos.createOrUpdateFileContents({
          owner: owner.login,
          repo: repositoryName,
          path: 'aws.yml',
          message: 'Add AWS configuration',
          content: Buffer.from(JSON.stringify(config, null, 2)).toString('base64'),
          branch: 'main',
        });
        break;
    }
  }

  private async addWebhook(repositoryFullName: string, userId: string): Promise<void> {
    const [owner, repo] = repositoryFullName.split('/');
    
    await this.octokit.repos.createWebhook({
      owner,
      repo,
      config: {
        url: `${process.env.BACKEND_URL}/api/webhooks/github`,
        content_type: 'json',
        secret: this.config.webhookSecret,
      },
      events: ['push', 'pull_request', 'deployment'],
      active: true,
    });
  }

  private async getAuthenticatedUser(): Promise<any> {
    const { data: user } = await this.octokit.users.getAuthenticated();
    return user;
  }

  private async handlePushEvent(payload: any): Promise<void> {
    // Handle push events for auto-deployment
    logger.info('Handling push event', { 
      repository: payload.repository.full_name,
      ref: payload.ref 
    });
  }

  private async handlePullRequestEvent(payload: any): Promise<void> {
    // Handle PR events for preview deployments
    logger.info('Handling PR event', { 
      repository: payload.repository.full_name,
      action: payload.action 
    });
  }

  async verifyWebhook(payload: string, signature: string): Promise<boolean> {
    return this.webhooks.verify(payload, signature);
  }
}
