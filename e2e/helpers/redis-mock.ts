import { EventEmitter } from 'events';

/**
 * In-Memory Redis Mock for E2E Tests
 * Implements core ioredis functionality for testing without external dependencies
 */
export class RedisMock extends EventEmitter {
  private storage: Map<string, { value: string; expires?: number }> = new Map();
  private subscriptions: Map<string, Set<string>> = new Map();
  private connected: boolean = false;

  constructor(options?: any) {
    super();
    // Simulate async connection
    setTimeout(() => {
      this.connected = true;
      this.emit('connect');
      this.emit('ready');
    }, 10);
  }

  async ping(): Promise<string> {
    if (!this.connected) throw new Error('Redis not connected');
    return 'PONG';
  }

  async set(key: string, value: string): Promise<'OK'> {
    this.storage.set(key, { value });
    return 'OK';
  }

  async setex(key: string, seconds: number, value: string): Promise<'OK'> {
    const expires = Date.now() + seconds * 1000;
    this.storage.set(key, { value, expires });
    
    // Auto-expire
    setTimeout(() => {
      const item = this.storage.get(key);
      if (item && item.expires === expires) {
        this.storage.delete(key);
      }
    }, seconds * 1000);
    
    return 'OK';
  }

  async get(key: string): Promise<string | null> {
    const item = this.storage.get(key);
    if (!item) return null;
    
    // Check if expired
    if (item.expires && Date.now() > item.expires) {
      this.storage.delete(key);
      return null;
    }
    
    return item.value;
  }

  async del(...keys: string[]): Promise<number> {
    let deleted = 0;
    for (const key of keys) {
      if (this.storage.delete(key)) deleted++;
    }
    return deleted;
  }

  async exists(...keys: string[]): Promise<number> {
    let count = 0;
    for (const key of keys) {
      const item = this.storage.get(key);
      if (item && (!item.expires || Date.now() <= item.expires)) {
        count++;
      }
    }
    return count;
  }

  async incr(key: string): Promise<number> {
    const current = await this.get(key);
    const newValue = (parseInt(current || '0') + 1).toString();
    await this.set(key, newValue);
    return parseInt(newValue);
  }

  async keys(pattern: string): Promise<string[]> {
    const regex = new RegExp('^' + pattern.replace(/\*/g, '.*') + '$');
    return Array.from(this.storage.keys()).filter(key => regex.test(key));
  }

  async subscribe(...channels: string[]): Promise<void> {
    for (const channel of channels) {
      if (!this.subscriptions.has(channel)) {
        this.subscriptions.set(channel, new Set());
      }
    }
  }

  async publish(channel: string, message: string): Promise<number> {
    const subscribers = this.subscriptions.get(channel);
    if (!subscribers) return 0;
    
    // Emit to all subscribers
    setImmediate(() => {
      this.emit('message', channel, message);
    });
    
    return subscribers.size || 0;
  }

  async quit(): Promise<'OK'> {
    this.connected = false;
    this.storage.clear();
    this.subscriptions.clear();
    this.emit('end');
    return 'OK';
  }

  async disconnect(): Promise<void> {
    await this.quit();
  }

  // Additional required methods
  async flushall(): Promise<'OK'> {
    this.storage.clear();
    return 'OK';
  }

  async ttl(key: string): Promise<number> {
    const item = this.storage.get(key);
    if (!item) return -2;
    if (!item.expires) return -1;
    const remaining = Math.ceil((item.expires - Date.now()) / 1000);
    return remaining > 0 ? remaining : -2;
  }
}

// Export as default for ioredis compatibility
export default RedisMock;
