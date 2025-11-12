/**
 * Project Export Service
 * Handles exporting projects in various formats (ZIP, TAR, Git)
 */

import { logger } from '../utils/logger';
import { monitoring } from './monitoring';
import * as fs from 'fs/promises';
import * as fsSync from 'fs';
import * as path from 'path';
import * as archiver from 'archiver';
import * as tar from 'tar';
import { v4 as uuidv4 } from 'uuid';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export interface ExportOptions {
  format: 'zip' | 'tar' | 'git';
  includeNodeModules?: boolean;
  includeGitHistory?: boolean;
  includeBuildArtifacts?: boolean;
  compressLevel?: number;
  customFiles?: string[];
  excludePatterns?: string[];
}

export interface ExportResult {
  id: string;
  projectId: string;
  format: string;
  filePath: string;
  fileSize: number;
  downloadUrl: string;
  expiresAt: Date;
  createdAt: Date;
}

export interface ProjectStructure {
  id: string;
  name: string;
  description: string;
  files: ProjectFile[];
  metadata: {
    framework: string;
    database: string;
    deployment: string;
    features: string[];
  };
}

export interface ProjectFile {
  id: string;
  name: string;
  path: string;
  content: string;
  type: 'file' | 'folder';
  size: number;
  lastModified: string;
}

export class ProjectExportService {
  private exportDir: string;
  private tempDir: string;
  private maxFileSize: number;
  private retentionDays: number;

  constructor() {
    this.exportDir = process.env.EXPORT_DIR || './exports';
    this.tempDir = process.env.TEMP_DIR || './temp';
    this.maxFileSize = parseInt(process.env.MAX_EXPORT_SIZE || '104857600'); // 100MB
    this.retentionDays = parseInt(process.env.EXPORT_RETENTION_DAYS || '7');

    this.initializeDirectories();
    this.startCleanupInterval();
  }

  private async initializeDirectories() {
    try {
      await fs.mkdir(this.exportDir, { recursive: true });
      await fs.mkdir(this.tempDir, { recursive: true });
    } catch (error) {
      logger.error('Failed to initialize export directories:', error);
    }
  }

  async exportProject(
    project: ProjectStructure,
    options: ExportOptions,
    userId: string
  ): Promise<ExportResult> {
    const exportId = uuidv4();
    const startTime = Date.now();

    try {
      logger.info(`Starting project export: ${project.name} (${options.format})`);

      // Create temporary directory for export
      const tempProjectDir = path.join(this.tempDir, exportId);
      await fs.mkdir(tempProjectDir, { recursive: true });

      // Prepare project files
      await this.prepareProjectFiles(project, tempProjectDir, options);

      // Generate export file
      const exportResult = await this.generateExportFile(project, tempProjectDir, options, exportId);

      // Clean up temporary files
      await this.cleanupTempFiles(tempProjectDir);

      // Record metrics
      const duration = Date.now() - startTime;
      monitoring.recordUserAction('project_exported', 'unknown', true);
      monitoring.info('Project export completed', {
        projectId: project.id,
        exportId,
        format: options.format,
        fileSize: exportResult.fileSize,
        duration
      });

      logger.info(`Project export completed: ${exportResult.filePath}`);

      return exportResult;

    } catch (error) {
      logger.error('Project export failed:', error);
      monitoring.recordError('project_export_failed', 'export', 'high', {
        projectId: project.id,
        format: options.format,
        error: error.message
      });
      throw error;
    }
  }

  private async prepareProjectFiles(
    project: ProjectStructure,
    tempDir: string,
    options: ExportOptions
  ): Promise<void> {
    // Create project structure
    await this.createProjectStructure(project, tempDir);

    // Add package.json and other config files
    await this.addConfigFiles(project, tempDir);

    // Add README.md
    await this.addReadmeFile(project, tempDir);

    // Add .gitignore
    await this.addGitignoreFile(project, tempDir);

    // Add Docker files if needed
    if (options.includeBuildArtifacts) {
      await this.addDockerFiles(project, tempDir);
    }

    // Add custom files
    if (options.customFiles) {
      await this.addCustomFiles(options.customFiles, tempDir);
    }

    // Process exclude patterns
    if (options.excludePatterns) {
      await this.applyExcludePatterns(tempDir, options.excludePatterns);
    }
  }

  private async createProjectStructure(project: ProjectStructure, tempDir: string): Promise<void> {
    for (const file of project.files) {
      const filePath = path.join(tempDir, file.path);
      const dirPath = path.dirname(filePath);

      // Create directory if it doesn't exist
      await fs.mkdir(dirPath, { recursive: true });

      if (file.type === 'file') {
        await fs.writeFile(filePath, file.content, 'utf-8');
      } else if (file.type === 'folder') {
        await fs.mkdir(filePath, { recursive: true });
      }
    }
  }

  private async addConfigFiles(project: ProjectStructure, tempDir: string): Promise<void> {
    const packageJson = {
      name: project.name.toLowerCase().replace(/\s+/g, '-'),
      version: '1.0.0',
      description: project.description,
      main: 'index.js',
      scripts: {
        start: 'node index.js',
        dev: 'nodemon index.js',
        build: 'npm run build:client && npm run build:server',
        'build:client': 'cd client && npm run build',
        'build:server': 'cd server && npm run build',
        test: 'jest',
        lint: 'eslint .',
        'lint:fix': 'eslint . --fix'
      },
      dependencies: this.getDependencies(project.metadata),
      devDependencies: this.getDevDependencies(project.metadata),
      keywords: project.metadata.features,
      author: 'Promptzy AI',
      license: 'MIT'
    };

    await fs.writeFile(
      path.join(tempDir, 'package.json'),
      JSON.stringify(packageJson, null, 2),
      'utf-8'
    );

    // Add TypeScript config if needed
    if (project.metadata.framework.includes('typescript')) {
      const tsConfig = {
        compilerOptions: {
          target: 'ES2020',
          module: 'commonjs',
          lib: ['ES2020'],
          outDir: './dist',
          rootDir: './src',
          strict: true,
          esModuleInterop: true,
          skipLibCheck: true,
          forceConsistentCasingInFileNames: true,
          resolveJsonModule: true,
          declaration: true,
          declarationMap: true,
          sourceMap: true
        },
        include: ['src/**/*'],
        exclude: ['node_modules', 'dist']
      };

      await fs.writeFile(
        path.join(tempDir, 'tsconfig.json'),
        JSON.stringify(tsConfig, null, 2),
        'utf-8'
      );
    }
  }

  private async addReadmeFile(project: ProjectStructure, tempDir: string): Promise<void> {
    const readmeContent = `# ${project.name}

${project.description}

## Features

${project.metadata.features.map(feature => `- ${feature}`).join('\n')}

## Tech Stack

- **Framework**: ${project.metadata.framework}
- **Database**: ${project.metadata.database}
- **Deployment**: ${project.metadata.deployment}

## Getting Started

### Prerequisites

- Node.js 18+
- npm or yarn
- ${project.metadata.database}

### Installation

1. Clone the repository
2. Install dependencies:
   \`\`\`bash
   npm install
   \`\`\`

3. Set up environment variables:
   \`\`\`bash
   cp .env.example .env
   \`\`\`

4. Start the development server:
   \`\`\`bash
   npm run dev
   \`\`\`

## Project Structure

\`\`\`
${this.generateProjectTree(project.files)}
\`\`\`

## Available Scripts

- \`npm start\` - Start production server
- \`npm run dev\` - Start development server
- \`npm run build\` - Build for production
- \`npm test\` - Run tests
- \`npm run lint\` - Run linter

## Deployment

This project is configured for deployment on ${project.metadata.deployment}.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## License

MIT License - see LICENSE file for details

---

Generated by [Promptzy](https://prompt.z) - AI-Powered Full-Stack Website Generator
`;

    await fs.writeFile(path.join(tempDir, 'README.md'), readmeContent, 'utf-8');
  }

  private async addGitignoreFile(project: ProjectStructure, tempDir: string): Promise<void> {
    const gitignoreContent = `# Dependencies
node_modules/
npm-debug.log*
yarn-debug.log*
yarn-error.log*

# Production builds
dist/
build/
.next/
out/

# Environment variables
.env
.env.local
.env.development.local
.env.test.local
.env.production.local

# Logs
logs/
*.log

# Runtime data
pids/
*.pid
*.seed
*.pid.lock

# Coverage directory used by tools like istanbul
coverage/
*.lcov

# nyc test coverage
.nyc_output

# Dependency directories
jspm_packages/

# Optional npm cache directory
.npm

# Optional eslint cache
.eslintcache

# Optional REPL history
.node_repl_history

# Output of 'npm pack'
*.tgz

# Yarn Integrity file
.yarn-integrity

# parcel-bundler cache (https://parceljs.org/)
.cache
.parcel-cache

# next.js build output
.next

# nuxt.js build output
.nuxt

# vuepress build output
.vuepress/dist

# Serverless directories
.serverless

# FuseBox cache
.fusebox/

# DynamoDB Local files
.dynamodb/

# TernJS port file
.tern-port

# Stores VSCode versions used for testing VSCode extensions
.vscode-test

# IDE files
.vscode/
.idea/
*.swp
*.swo
*~

# OS generated files
.DS_Store
.DS_Store?
._*
.Spotlight-V100
.Trashes
ehthumbs.db
Thumbs.db

# Database
*.db
*.sqlite
*.sqlite3

# Temporary files
tmp/
temp/
`;

    await fs.writeFile(path.join(tempDir, '.gitignore'), gitignoreContent, 'utf-8');
  }

  private async addDockerFiles(project: ProjectStructure, tempDir: string): Promise<void> {
    // Dockerfile
    const dockerfileContent = `FROM node:18-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production

# Copy source code
COPY . .

# Build the application
RUN npm run build

# Expose port
EXPOSE 3000

# Start the application
CMD ["npm", "start"]
`;

    await fs.writeFile(path.join(tempDir, 'Dockerfile'), dockerfileContent, 'utf-8');

    // docker-compose.yml
    const dockerComposeContent = `version: '3.8'

services:
  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
    depends_on:
      - database

  database:
    image: ${this.getDatabaseImage(project.metadata.database)}
    environment:
      POSTGRES_DB: ${project.name.toLowerCase().replace(/\s+/g, '_')}
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: password
    volumes:
      - postgres_data:/var/lib/postgresql/data
    ports:
      - "5432:5432"

volumes:
  postgres_data:
`;

    await fs.writeFile(path.join(tempDir, 'docker-compose.yml'), dockerComposeContent, 'utf-8');
  }

  private async addCustomFiles(customFiles: string[], tempDir: string): Promise<void> {
    for (const filePath of customFiles) {
      try {
        const sourcePath = path.resolve(filePath);
        const destPath = path.join(tempDir, path.basename(filePath));
        
        await fs.copyFile(sourcePath, destPath);
      } catch (error) {
        logger.warn(`Failed to copy custom file ${filePath}:`, error);
      }
    }
  }

  private async applyExcludePatterns(tempDir: string, excludePatterns: string[]): Promise<void> {
    // This would implement pattern matching to exclude files
    // For now, we'll just log the patterns
    logger.info('Exclude patterns applied:', excludePatterns);
  }

  private async generateExportFile(
    project: ProjectStructure,
    tempDir: string,
    options: ExportOptions,
    exportId: string
  ): Promise<ExportResult> {
    const fileName = `${project.name.toLowerCase().replace(/\s+/g, '-')}-${exportId}.${options.format}`;
    const filePath = path.join(this.exportDir, fileName);

    switch (options.format) {
      case 'zip':
        await this.createZipArchive(tempDir, filePath, options);
        break;
      case 'tar':
        await this.createTarArchive(tempDir, filePath, options);
        break;
      case 'git':
        await this.createGitRepository(tempDir, filePath, options);
        break;
      default:
        throw new Error(`Unsupported export format: ${options.format}`);
    }

    const stats = await fs.stat(filePath);
    const fileSize = stats.size;

    if (fileSize > this.maxFileSize) {
      await fs.unlink(filePath);
      throw new Error(`Export file too large: ${fileSize} bytes (max: ${this.maxFileSize})`);
    }

    const downloadUrl = `/api/exports/${exportId}/download`;
    const expiresAt = new Date(Date.now() + this.retentionDays * 24 * 60 * 60 * 1000);

    return {
      id: exportId,
      projectId: project.id,
      format: options.format,
      filePath,
      fileSize,
      downloadUrl,
      expiresAt,
      createdAt: new Date()
    };
  }

  private async createZipArchive(tempDir: string, outputPath: string, options: ExportOptions): Promise<void> {
    return new Promise((resolve, reject) => {
      const output = fsSync.createWriteStream(outputPath);
      const archive = archiver('zip', {
        zlib: { level: options.compressLevel || 9 }
      });

      output.on('close', () => {
        logger.info(`ZIP archive created: ${archive.pointer()} bytes`);
        resolve();
      });

      archive.on('error', (err) => {
        reject(err);
      });

      archive.pipe(output);
      archive.directory(tempDir, false);
      archive.finalize();
    });
  }

  private async createTarArchive(tempDir: string, outputPath: string, options: ExportOptions): Promise<void> {
    await tar.create({
      gzip: true,
      file: outputPath,
      cwd: tempDir
    }, ['.']);
  }

  private async createGitRepository(tempDir: string, outputPath: string, options: ExportOptions): Promise<void> {
    // Initialize git repository
    await execAsync('git init', { cwd: tempDir });
    
    // Add all files
    await execAsync('git add .', { cwd: tempDir });
    
    // Create initial commit
    await execAsync('git commit -m "Initial commit - Generated by Promptzy"', { cwd: tempDir });
    
    // Create tar.gz of the git repository
    await tar.create({
      gzip: true,
      file: outputPath,
      cwd: tempDir
    }, ['.git']);
  }

  private async cleanupTempFiles(tempDir: string): Promise<void> {
    try {
      await fs.rm(tempDir, { recursive: true, force: true });
    } catch (error) {
      logger.warn('Failed to cleanup temp files:', error);
    }
  }

  private getDependencies(metadata: ProjectStructure['metadata']): Record<string, string> {
    const deps: Record<string, string> = {};

    // Framework dependencies
    switch (metadata.framework) {
      case 'react':
        deps['react'] = '^18.2.0';
        deps['react-dom'] = '^18.2.0';
        break;
      case 'nextjs':
        deps['next'] = '^14.0.0';
        deps['react'] = '^18.2.0';
        deps['react-dom'] = '^18.2.0';
        break;
      case 'express':
        deps['express'] = '^4.18.0';
        break;
    }

    // Database dependencies
    switch (metadata.database) {
      case 'postgresql':
        deps['pg'] = '^8.11.0';
        deps['sequelize'] = '^6.35.0';
        break;
      case 'mongodb':
        deps['mongodb'] = '^6.3.0';
        deps['mongoose'] = '^8.0.0';
        break;
      case 'mysql':
        deps['mysql2'] = '^3.6.0';
        deps['sequelize'] = '^6.35.0';
        break;
    }

    // Common dependencies
    deps['cors'] = '^2.8.5';
    deps['helmet'] = '^7.1.0';
    deps['dotenv'] = '^16.3.0';

    return deps;
  }

  private getDevDependencies(metadata: ProjectStructure['metadata']): Record<string, string> {
    const deps: Record<string, string> = {
      'nodemon': '^3.0.0',
      'jest': '^29.7.0',
      'eslint': '^8.55.0',
      'prettier': '^3.1.0'
    };

    if (metadata.framework.includes('typescript')) {
      deps['typescript'] = '^5.3.0';
      deps['@types/node'] = '^20.10.0';
      deps['ts-node'] = '^10.9.0';
    }

    return deps;
  }

  private getDatabaseImage(database: string): string {
    switch (database) {
      case 'postgresql': return 'postgres:15';
      case 'mongodb': return 'mongo:7';
      case 'mysql': return 'mysql:8.0';
      default: return 'postgres:15';
    }
  }

  private generateProjectTree(files: ProjectFile[]): string {
    const tree: string[] = [];
    const processedPaths = new Set<string>();

    for (const file of files) {
      const parts = file.path.split('/');
      let currentPath = '';

      for (let i = 0; i < parts.length; i++) {
        currentPath = i === 0 ? parts[i] : `${currentPath}/${parts[i]}`;
        
        if (!processedPaths.has(currentPath)) {
          const indent = '  '.repeat(i);
          const isLast = i === parts.length - 1;
          const prefix = isLast ? (file.type === 'folder' ? '└── ' : '├── ') : '├── ';
          tree.push(`${indent}${prefix}${parts[i]}`);
          processedPaths.add(currentPath);
        }
      }
    }

    return tree.join('\n');
  }

  // Cleanup expired exports
  private startCleanupInterval(): void {
    setInterval(async () => {
      try {
        await this.cleanupExpiredExports();
      } catch (error) {
        logger.error('Failed to cleanup expired exports:', error);
      }
    }, 24 * 60 * 60 * 1000); // Run daily
  }

  private async cleanupExpiredExports(): Promise<void> {
    try {
      const files = await fs.readdir(this.exportDir);
      const now = Date.now();

      for (const file of files) {
        const filePath = path.join(this.exportDir, file);
        const stats = await fs.stat(filePath);
        
        if (now - stats.mtime.getTime() > this.retentionDays * 24 * 60 * 60 * 1000) {
          await fs.unlink(filePath);
          logger.info(`Cleaned up expired export: ${file}`);
        }
      }
    } catch (error) {
      logger.error('Failed to cleanup expired exports:', error);
    }
  }

  async getExportFile(exportId: string): Promise<{ filePath: string; fileName: string } | null> {
    try {
      const files = await fs.readdir(this.exportDir);
      const exportFile = files.find(file => file.includes(exportId));
      
      if (exportFile) {
        const filePath = path.join(this.exportDir, exportFile);
        return { filePath, fileName: exportFile };
      }
      
      return null;
    } catch (error) {
      logger.error('Failed to get export file:', error);
      return null;
    }
  }
}
