from transformers import AutoTokenizer
import os

tokenizer_path = "D:/ollama/models/codellama-7b-instruct/tokenizer"
os.makedirs(tokenizer_path, exist_ok=True)

tokenizer = AutoTokenizer.from_pretrained("codellama/CodeLlama-7b-Instruct", trust_remote_code=True)
tokenizer.save_pretrained(tokenizer_path)

print(f"Tokenizer saved to {tokenizer_path}")
