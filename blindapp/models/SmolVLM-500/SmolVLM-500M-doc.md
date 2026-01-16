# SmolVLM-500M-Instruct for Scene-Aware-Assistant

## 1. Compared to Other Models

SmolVLM-500M is a compact yet powerful Vision Language Model designed for efficiency.

*   **Benchmarks**: According to the [Hugging Face Blog](https://huggingface.co/blog/smolvlm#benchmarks), SmolVLM outperforms other models in its size class (like Qwen2-VL-2B and PaliGemma) on tasks requiring general image understanding and instruction following, while being significantly more memory-efficient.
*   **Image vs. Video**: For real-time safety, **Image VLMs** (like SmolVLM-500M-Instruct) are superior due to lower latency compared to Video VLMs (like SmolVLM2-500M-Video-Instruct).
*   **Documentation**: [ArXiv Paper](https://arxiv.org/pdf/2504.05299) (Reference)
*   **Dataset Used**: [blind-people-scene-descriptions](https://huggingface.co/datasets/mlevytskyi/blind-people-scene-descriptions)

## 2. Proof of Concept (Small Dataset)

The initial phase involved testing the model on a small subset of data to validate feasibility.

### Iteration 1: Baseline
*   **Setup**: Trained on 160 samples for 10 epochs.
*   **Outcome**: Overfitting to the small dataset.
*   **Optimization**:
    *   Reduced `BATCH_SIZE` to 2.
    *   Increased `GRADIENT_ACCUMULATION_STEPS` to 8 to keep the batch size to 16.
    *   Enabled `gradient_checkpointing` to reduce memory usage.

### Iteration 2: Combating Overfitting
The model showed signs of overfitting (memorizing the small dataset).
*   **LoRA Adjustments**: Reduced rank (`r=8`) and alpha (`lora_alpha=16`) to restrict model capacity.
*   **Regularization**: Increased `lora_dropout` to 0.1.
*   **Learning Rate**: Lowered to `5e-5` to prevent drastic weight updates.
*   **Epochs**: Reduced to 5 to prevent memorization.
*   **Result**: The model shifted focus from generic background elements to foreground safety-critical objects (e.g., warning signs), aligning better with the "Blind Assistant" use case.

## 3. Full Dataset Fine-Tuning

Scaling up to the full dataset (5,755 training samples) revealed severe issues that required a complete overhaul of the training strategy.

### Iteration 1: The "Mode Collapse" Failure
*   **Symptoms**: The model lost its general knowledge and began outputting repetitive, nonsensical phrases for every image.
*   **Diagnosis**:
    *   **Incorrect Prompt Format**: The model was fed raw text/image pairs without the required ChatML structure, confusing its instruction-following capabilities.
    *   **Limited Adaptation**: LoRA was targeting too few modules (`q_proj`, `v_proj`), limiting its ability to learn complex visual-linguistic mappings.

### Iteration 2: The Solution (Fixing Overfitting)

#### A. Expanded LoRA Configuration

*   **Target Modules**: `["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"]`
*   **Rank**: `r=16` (Balanced capacity)
*   **Alpha**: `lora_alpha=32`

#### B. Optimized Training Hyperparameters

*   **Learning Rate**: `1e-6` (Reduced from 5e-5)
*   **Scheduler**: `cosine` (Gradual reduction of LR)
*   **Warmup**: `warmup_ratio=0.01` (Gentle start)
*   **eval_steps**: `300` (Reduced from 500)

#### C. Data Processing Fixes
*   **Loss Calculation**: Relied on the standard Causal LM objective where the model predicts the next token. The `DataCollator` automatically masks the user prompt so the model is only penalized for incorrect caption predictions.
*   **Column Removal**: Used `remove_columns` during dataset mapping to prevent format conflicts between raw images and processed tensors.

### Iteration 3: Benchmark Adaptation
*   **Reference**: Adapted from the [official Hugging Face notebook](https://github.com/huggingface/smollm/blob/main/vision/finetuning/Smol_VLM_FT.ipynb).
*   **Outcome**: Training completed successfully for 1 epoch.
*   **Issue**: Failed during the test phase due to an Out of Memory (OOM) error.


