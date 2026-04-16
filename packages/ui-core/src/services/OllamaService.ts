import type { LLMService } from './LLMService';
import type { ModelInfo, ModelLoadProgress } from '../types';

/**
 * Ollama-based LLM service.
 * Connects to a local Ollama server running at http://localhost:11434
 * Fallback for devices without WebGPU support.
 */
export class OllamaService implements LLMService {
  private currentModel: ModelInfo | null = null;
  private loaded = false;
  private baseUrl = 'http://localhost:11434/api';

  async initialize(
    modelId: string,
    onProgress?: (progress: ModelLoadProgress) => void
  ): Promise<void> {
    onProgress?.({
      stage: 'loading',
      progress: 0,
      message: 'Connecting to local Ollama server...',
    });

    try {
      // Test connection and verify model exists
      const res = await fetch(`${this.baseUrl}/tags`);
      if (!res.ok) throw new Error('Could not connect to Ollama');

      const data = await res.json();
      const modelExists = data.models?.some((m: any) => m.name === modelId);

      if (!modelExists) {
        // Optimistically set it; Ollama will pull automatically if configured,
        // or fail gracefully later.
        onProgress?.({
          stage: 'downloading',
          progress: 50,
          message: `Model '${modelId}' not found locally. Try pulling it via terminal: ollama run ${modelId}`,
        });
      }

      this.currentModel = {
        id: modelId,
        name: modelId,
        size: 'Unknown',
        quantization: 'Ollama Managed',
      };

      this.loaded = true;

      onProgress?.({
        stage: 'ready',
        progress: 100,
        message: 'Ollama connected!',
      });
    } catch (err) {
      throw new Error(
        'Failed to connect to Ollama. Make sure Ollama is installed and running locally.'
      );
    }
  }

  async generate(
    messages: Array<{ role: string; content: string }>,
    onChunk: (text: string) => void,
    signal?: AbortSignal
  ): Promise<string> {
    if (!this.loaded || !this.currentModel) {
      throw new Error('Ollama service not initialized.');
    }

    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    const res = await fetch(`${this.baseUrl}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: this.currentModel.id,
        messages: messages.map((m) => ({
          role: m.role,
          content: m.content,
        })),
        stream: true,
      }),
      signal,
    });

    if (!res.ok) {
      throw new Error(`Ollama API error: ${res.statusText}`);
    }

    if (!res.body) {
      throw new Error('No response body from Ollama');
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let fullResponse = '';

    while (true) {
      if (signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }

      const { done, value } = await reader.read();
      if (done) break;

      const chunkStr = decoder.decode(value, { stream: true });
      const lines = chunkStr.split('\n').filter((line) => line.trim());

      for (const line of lines) {
        try {
          const parsed = JSON.parse(line);
          const chunkContent = parsed.message?.content;
          if (chunkContent) {
            fullResponse += chunkContent;
            onChunk(chunkContent);
          }
        } catch (e) {
          // ignore parse errors for partial chunks
        }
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
    this.loaded = false;
    this.currentModel = null;
  }
}
