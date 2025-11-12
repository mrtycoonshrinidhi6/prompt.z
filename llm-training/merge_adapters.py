#!/usr/bin/env python3
"""
Script to merge LoRA adapters with the base model.
Creates a standalone model that can be used without PEFT.
"""

import argparse
import torch
from transformers import AutoTokenizer, AutoModelForCausalLM
from peft import PeftModel
import yaml
from pathlib import Path
from rich.console import Console

console = Console()


def load_config(config_path: str):
    """Load configuration from YAML file."""
    with open(config_path, "r") as f:
        return yaml.safe_load(f)


def merge_adapters(
    base_model_name: str, adapter_path: str, output_path: str, config: dict
):
    """Merge LoRA adapters with base model."""

    console.print(f"🔄 Loading base model: {base_model_name}")

    # Load base model
    base_model = AutoModelForCausalLM.from_pretrained(
        base_model_name,
        torch_dtype=torch.float16,
        device_map="auto" if torch.cuda.is_available() else None,
        trust_remote_code=config["model"]["trust_remote_code"],
    )

    console.print(f"🔄 Loading LoRA adapters from: {adapter_path}")

    # Load LoRA model
    model = PeftModel.from_pretrained(base_model, adapter_path)

    console.print("🔄 Merging adapters...")

    # Merge and unload
    merged_model = model.merge_and_unload()

    console.print(f"💾 Saving merged model to: {output_path}")

    # Create output directory
    Path(output_path).mkdir(parents=True, exist_ok=True)

    # Save merged model
    merged_model.save_pretrained(output_path)

    # Load and save tokenizer
    tokenizer = AutoTokenizer.from_pretrained(base_model_name)
    tokenizer.save_pretrained(output_path)

    console.print("✅ Model merging completed successfully!")

    # Print model info
    total_params = sum(p.numel() for p in merged_model.parameters())
    trainable_params = sum(
        p.numel() for p in merged_model.parameters() if p.requires_grad
    )

    console.print("📊 Model Statistics:")
    console.print(f"   Total parameters: {total_params:,}")
    console.print(f"   Trainable parameters: {trainable_params:,}")
    console.print(f"   Model size: {total_params * 4 / 1024**3:.2f} GB (FP32)")


def main():
    parser = argparse.ArgumentParser(description="Merge LoRA adapters with base model")
    parser.add_argument("--base-model", required=True, help="Base model name or path")
    parser.add_argument("--adapter-path", required=True, help="Path to LoRA adapters")
    parser.add_argument(
        "--output-path", required=True, help="Output path for merged model"
    )
    parser.add_argument("--config", help="Configuration file")

    args = parser.parse_args()

    # Load config if provided
    config = {}
    if args.config:
        config = load_config(args.config)
    else:
        # Default config
        config = {"model": {"trust_remote_code": True}}

    merge_adapters(args.base_model, args.adapter_path, args.output_path, config)


if __name__ == "__main__":
    main()
