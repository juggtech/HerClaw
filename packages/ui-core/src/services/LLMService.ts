import type { Message, ModelInfo, ModelLoadProgress } from '../types';

/**
 * Abstract LLM service interface.
 * Allows pluggable backends (WebLLM, API-based, etc.)
 */
export interface LLMService {
  /** Initialize and load the model */
  initialize(
    modelId: string,
    onProgress?: (progress: ModelLoadProgress) => void
  ): Promise<void>;

  /** Generate a streaming response */
  generate(
    messages: Array<{ role: string; content: string }>,
    onChunk: (text: string) => void,
    signal?: AbortSignal
  ): Promise<string>;

  /** Check if a model is currently loaded */
  isLoaded(): boolean;

  /** Get info about the currently loaded model */
  getModelInfo(): ModelInfo | null;

  /** Unload the current model from memory */
  unload(): Promise<void>;
}
