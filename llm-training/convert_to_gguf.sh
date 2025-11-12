#!/bin/bash

# Convert merged model to GGUF format for efficient inference
# Usage: ./convert_to_gguf.sh --model path/to/merged/model --output path/to/output.gguf

set -e

# Default values
MODEL_PATH=""
OUTPUT_PATH=""
QUANTIZATION="Q4_K_M"
CONTEXT_SIZE=2048

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --model)
            MODEL_PATH="$2"
            shift 2
            ;;
        --output)
            OUTPUT_PATH="$2"
            shift 2
            ;;
        --quantization)
            QUANTIZATION="$2"
            shift 2
            ;;
        --context-size)
            CONTEXT_SIZE="$2"
            shift 2
            ;;
        --help)
            echo "Usage: $0 --model PATH --output PATH [OPTIONS]"
            echo ""
            echo "Options:"
            echo "  --model PATH          Path to the merged model directory"
            echo "  --output PATH         Output path for the GGUF file"
            echo "  --quantization TYPE   Quantization type (default: Q4_K_M)"
            echo "  --context-size SIZE   Context size (default: 2048)"
            echo "  --help               Show this help message"
            echo ""
            echo "Quantization types:"
            echo "  Q4_0, Q4_1, Q5_0, Q5_1, Q8_0"
            echo "  Q4_K_M, Q4_K_S, Q5_K_M, Q5_K_S, Q6_K, Q8_K"
            exit 0
            ;;
        *)
            echo "Unknown option: $1"
            exit 1
            ;;
    esac
done

# Validate required arguments
if [[ -z "$MODEL_PATH" || -z "$OUTPUT_PATH" ]]; then
    echo "Error: --model and --output are required"
    echo "Use --help for usage information"
    exit 1
fi

# Check if model path exists
if [[ ! -d "$MODEL_PATH" ]]; then
    echo "Error: Model path does not exist: $MODEL_PATH"
    exit 1
fi

# Create output directory if it doesn't exist
OUTPUT_DIR=$(dirname "$OUTPUT_PATH")
mkdir -p "$OUTPUT_DIR"

echo "🔄 Converting model to GGUF format..."
echo "   Model: $MODEL_PATH"
echo "   Output: $OUTPUT_PATH"
echo "   Quantization: $QUANTIZATION"
echo "   Context size: $CONTEXT_SIZE"

# Convert using llama.cpp
python -m llama_cpp.llama_convert_hf_to_gguf \
    "$MODEL_PATH" \
    --outfile "$OUTPUT_PATH" \
    --outtype "$QUANTIZATION" \
    --ctx "$CONTEXT_SIZE"

echo "✅ Conversion completed successfully!"
echo "   GGUF file saved to: $OUTPUT_PATH"

# Get file size
FILE_SIZE=$(du -h "$OUTPUT_PATH" | cut -f1)
echo "   File size: $FILE_SIZE"

# Test the GGUF file
echo "🧪 Testing GGUF file..."
python -c "
import llama_cpp
try:
    llm = llama_cpp.Llama('$OUTPUT_PATH', verbose=False)
    response = llm('Hello, world!', max_tokens=10)
    print('✅ GGUF file is working correctly')
    print(f'   Test response: {response[\"choices\"][0][\"text\"]}')
except Exception as e:
    print(f'❌ Error testing GGUF file: {e}')
    exit(1)
"

echo "🎉 GGUF conversion and testing completed successfully!"
