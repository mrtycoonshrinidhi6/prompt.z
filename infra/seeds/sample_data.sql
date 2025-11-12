-- Sample data for Promptzy development and testing
-- This script creates sample users, workspaces, and projects

-- Insert sample users
INSERT INTO users (id, email, name, avatar_url, credits, subscription_tier) VALUES
    ('550e8400-e29b-41d4-a716-446655440001', 'demo@prompt.z', 'Demo User', 'https://avatars.githubusercontent.com/u/1?v=4', 5000, 'pro'),
    ('550e8400-e29b-41d4-a716-446655440002', 'john@example.com', 'John Doe', 'https://avatars.githubusercontent.com/u/2?v=4', 1000, 'free'),
    ('550e8400-e29b-41d4-a716-446655440003', 'jane@example.com', 'Jane Smith', 'https://avatars.githubusercontent.com/u/3?v=4', 2000, 'starter');

-- Insert sample workspaces
INSERT INTO workspaces (id, name, description, owner_id, is_public, allow_editors_invite, include_unprotected_samples) VALUES
    ('650e8400-e29b-41d4-a716-446655440001', 'Demo Workspace', 'A demo workspace for testing Promptzy features', '550e8400-e29b-41d4-a716-446655440001', true, true, true),
    ('650e8400-e29b-41d4-a716-446655440002', 'John''s Projects', 'Personal workspace for John''s development projects', '550e8400-e29b-41d4-a716-446655440002', false, false, false),
    ('650e8400-e29b-41d4-a716-446655440003', 'Team Collaboration', 'Shared workspace for team projects', '550e8400-e29b-41d4-a716-446655440003', false, true, true);

-- Insert workspace members
INSERT INTO workspace_members (workspace_id, user_id, role) VALUES
    ('650e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440001', 'owner'),
    ('650e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440002', 'editor'),
    ('650e8400-e29b-41d4-a716-446655440002', '550e8400-e29b-41d4-a716-446655440002', 'owner'),
    ('650e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440003', 'owner'),
    ('650e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440001', 'admin');

-- Insert sample projects
INSERT INTO projects (id, name, description, workspace_id, owner_id, is_public, project_type, status, generated_files, metadata) VALUES
    ('750e8400-e29b-41d4-a716-446655440001', 'E-commerce Platform', 'A full-stack e-commerce platform with React frontend and Node.js backend', '650e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440001', true, 'mern', 'active', 
     '{"package.json": "{\"name\": \"ecommerce-platform\", \"version\": \"1.0.0\"}", "server.js": "const express = require(\"express\");", "App.js": "import React from \"react\";"}',
     '{"features": ["user-auth", "product-catalog", "shopping-cart", "payment"], "tech_stack": ["react", "node", "mongodb", "express"]}'),
    
    ('750e8400-e29b-41d4-a716-446655440002', 'Blog CMS', 'A content management system for blogs with admin dashboard', '650e8400-e29b-41d4-a716-446655440002', '550e8400-e29b-41d4-a716-446655440002', false, 'mern', 'draft',
     '{"package.json": "{\"name\": \"blog-cms\", \"version\": \"1.0.0\"}", "server.js": "const express = require(\"express\");", "App.js": "import React from \"react\";"}',
     '{"features": ["post-management", "user-roles", "rich-editor"], "tech_stack": ["react", "node", "mongodb"]}'),
    
    ('750e8400-e29b-41d4-a716-446655440003', 'Task Management App', 'A collaborative task management application with real-time updates', '650e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440003', true, 'mern', 'completed',
     '{"package.json": "{\"name\": \"task-manager\", \"version\": \"1.0.0\"}", "server.js": "const express = require(\"express\");", "App.js": "import React from \"react\";"}',
     '{"features": ["task-crud", "real-time", "team-collaboration"], "tech_stack": ["react", "node", "mongodb", "socket.io"]}');

-- Insert sample documents for RAG system
INSERT INTO documents (id, content, metadata, user_id, workspace_id, project_id, source) VALUES
    ('850e8400-e29b-41d4-a716-446655440001', 
     'React is a JavaScript library for building user interfaces. It allows you to create reusable UI components and manage state efficiently. Key concepts include components, props, state, and lifecycle methods.',
     '{"title": "React Fundamentals", "category": "frontend", "tags": ["react", "javascript", "ui"]}',
     '550e8400-e29b-41d4-a716-446655440001', '650e8400-e29b-41d4-a716-446655440001', '750e8400-e29b-41d4-a716-446655440001', 'manual'),
    
    ('850e8400-e29b-41d4-a716-446655440002',
     'Node.js is a JavaScript runtime built on Chrome''s V8 JavaScript engine. It allows you to run JavaScript on the server side and build scalable network applications. Express.js is a popular web framework for Node.js.',
     '{"title": "Node.js and Express", "category": "backend", "tags": ["nodejs", "express", "javascript", "server"]}',
     '550e8400-e29b-41d4-a716-446655440001', '650e8400-e29b-41d4-a716-446655440001', '750e8400-e29b-41d4-a716-446655440001', 'manual'),
    
    ('850e8400-e29b-41d4-a716-446655440003',
     'MongoDB is a NoSQL document database that stores data in flexible, JSON-like documents. It''s ideal for applications with rapidly changing data requirements and provides excellent scalability.',
     '{"title": "MongoDB Database", "category": "database", "tags": ["mongodb", "nosql", "database"]}',
     '550e8400-e29b-41d4-a716-446655440002', '650e8400-e29b-41d4-a716-446655440002', '750e8400-e29b-41d4-a716-446655440002', 'manual'),
    
    ('850e8400-e29b-41d4-a716-446655440004',
     'Authentication is the process of verifying user identity. Common methods include JWT tokens, session-based auth, and OAuth. Security best practices include password hashing, rate limiting, and HTTPS.',
     '{"title": "Authentication & Security", "category": "security", "tags": ["auth", "jwt", "security", "oauth"]}',
     '550e8400-e29b-41d4-a716-446655440003', '650e8400-e29b-41d4-a716-446655440003', '750e8400-e29b-41d4-a716-446655440003', 'manual'),
    
    ('850e8400-e29b-41d4-a716-446655440005',
     'RESTful APIs follow REST principles for designing web services. They use HTTP methods (GET, POST, PUT, DELETE) and return JSON data. Good API design includes proper status codes, error handling, and documentation.',
     '{"title": "REST API Design", "category": "api", "tags": ["rest", "api", "http", "json"]}',
     '550e8400-e29b-41d4-a716-446655440001', '650e8400-e29b-41d4-a716-446655440001', null, 'manual');

-- Insert sample conversations
INSERT INTO conversations (id, user_id, workspace_id, project_id, title) VALUES
    ('950e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440001', '650e8400-e29b-41d4-a716-446655440001', '750e8400-e29b-41d4-a716-446655440001', 'E-commerce Platform Development'),
    ('950e8400-e29b-41d4-a716-446655440002', '550e8400-e29b-41d4-a716-446655440002', '650e8400-e29b-41d4-a716-446655440002', '750e8400-e29b-41d4-a716-446655440002', 'Blog CMS Setup'),
    ('950e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440003', '650e8400-e29b-41d4-a716-446655440003', '750e8400-e29b-41d4-a716-446655440003', 'Task Management Features');

-- Insert sample messages
INSERT INTO messages (conversation_id, role, content, tokens_used) VALUES
    ('950e8400-e29b-41d4-a716-446655440001', 'user', 'Create a React component for a product card that displays product information including name, price, and image.', 25),
    ('950e8400-e29b-41d4-a716-446655440001', 'assistant', 'Here''s a React component for a product card:\n\n```jsx\nimport React from ''react'';\n\nconst ProductCard = ({ product }) => {\n  return (\n    <div className="product-card">\n      <img src={product.image} alt={product.name} />\n      <h3>{product.name}</h3>\n      <p className="price">${product.price}</p>\n    </div>\n  );\n};\n\nexport default ProductCard;\n```', 150),
    ('950e8400-e29b-41d4-a716-446655440002', 'user', 'How do I set up authentication in a Node.js Express app?', 20),
    ('950e8400-e29b-41d4-a716-446655440002', 'assistant', 'Here''s how to set up authentication in Express.js:\n\n1. Install required packages:\n```bash\nnpm install jsonwebtoken bcryptjs express-session\n```\n\n2. Create auth middleware:\n```javascript\nconst jwt = require(''jsonwebtoken'');\n\nconst authenticateToken = (req, res, next) => {\n  const token = req.headers[''authorization''];\n  if (!token) return res.sendStatus(401);\n  \n  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {\n    if (err) return res.sendStatus(403);\n    req.user = user;\n    next();\n  });\n};\n```', 200),
    ('950e8400-e29b-41d4-a716-446655440003', 'user', 'Generate a MongoDB schema for a task management system with users, projects, and tasks.', 30),
    ('950e8400-e29b-41d4-a716-446655440003', 'assistant', 'Here''s a MongoDB schema for a task management system:\n\n```javascript\n// User Schema\nconst userSchema = {\n  _id: ObjectId,\n  name: String,\n  email: String,\n  password: String,\n  role: String, // admin, manager, member\n  createdAt: Date\n};\n\n// Project Schema\nconst projectSchema = {\n  _id: ObjectId,\n  name: String,\n  description: String,\n  owner: ObjectId, // User ID\n  members: [ObjectId], // Array of User IDs\n  status: String, // active, completed, archived\n  createdAt: Date\n};\n\n// Task Schema\nconst taskSchema = {\n  _id: ObjectId,\n  title: String,\n  description: String,\n  project: ObjectId, // Project ID\n  assignee: ObjectId, // User ID\n  status: String, // todo, in-progress, completed\n  priority: String, // low, medium, high\n  dueDate: Date,\n  createdAt: Date\n};\n```', 180);

-- Insert sample agent logs
INSERT INTO agent_logs (id, user_id, workspace_id, task, plan, results, response, status, execution_time_ms, tools_used) VALUES
    ('a50e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440001', '650e8400-e29b-41d4-a716-446655440001', 'Create a complete MERN stack e-commerce application',
     '{"steps": [{"tool": "document_search", "parameters": {"query": "e-commerce MERN stack", "top_k": 5}}, {"tool": "mern_generator", "parameters": {"description": "e-commerce platform", "features": ["user-auth", "product-catalog", "shopping-cart"]}}]}',
     '{"documents_found": 3, "files_generated": 8, "success": true}',
     'Successfully generated a complete MERN stack e-commerce application with user authentication, product catalog, shopping cart, and payment integration. The application includes React frontend, Express.js backend, MongoDB database, and comprehensive documentation.',
     'completed', 15000, '["document_search", "mern_generator"]'),
    
    ('a50e8400-e29b-41d4-a716-446655440002', '550e8400-e29b-41d4-a716-446655440002', '650e8400-e29b-41d4-a716-446655440002', 'Generate a React component for user profile management',
     '{"steps": [{"tool": "code_generation", "parameters": {"instruction": "Create a React component for user profile management with edit capabilities", "language": "javascript"}}]}',
     '{"code_generated": true, "component_name": "UserProfile"}',
     'Generated a comprehensive UserProfile React component with form validation, image upload, and profile editing capabilities.',
     'completed', 5000, '["code_generation"]');

-- Insert sample credit usage
INSERT INTO credit_usage (user_id, workspace_id, action, credits_used, metadata) VALUES
    ('550e8400-e29b-41d4-a716-446655440001', '650e8400-e29b-41d4-a716-446655440001', 'generate', 10, '{"tokens": 150, "model": "codellama-7b"}'),
    ('550e8400-e29b-41d4-a716-446655440001', '650e8400-e29b-41d4-a716-446655440001', 'embed', 1, '{"texts": 1, "model": "sentence-transformers"}'),
    ('550e8400-e29b-41d4-a716-446655440002', '650e8400-e29b-41d4-a716-446655440002', 'generate', 15, '{"tokens": 200, "model": "codellama-7b"}'),
    ('550e8400-e29b-41d4-a716-446655440003', '650e8400-e29b-41d4-a716-446655440003', 'agent', 25, '{"tools_used": 2, "execution_time": 15000}');

-- Insert sample API keys (hashed for security)
INSERT INTO api_keys (user_id, name, key_hash, permissions, is_active) VALUES
    ('550e8400-e29b-41d4-a716-446655440001', 'Demo API Key', 'hashed_key_1', '["generate", "embed", "retrieve", "agent"]', true),
    ('550e8400-e29b-41d4-a716-446655440002', 'Development Key', 'hashed_key_2', '["generate", "embed"]', true),
    ('550e8400-e29b-41d4-a716-446655440003', 'Production Key', 'hashed_key_3', '["generate", "embed", "retrieve", "agent", "batch"]', true);

-- Update document embeddings (this would normally be done by the embedding service)
-- For demo purposes, we'll create placeholder embeddings
UPDATE documents SET embedding = array_fill(0.1, ARRAY[384])::vector WHERE id = '850e8400-e29b-41d4-a716-446655440001';
UPDATE documents SET embedding = array_fill(0.2, ARRAY[384])::vector WHERE id = '850e8400-e29b-41d4-a716-446655440002';
UPDATE documents SET embedding = array_fill(0.3, ARRAY[384])::vector WHERE id = '850e8400-e29b-41d4-a716-446655440003';
UPDATE documents SET embedding = array_fill(0.4, ARRAY[384])::vector WHERE id = '850e8400-e29b-41d4-a716-446655440004';
UPDATE documents SET embedding = array_fill(0.5, ARRAY[384])::vector WHERE id = '850e8400-e29b-41d4-a716-446655440005';
