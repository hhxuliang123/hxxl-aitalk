// AudioStreamSender.ts
import logger from '@/utils/logger';
import globalHxxlConfig from '@/lib/HxxlConfig';

export class AudioStreamSender {
  private buffer: any[] = [];

  private bufferSize: number = 10;

  private sessionId: string;

  private wsUrl: string;

  private ws: WebSocket | null = null;

  constructor() {
    this.wsUrl = 'wss://aitalk.hubeixinli.com/ws/audio';
    this.sessionId = this.generateSessionId();
  }

  private generateSessionId(): string {
    return `audio_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  async connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.wsUrl);

      this.ws.onopen = () => {
        logger.log('WebSocket 连接成功');
        this.ws?.send(JSON.stringify({
          type: 'init',
          sessionId: this.sessionId,
          owner: globalHxxlConfig.getOwner(),
          uid: globalHxxlConfig.getUid(),
          talkId: globalHxxlConfig.getTalkId(),
          timestamp: Date.now()
        }));
        resolve();
      };

      this.ws.onerror = (error) => {
        logger.error('WebSocket 错误:', error);
        reject(error);
      };

      this.ws.onclose = () => {
        logger.log('WebSocket 连接关闭');
      };
    });
  }

  handleAudioFrame(audioFrame: any, userId: string): void {
    this.buffer.push({ data: audioFrame, userId, timestamp: Date.now() });
    if (this.buffer.length >= this.bufferSize) {
      this.sendBuffer();
    }
  }

  private sendBuffer(): void {
    if (this.buffer.length === 0 || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    
    const payload = {
      type: 'audio_data',
      sessionId: this.sessionId,
      owner: globalHxxlConfig.getOwner(),
      uid: globalHxxlConfig.getUid(),
      talkId: globalHxxlConfig.getTalkId(), 
      frames: this.buffer,
      timestamp: Date.now()
    };

    this.ws.send(JSON.stringify(payload));
    this.buffer = [];
  }

  flush(): void {
    this.sendBuffer();
  }

  async stop(): Promise<void> {
    this.flush();

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({
        type: 'end',
        sessionId: this.sessionId,
        owner: globalHxxlConfig.getOwner(),
        uid: globalHxxlConfig.getUid(),
        talkId: globalHxxlConfig.getTalkId(),
        timestamp: Date.now()
      }));
      await new Promise(resolve => {setTimeout(resolve, 100)});
      this.ws.close();
    }
  }
}


export default AudioStreamSender

