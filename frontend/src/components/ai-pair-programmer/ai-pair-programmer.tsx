'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { 
  Bot, 
  Lightbulb, 
  TestTube, 
  RefreshCw, 
  Zap,
  Code,
  Eye,
  EyeOff,
  Settings,
  Play,
  CheckCircle,
  AlertCircle,
  Clock
} from 'lucide-react';
import { toast } from 'react-hot-toast';

interface AISuggestion {
  id: string;
  type: 'autocomplete' | 'refactor' | 'test' | 'optimization' | 'bug_fix';
  title: string;
  description: string;
  code: string;
  confidence: number;
  lineNumber?: number;
  columnNumber?: number;
  severity: 'low' | 'medium' | 'high';
  category: string;
}

interface AIPairProgrammerProps {
  code: string;
  language: string;
  filePath: string;
  onCodeChange: (newCode: string) => void;
  onSuggestionAccept: (suggestion: AISuggestion) => void;
}

export function AIPairProgrammer({ 
  code, 
  language, 
  filePath, 
  onCodeChange, 
  onSuggestionAccept 
}: AIPairProgrammerProps) {
  const [suggestions, setSuggestions] = useState<AISuggestion[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isEnabled, setIsEnabled] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [settings, setSettings] = useState({
    autoComplete: true,
    refactoring: true,
    testGeneration: true,
    optimization: true,
    bugDetection: true,
    confidenceThreshold: 0.7,
    maxSuggestions: 5
  });
  
  const analysisTimeoutRef = useRef<NodeJS.Timeout>();
  const lastCodeRef = useRef(code);

  // Debounced code analysis
  useEffect(() => {
    if (!isEnabled || code === lastCodeRef.current) return;

    if (analysisTimeoutRef.current) {
      clearTimeout(analysisTimeoutRef.current);
    }

    analysisTimeoutRef.current = setTimeout(() => {
      analyzeCode(code, language, filePath);
      lastCodeRef.current = code;
    }, 1000);

    return () => {
      if (analysisTimeoutRef.current) {
        clearTimeout(analysisTimeoutRef.current);
      }
    };
  }, [code, language, filePath, isEnabled]);

  const analyzeCode = async (currentCode: string, lang: string, path: string) => {
    if (!currentCode.trim()) return;

    setIsAnalyzing(true);
    
    try {
      const response = await fetch('/api/ai-pair-programmer/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          code: currentCode,
          language: lang,
          filePath: path,
          settings
        })
      });

      if (response.ok) {
        const data = await response.json();
        setSuggestions(data.suggestions || []);
      }
    } catch (error) {
      console.error('Failed to analyze code:', error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const generateAutocomplete = async (cursorPosition: { line: number; column: number }) => {
    try {
      const response = await fetch('/api/ai-pair-programmer/autocomplete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          code,
          language,
          filePath,
          cursorPosition,
          context: getCodeContext(cursorPosition)
        })
      });

      if (response.ok) {
        const data = await response.json();
        return data.suggestions;
      }
    } catch (error) {
      console.error('Failed to generate autocomplete:', error);
    }
    return [];
  };

  const generateTests = async () => {
    try {
      const response = await fetch('/api/ai-pair-programmer/generate-tests', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          code,
          language,
          filePath,
          testFramework: getTestFramework(language)
        })
      });

      if (response.ok) {
        const data = await response.json();
        const testSuggestion: AISuggestion = {
          id: `test-${Date.now()}`,
          type: 'test',
          title: 'Generated Test Suite',
          description: 'AI-generated comprehensive test suite',
          code: data.testCode,
          confidence: 0.9,
          severity: 'medium',
          category: 'testing'
        };
        
        setSuggestions(prev => [testSuggestion, ...prev]);
        toast.success('Test suite generated!');
      }
    } catch (error) {
      console.error('Failed to generate tests:', error);
      toast.error('Failed to generate tests');
    }
  };

  const refactorCode = async () => {
    try {
      const response = await fetch('/api/ai-pair-programmer/refactor', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          code,
          language,
          filePath,
          refactorType: 'general'
        })
      });

      if (response.ok) {
        const data = await response.json();
        const refactorSuggestion: AISuggestion = {
          id: `refactor-${Date.now()}`,
          type: 'refactor',
          title: 'Code Refactoring',
          description: 'Improved code structure and readability',
          code: data.refactoredCode,
          confidence: 0.8,
          severity: 'medium',
          category: 'refactoring'
        };
        
        setSuggestions(prev => [refactorSuggestion, ...prev]);
        toast.success('Refactoring suggestions generated!');
      }
    } catch (error) {
      console.error('Failed to refactor code:', error);
      toast.error('Failed to refactor code');
    }
  };

  const getCodeContext = (cursorPosition: { line: number; column: number }) => {
    const lines = code.split('\n');
    const contextLines = 3;
    const start = Math.max(0, cursorPosition.line - contextLines);
    const end = Math.min(lines.length, cursorPosition.line + contextLines);
    return lines.slice(start, end).join('\n');
  };

  const getTestFramework = (lang: string) => {
    switch (lang) {
      case 'javascript':
      case 'typescript':
        return 'jest';
      case 'python':
        return 'pytest';
      case 'java':
        return 'junit';
      case 'csharp':
        return 'nunit';
      default:
        return 'jest';
    }
  };

  const getSuggestionIcon = (type: string) => {
    switch (type) {
      case 'autocomplete':
        return <Code className="h-4 w-4" />;
      case 'refactor':
        return <RefreshCw className="h-4 w-4" />;
      case 'test':
        return <TestTube className="h-4 w-4" />;
      case 'optimization':
        return <Zap className="h-4 w-4" />;
      case 'bug_fix':
        return <AlertCircle className="h-4 w-4" />;
      default:
        return <Lightbulb className="h-4 w-4" />;
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'high':
        return 'border-red-200 bg-red-50';
      case 'medium':
        return 'border-yellow-200 bg-yellow-50';
      case 'low':
        return 'border-blue-200 bg-blue-50';
      default:
        return 'border-gray-200 bg-white';
    }
  };

  const acceptSuggestion = (suggestion: AISuggestion) => {
    onSuggestionAccept(suggestion);
    onCodeChange(suggestion.code);
    setSuggestions(prev => prev.filter(s => s.id !== suggestion.id));
    toast.success('Suggestion applied!');
  };

  const dismissSuggestion = (suggestionId: string) => {
    setSuggestions(prev => prev.filter(s => s.id !== suggestionId));
  };

  const filteredSuggestions = suggestions
    .filter(s => s.confidence >= settings.confidenceThreshold)
    .slice(0, settings.maxSuggestions);

  return (
    <div className="h-full flex flex-col border-l border-border">
      {/* Header */}
      <div className="border-b border-border p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center">
              <Bot className="h-4 w-4 text-primary" />
            </div>
            <div>
              <h3 className="font-semibold">AI Pair Programmer</h3>
              <p className="text-sm text-muted-foreground">
                Real-time code assistance and suggestions
              </p>
            </div>
          </div>
          
          <div className="flex items-center space-x-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowSettings(!showSettings)}
            >
              <Settings className="h-4 w-4" />
            </Button>
            
            <Button
              variant={isEnabled ? "default" : "outline"}
              size="sm"
              onClick={() => setIsEnabled(!isEnabled)}
            >
              {isEnabled ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
            </Button>
          </div>
        </div>

        {/* Settings Panel */}
        {showSettings && (
          <div className="mt-4 p-4 bg-muted/50 rounded-lg space-y-4">
            <h4 className="font-medium">AI Assistant Settings</h4>
            
            <div className="grid grid-cols-2 gap-4">
              <label className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  checked={settings.autoComplete}
                  onChange={(e) => setSettings(prev => ({ ...prev, autoComplete: e.target.checked }))}
                />
                <span className="text-sm">Autocomplete</span>
              </label>
              
              <label className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  checked={settings.refactoring}
                  onChange={(e) => setSettings(prev => ({ ...prev, refactoring: e.target.checked }))}
                />
                <span className="text-sm">Refactoring</span>
              </label>
              
              <label className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  checked={settings.testGeneration}
                  onChange={(e) => setSettings(prev => ({ ...prev, testGeneration: e.target.checked }))}
                />
                <span className="text-sm">Test Generation</span>
              </label>
              
              <label className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  checked={settings.optimization}
                  onChange={(e) => setSettings(prev => ({ ...prev, optimization: e.target.checked }))}
                />
                <span className="text-sm">Optimization</span>
              </label>
            </div>
            
            <div>
              <label className="block text-sm font-medium mb-2">
                Confidence Threshold: {Math.round(settings.confidenceThreshold * 100)}%
              </label>
              <input
                type="range"
                min="0.1"
                max="1"
                step="0.1"
                value={settings.confidenceThreshold}
                onChange={(e) => setSettings(prev => ({ ...prev, confidenceThreshold: parseFloat(e.target.value) }))}
                className="w-full"
              />
            </div>
          </div>
        )}

        {/* Quick Actions */}
        <div className="mt-4 flex space-x-2">
          <Button
            variant="outline"
            size="sm"
            onClick={generateTests}
            disabled={isAnalyzing}
          >
            <TestTube className="h-4 w-4 mr-2" />
            Generate Tests
          </Button>
          
          <Button
            variant="outline"
            size="sm"
            onClick={refactorCode}
            disabled={isAnalyzing}
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Refactor
          </Button>
        </div>
      </div>

      {/* Suggestions */}
      <div className="flex-1 overflow-y-auto p-4">
        {isAnalyzing && (
          <div className="flex items-center justify-center py-8">
            <div className="text-center">
              <Clock className="h-8 w-8 animate-spin mx-auto mb-2 text-primary" />
              <p className="text-sm text-muted-foreground">Analyzing code...</p>
            </div>
          </div>
        )}

        {!isAnalyzing && filteredSuggestions.length === 0 && (
          <div className="text-center py-8">
            <Bot className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
            <p className="text-sm text-muted-foreground">
              {isEnabled ? 'No suggestions available' : 'AI assistant is disabled'}
            </p>
          </div>
        )}

        {!isAnalyzing && filteredSuggestions.length > 0 && (
          <div className="space-y-4">
            <h4 className="font-medium text-sm text-muted-foreground">
              Suggestions ({filteredSuggestions.length})
            </h4>
            
            {filteredSuggestions.map((suggestion) => (
              <div
                key={suggestion.id}
                className={`border rounded-lg p-4 ${getSeverityColor(suggestion.severity)}`}
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center space-x-2">
                    {getSuggestionIcon(suggestion.type)}
                    <div>
                      <h5 className="font-medium text-sm">{suggestion.title}</h5>
                      <p className="text-xs text-muted-foreground">
                        {suggestion.description}
                      </p>
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-1">
                    <span className="text-xs text-muted-foreground">
                      {Math.round(suggestion.confidence * 100)}%
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => dismissSuggestion(suggestion.id)}
                    >
                      ×
                    </Button>
                  </div>
                </div>
                
                <div className="mb-3">
                  <pre className="text-xs bg-background p-2 rounded border overflow-x-auto">
                    <code>{suggestion.code}</code>
                  </pre>
                </div>
                
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <span className="text-xs px-2 py-1 bg-primary/10 text-primary rounded">
                      {suggestion.category}
                    </span>
                    <span className={`text-xs px-2 py-1 rounded ${
                      suggestion.severity === 'high' ? 'bg-red-100 text-red-700' :
                      suggestion.severity === 'medium' ? 'bg-yellow-100 text-yellow-700' :
                      'bg-blue-100 text-blue-700'
                    }`}>
                      {suggestion.severity}
                    </span>
                  </div>
                  
                  <Button
                    size="sm"
                    onClick={() => acceptSuggestion(suggestion)}
                  >
                    <CheckCircle className="h-3 w-3 mr-1" />
                    Apply
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
