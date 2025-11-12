import os
import json
import random
from datetime import datetime

# Config
industries = [
    'fintech', 'healthcare', 'education', 'gaming', 'saas', 'ecommerce',
    'real estate', 'travel', 'fashion', 'food delivery', 'logistics',
    'automotive', 'music', 'social media', 'sports', 'nonprofit'
]

themes = [
    'dark', 'light', 'colorful', 'minimal', 'retro', 'modern',
    'glassmorphism', 'neumorphism', 'cyberpunk', 'gradient'
]

components = [
    'hero', 'pricing', 'testimonial', 'contact form', 'modal popup', 'slider',
    'dashboard', 'sidebar menu', 'faq', 'blog section', 'signup/login form',
    'chatbot', 'gallery', 'footer', 'navbar', 'features grid'
]

templates = [
    "Build a {theme}-themed {industry} website featuring {components}.",
    "Generate a {theme} landing page for the {industry} sector that includes {components}.",
    "Design a modern {industry} web app in {theme} style with {components}.",
    "Create a {theme} {industry} platform showcasing {components}.",
    "Develop a {theme} website for {industry} including {components}."
]

batch_size = 10000000
output_dir = "website_dataset_batches"
checkpoint_file = "checkpoint.json"

os.makedirs(output_dir, exist_ok=True)

def load_checkpoint():
    if os.path.exists(checkpoint_file):
        with open(checkpoint_file, "r") as f:
            return json.load(f)
    return {"completed": 0}

def save_checkpoint(data):
    with open(checkpoint_file, "w") as f:
        json.dump(data, f)

def generate_instruction(seen):
    industry = random.choice(industries)
    theme = random.choice(themes)
    comp_count = random.randint(1, 4)
    selected_components = random.sample(components, comp_count)

    components_text = ", ".join(selected_components[:-1]) + (
        f" and {selected_components[-1]}" if len(selected_components) > 1 else selected_components[0]
    )

    template = random.choice(templates)
    instruction = template.format(theme=theme, industry=industry, components=components_text)

    if instruction not in seen:
        seen.add(instruction)
        return instruction
    return generate_instruction(seen)  # retry

def generate_dataset(batch_start):
    dataset, seen = [], set()
    for i in range(batch_size):
        instruction = generate_instruction(seen)
        dataset.append({
            "id": batch_start + i + 1,
            "instruction": instruction,
            "input": "",
            "output": f"<html><body>{instruction}</body></html>"
        })
    return dataset

def save_dataset(dataset, batch_start, completed):
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    filename = f"website_react_nextjs_batch_{batch_start+1}_{timestamp}.json"
    filepath = os.path.join(output_dir, filename)
    with open(filepath, "w") as f:
        json.dump(dataset, f, indent=2)
    print(f"Batch saved: {filepath} ({len(dataset)} samples)")
    save_checkpoint({"completed": completed})
    return filepath

if __name__ == "__main__":
    checkpoint = load_checkpoint()
    completed = checkpoint["completed"]

    batch_start = completed
    dataset = generate_dataset(batch_start)
    save_dataset(dataset, batch_start, completed + batch_size)

    print(f"Checkpoint updated. Total completed samples: {completed + batch_size}")
