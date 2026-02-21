import { ENV } from './config';
import type { AppKey, AppPayload, Lifecycle } from './types';

export async function postRegister(app: AppPayload): Promise<void> {
    const url = new URL(ENV.REGISTER_PATH, ENV.MONITOR_URL).toString();
    const resp = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(app),
    });
    if (!resp.ok) {
        const text = await resp.text().catch(() => '');
        throw new Error(
            `POST ${ENV.REGISTER_PATH} failed (${resp.status}): ${text}`,
        );
    }
}

export async function patchLifecycle(
    k: AppKey,
    lifecycle: Lifecycle,
): Promise<void> {
    const url = new URL(ENV.LIFECYCLE_PATH, ENV.MONITOR_URL).toString();
    const resp = await fetch(url, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...k, lifecycle }),
    });
    if (!resp.ok) {
        const text = await resp.text().catch(() => '');
        throw new Error(
            `PATCH ${ENV.LIFECYCLE_PATH} failed (${resp.status}): ${text}`,
        );
    }
}
