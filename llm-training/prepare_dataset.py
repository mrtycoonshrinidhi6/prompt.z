#!/usr/bin/env python3
"""
Dataset preparation script for CodeLlama fine-tuning.
Converts raw datasets into JSONL format with instruction/input/output structure.
"""

import json
import argparse
import pandas as pd
from pathlib import Path
from typing import List, Dict, Any
import yaml
from rich.console import Console
from rich.progress import track

console = Console()


def load_config(config_path: str) -> Dict[str, Any]:
    """Load configuration from YAML file."""
    with open(config_path, "r") as f:
        return yaml.safe_load(f)


def create_instruction_format(example: Dict[str, Any]) -> Dict[str, str]:
    """Convert example to instruction format."""
    instruction = example.get("instruction", "")
    input_text = example.get("input", "")
    output = example.get("output", "")

    # Create the formatted prompt
    if input_text:
        prompt = f"<s>[INST] {instruction}\n\nInput: {input_text} [/INST]"
    else:
        prompt = f"<s>[INST] {instruction} [/INST]"

    return {
        "instruction": instruction,
        "input": input_text,
        "output": output,
        "prompt": prompt,
        "response": output,
    }


def process_code_dataset(file_path: str) -> List[Dict[str, Any]]:
    """Process code-related datasets."""
    examples = []

    if file_path.endswith(".jsonl"):
        with open(file_path, "r", encoding="utf-8") as f:
            for line in f:
                if line.strip():
                    examples.append(json.loads(line))
    elif file_path.endswith(".json"):
        with open(file_path, "r", encoding="utf-8") as f:
            data = json.load(f)
            if isinstance(data, list):
                examples = data
            else:
                examples = data.get("examples", [])
    elif file_path.endswith(".csv"):
        df = pd.read_csv(file_path)
        examples = df.to_dict("records")

    return examples


def create_sample_dataset(output_dir: str) -> None:
    """Create a sample dataset for testing."""
    sample_data = [
        {
            "instruction": "Create a React component for a login form",
            "input": "",
            "output": """import React, { useState } from 'react';

const LoginForm = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    // Handle login logic here
    console.log('Login attempt:', { email, password });
  };

  return (
    <form onSubmit={handleSubmit} className="login-form">
      <div className="form-group">
        <label htmlFor="email">Email:</label>
        <input
          type="email"
          id="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </div>
      <div className="form-group">
        <label htmlFor="password">Password:</label>
        <input
          type="password"
          id="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </div>
      <button type="submit">Login</button>
    </form>
  );
};

export default LoginForm;""",
        },
        {
            "instruction": "Write a Python function to calculate fibonacci numbers",
            "input": "Use memoization for efficiency",
            "output": """def fibonacci(n, memo={}):
    \"\"\"
    Calculate the nth Fibonacci number using memoization.
    
    Args:
        n (int): The position in the Fibonacci sequence
        memo (dict): Dictionary to store computed values
    
    Returns:
        int: The nth Fibonacci number
    \"\"\"
    if n in memo:
        return memo[n]
    
    if n <= 1:
        return n
    
    memo[n] = fibonacci(n - 1, memo) + fibonacci(n - 2, memo)
    return memo[n]

# Example usage
if __name__ == "__main__":
    for i in range(10):
        print(f"F({i}) = {fibonacci(i)}")""",
        },
        {
            "instruction": "Generate a MongoDB schema for a blog post",
            "input": "Include comments and tags",
            "output": """{
  "_id": ObjectId,
  "title": String,
  "content": String,
  "author": {
    "id": ObjectId,
    "name": String,
    "email": String
  },
  "tags": [String],
  "comments": [
    {
      "id": ObjectId,
      "author": {
        "id": ObjectId,
        "name": String,
        "email": String
      },
      "content": String,
      "createdAt": Date,
      "updatedAt": Date
    }
  ],
  "published": Boolean,
  "publishedAt": Date,
  "createdAt": Date,
  "updatedAt": Date,
  "viewCount": Number,
  "likes": Number
}""",
        },
        {
            "instruction": "Create a REST API endpoint in Express.js",
            "input": "GET endpoint for user profile",
            "output": """const express = require('express');
const router = express.Router();
const User = require('../models/User');

// GET /api/users/:id - Get user profile
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    // Validate ID format
    if (!id.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({ 
        error: 'Invalid user ID format' 
      });
    }
    
    const user = await User.findById(id)
      .select('-password -__v')
      .populate('posts', 'title createdAt')
      .populate('followers', 'name email')
      .populate('following', 'name email');
    
    if (!user) {
      return res.status(404).json({ 
        error: 'User not found' 
      });
    }
    
    res.json({
      success: true,
      data: user
    });
    
  } catch (error) {
    console.error('Error fetching user:', error);
    res.status(500).json({ 
      error: 'Internal server error' 
    });
  }
});

module.exports = router;""",
        },
        {
            "instruction": "Create a Dockerfile for a Node.js application",
            "input": "Production-ready with multi-stage build",
            "output": """# Multi-stage build for production
FROM node:18-alpine AS builder

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production && npm cache clean --force

# Copy source code
COPY . .

# Build the application
RUN npm run build

# Production stage
FROM node:18-alpine AS production

# Create app user
RUN addgroup -g 1001 -S nodejs
RUN adduser -S nextjs -u 1001

# Set working directory
WORKDIR /app

# Copy built application from builder stage
COPY --from=builder --chown=nextjs:nodejs /app/dist ./dist
COPY --from=builder --chown=nextjs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nextjs:nodejs /app/package*.json ./

# Switch to non-root user
USER nextjs

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \\
  CMD curl -f http://localhost:3000/health || exit 1

# Start the application
CMD ["npm", "start"]""",
        },
    ]

    # Create more examples by varying the prompts
    additional_examples = [
        {
            "instruction": "Create a SQL query to find the top 10 users by activity",
            "input": "Table: users, posts, comments",
            "output": """SELECT 
    u.id,
    u.username,
    u.email,
    COUNT(DISTINCT p.id) as post_count,
    COUNT(DISTINCT c.id) as comment_count,
    (COUNT(DISTINCT p.id) * 2 + COUNT(DISTINCT c.id)) as activity_score
FROM users u
LEFT JOIN posts p ON u.id = p.user_id
LEFT JOIN comments c ON u.id = c.user_id
WHERE u.created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
GROUP BY u.id, u.username, u.email
ORDER BY activity_score DESC
LIMIT 10;""",
        },
        {
            "instruction": "Write a TypeScript interface for a product",
            "input": "Include pricing and inventory",
            "output": """interface Product {
  id: string;
  name: string;
  description: string;
  category: string;
  sku: string;
  pricing: {
    basePrice: number;
    currency: string;
    discount?: {
      type: 'percentage' | 'fixed';
      value: number;
      validUntil?: Date;
    };
  };
  inventory: {
    quantity: number;
    reserved: number;
    lowStockThreshold: number;
    trackInventory: boolean;
  };
  images: string[];
  tags: string[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export default Product;""",
        },
    ]

    all_examples = sample_data + additional_examples

    # Save to JSONL
    output_path = Path(output_dir) / "processed"
    output_path.mkdir(parents=True, exist_ok=True)

    with open(output_path / "train.jsonl", "w", encoding="utf-8") as f:
        for example in all_examples:
            formatted = create_instruction_format(example)
            f.write(json.dumps(formatted) + "\n")

    # Create a smaller eval set
    eval_examples = all_examples[:2]
    with open(output_path / "eval.jsonl", "w", encoding="utf-8") as f:
        for example in eval_examples:
            formatted = create_instruction_format(example)
            f.write(json.dumps(formatted) + "\n")

    console.print(
        f"✅ Created sample dataset with {len(all_examples)} training examples and {len(eval_examples)} eval examples"
    )


def main():
    parser = argparse.ArgumentParser(
        description="Prepare dataset for CodeLlama fine-tuning"
    )
    parser.add_argument("--input", "-i", help="Input dataset file or directory")
    parser.add_argument(
        "--output", "-o", default="./data/processed", help="Output directory"
    )
    parser.add_argument("--config", "-c", help="Configuration file")
    parser.add_argument(
        "--create-sample", action="store_true", help="Create sample dataset for testing"
    )
    parser.add_argument(
        "--max-samples", type=int, help="Maximum number of samples to process"
    )

    args = parser.parse_args()

    if args.create_sample:
        create_sample_dataset(args.output)
        return

    if not args.input:
        console.print("❌ Error: --input is required unless using --create-sample")
        return

    # Load configuration if provided
    if args.config:
        # The config is not used in this script yet, but might be in the future.
        # config = load_config(args.config)
        pass

    console.print(f"🔄 Processing dataset from {args.input}")

    # Process the dataset
    examples = process_code_dataset(args.input)

    if args.max_samples:
        examples = examples[: args.max_samples]

    console.print(f"📊 Found {len(examples)} examples")

    # Convert to instruction format
    formatted_examples = []
    for example in track(examples, description="Formatting examples..."):
        formatted = create_instruction_format(example)
        formatted_examples.append(formatted)

    # Split into train/eval
    split_ratio = 0.9
    split_idx = int(len(formatted_examples) * split_ratio)
    train_examples = formatted_examples[:split_idx]
    eval_examples = formatted_examples[split_idx:]

    # Save to JSONL
    output_path = Path(args.output)
    output_path.mkdir(parents=True, exist_ok=True)

    # Save training set
    with open(output_path / "train.jsonl", "w", encoding="utf-8") as f:
        for example in train_examples:
            f.write(json.dumps(example) + "\n")

    # Save evaluation set
    with open(output_path / "eval.jsonl", "w", encoding="utf-8") as f:
        for example in eval_examples:
            f.write(json.dumps(example) + "\n")

    console.print("✅ Dataset prepared successfully!")
    console.print(f"   Training examples: {len(train_examples)}")
    console.print(f"   Evaluation examples: {len(eval_examples)}")
    console.print(f"   Output directory: {output_path}")


if __name__ == "__main__":
    main()
