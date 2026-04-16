/**
 * Voice service for speech-to-text and text-to-speech.
 *
 * STT: Uses MediaRecorder to capture audio, then processes with
 * Whisper via @huggingface/transformers (ONNX WASM) for fully local,
 * offline-capable transcription.
 *
 * TTS: Uses the built-in Web Speech API (speechSynthesis) as a
 * starting point. Can be swapped for Piper TTS (WASM) later.
 */

export interface VoiceService {
  /** Check if voice input is supported */
  isSTTSupported(): boolean;
  /** Check if TTS is supported */
  isTTSSupported(): boolean;

  /** Start recording audio from the microphone */
  startRecording(): Promise<void>;
  /** Stop recording and return transcribed text */
  stopRecording(): Promise<string>;
  /** Check if currently recording */
  isRecording(): boolean;

  /** Speak text aloud using TTS */
  speak(text: string): void;
  /** Stop speaking */
  stopSpeaking(): void;
  /** Check if currently speaking */
  isSpeaking(): boolean;
}

export class BrowserVoiceService implements VoiceService {
  private mediaRecorder: MediaRecorder | null = null;
  private audioChunks: Blob[] = [];
  private recording = false;
  private resolveRecording: ((text: string) => void) | null = null;
  private whisperPipeline: any = null;
  private whisperLoading = false;

  isSTTSupported(): boolean {
    return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
  }

  isTTSSupported(): boolean {
    return typeof speechSynthesis !== 'undefined';
  }

  private async getWhisperPipeline() {
    if (this.whisperPipeline) return this.whisperPipeline;
    if (this.whisperLoading) {
      // Wait until loaded
      while (this.whisperLoading) {
        await new Promise((r) => setTimeout(r, 200));
      }
      return this.whisperPipeline;
    }

    this.whisperLoading = true;
    try {
      const { pipeline } = await import('@huggingface/transformers');
      this.whisperPipeline = await pipeline(
        'automatic-speech-recognition',
        'onnx-community/whisper-tiny.en',
        {
          dtype: 'q8',
          device: 'wasm',
        }
      );
      return this.whisperPipeline;
    } finally {
      this.whisperLoading = false;
    }
  }

  async startRecording(): Promise<void> {
    if (this.recording) return;

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        sampleRate: 16000,
        echoCancellation: true,
        noiseSuppression: true,
      },
    });

    this.audioChunks = [];
    this.mediaRecorder = new MediaRecorder(stream, {
      mimeType: MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : 'audio/webm',
    });

    this.mediaRecorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        this.audioChunks.push(event.data);
      }
    };

    this.mediaRecorder.start(250); // Collect in 250ms chunks
    this.recording = true;
  }

  async stopRecording(): Promise<string> {
    if (!this.mediaRecorder || !this.recording) {
      return '';
    }

    return new Promise<string>((resolve) => {
      this.resolveRecording = resolve;

      this.mediaRecorder!.onstop = async () => {
        const blob = new Blob(this.audioChunks, { type: 'audio/webm' });

        // Stop all tracks
        this.mediaRecorder!.stream.getTracks().forEach((t) => t.stop());
        this.recording = false;

        // Transcribe with Whisper
        try {
          const result = await this.transcribe(blob);
          this.resolveRecording?.(result);
        } catch (err) {
          console.error('Transcription failed:', err);
          this.resolveRecording?.('');
        }

        this.resolveRecording = null;
      };

      this.mediaRecorder!.stop();
    });
  }

  isRecording(): boolean {
    return this.recording;
  }

  private async transcribe(audioBlob: Blob): Promise<string> {
    // Convert blob to audio data
    const arrayBuffer = await audioBlob.arrayBuffer();

    // Decode audio to float32 samples
    const audioContext = new AudioContext({ sampleRate: 16000 });
    const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
    const float32Data = audioBuffer.getChannelData(0);
    await audioContext.close();

    // Run Whisper
    const pipe = await this.getWhisperPipeline();
    const result = await pipe(float32Data, {
      language: 'en',
      task: 'transcribe',
    });

    return (result as any)?.text?.trim() || '';
  }

  speak(text: string): void {
    if (!this.isTTSSupported()) return;

    speechSynthesis.cancel(); // Stop any current speech

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;

    // Prefer a natural-sounding voice
    const voices = speechSynthesis.getVoices();
    const preferred = voices.find(
      (v) =>
        v.name.includes('Natural') ||
        v.name.includes('Google') ||
        v.name.includes('Microsoft')
    );
    if (preferred) {
      utterance.voice = preferred;
    }

    speechSynthesis.speak(utterance);
  }

  stopSpeaking(): void {
    if (this.isTTSSupported()) {
      speechSynthesis.cancel();
    }
  }

  isSpeaking(): boolean {
    return this.isTTSSupported() && speechSynthesis.speaking;
  }
}
