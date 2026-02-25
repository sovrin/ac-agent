import { DockerAgent } from './agent';

const WS_URL = process.env.WS_URL ?? 'ws://localhost:8080';

const agent = new DockerAgent({
    wsUrl: WS_URL,
});

async function main(): Promise<void> {
    console.log(`[main] Docker Agent starting (server: ${WS_URL})`);

    await agent.start();

    const shutdown = () => {
        agent.stop();

        process.exit(0);
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
}

main().catch((error) => {
    console.error('[main] Unhandled error:', error);
    process.exit(1);
});
