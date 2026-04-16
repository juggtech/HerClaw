import type { LLMService } from './LLMService';
import type { ModelInfo, ModelLoadProgress } from '../types';

/**
 * WebLLM-based LLM service.
 * Runs a quantized model in-browser via WebGPU/WASM using MLC's WebLLM engine.
 *
 * Uses the OpenAI-compatible chat.completions API surface.
 */
export class WebLLMService implements LLMService {
  private engine: any = null;
  private currentModel: ModelInfo | null = null;
  private loaded = false;

  async initialize(
    modelId: string,
    onProgress?: (progress: ModelLoadProgress) => void
  ): Promise<void> {
    // Dynamic import to avoid bundling issues when WebLLM isn't needed
    const { CreateMLCEngine } = await import('@mlc-ai/web-llm');

    onProgress?.({
      stage: 'downloading',
      progress: 0,
      message: 'Starting model download...',
    });

    this.engine = await CreateMLCEngine(modelId, {
      initProgressCallback: (report: any) => {
        const progress = Math.round((report.progress ?? 0) * 100);
        const stage = progress < 100 ? 'downloading' : 'loading';
        onProgress?.({
          stage,
          progress,
          message: report.text ?? `${stage}... ${progress}%`,
        });
      },
    });

    this.currentModel = {
      id: modelId,
      name: modelId.split('/').pop() || modelId,
      size: 'Unknown',
      quantization: modelId.includes('q4f16')
        ? 'Q4F16'
        : modelId.includes('q4f32')
          ? 'Q4F32'
          : 'Auto',
    };

    this.loaded = true;

    onProgress?.({
      stage: 'ready',
      progress: 100,
      message: 'Model ready!',
    });
  }

  async generate(
    messages: Array<{ role: string; content: string }>,
    onChunk: (text: string) => void,
    signal?: AbortSignal
  ): Promise<string> {
    if (!this.engine) {
      throw new Error('WebLLM engine not initialized. Call initialize() first.');
    }

    // Check if already aborted
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    // Use streaming chat completion (OpenAI-compatible API)
    const stream = await this.engine.chat.completions.create({
      messages: messages.map((m) => ({
        role: m.role as 'user' | 'assistant' | 'system',
        content: m.content,
      })),
      stream: true,
      temperature: 0.7,
      max_tokens: 2048,
    });

    let fullResponse = '';

    for await (const chunk of stream) {
      // Check abort signal
      if (signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }

      const delta = chunk.choices?.[0]?.delta?.content;
      if (delta) {
        fullResponse += delta;
        onChunk(delta);
      }
    }

    return fullResponse;
  }

  isLoaded(): boolean {
    return this.loaded;
  }

  getModelInfo(): ModelInfo | null {
    return this.currentModel;
  }

  async unload(): Promise<void> {
    if (this.engine) {
      // WebLLM doesn't have an explicit unload, but we can reset
      this.engine = null;
      this.loaded = false;
      this.currentModel = null;
    }
  }
}
