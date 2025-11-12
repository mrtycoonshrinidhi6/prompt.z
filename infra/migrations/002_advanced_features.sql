-- Advanced Features Migration
-- Adds tables for multi-agent orchestration, sandbox execution, and feedback loop

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- User edits table for feedback collection
CREATE TABLE IF NOT EXISTS user_edits (
    edit_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id VARCHAR(255) NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    original_content TEXT NOT NULL,
    edited_content TEXT NOT NULL,
    edit_type VARCHAR(50) NOT NULL CHECK (edit_type IN ('addition', 'modification', 'deletion', 'replacement')),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    context JSONB DEFAULT '{}',
    quality_score DECIMAL(3,2) CHECK (quality_score >= 0 AND quality_score <= 1),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Model feedback table for storing feedback patterns
CREATE TABLE IF NOT EXISTS model_feedback (
    feedback_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    patterns JSONB NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    processed BOOLEAN DEFAULT FALSE,
    processed_at TIMESTAMP WITH TIME ZONE
);

-- Feedback datasets table for training data
CREATE TABLE IF NOT EXISTS feedback_datasets (
    dataset_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    quality_threshold DECIMAL(3,2) NOT NULL,
    total_edits INTEGER NOT NULL,
    high_quality_edits INTEGER NOT NULL,
    status VARCHAR(50) DEFAULT 'ready' CHECK (status IN ('ready', 'processing', 'completed', 'failed')),
    training_data_path VARCHAR(500),
    model_version VARCHAR(100)
);

-- Model improvements table for tracking model evolution
CREATE TABLE IF NOT EXISTS model_improvements (
    improvement_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    model_version VARCHAR(100) NOT NULL,
    baseline_metrics JSONB NOT NULL,
    improved_metrics JSONB NOT NULL,
    improvement_percentage JSONB NOT NULL,
    feedback_samples_used INTEGER NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Agent collaboration table for multi-agent orchestration
CREATE TABLE IF NOT EXISTS agent_collaborations (
    collaboration_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id VARCHAR(255) NOT NULL,
    from_agent VARCHAR(100) NOT NULL,
    to_agent VARCHAR(100) NOT NULL,
    message TEXT NOT NULL,
    data JSONB DEFAULT '{}',
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Sandbox environments table
CREATE TABLE IF NOT EXISTS sandbox_environments (
    sandbox_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    project_id VARCHAR(255),
    sandbox_type VARCHAR(50) NOT NULL CHECK (sandbox_type IN ('docker', 'webcontainer')),
    project_type VARCHAR(50) NOT NULL,
    status VARCHAR(50) DEFAULT 'created' CHECK (status IN ('created', 'ready', 'running', 'stopped', 'error', 'cleaned_up')),
    config JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    last_activity TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    expires_at TIMESTAMP WITH TIME ZONE DEFAULT (NOW() + INTERVAL '24 hours')
);

-- Sandbox execution logs table
CREATE TABLE IF NOT EXISTS sandbox_executions (
    execution_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    sandbox_id UUID NOT NULL REFERENCES sandbox_environments(sandbox_id) ON DELETE CASCADE,
    command TEXT NOT NULL,
    success BOOLEAN NOT NULL,
    output TEXT,
    error TEXT,
    exit_code INTEGER,
    execution_time DECIMAL(10,3),
    memory_used BIGINT,
    logs JSONB DEFAULT '[]',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Multi-agent project generations table
CREATE TABLE IF NOT EXISTS multi_agent_projects (
    project_id VARCHAR(255) PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    description TEXT NOT NULL,
    requirements JSONB DEFAULT '[]',
    tech_stack JSONB DEFAULT '{}',
    user_preferences JSONB DEFAULT '{}',
    generated_files JSONB DEFAULT '{}',
    agent_outputs JSONB DEFAULT '{}',
    collaboration_log JSONB DEFAULT '[]',
    status VARCHAR(50) DEFAULT 'generating' CHECK (status IN ('generating', 'completed', 'failed')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    completed_at TIMESTAMP WITH TIME ZONE
);

-- Agent task assignments table
CREATE TABLE IF NOT EXISTS agent_tasks (
    task_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id VARCHAR(255) NOT NULL REFERENCES multi_agent_projects(project_id) ON DELETE CASCADE,
    agent_type VARCHAR(100) NOT NULL,
    task_description TEXT NOT NULL,
    expected_output TEXT,
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'failed')),
    output TEXT,
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_user_edits_project_id ON user_edits(project_id);
CREATE INDEX IF NOT EXISTS idx_user_edits_user_id ON user_edits(user_id);
CREATE INDEX IF NOT EXISTS idx_user_edits_timestamp ON user_edits(timestamp);
CREATE INDEX IF NOT EXISTS idx_user_edits_quality_score ON user_edits(quality_score);

CREATE INDEX IF NOT EXISTS idx_model_feedback_processed ON model_feedback(processed);
CREATE INDEX IF NOT EXISTS idx_model_feedback_created_at ON model_feedback(created_at);

CREATE INDEX IF NOT EXISTS idx_feedback_datasets_status ON feedback_datasets(status);
CREATE INDEX IF NOT EXISTS idx_feedback_datasets_created_at ON feedback_datasets(created_at);

CREATE INDEX IF NOT EXISTS idx_model_improvements_model_version ON model_improvements(model_version);
CREATE INDEX IF NOT EXISTS idx_model_improvements_created_at ON model_improvements(created_at);

CREATE INDEX IF NOT EXISTS idx_agent_collaborations_project_id ON agent_collaborations(project_id);
CREATE INDEX IF NOT EXISTS idx_agent_collaborations_timestamp ON agent_collaborations(timestamp);

CREATE INDEX IF NOT EXISTS idx_sandbox_environments_user_id ON sandbox_environments(user_id);
CREATE INDEX IF NOT EXISTS idx_sandbox_environments_status ON sandbox_environments(status);
CREATE INDEX IF NOT EXISTS idx_sandbox_environments_expires_at ON sandbox_environments(expires_at);

CREATE INDEX IF NOT EXISTS idx_sandbox_executions_sandbox_id ON sandbox_executions(sandbox_id);
CREATE INDEX IF NOT EXISTS idx_sandbox_executions_created_at ON sandbox_executions(created_at);

CREATE INDEX IF NOT EXISTS idx_multi_agent_projects_user_id ON multi_agent_projects(user_id);
CREATE INDEX IF NOT EXISTS idx_multi_agent_projects_status ON multi_agent_projects(status);
CREATE INDEX IF NOT EXISTS idx_multi_agent_projects_created_at ON multi_agent_projects(created_at);

CREATE INDEX IF NOT EXISTS idx_agent_tasks_project_id ON agent_tasks(project_id);
CREATE INDEX IF NOT EXISTS idx_agent_tasks_agent_type ON agent_tasks(agent_type);
CREATE INDEX IF NOT EXISTS idx_agent_tasks_status ON agent_tasks(status);

-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Add updated_at triggers
CREATE TRIGGER update_user_edits_updated_at 
    BEFORE UPDATE ON user_edits 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Create function to cleanup expired sandboxes
CREATE OR REPLACE FUNCTION cleanup_expired_sandboxes()
RETURNS INTEGER AS $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM sandbox_environments 
    WHERE expires_at < NOW() AND status != 'cleaned_up';
    
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- Create function to get feedback statistics
CREATE OR REPLACE FUNCTION get_feedback_stats()
RETURNS TABLE (
    total_edits BIGINT,
    high_quality_edits BIGINT,
    recent_edits BIGINT,
    quality_rate DECIMAL
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        COUNT(*) as total_edits,
        COUNT(*) FILTER (WHERE quality_score >= 0.7) as high_quality_edits,
        COUNT(*) FILTER (WHERE timestamp >= NOW() - INTERVAL '24 hours') as recent_edits,
        CASE 
            WHEN COUNT(*) > 0 THEN 
                COUNT(*) FILTER (WHERE quality_score >= 0.7)::DECIMAL / COUNT(*)::DECIMAL
            ELSE 0::DECIMAL
        END as quality_rate
    FROM user_edits;
END;
$$ LANGUAGE plpgsql;

-- Create function to get agent collaboration summary
CREATE OR REPLACE FUNCTION get_agent_collaboration_summary(p_project_id VARCHAR)
RETURNS TABLE (
    agent_type VARCHAR,
    collaboration_count BIGINT,
    last_collaboration TIMESTAMP WITH TIME ZONE
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        from_agent as agent_type,
        COUNT(*) as collaboration_count,
        MAX(timestamp) as last_collaboration
    FROM agent_collaborations
    WHERE project_id = p_project_id
    GROUP BY from_agent
    ORDER BY collaboration_count DESC;
END;
$$ LANGUAGE plpgsql;

-- Insert sample data for testing
INSERT INTO model_feedback (patterns, processed) VALUES 
('{"common_modifications": {"import React": 5, "const Component": 3}, "frequent_additions": {"useState": 8, "useEffect": 6}}', false),
('{"deletion_patterns": {"console.log": 4, "TODO": 2}, "quality_issues": {"missing_error_handling": 3}}', false);

INSERT INTO feedback_datasets (quality_threshold, total_edits, high_quality_edits, status) VALUES 
(0.7, 150, 120, 'ready'),
(0.8, 200, 180, 'completed');

INSERT INTO model_improvements (model_version, baseline_metrics, improved_metrics, improvement_percentage, feedback_samples_used) VALUES 
('feedback_20241201_143022', 
 '{"code_quality": 0.75, "user_satisfaction": 0.70, "generation_accuracy": 0.80}',
 '{"code_quality": 0.82, "user_satisfaction": 0.78, "generation_accuracy": 0.85}',
 '{"code_quality": 9.3, "user_satisfaction": 11.4, "generation_accuracy": 6.25}',
 120);

-- Add comments for documentation
COMMENT ON TABLE user_edits IS 'Stores user edits to generated code for feedback loop analysis';
COMMENT ON TABLE model_feedback IS 'Stores analyzed feedback patterns from user edits';
COMMENT ON TABLE feedback_datasets IS 'Stores prepared datasets for model fine-tuning';
COMMENT ON TABLE model_improvements IS 'Tracks model improvement metrics over time';
COMMENT ON TABLE agent_collaborations IS 'Logs collaboration between AI agents during project generation';
COMMENT ON TABLE sandbox_environments IS 'Manages sandbox environments for code execution';
COMMENT ON TABLE sandbox_executions IS 'Logs code executions within sandbox environments';
COMMENT ON TABLE multi_agent_projects IS 'Stores multi-agent generated projects and their metadata';
COMMENT ON TABLE agent_tasks IS 'Tracks individual agent tasks within multi-agent projects';

COMMENT ON FUNCTION cleanup_expired_sandboxes() IS 'Cleans up expired sandbox environments';
COMMENT ON FUNCTION get_feedback_stats() IS 'Returns comprehensive feedback statistics';
COMMENT ON FUNCTION get_agent_collaboration_summary(VARCHAR) IS 'Returns collaboration summary for a specific project';
