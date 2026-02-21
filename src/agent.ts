import os from 'node:os';
import WebSocket from 'ws';

import { ENV } from './config';
import { getHost } from './utils';

function getAgentId(): string {
    return ENV.AGENT_ID ?? os.hostname();
}

export async function connectPresenceSocket(): Promise<void> {
    const wsUrl = new URL(ENV.AGENT_WS_PATH, ENV.MONITOR_URL);

    // MONITOR_URL is http(s) -> ws(s)
    wsUrl.protocol = wsUrl.protocol === 'https:' ? 'wss:' : 'ws:';

    const agentId = getAgentId();
    const host = getHost();

    const connect = () => {
        const ws = new WebSocket(wsUrl.toString());

        ws.on('open', () => {
            ws.send(
                JSON.stringify({
                    type: 'agent_hello',
                    agentId,
                    host,
                    userAgent: `lc-agent/${process.env.npm_package_version ?? '1.0.0'}`,
                }),
            );
            console.log(`[agent] presence connected (${agentId} -> ${host})`);
        });

        ws.on('close', () => {
            console.warn('[agent] presence disconnected; reconnecting...');
            setTimeout(connect, ENV.RECONNECT_DELAY_MS);
        });

        ws.on('error', (err) => {
            console.warn('[agent] presence socket error', err);
            // close triggers reconnect
        });
    };

    connect();
}
