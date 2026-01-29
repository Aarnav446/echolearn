
import { GoogleGenAI, LiveServerMessage, Modality, Type, FunctionDeclaration } from "@google/genai";
import { UserProfile } from "../types";

const displayVisualTool: FunctionDeclaration = {
  name: "display_visual",
  description: "Display a static visual aid or diagram to the student for conceptual clarity.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      topic: { type: Type.STRING, description: "The specific topic or mechanism to visualize." }
    },
    required: ["topic"]
  }
};

const displayVideoTool: FunctionDeclaration = {
  name: "display_video",
  description: "Display an animated video for dynamic processes or complex physical motion.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      topic: { type: Type.STRING, description: "The specific dynamic process to animate." }
    },
    required: ["topic"]
  }
};

export class LiveSessionManager {
  private audioContext: AudioContext | null = null;
  private inputAudioContext: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private processor: ScriptProcessorNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private nextStartTime = 0;
  private sources = new Set<AudioBufferSourceNode>();
  private activeSession: any = null;

  // Keepalive and reconnection state
  private keepaliveTimer: NodeJS.Timeout | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private isReconnecting = false;
  private lastUser: UserProfile | null = null;
  private lastContext: string | undefined = undefined;

  public onTranscriptionUpdate: (text: string, isUser: boolean) => void = () => { };
  public onConnect: () => void = () => { };
  public onDisconnect: () => void = () => { };
  public onReconnecting: (attempt: number) => void = () => { };
  public onToolCall: (name: string, args: any) => Promise<any> = async () => ({ result: "ok" });

  constructor(private apiKey: string) { }

  async connect(user: UserProfile, contextNote?: string) {
    // Store connection parameters for reconnection
    this.lastUser = user;
    this.lastContext = contextNote;

    try {
      // ALWAYS use the most current API key from import.meta.env.VITE_GEMINI_API_KEY
      const currentKey = (import.meta as any).env.VITE_GEMINI_API_KEY || this.apiKey;
      if (!currentKey) throw new Error("API Key missing. Please select a key in the setup dialog.");

      const ai = new GoogleGenAI({ apiKey: currentKey });

      this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      this.inputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });

      if (this.audioContext.state === 'suspended') await this.audioContext.resume();
      if (this.inputAudioContext.state === 'suspended') await this.inputAudioContext.resume();

      try {
        this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch (mediaError: any) {
        throw new Error("Microphone access denied or hardware not found.");
      }

      // CRITICAL: Aggressive truncation to 4000 chars to avoid 431 Request Header Fields Too Large (Network Error)
      const truncatedContext = contextNote ? contextNote.substring(0, 4000) : "NO MANUSCRIPT LOADED.";

      const systemPrompt = `You are EchoLearn, an Elite AI Tutor. User: ${user.full_name}.
          PROTOCOL: Initiate dialogue immediately.
          GREETING:
          1. Greet warmly.
          2. IF STUDY MATERIAL LOADED: Acknowledge "${truncatedContext.substring(0, 50)}..." and invite deep reconstruction.
          3. IF UNBOUND: Ask for a topic to deconstruct.
          STYLE: Professional, Socratic, concise. Use display_visual/display_video for complex mechanisms.
          CONTEXT: ${truncatedContext}`;

      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-12-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } }
          },
          systemInstruction: systemPrompt,
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          tools: [{
            functionDeclarations: [displayVisualTool, displayVideoTool]
          }]
        },
        callbacks: {
          onopen: () => {
            this.reconnectAttempts = 0; // Reset reconnect counter on successful connection
            this.isReconnecting = false;
            this.onConnect();
            this.startStreaming(sessionPromise);
            this.startKeepalive(sessionPromise); // Start keepalive mechanism
            sessionPromise.then(session => {
              this.activeSession = session;
            });
          },
          onmessage: (msg) => this.handleMessage(msg, sessionPromise),
          onclose: (e) => {
            console.debug("Live Session Closed", e);
            this.stopKeepalive();

            // Attempt auto-reconnection if not manually disconnected
            if (!this.isReconnecting && this.reconnectAttempts < this.maxReconnectAttempts) {
              this.attemptReconnect();
            } else {
              this.onDisconnect();
              this.cleanup();
            }
          },
          onerror: (err) => {
            console.error("Live Session Error:", err);
            this.stopKeepalive();

            // Attempt auto-reconnection on error if not fatal
            if (!this.isReconnecting && this.reconnectAttempts < this.maxReconnectAttempts) {
              this.attemptReconnect();
            } else {
              this.onDisconnect();
              this.cleanup();
            }
          },
        }
      });

      return sessionPromise;
    } catch (err: any) {
      this.cleanup();
      throw err;
    }
  }

  toggleMute(isMuted: boolean) {
    if (this.stream) {
      this.stream.getAudioTracks().forEach(track => { track.enabled = !isMuted; });
    }
  }

  private startStreaming(sessionPromise: Promise<any>) {
    if (!this.inputAudioContext || !this.stream) return;
    this.source = this.inputAudioContext.createMediaStreamSource(this.stream);
    this.processor = this.inputAudioContext.createScriptProcessor(4096, 1, 1);
    this.processor.onaudioprocess = (e) => {
      const inputData = e.inputBuffer.getChannelData(0);
      const pcmBlob = this.createPcmBlob(inputData);
      sessionPromise.then(session => {
        if (session) session.sendRealtimeInput({ media: pcmBlob });
      }).catch(() => { });
    };
    this.source.connect(this.processor);
    this.processor.connect(this.inputAudioContext.destination);
  }

  private async handleMessage(message: LiveServerMessage, sessionPromise: Promise<any>) {
    if (message.toolCall) {
      for (const fc of message.toolCall.functionCalls) {
        const res = await this.onToolCall(fc.name, fc.args);
        sessionPromise.then(s => s.sendToolResponse({
          functionResponses: { id: fc.id, name: fc.name, response: res }
        }));
      }
    }

    const audioData = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
    if (audioData && this.audioContext) {
      this.nextStartTime = Math.max(this.nextStartTime, this.audioContext.currentTime);
      try {
        const buffer = await this.decodePcm(audioData);
        const src = this.audioContext.createBufferSource();
        src.buffer = buffer;
        src.connect(this.audioContext.destination);
        src.addEventListener('ended', () => this.sources.delete(src));
        src.start(this.nextStartTime);
        this.nextStartTime += buffer.duration;
        this.sources.add(src);
      } catch (e) {
        console.error("Audio Decode/Playback Error", e);
      }
    }

    if (message.serverContent?.outputTranscription?.text) this.onTranscriptionUpdate(message.serverContent.outputTranscription.text, false);
    if (message.serverContent?.inputTranscription?.text) this.onTranscriptionUpdate(message.serverContent.inputTranscription.text, true);

    if (message.serverContent?.interrupted) {
      this.sources.forEach(s => { try { s.stop(); } catch (e) { } });
      this.sources.clear();
      this.nextStartTime = 0;
    }
  }

  private createPcmBlob(data: Float32Array) {
    const l = data.length;
    const int16 = new Int16Array(l);
    for (let i = 0; i < l; i++) {
      int16[i] = data[i] * 32768;
    }
    const bytes = new Uint8Array(int16.buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return {
      data: btoa(binary),
      mimeType: 'audio/pcm;rate=16000',
    };
  }

  private async decodePcm(base64: string) {
    if (!this.audioContext) throw new Error("Audio Context missing");
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const int16 = new Int16Array(bytes.buffer);
    const buffer = this.audioContext.createBuffer(1, int16.length, 24000);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < int16.length; i++) data[i] = int16[i] / 32768.0;
    return buffer;
  }

  private startKeepalive(sessionPromise: Promise<any>) {
    this.stopKeepalive(); // Clear any existing timer

    // Send a keepalive signal every 30 seconds to prevent idle timeout
    this.keepaliveTimer = setInterval(() => {
      sessionPromise.then(session => {
        if (session && this.activeSession) {
          // Send empty audio frame as keepalive
          const emptyFrame = new Float32Array(480); // 30ms of silence at 16kHz
          const pcmBlob = this.createPcmBlob(emptyFrame);
          try {
            session.sendRealtimeInput({ media: pcmBlob });
            console.debug("Keepalive signal sent");
          } catch (e) {
            console.warn("Keepalive failed:", e);
          }
        }
      }).catch(() => { });
    }, 30000); // 30 seconds
  }

  private stopKeepalive() {
    if (this.keepaliveTimer) {
      clearInterval(this.keepaliveTimer);
      this.keepaliveTimer = null;
    }
  }

  private async attemptReconnect() {
    if (this.isReconnecting) return;

    this.isReconnecting = true;
    this.reconnectAttempts++;

    // Exponential backoff: 1s, 2s, 4s, 8s, 16s
    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts - 1), 30000);

    console.log(`Attempting reconnection ${this.reconnectAttempts}/${this.maxReconnectAttempts} in ${delay}ms`);
    this.onReconnecting(this.reconnectAttempts);

    await new Promise(resolve => setTimeout(resolve, delay));

    try {
      if (this.lastUser) {
        await this.connect(this.lastUser, this.lastContext);
      }
    } catch (err) {
      console.error("Reconnection failed:", err);

      // Try again if we haven't exceeded max attempts
      if (this.reconnectAttempts < this.maxReconnectAttempts) {
        this.isReconnecting = false;
        this.attemptReconnect();
      } else {
        this.onDisconnect();
        this.cleanup();
      }
    }
  }

  private cleanup() {
    this.stopKeepalive();
    this.sources.forEach(s => { try { s.stop(); } catch (e) { } });
    this.sources.clear();
    if (this.activeSession) {
      try { this.activeSession.close(); } catch (e) { }
      this.activeSession = null;
    }
    if (this.processor) {
      this.processor.disconnect();
      this.processor = null;
    }
    if (this.source) {
      this.source.disconnect();
      this.source = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach(t => t.stop());
      this.stream = null;
    }
  }

  disconnect() {
    // Prevent auto-reconnection when manually disconnecting
    this.reconnectAttempts = this.maxReconnectAttempts;
    this.isReconnecting = false;
    this.cleanup();
  }
}
