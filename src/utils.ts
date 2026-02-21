import Docker from 'dockerode';
import os from 'node:os';

import { ENV } from './config';
import type { AppKey, AppPayload } from './types.js';

export const docker = new Docker({ socketPath: ENV.DOCKER_SOCKET });

/**
 * Map from containerId → AppKey so destroy events (where inspect may fail)
 * can still identify the app.
 */
export const containerToAppKey = new Map<string, AppKey>();

export function keyString(k: AppKey): string {
    return `${k.host}::${k.name}::${k.port}`;
}

export function getHost(): string {
    return ENV.AGENT_HOST ?? os.hostname();
}

export function iconFromLabels(labels?: Record<string, string>): string {
    return (
        labels?.['app.icon'] ?? labels?.['com.example.icon'] ?? ENV.DEFAULT_ICON
    );
}

export function containerNameFromInspect(name?: string): string | null {
    if (!name) return null;
    return name.startsWith('/') ? name.slice(1) : name;
}

/**
 * Prefer published port; fall back to private port if allowed.
 */
export function pickPortFromInspect(
    data: any,
): { port: number; hasPublished: boolean } | null {
    const portsObj = data?.NetworkSettings?.Ports as
        | Record<string, Array<{ HostPort: string }> | null>
        | undefined;
    if (!portsObj) return null;

    for (const bindings of Object.values(portsObj)) {
        if (!bindings) continue;
        const b = bindings.find((x) => x?.HostPort);
        if (b?.HostPort)
            return { port: Number(b.HostPort), hasPublished: true };
    }

    const exposed = Object.keys(portsObj);
    if (exposed.length > 0) {
        const first = exposed[0]!;
        const privatePort = Number(first.split('/')[0]);
        if (Number.isFinite(privatePort))
            return { port: privatePort, hasPublished: false };
    }

    return null;
}

/**
 * Inspect a container and derive an AppPayload + AppKey.
 */
export async function deriveAppFromContainer(
    containerId: string,
): Promise<{ app: AppPayload; key: AppKey } | null> {
    const host = getHost();
    const container = docker.getContainer(containerId);

    let data: any;
    try {
        data = await container.inspect();
    } catch {
        return null;
    }

    const name = containerNameFromInspect(data?.Name);
    if (!name) return null;

    const portInfo = pickPortFromInspect(data);
    if (!portInfo) return null;

    if (ENV.REQUIRE_PUBLISHED_PORT && !portInfo.hasPublished) {
        return null;
    }

    const icon = iconFromLabels(data?.Config?.Labels ?? undefined);
    const port = portInfo.port;

    const app: AppPayload = { name, port, icon, host };
    const key: AppKey = { name, port, host };

    return { app, key };
}
