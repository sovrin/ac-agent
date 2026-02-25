import Docker from 'dockerode';
import { EventEmitter } from 'node:events';

import type { ContainerInfo } from './schemas.js';

const WATCHED_EVENTS = new Set([
    'start',
    'stop',
    'die',
    'kill',
    'pause',
    'unpause',
    'create',
    'destroy',
    'rename',
    'restart',
    'health_status',
]);

export class DockerMonitor extends EventEmitter {
    private docker: Docker;
    private eventStream: NodeJS.ReadableStream | null = null;

    constructor(dockerOpts?: Docker.DockerOptions) {
        super();
        this.docker = new Docker(dockerOpts);
    }

    async fetch(): Promise<ContainerInfo[]> {
        const containers = await this.docker.listContainers({ all: true });
        const results: ContainerInfo[] = [];

        for (const c of containers) {
            try {
                const info = await this.inspect(c.Id);
                results.push(info);
            } catch {
                // Container may have been removed between list and inspect
            }
        }

        return results;
    }

    async inspect(id: string): Promise<ContainerInfo> {
        const container = this.docker.getContainer(id);
        const info = await container.inspect();

        const ports = Object.entries(info.NetworkSettings.Ports ?? {}).flatMap(
            ([key, bindings]) => {
                const [portStr, protocol] = key.split('/');
                const containerPort = parseInt(portStr, 10);

                if (!bindings || bindings.length === 0) {
                    return [{ containerPort, protocol: protocol ?? 'tcp' }];
                }

                return bindings.map((b) => ({
                    containerPort,
                    protocol: protocol ?? 'tcp',
                    hostIp: b.HostIp || undefined,
                    hostPort: b.HostPort ? parseInt(b.HostPort, 10) : undefined,
                }));
            },
        );

        return {
            id: info.Id,
            name: info.Name.replace(/^\//, ''),
            state: info.State.Status,
            status: `${info.State.Status} (exit code ${info.State.ExitCode})`,
            createdAt: new Date(info.Created).getTime() / 1000,
            startedAt: info.State.StartedAt || undefined,
            finishedAt: info.State.FinishedAt || undefined,
            restartCount: info.RestartCount,
            labels: info.Config.Labels ?? {},
            ports,
            healthStatus: info.State.Health?.Status ?? undefined,
        };
    }

    async start(): Promise<void> {
        const stream = await this.docker.getEvents({
            filters: { type: ['container'] },
        });

        this.eventStream = stream;

        stream.on('data', (chunk: Buffer) => {
            try {
                const event = JSON.parse(chunk.toString());

                if (!WATCHED_EVENTS.has(event.Action)) return;

                this.inspect(event.Actor.ID).then((container) => {
                    this.emit('container_event', {
                        event: event.Action as string,
                        container,
                    });
                });
            } catch {
                // Ignore malformed events
            }
        });

        stream.on('error', (err) => this.emit('error', err));
        stream.on('end', () => this.emit('disconnected'));
    }

    stop(): void {
        if (this.eventStream) {
            this.eventStream.removeAllListeners();
            if ('destroy' in this.eventStream) {
                (
                    this.eventStream as NodeJS.ReadableStream & {
                        destroy(): void;
                    }
                ).destroy();
            }
            this.eventStream = null;
        }
    }
}
