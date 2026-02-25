import { EventEmitter } from 'node:events';
import WebSocket from 'ws';

import type { AgentMessage } from './schemas.js';

export interface WsClientOptions {
    url: string;
    reconnectIntervalMs?: number;
    maxReconnectIntervalMs?: number;
}

export class WsClient extends EventEmitter {
    private ws: WebSocket | null = null;
    private readonly url: string;
    private readonly reconnectInterval: number;
    private readonly maxReconnectInterval: number;
    private currentReconnectInterval: number;
    private shouldReconnect = true;
    private messageQueue: string[] = [];

    constructor(opts: WsClientOptions) {
        super();
        this.url = opts.url;
        this.reconnectInterval = opts.reconnectIntervalMs ?? 1_000;
        this.maxReconnectInterval = opts.maxReconnectIntervalMs ?? 30_000;
        this.currentReconnectInterval = this.reconnectInterval;
    }

    connect(): void {
        this.shouldReconnect = true;
        this.create();
    }

    disconnect(): void {
        this.shouldReconnect = false;
        this.ws?.close();
        this.ws = null;
    }

    send(message: AgentMessage): void {
        const payload = JSON.stringify(message);

        if (this.ws?.readyState === WebSocket.OPEN) {
            this.ws.send(payload);
        } else {
            this.messageQueue.push(payload);
        }
    }

    private create(): void {
        console.log(`[ws] Connecting to ${this.url}…`);

        this.ws = new WebSocket(this.url);

        this.ws.on('open', () => {
            console.log('[ws] Connected.');
            this.currentReconnectInterval = this.reconnectInterval;

            this.emit('connected');
            this.flush();
        });

        this.ws.on('close', () => {
            console.log('[ws] Disconnected.');
            this.emit('disconnected');

            this.reconnect();
        });

        this.ws.on('error', (err) => {
            console.error('[ws] Error:', err.message);
        });

        this.ws.on('message', (data) => {
            this.emit('message', data.toString());
        });
    }

    private reconnect(): void {
        if (!this.shouldReconnect) return;

        console.log(`[ws] Reconnecting in ${this.currentReconnectInterval}ms…`);

        setTimeout(() => {
            if (this.shouldReconnect) this.create();
        }, this.currentReconnectInterval);

        this.currentReconnectInterval = Math.min(
            this.currentReconnectInterval * 2,
            this.maxReconnectInterval,
        );
    }

    private flush(): void {
        while (
            this.messageQueue.length > 0 &&
            this.ws?.readyState === WebSocket.OPEN
        ) {
            this.ws.send(this.messageQueue.shift()!);
        }
    }
}
