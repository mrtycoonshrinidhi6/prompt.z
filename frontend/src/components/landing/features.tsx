'use client';

import { motion } from 'framer-motion';
import { 
  Brain, 
  Database, 
  GitBranch, 
  Shield, 
  Users, 
  Zap,
  Code2,
  Cloud,
  MessageSquare,
  Settings
} from 'lucide-react';

const features = [
  {
    icon: Code2,
    title: 'Full-Stack Generation',
    description: 'Generate complete MERN stack applications with React frontend, Node.js backend, and MongoDB database.',
  },

  {
    icon: MessageSquare,
    title: 'AI Agent System',
    description: 'LangChain-style agents with tools for code generation, document search, and project management.',
  },
  {
    icon: Users,
    title: 'Multi-User Collaboration',
    description: 'Real-time collaboration with workspace management, user roles, and shared project editing.',
  },
  {
    icon: Cloud,
    title: 'Instant Deployment',
    description: 'Deploy generated applications to Vercel, Render, or any cloud platform with one-click deployment.',
  },
  {
    icon: Shield,
    title: 'Security & Sandboxing',
    description: 'Secure code execution with sandboxing, input validation, and rate limiting for production safety.',
  },
  {
    icon: GitBranch,
    title: 'Version Control',
    description: 'Built-in version control with Git integration, project snapshots, and rollback capabilities.',
  },
];

export function Features() {
  return (
    <section className="py-24 bg-muted/30">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            viewport={{ once: true }}
            className="text-3xl sm:text-4xl font-bold mb-4"
          >
            Everything you need to build with AI
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            viewport={{ once: true }}
            className="text-xl text-muted-foreground max-w-2xl mx-auto"
          >
            production-ready applications, 
            Promptzyy provides all the tools you need for AI-powered development.
          </motion.p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {features.map((feature, index) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: index * 0.1 }}
              viewport={{ once: true }}
              className="bg-card p-6 rounded-lg border border-border hover:border-primary/50 transition-colors"
            >
              <div className="inline-flex items-center justify-center w-12 h-12 bg-primary/10 text-primary rounded-lg mb-4">
                <feature.icon className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-semibold mb-2">{feature.title}</h3>
              <p className="text-muted-foreground">{feature.description}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
