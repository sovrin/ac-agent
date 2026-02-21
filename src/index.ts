import { connectPresenceSocket } from './agent';
import { ENV } from './config';
import { startEventLoop } from './events.js';
import { reconcileStartup } from './handlers.js';
import { getHost } from './utils';

async function main(): Promise<void> {
    console.log(`[agent] monitor=${ENV.MONITOR_URL}`);
    console.log(`[agent] host=${getHost()}`);
    console.log(`[agent] docker_socket=${ENV.DOCKER_SOCKET}`);
    console.log(`[agent] require_published_port=${ENV.REQUIRE_PUBLISHED_PORT}`);

    await reconcileStartup();
    await startEventLoop();
    await connectPresenceSocket();
}

main().catch((e) => {
    console.error('[agent] fatal', e);
    process.exitCode = 1;
});
