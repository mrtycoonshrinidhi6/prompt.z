#!/usr/bin/env python3
"""
Training script for CodeLlama fine-tuning with LoRA/QLoRA.
Supports resume, checkpointing, and comprehensive logging.
"""

import json
import argparse
import yaml
from typing import Dict, Any, Optional
import torch
from transformers import (
    AutoTokenizer,
    AutoModelForCausalLM,
    TrainingArguments,
    Trainer,
    DataCollatorForLanguageModeling,
    BitsAndBytesConfig,
)
from peft import LoraConfig, get_peft_model, TaskType
from datasets import Dataset
import wandb
from rich.console import Console

console = Console()


class CodeLlamaTrainer:
    def __init__(self, config_path: str):
        self.config = self.load_config(config_path)
        self.tokenizer = None
        self.model = None
        self.trainer = None

    def load_config(self, config_path: str) -> Dict[str, Any]:
        """Load configuration from YAML file."""
        with open(config_path, "r") as f:
            return yaml.safe_load(f)

    def setup_logging(self):
        """Setup logging with WandB and TensorBoard."""
        if self.config["logging"]["wandb_project"]:
            wandb.init(
                project=self.config["logging"]["wandb_project"],
                entity=self.config["logging"]["wandb_entity"],
                config=self.config,
            )

    def load_tokenizer(self):
        """Load and configure tokenizer."""
        console.print("🔄 Loading tokenizer...")
        self.tokenizer = AutoTokenizer.from_pretrained(
            self.config["model"]["name"],
            trust_remote_code=self.config["model"]["trust_remote_code"],
        )

        # Add padding token if not present
        if self.tokenizer.pad_token is None:
            self.tokenizer.pad_token = self.tokenizer.eos_token

        console.print("✅ Tokenizer loaded successfully")

    def load_model(self):
        """Load and configure model with LoRA."""
        console.print("🔄 Loading model...")

        # Configure quantization for QLoRA
        quantization_config = None
        if self.config["hardware"]["mixed_precision"] == "fp16":
            quantization_config = BitsAndBytesConfig(
                load_in_4bit=True,
                bnb_4bit_quant_type="nf4",
                bnb_4bit_compute_dtype=torch.float16,
                bnb_4bit_use_double_quant=True,
            )

        # Load base model
        self.model = AutoModelForCausalLM.from_pretrained(
            self.config["model"]["name"],
            quantization_config=quantization_config,
            device_map="auto" if torch.cuda.is_available() else None,
            trust_remote_code=self.config["model"]["trust_remote_code"],
            torch_dtype=(
                torch.float16
                if self.config["hardware"]["mixed_precision"] == "fp16"
                else torch.float32
            ),
        )

        # Configure LoRA
        lora_config = LoraConfig(
            r=self.config["lora"]["r"],
            lora_alpha=self.config["lora"]["lora_alpha"],
            target_modules=self.config["lora"]["target_modules"],
            lora_dropout=self.config["lora"]["lora_dropout"],
            bias=self.config["lora"]["bias"],
            task_type=TaskType.CAUSAL_LM,
        )

        # Apply LoRA to model
        self.model = get_peft_model(self.model, lora_config)
        self.model.print_trainable_parameters()

        console.print("✅ Model loaded and LoRA configured successfully")

    def load_dataset(self) -> tuple[Dataset, Dataset]:
        """Load and preprocess training and evaluation datasets."""
        console.print("🔄 Loading datasets...")

        # Load training dataset
        train_data = []
        with open(self.config["dataset"]["train_file"], "r", encoding="utf-8") as f:
            for line in f:
                if line.strip():
                    train_data.append(json.loads(line))

        # Load evaluation dataset
        eval_data = []
        with open(self.config["dataset"]["eval_file"], "r", encoding="utf-8") as f:
            for line in f:
                if line.strip():
                    eval_data.append(json.loads(line))

        # Limit samples if specified
        if self.config["dataset"]["max_train_samples"]:
            train_data = train_data[: self.config["dataset"]["max_train_samples"]]
        if self.config["dataset"]["max_eval_samples"]:
            eval_data = eval_data[: self.config["dataset"]["max_eval_samples"]]

        train_dataset = Dataset.from_list(train_data)
        eval_dataset = Dataset.from_list(eval_data)

        console.print(
            f"✅ Datasets loaded: {len(train_dataset)} train, {len(eval_dataset)} eval"
        )

        return train_dataset, eval_dataset

    def preprocess_function(self, examples):
        """Preprocess examples for training."""
        # Combine prompt and response
        texts = []
        for i in range(len(examples["prompt"])):
            text = (
                examples["prompt"][i]
                + examples["response"][i]
                + self.tokenizer.eos_token
            )
            texts.append(text)

        # Tokenize
        model_inputs = self.tokenizer(
            texts,
            max_length=self.config["model"]["max_length"],
            padding=True,
            truncation=True,
            return_tensors="pt",
        )

        # Set labels (same as input_ids for causal LM)
        model_inputs["labels"] = model_inputs["input_ids"].clone()

        return model_inputs

    def compute_metrics(self, eval_pred):
        """Compute evaluation metrics."""
        predictions, labels = eval_pred

        # Calculate perplexity
        shift_logits = predictions[..., :-1, :].contiguous()
        shift_labels = labels[..., 1:].contiguous()

        loss_fct = torch.nn.CrossEntropyLoss()
        loss = loss_fct(
            shift_logits.view(-1, shift_logits.size(-1)), shift_labels.view(-1)
        )
        perplexity = torch.exp(loss)

        return {"perplexity": perplexity.item(), "eval_loss": loss.item()}

    def setup_trainer(self, train_dataset: Dataset, eval_dataset: Dataset):
        """Setup the trainer with all configurations."""
        console.print("🔄 Setting up trainer...")

        # Training arguments
        training_args = TrainingArguments(
            output_dir=self.config["training"]["output_dir"],
            num_train_epochs=self.config["training"]["num_train_epochs"],
            per_device_train_batch_size=self.config["training"][
                "per_device_train_batch_size"
            ],
            per_device_eval_batch_size=self.config["training"][
                "per_device_eval_batch_size"
            ],
            gradient_accumulation_steps=self.config["training"][
                "gradient_accumulation_steps"
            ],
            learning_rate=self.config["training"]["learning_rate"],
            weight_decay=self.config["training"]["weight_decay"],
            warmup_ratio=self.config["training"]["warmup_ratio"],
            lr_scheduler_type=self.config["training"]["lr_scheduler_type"],
            logging_steps=self.config["training"]["logging_steps"],
            save_steps=self.config["training"]["save_steps"],
            eval_steps=self.config["training"]["eval_steps"],
            eval_strategy="steps",
            save_strategy=self.config["training"]["save_strategy"],
            save_total_limit=self.config["training"]["save_total_limit"],
            load_best_model_at_end=self.config["training"]["load_best_model_at_end"],
            metric_for_best_model=self.config["training"]["metric_for_best_model"],
            greater_is_better=self.config["training"]["greater_is_better"],
            fp16=self.config["training"]["fp16"],
            dataloader_num_workers=self.config["training"]["dataloader_num_workers"],
            remove_unused_columns=self.config["training"]["remove_unused_columns"],
            report_to=self.config["training"]["report_to"],
            run_name=f"codellama-7b-lora-{wandb.run.id if wandb.run else 'local'}",
        )

        # Data collator
        assert self.tokenizer is not None, "Tokenizer has not been initialized. Call load_tokenizer() first."
        data_collator = DataCollatorForLanguageModeling(
            tokenizer=self.tokenizer,
            mlm=False,
        )

        # Create trainer
        self.trainer = Trainer(
            model=self.model,
            args=training_args,
            train_dataset=train_dataset,
            eval_dataset=eval_dataset,
            data_collator=data_collator,
            tokenizer=self.tokenizer,
            compute_metrics=self.compute_metrics,
            preprocess_logits_for_metrics=None,
        )

        console.print("✅ Trainer setup complete")

    def train(self, resume_from_checkpoint: Optional[str] = None):
        """Start training process."""
        console.print("🚀 Starting training...")
        assert self.trainer is not None, "Trainer has not been initialized. Call setup_trainer() first."
        assert self.tokenizer is not None, "Tokenizer has not been initialized. Call load_tokenizer() first."

        try:
            self.trainer.train(resume_from_checkpoint=resume_from_checkpoint)

            # Save final model
            self.trainer.save_model()
            self.tokenizer.save_pretrained(self.config["training"]["output_dir"])

            console.print("✅ Training completed successfully!")

        except KeyboardInterrupt:
            console.print("⚠️ Training interrupted by user")
            self.trainer.save_model()
            console.print("💾 Model saved at checkpoint")

        except Exception as e:
            console.print(f"❌ Training failed: {str(e)}")
            raise

    def evaluate_model(self):
        """Evaluate the trained model."""
        console.print("🔄 Evaluating model...")
        assert self.trainer is not None, "Trainer has not been initialized. Call setup_trainer() first."

        eval_results = self.trainer.evaluate()

        console.print("📊 Evaluation Results:")
        for key, value in eval_results.items():
            console.print(f"   {key}: {value:.4f}")

        return eval_results

    def generate_sample(self, prompt: str, max_length: int = 512):
        """Generate a sample from the trained model."""
        console.print(f"🔄 Generating sample for prompt: {prompt[:50]}...")
        assert self.tokenizer is not None, "Tokenizer has not been initialized. Call load_tokenizer() first."
        assert self.model is not None, "Model has not been initialized. Call load_model() first."

        inputs = self.tokenizer(prompt, return_tensors="pt")

        with torch.no_grad():
            outputs = self.model.generate(
                **inputs.to(self.model.device),
                max_new_tokens=max_length,
                temperature=self.config["generation"]["temperature"],
                top_p=self.config["generation"]["top_p"],
                top_k=self.config["generation"]["top_k"],
                repetition_penalty=self.config["generation"]["repetition_penalty"],
                do_sample=self.config["generation"]["do_sample"],
                pad_token_id=self.tokenizer.eos_token_id,
            )

        generated_text = self.tokenizer.decode(outputs[0], skip_special_tokens=True)

        console.print("✅ Sample generated:")
        console.print(generated_text)

        return generated_text


def main():
    parser = argparse.ArgumentParser(description="Train CodeLlama with LoRA")
    parser.add_argument("--config", "-c", required=True, help="Path to config file")
    parser.add_argument("--resume", "-r", help="Resume from checkpoint")
    parser.add_argument("--eval-only", action="store_true", help="Only run evaluation")
    parser.add_argument(
        "--generate", action="store_true", help="Generate sample after training"
    )

    args = parser.parse_args()

    # Initialize trainer
    trainer = CodeLlamaTrainer(args.config)

    # Setup logging
    trainer.setup_logging()

    # Load tokenizer and model
    trainer.load_tokenizer()
    trainer.load_model()

    if args.eval_only:
        # Load datasets for evaluation
        train_dataset, eval_dataset = trainer.load_dataset()
        trainer.setup_trainer(train_dataset, eval_dataset)
        trainer.evaluate_model()
        return

    # Load datasets
    train_dataset, eval_dataset = trainer.load_dataset()

    # Preprocess datasets
    train_dataset = train_dataset.map(
        trainer.preprocess_function,
        batched=True,
        remove_columns=train_dataset.column_names,
    )
    eval_dataset = eval_dataset.map(
        trainer.preprocess_function,
        batched=True,
        remove_columns=eval_dataset.column_names,
    )

    # Setup trainer
    trainer.setup_trainer(train_dataset, eval_dataset)

    # Start training
    trainer.train(resume_from_checkpoint=args.resume)

    # Evaluate model
    trainer.evaluate_model()

    # Generate sample if requested
    if args.generate:
        sample_prompt = "<s>[INST] Create a React component for a todo list [/INST]"
        trainer.generate_sample(sample_prompt)


if __name__ == "__main__":
    main()
