/**
 * Evaluation Suite for Generated Code
 * Automated testing and human review system for MERN projects
 */

import { logger } from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';
import { exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';

const execAsync = promisify(exec);

export interface EvaluationCriteria {
  id: string;
  name: string;
  description: string;
  weight: number;
  maxScore: number;
  category: 'functionality' | 'code_quality' | 'security' | 'performance' | 'best_practices';
}

export interface TestCase {
  id: string;
  name: string;
  description: string;
  type: 'unit' | 'integration' | 'e2e' | 'security' | 'performance';
  command: string;
  expectedResult: string;
  timeout: number;
}

export interface EvaluationResult {
  id: string;
  projectId: string;
  evaluationId: string;
  criteriaId: string;
  score: number;
  maxScore: number;
  details: string;
  evidence: string[];
  timestamp: Date;
}

export interface HumanReview {
  id: string;
  projectId: string;
  reviewerId: string;
  reviewType: 'code_review' | 'functionality_review' | 'security_review';
  rating: number; // 1-5 scale
  comments: string;
  suggestions: string[];
  approved: boolean;
  timestamp: Date;
}

export interface ProjectEvaluation {
  id: string;
  projectId: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  automatedScore: number;
  humanScore?: number;
  overallScore: number;
  results: EvaluationResult[];
  humanReviews: HumanReview[];
  summary: string;
  recommendations: string[];
  createdAt: Date;
  completedAt?: Date;
}

export class EvaluationSuite {
  private criteria: Map<string, EvaluationCriteria> = new Map();
  private testCases: Map<string, TestCase[]> = new Map();

  constructor() {
    this.initializeCriteria();
    this.initializeTestCases();
  }

  private initializeCriteria() {
    const criteriaList: EvaluationCriteria[] = [
      {
        id: 'functionality_completeness',
        name: 'Functionality Completeness',
        description: 'All required features are implemented and working',
        weight: 0.3,
        maxScore: 100,
        category: 'functionality'
      },
      {
        id: 'code_quality',
        name: 'Code Quality',
        description: 'Code follows best practices and is well-structured',
        weight: 0.2,
        maxScore: 100,
        category: 'code_quality'
      },
      {
        id: 'security_compliance',
        name: 'Security Compliance',
        description: 'Security best practices are followed',
        weight: 0.2,
        maxScore: 100,
        category: 'security'
      },
      {
        id: 'performance_optimization',
        name: 'Performance Optimization',
        description: 'Code is optimized for performance',
        weight: 0.15,
        maxScore: 100,
        category: 'performance'
      },
      {
        id: 'best_practices',
        name: 'Best Practices',
        description: 'Follows industry best practices and standards',
        weight: 0.15,
        maxScore: 100,
        category: 'best_practices'
      }
    ];

    criteriaList.forEach(criteria => {
      this.criteria.set(criteria.id, criteria);
    });
  }

  private initializeTestCases() {
    // Frontend test cases
    this.testCases.set('frontend', [
      {
        id: 'react_build_test',
        name: 'React Build Test',
        description: 'Verify React application builds successfully',
        type: 'unit',
        command: 'npm run build',
        expectedResult: 'Build completed successfully',
        timeout: 300000
      },
      {
        id: 'eslint_test',
        name: 'ESLint Test',
        description: 'Check code quality with ESLint',
        type: 'unit',
        command: 'npm run lint',
        expectedResult: 'No ESLint errors',
        timeout: 60000
      },
      {
        id: 'type_check_test',
        name: 'TypeScript Type Check',
        description: 'Verify TypeScript types are correct',
        type: 'unit',
        command: 'npm run type-check',
        expectedResult: 'No type errors',
        timeout: 120000
      },
      {
        id: 'accessibility_test',
        name: 'Accessibility Test',
        description: 'Check accessibility compliance',
        type: 'e2e',
        command: 'npm run test:a11y',
        expectedResult: 'No accessibility violations',
        timeout: 180000
      }
    ]);

    // Backend test cases
    this.testCases.set('backend', [
      {
        id: 'api_tests',
        name: 'API Tests',
        description: 'Test all API endpoints',
        type: 'integration',
        command: 'npm test',
        expectedResult: 'All tests passed',
        timeout: 300000
      },
      {
        id: 'security_scan',
        name: 'Security Scan',
        description: 'Scan for security vulnerabilities',
        type: 'security',
        command: 'npm audit',
        expectedResult: 'No high or critical vulnerabilities',
        timeout: 120000
      },
      {
        id: 'performance_test',
        name: 'Performance Test',
        description: 'Test API performance',
        type: 'performance',
        command: 'npm run test:performance',
        expectedResult: 'Response times within acceptable limits',
        timeout: 300000
      }
    ]);

    // Database test cases
    this.testCases.set('database', [
      {
        id: 'migration_test',
        name: 'Migration Test',
        description: 'Test database migrations',
        type: 'integration',
        command: 'npm run db:migrate:test',
        expectedResult: 'Migrations completed successfully',
        timeout: 120000
      },
      {
        id: 'data_validation_test',
        name: 'Data Validation Test',
        description: 'Test data validation rules',
        type: 'unit',
        command: 'npm run test:validation',
        expectedResult: 'All validation tests passed',
        timeout: 60000
      }
    ]);
  }

  async evaluateProject(projectId: string, projectPath: string): Promise<ProjectEvaluation> {
    const evaluationId = uuidv4();
    const evaluation: ProjectEvaluation = {
      id: evaluationId,
      projectId,
      status: 'running',
      automatedScore: 0,
      overallScore: 0,
      results: [],
      humanReviews: [],
      summary: '',
      recommendations: [],
      createdAt: new Date()
    };

    try {
      logger.info(`Starting evaluation for project ${projectId}`);

      // Run automated tests
      const automatedResults = await this.runAutomatedTests(projectPath);
      evaluation.results = automatedResults;

      // Calculate automated score
      evaluation.automatedScore = this.calculateScore(automatedResults);

      // Generate summary and recommendations
      evaluation.summary = this.generateSummary(automatedResults);
      evaluation.recommendations = this.generateRecommendations(automatedResults);

      evaluation.status = 'completed';
      evaluation.completedAt = new Date();
      evaluation.overallScore = evaluation.automatedScore;

      logger.info(`Evaluation completed for project ${projectId}. Score: ${evaluation.overallScore}`);

    } catch (error) {
      logger.error(`Evaluation failed for project ${projectId}:`, error);
      evaluation.status = 'failed';
      evaluation.summary = `Evaluation failed: ${error instanceof Error ? error.message : 'Unknown error'}`;
    }

    return evaluation;
  }

  private async runAutomatedTests(projectPath: string): Promise<EvaluationResult[]> {
    const results: EvaluationResult[] = [];

    // Check if project structure exists
    const projectStructure = await this.analyzeProjectStructure(projectPath);
    
    // Run tests for each component
    for (const [component, testCases] of this.testCases) {
      if (projectStructure.components.includes(component)) {
        for (const testCase of testCases) {
          try {
            const result = await this.runTestCase(projectPath, testCase);
            results.push(result);
          } catch (error) {
            logger.error(`Test case ${testCase.id} failed:`, error);
            results.push({
              id: uuidv4(),
              projectId: '',
              evaluationId: '',
              criteriaId: this.getCriteriaIdForTestCase(testCase),
              score: 0,
              maxScore: 100,
              details: `Test failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
              evidence: [],
              timestamp: new Date()
            });
          }
        }
      }
    }

    // Run additional analysis
    const analysisResults = await this.runCodeAnalysis(projectPath);
    results.push(...analysisResults);

    return results;
  }

  private async analyzeProjectStructure(projectPath: string): Promise<{ components: string[] }> {
    const components: string[] = [];

    try {
      // Check for frontend
      if (await this.pathExists(path.join(projectPath, 'package.json'))) {
        const packageJson = JSON.parse(await fs.readFile(path.join(projectPath, 'package.json'), 'utf-8'));
        if (packageJson.dependencies?.react || packageJson.dependencies?.['next']) {
          components.push('frontend');
        }
      }

      // Check for backend
      if (await this.pathExists(path.join(projectPath, 'server', 'package.json')) ||
          await this.pathExists(path.join(projectPath, 'backend', 'package.json'))) {
        components.push('backend');
      }

      // Check for database
      if (await this.pathExists(path.join(projectPath, 'database')) ||
          await this.pathExists(path.join(projectPath, 'migrations'))) {
        components.push('database');
      }

    } catch (error) {
      logger.error('Error analyzing project structure:', error);
    }

    return { components };
  }

  private async runTestCase(projectPath: string, testCase: TestCase): Promise<EvaluationResult> {
    const startTime = Date.now();
    let score = 0;
    let details = '';
    const evidence: string[] = [];

    try {
      // Change to project directory
      const testPath = this.getTestPath(projectPath, testCase);
      
      // Run the test command
      const { stdout, stderr } = await execAsync(testCase.command, {
        cwd: testPath,
        timeout: testCase.timeout
      });

      const executionTime = Date.now() - startTime;
      
      // Analyze results
      if (stderr && stderr.length > 0) {
        details = `Test completed with warnings: ${stderr}`;
        score = 70; // Partial credit for warnings
      } else {
        details = `Test completed successfully in ${executionTime}ms`;
        score = 100;
      }

      evidence.push(`Command: ${testCase.command}`);
      evidence.push(`Output: ${stdout}`);
      if (stderr) evidence.push(`Warnings: ${stderr}`);

    } catch (error) {
      details = `Test failed: ${error instanceof Error ? error.message : 'Unknown error'}`;
      score = 0;
      evidence.push(`Error: ${details}`);
    }

    return {
      id: uuidv4(),
      projectId: '',
      evaluationId: '',
      criteriaId: this.getCriteriaIdForTestCase(testCase),
      score,
      maxScore: 100,
      details,
      evidence,
      timestamp: new Date()
    };
  }

  private async runCodeAnalysis(projectPath: string): Promise<EvaluationResult[]> {
    const results: EvaluationResult[] = [];

    // Code quality analysis
    const qualityResult = await this.analyzeCodeQuality(projectPath);
    results.push(qualityResult);

    // Security analysis
    const securityResult = await this.analyzeSecurity(projectPath);
    results.push(securityResult);

    // Performance analysis
    const performanceResult = await this.analyzePerformance(projectPath);
    results.push(performanceResult);

    return results;
  }

  private async analyzeCodeQuality(projectPath: string): Promise<EvaluationResult> {
    let score = 0;
    let details = '';
    const evidence: string[] = [];

    try {
      // Check for TypeScript usage
      const hasTypeScript = await this.pathExists(path.join(projectPath, 'tsconfig.json'));
      if (hasTypeScript) {
        score += 20;
        evidence.push('TypeScript configuration found');
      }

      // Check for ESLint configuration
      const hasESLint = await this.pathExists(path.join(projectPath, '.eslintrc.js')) ||
                       await this.pathExists(path.join(projectPath, '.eslintrc.json'));
      if (hasESLint) {
        score += 20;
        evidence.push('ESLint configuration found');
      }

      // Check for Prettier configuration
      const hasPrettier = await this.pathExists(path.join(projectPath, '.prettierrc')) ||
                         await this.pathExists(path.join(projectPath, 'prettier.config.js'));
      if (hasPrettier) {
        score += 15;
        evidence.push('Prettier configuration found');
      }

      // Check for test files
      const testFiles = await this.findTestFiles(projectPath);
      if (testFiles.length > 0) {
        score += 25;
        evidence.push(`Found ${testFiles.length} test files`);
      }

      // Check for documentation
      const hasReadme = await this.pathExists(path.join(projectPath, 'README.md'));
      if (hasReadme) {
        score += 20;
        evidence.push('README.md found');
      }

      details = `Code quality analysis completed. Score: ${score}/100`;

    } catch (error) {
      details = `Code quality analysis failed: ${error instanceof Error ? error.message : 'Unknown error'}`;
    }

    return {
      id: uuidv4(),
      projectId: '',
      evaluationId: '',
      criteriaId: 'code_quality',
      score,
      maxScore: 100,
      details,
      evidence,
      timestamp: new Date()
    };
  }

  private async analyzeSecurity(projectPath: string): Promise<EvaluationResult> {
    let score = 0;
    let details = '';
    const evidence: string[] = [];

    try {
      // Check for security-related dependencies
      const packageJsonPath = path.join(projectPath, 'package.json');
      if (await this.pathExists(packageJsonPath)) {
        const packageJson = JSON.parse(await fs.readFile(packageJsonPath, 'utf-8'));
        const dependencies = { ...packageJson.dependencies, ...packageJson.devDependencies };

        // Check for security libraries
        const securityLibs = ['helmet', 'cors', 'express-rate-limit', 'bcrypt', 'jsonwebtoken'];
        const foundSecurityLibs = securityLibs.filter(lib => dependencies[lib]);
        
        if (foundSecurityLibs.length > 0) {
          score += foundSecurityLibs.length * 15;
          evidence.push(`Security libraries found: ${foundSecurityLibs.join(', ')}`);
        }

        // Check for environment variable usage
        const envFiles = await this.findEnvFiles(projectPath);
        if (envFiles.length > 0) {
          score += 20;
          evidence.push(`Environment files found: ${envFiles.join(', ')}`);
        }

        // Check for .gitignore
        const hasGitignore = await this.pathExists(path.join(projectPath, '.gitignore'));
        if (hasGitignore) {
          score += 10;
          evidence.push('.gitignore found');
        }
      }

      details = `Security analysis completed. Score: ${score}/100`;

    } catch (error) {
      details = `Security analysis failed: ${error instanceof Error ? error.message : 'Unknown error'}`;
    }

    return {
      id: uuidv4(),
      projectId: '',
      evaluationId: '',
      criteriaId: 'security_compliance',
      score,
      maxScore: 100,
      details,
      evidence,
      timestamp: new Date()
    };
  }

  private async analyzePerformance(projectPath: string): Promise<EvaluationResult> {
    let score = 0;
    let details = '';
    const evidence: string[] = [];

    try {
      // Check for performance optimizations
      const packageJsonPath = path.join(projectPath, 'package.json');
      if (await this.pathExists(packageJsonPath)) {
        const packageJson = JSON.parse(await fs.readFile(packageJsonPath, 'utf-8'));
        const dependencies = { ...packageJson.dependencies, ...packageJson.devDependencies };

        // Check for performance libraries
        const performanceLibs = ['compression', 'redis', 'memcached', 'cluster'];
        const foundPerformanceLibs = performanceLibs.filter(lib => dependencies[lib]);
        
        if (foundPerformanceLibs.length > 0) {
          score += foundPerformanceLibs.length * 20;
          evidence.push(`Performance libraries found: ${foundPerformanceLibs.join(', ')}`);
        }

        // Check for build optimizations
        const scripts = packageJson.scripts || {};
        if (scripts.build) {
          score += 20;
          evidence.push('Build script found');
        }

        if (scripts.start) {
          score += 10;
          evidence.push('Start script found');
        }
      }

      details = `Performance analysis completed. Score: ${score}/100`;

    } catch (error) {
      details = `Performance analysis failed: ${error instanceof Error ? error.message : 'Unknown error'}`;
    }

    return {
      id: uuidv4(),
      projectId: '',
      evaluationId: '',
      criteriaId: 'performance_optimization',
      score,
      maxScore: 100,
      details,
      evidence,
      timestamp: new Date()
    };
  }

  private calculateScore(results: EvaluationResult[]): number {
    if (results.length === 0) return 0;

    const criteriaScores = new Map<string, number[]>();
    
    // Group results by criteria
    results.forEach(result => {
      if (!criteriaScores.has(result.criteriaId)) {
        criteriaScores.set(result.criteriaId, []);
      }
      criteriaScores.get(result.criteriaId)!.push(result.score);
    });

    // Calculate weighted average
    let totalWeightedScore = 0;
    let totalWeight = 0;

    criteriaScores.forEach((scores, criteriaId) => {
      const criteria = this.criteria.get(criteriaId);
      if (criteria) {
        const avgScore = scores.reduce((sum, score) => sum + score, 0) / scores.length;
        totalWeightedScore += avgScore * criteria.weight;
        totalWeight += criteria.weight;
      }
    });

    return totalWeight > 0 ? totalWeightedScore / totalWeight : 0;
  }

  private generateSummary(results: EvaluationResult[]): string {
    const totalTests = results.length;
    const passedTests = results.filter(r => r.score >= 70).length;
    const failedTests = results.filter(r => r.score < 70).length;

    return `Evaluation completed: ${passedTests}/${totalTests} tests passed. ` +
           `Overall score: ${this.calculateScore(results).toFixed(1)}/100. ` +
           `${failedTests > 0 ? `${failedTests} tests need attention.` : 'All tests passed successfully.'}`;
  }

  private generateRecommendations(results: EvaluationResult[]): string[] {
    const recommendations: string[] = [];

    // Analyze failed tests
    const failedResults = results.filter(r => r.score < 70);
    
    if (failedResults.length > 0) {
      recommendations.push('Address failed tests to improve code quality');
    }

    // Check for missing security measures
    const securityResults = results.filter(r => r.criteriaId === 'security_compliance');
    if (securityResults.length > 0 && securityResults[0].score < 80) {
      recommendations.push('Implement additional security measures');
    }

    // Check for performance issues
    const performanceResults = results.filter(r => r.criteriaId === 'performance_optimization');
    if (performanceResults.length > 0 && performanceResults[0].score < 80) {
      recommendations.push('Optimize code for better performance');
    }

    return recommendations;
  }

  private getCriteriaIdForTestCase(testCase: TestCase): string {
    switch (testCase.type) {
      case 'unit':
      case 'integration':
      case 'e2e':
        return 'functionality_completeness';
      case 'security':
        return 'security_compliance';
      case 'performance':
        return 'performance_optimization';
      default:
        return 'best_practices';
    }
  }

  private getTestPath(projectPath: string, testCase: TestCase): string {
    // Determine the correct path based on test case type
    if (testCase.command.includes('npm')) {
      return projectPath;
    }
    return projectPath;
  }

  private async pathExists(filePath: string): Promise<boolean> {
    try {
      await fs.access(filePath);
      return true;
    } catch {
      return false;
    }
  }

  private async findTestFiles(projectPath: string): Promise<string[]> {
    const testFiles: string[] = [];
    
    try {
      const files = await fs.readdir(projectPath, { recursive: true });
      for (const file of files) {
        if (typeof file === 'string' && (file.includes('.test.') || file.includes('.spec.'))) {
          testFiles.push(file);
        }
      }
    } catch (error) {
      logger.error('Error finding test files:', error);
    }

    return testFiles;
  }

  private async findEnvFiles(projectPath: string): Promise<string[]> {
    const envFiles: string[] = [];
    
    try {
      const files = await fs.readdir(projectPath);
      for (const file of files) {
        if (file.startsWith('.env')) {
          envFiles.push(file);
        }
      }
    } catch (error) {
      logger.error('Error finding env files:', error);
    }

    return envFiles;
  }

  async requestHumanReview(projectId: string, reviewerId: string, reviewType: HumanReview['reviewType']): Promise<HumanReview> {
    const review: HumanReview = {
      id: uuidv4(),
      projectId,
      reviewerId,
      reviewType,
      rating: 0,
      comments: '',
      suggestions: [],
      approved: false,
      timestamp: new Date()
    };

    // In a real implementation, this would send a notification to the reviewer
    logger.info(`Human review requested for project ${projectId} by reviewer ${reviewerId}`);

    return review;
  }

  async submitHumanReview(review: HumanReview): Promise<void> {
    // In a real implementation, this would save the review to the database
    logger.info(`Human review submitted for project ${review.projectId}: ${review.rating}/5`);
  }
}
