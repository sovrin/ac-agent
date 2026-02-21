import { ENV } from './config';
import {
    onContainerDestroy,
    onContainerStart,
    onContainerStop,
} from './handlers';
import { docker } from './utils';

export async function startEventLoop(): Promise<void> {
    const stream = await docker.getEvents({
        filters: JSON.stringify({ type: ['container'] }),
    });

    console.log('[agent] subscribed to docker events');

    stream.on('data', (buf: Buffer) => {
        const lines = buf.toString('utf8').split('\n').filter(Boolean);

        for (const line of lines) {
            let event: any;
            try {
                event = JSON.parse(line);
            } catch {
                continue;
            }

            if (event?.Type !== 'container') continue;

            const containerId: string | undefined = event?.id;
            const action: string | undefined = event?.Action;

            if (!containerId || !action) continue;

            if (action === 'start') {
                void onContainerStart(containerId).catch((e) =>
                    console.error('[agent] start handler error', e),
                );
            } else if (action === 'stop' || action === 'die') {
                void onContainerStop(containerId).catch((e) =>
                    console.error('[agent] stop handler error', e),
                );
            } else if (action === 'destroy') {
                void onContainerDestroy(containerId).catch((e) =>
                    console.error('[agent] destroy handler error', e),
                );
            }
        }
    });

    const reconnect = () => {
        console.warn('[agent] event stream ended; reconnecting...');
        setTimeout(
            () => void startEventLoop().catch(console.error),
            ENV.RECONNECT_DELAY_MS,
        );
    };

    stream.on('end', reconnect);
    stream.on('close', reconnect);
    stream.on('error', (err: any) => {
        console.error('[agent] event stream error', err);
        reconnect();
    });
}
