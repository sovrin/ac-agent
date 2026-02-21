import { patchLifecycle, postRegister } from './api';
import {
    containerToAppKey,
    deriveAppFromContainer,
    docker,
    keyString,
} from './utils';

export async function onContainerStart(containerId: string): Promise<void> {
    const derived = await deriveAppFromContainer(containerId);
    if (!derived) return;

    containerToAppKey.set(containerId, derived.key);

    await postRegister(derived.app);
    await patchLifecycle(derived.key, 'running');

    console.log(`[agent] running: ${keyString(derived.key)}`);
}

export async function onContainerStop(containerId: string): Promise<void> {
    let key = containerToAppKey.get(containerId);

    if (!key) {
        const derived = await deriveAppFromContainer(containerId);
        key = derived?.key;
        if (key) containerToAppKey.set(containerId, key);
    }

    if (!key) return;

    await patchLifecycle(key, 'stopped');
    console.log(`[agent] stopped: ${keyString(key)}`);
}

export async function onContainerDestroy(containerId: string): Promise<void> {
    const key = containerToAppKey.get(containerId);

    if (!key) {
        console.log(`[agent] destroyed: ${containerId} (no mapping, skipping)`);
        return;
    }

    await patchLifecycle(key, 'deleted');
    containerToAppKey.delete(containerId);

    console.log(`[agent] deleted: ${keyString(key)}`);
}

/**
 * Reconcile at startup: register all currently-running containers.
 */
export async function reconcileStartup(): Promise<void> {
    const list = await docker.listContainers({ all: false });

    if (list.length === 0) {
        console.log('[agent] startup reconcile: no running containers');
        return;
    }

    console.log(
        `[agent] startup reconcile: found ${list.length} running container(s)`,
    );

    await Promise.allSettled(
        list.map(async (c) => {
            const id = c.Id;
            const derived = await deriveAppFromContainer(id);
            if (!derived) return;

            containerToAppKey.set(id, derived.key);
            await postRegister(derived.app);
            await patchLifecycle(derived.key, 'running');

            console.log(
                `[agent] running (reconcile): ${keyString(derived.key)}`,
            );
        }),
    );
}
