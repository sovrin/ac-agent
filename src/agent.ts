import { DockerMonitor } from './docker';
import type { AgentMessage, ContainerInfo } from './schemas';
import { WsClient } from './ws-client';

export interface AgentOptions {
    wsUrl: string;
}

export class DockerAgent {
    private docker: DockerMonitor;
    private ws: WsClient;

    constructor(options: AgentOptions) {
        this.docker = new DockerMonitor();
        this.ws = new WsClient({
            url: options.wsUrl,
        });
    }

    async start(): Promise<void> {
        this.docker.on(
            'container_event',
            (data: { event: string; container: ContainerInfo }) => {
                const message: AgentMessage = {
                    type: 'container_event',
                    event: data.event,
                    container: data.container,
                    timestamp: Date.now(),
                };

                console.log(
                    `[agent] Container ${data.event}: ${data.container.name} (${data.container.id.slice(0, 12)})`,
                );

                this.ws.send(message);
            },
        );

        this.docker.on('error', (error) => {
            console.error(`[agent] Docker error: ${error.message}`);
        });

        this.ws.on('connected', () => {
            this.inqure().catch((error) => {
                console.error('[agent] Failed to send full state:', error);
            });
        });

        await this.docker.start();
        console.log('[agent] Listening for Docker events.');

        this.ws.connect();
    }

    stop(): void {
        console.log('[agent] Shutting down…');

        this.docker.stop();
        this.ws.disconnect();
    }

    private async inqure(): Promise<void> {
        const containers = await this.docker.fetch();

        const message: AgentMessage = {
            type: 'full_state',
            containers,
            timestamp: Date.now(),
        };

        console.log(
            `[agent] Sending full state (${containers.length} containers).`,
        );

        this.ws.send(message);
    }
}
