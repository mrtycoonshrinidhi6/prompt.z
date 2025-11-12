import json
import random
from datasets import load_dataset

# -------------------------------
# Load base code datasets
# -------------------------------
code_datasets = [
    'HuggingFaceH4/opc_sft_stage2',
    'HuggingFaceH4/CodeFeedback-Filtered-Instruction',
    'HuggingFaceH4/Tested-143k-Python-Alpaca'
]

code_samples = []
for ds_name in code_datasets:
    try:
        ds = load_dataset(ds_name, split='train')
        for i, sample in enumerate(ds):
            if 'instruction' in sample and 'output' in sample:
                code_samples.append({
                    'instruction': sample['instruction'],
                    'input': sample.get('input', ''),
                    'output': sample['output']
                })
            if i >= 1000:  # limit per dataset to save memory
                break
    except:
        continue

# -------------------------------
# Load instruction-following datasets
# -------------------------------
instruction_datasets = [
    'Diao/AutoIF-instruct-61k-with-funcs',
    'Argilla/ifeval-like-data',
    'AI2/tulu-3-sft-personas-instruction-following'
]

instruction_samples = []
for ds_name in instruction_datasets:
    try:
        ds = load_dataset(ds_name, split='train')
        for i, sample in enumerate(ds):
            if 'instruction' in sample and 'output' in sample:
                instruction_samples.append({
                    'instruction': sample['instruction'],
                    'input': sample.get('input', ''),
                    'output': sample['output']
                })
            if i >= 1000:
                break
    except:
        continue

# -------------------------------
# Synthetic HTML dataset generation
# -------------------------------
def generate_synthetic_html(num_samples=5000000):
    html_samples = []
    templates = [
        'Create a landing page for a {industry} startup with {theme} theme',
        'Build a portfolio website for a {role} with {theme} style',
        'Generate an e-commerce website for a {industry} store with {theme} colors'
    ]

    industries = ['fintech', 'healthcare', 'education', 'travel', 'gaming']
    roles = ['developer', 'designer', 'photographer', 'artist']
    themes = ['dark', 'light', 'colorful', 'minimal']

    for _ in range(num_samples):
        template = random.choice(templates)
        instruction = template.format(
            industry=random.choice(industries),
            role=random.choice(roles),
            theme=random.choice(themes)
        )
        # Simple synthetic HTML (replace with LLM-generated HTML if desired)
        html_output = f"""<!DOCTYPE html>
<html>
<head>
<title>{instruction}</title>
<style>
body {{ background-color: {'#000' if 'dark' in instruction else '#fff'}; color: {'#fff' if 'dark' in instruction else '#000'}; font-family: Arial;}}
h1 {{ text-align:center; margin-top:50px; }}
</style>
</head>
<body>
<h1>{instruction}</h1>
</body>
</html>"""
        html_samples.append({
            'instruction': instruction,
            'input': '',
            'output': html_output
        })
    return html_samples

synthetic_html_samples = generate_synthetic_html()

# -------------------------------
# Combine all datasets
# -------------------------------
final_dataset = code_samples + instruction_samples + synthetic_html_samples
print(f'Total dataset size: {len(final_dataset)} samples')

# -------------------------------
# Save to JSON
# -------------------------------
with open('website_generation_dataset1.json', 'w', encoding='utf-8') as f:
    for sample in final_dataset:
        f.write(json.dumps(sample, ensure_ascii=False) + '\n')

print('Dataset saved as website_generation_dataset1.json')
