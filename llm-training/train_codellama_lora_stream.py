import os
import yaml
import torch
from transformers import AutoTokenizer, AutoModelForCausalLM, Trainer, TrainingArguments
from peft import LoraConfig, get_peft_model
from datasets import load_dataset

class CodeLlamaTrainer:
    def __init__(self, config_path):
        self.config = self.load_config(config_path)
        self.tokenizer = None
        self.model = None

    def load_config(self, path):
        with open(path, "r") as f:
            return yaml.safe_load(f)

    def load_tokenizer(self):
        tokenizer_path = self.config["model"]["tokenizer_name"].replace("\\", "/")
        if not os.path.exists(tokenizer_path):
            raise ValueError(f"Tokenizer path does not exist: {tokenizer_path}")
        
        self.tokenizer = AutoTokenizer.from_pretrained(
            tokenizer_path,
            use_fast=False,
            trust_remote_code=self.config["model"]["trust_remote_code"],
            local_files_only=True  # ✅ must include this
        )



    def load_model(self):
        model_path = self.config["model"]["name"].replace("\\", "/")
        if not os.path.exists(model_path):
            raise ValueError(f"Model path does not exist: {model_path}")
        
        self.model = AutoModelForCausalLM.from_pretrained(
            model_path,
            device_map="auto",
            quantization_config=None,
            load_in_4bit=self.config["hardware"]["load_in_4bit"],
            torch_dtype=torch.float16,
            trust_remote_code=self.config["model"]["trust_remote_code"],
            local_files_only=True   # ✅ critical
        )


        # Apply LoRA
        lora_conf = self.config["lora"]
        peft_config = LoraConfig(
            r=lora_conf["r"],
            lora_alpha=lora_conf["lora_alpha"],
            target_modules=lora_conf["target_modules"],
            lora_dropout=lora_conf["lora_dropout"],
            bias=lora_conf["bias"],
            task_type=lora_conf["task_type"]
        )
        self.model = get_peft_model(self.model, peft_config)

    def load_datasets(self):
        ds_conf = self.config["dataset"]
        train_dataset = load_dataset("json", data_files=ds_conf["train_file"], split="train")
        eval_dataset = load_dataset("json", data_files=ds_conf["eval_file"], split="train")
        return train_dataset, eval_dataset

    def train(self):
        self.load_tokenizer()
        self.load_model()
        train_dataset, eval_dataset = self.load_datasets()

        train_args_conf = self.config["training"]
        training_args = TrainingArguments(
            output_dir=train_args_conf["output_dir"],
            per_device_train_batch_size=train_args_conf["per_device_train_batch_size"],
            per_device_eval_batch_size=train_args_conf["per_device_eval_batch_size"],
            gradient_accumulation_steps=train_args_conf["gradient_accumulation_steps"],
            num_train_epochs=train_args_conf["num_train_epochs"],
            learning_rate=train_args_conf["learning_rate"],
            weight_decay=train_args_conf["weight_decay"],
            warmup_ratio=train_args_conf["warmup_ratio"],
            logging_steps=train_args_conf["logging_steps"],
            save_steps=train_args_conf["save_steps"],
            evaluation_strategy=train_args_conf["evaluation_strategy"],
            save_strategy=train_args_conf["save_strategy"],
            save_total_limit=train_args_conf["save_total_limit"],
            fp16=train_args_conf["fp16"],
            gradient_checkpointing=train_args_conf["gradient_checkpointing"],
            report_to=train_args_conf["report_to"]
        )

        trainer = Trainer(
            model=self.model,
            args=training_args,
            train_dataset=train_dataset,
            eval_dataset=eval_dataset,
            tokenizer=self.tokenizer
        )
        trainer.train()

def main():
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument("--config", "-c", required=True, help="Path to config.yaml")
    args = parser.parse_args()

    trainer = CodeLlamaTrainer(args.config)
    trainer.train()

if __name__ == "__main__":
    main()
