import json
import random
import os
import datetime
from typing import Set, List, Dict, Any

# -------------------------------
# Config
# -------------------------------
NUM_SAMPLES_PER_BATCH = 100
DATA_DIR = "website_dataset_batches"
if not os.path.exists(DATA_DIR):
    os.makedirs(DATA_DIR)

# Track completed samples and previous instructions
checkpoint_file = os.path.join(DATA_DIR, "checkpoint.json")
if os.path.exists(checkpoint_file):
    with open(checkpoint_file, 'r', encoding='utf-8') as f:
        checkpoint = json.load(f)
        completed_samples = checkpoint.get("completed_samples", 0)
        existing_instructions: Set[str] = set(checkpoint.get("existing_instructions", []))
else:
    completed_samples = 0
    existing_instructions: Set[str] = set()

# -------------------------------
# Data pools
# -------------------------------
industries = ['fintech', 'healthcare', 'education', 'gaming', 'saas']
themes = ['dark', 'light', 'colorful', 'minimal']
components = ['hero', 'pricing', 'testimonial', 'contact form', 'modal popup', 'slider']

if not industries or not themes or not components:
    raise ValueError("⚠️ industries/themes/components lists must not be empty!")

# -------------------------------
# Frontend Generator
# -------------------------------
def generate_frontend(instruction: str) -> str:
    color = random.choice(['#1abc9c', '#3498db', '#9b59b6', '#e74c3c', '#f1c40f'])
    return f"""
// React + TailwindCSS Example Component
import React from 'react';
import 'tailwindcss/tailwind.css';

export default function LandingPage() {{{{
  return (
    <div className="min-h-screen bg-[{color}] text-white">
      <header className="p-6 text-center bg-gray-800">
        <h1>{instruction}</h1>
      </header>
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4 p-10">
        <div className="p-4 bg-gray-700 rounded">Feature 1</div>
        <div className="p-4 bg-gray-700 rounded">Feature 2</div>
        <div className="p-4 bg-gray-700 rounded">Feature 3</div>
      </section>
      <section className="p-10 text-center">
        <button onClick={{{{() => document.getElementById('modal').classList.toggle('hidden')}}}} 
                className="px-6 py-2 bg-blue-500 rounded">Open Modal</button>
        <div id="modal" className="hidden fixed top-0 left-0 w-full h-full bg-black bg-opacity-70 flex justify-center items-center">
          <div className="bg-white text-black p-10 rounded">
            <p>This is a modal popup!</p>
            <button onClick={{{{() => document.getElementById('modal').classList.add('hidden')}}}} 
                    className="px-4 py-1 bg-red-500 rounded mt-4">Close</button>
          </div>
        </div>
      </section>
    </div>
  );
}}}}
"""

# -------------------------------
# Backend Generator
# -------------------------------
def generate_backend() -> str:
    return """
// Next.js API Route: pages/api/contact.js
import dbConnect from '../../utils/dbConnect';
import User from '../../models/User';

export default async function handler(req, res) {
  await dbConnect();
  if(req.method === 'POST') {
    const user = new User(req.body);
    await user.save();
    res.status(200).json({ message: 'Data saved successfully!' });
  } else {
    res.status(405).json({ message: 'Method Not Allowed' });
  }
}
"""

# -------------------------------
# Database Schema
# -------------------------------
def generate_database_schema() -> str:
    return """
// Mongoose Schema: models/User.js
import mongoose from 'mongoose';

const UserSchema = new mongoose.Schema({
  name: String,
  email: String,
  message: String
});

export default mongoose.models.User || mongoose.model('User', UserSchema);
"""

# -------------------------------
# Instruction Generator
# -------------------------------
def generate_instruction(existing_instructions: Set[str]) -> str:
    tries = 0
    while tries < 1000:
        instr = f"Create a {random.choice(themes)} {random.choice(industries)} landing page with "
        selected = random.sample(components, k=random.randint(3, 5))
        instr += ', '.join(selected)
        if instr not in existing_instructions:
            return instr
        tries += 1
    raise RuntimeError("No more unique instructions can be generated.")

# -------------------------------
# Generate Batch
# -------------------------------
batch: List[Dict[str, Any]] = []
for _ in range(NUM_SAMPLES_PER_BATCH):
    instruction = generate_instruction(existing_instructions)
    existing_instructions.add(instruction)

    frontend = generate_frontend(instruction)
    backend = generate_backend()
    database = generate_database_schema()

    batch.append({
        "instruction": instruction,
        "input": "",
        "output": {
            "frontend": frontend,
            "backend": backend,
            "database": database
        }
    })

# -------------------------------
# Save Batch
# -------------------------------
timestamp = datetime.datetime.now().strftime('%Y%m%d_%H%M%S')
batch_filename = os.path.join(DATA_DIR, f'website_react_nextjs_batch_{completed_samples+1}_{timestamp}.json')
with open(batch_filename, 'w', encoding='utf-8') as f:
    for sample in batch:
        f.write(json.dumps(sample, ensure_ascii=False) + '\n')

print(f"Batch saved: {batch_filename} ({NUM_SAMPLES_PER_BATCH} samples)")

# -------------------------------
# Update Checkpoint
# -------------------------------
completed_samples += NUM_SAMPLES_PER_BATCH
with open(checkpoint_file, 'w', encoding='utf-8') as f:
    json.dump({
        "completed_samples": completed_samples,
        "existing_instructions": list(existing_instructions)
    }, f)

print(f"Checkpoint updated. Total completed samples: {completed_samples}")
