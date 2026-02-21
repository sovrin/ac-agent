import { z } from 'zod';

const EnvSchema = z.object({
    MONITOR_URL: z.string().min(1),
    REGISTER_PATH: z.string().default('/apps'),
    LIFECYCLE_PATH: z.string().default('/apps/lifecycle'),

    AGENT_HOST: z.string().optional(),
    DEFAULT_ICON: z.string().default('🐳'),

    REQUIRE_PUBLISHED_PORT: z
        .string()
        .optional()
        .transform((v) => (v ?? 'true').toLowerCase() === 'true'),

    RECONNECT_DELAY_MS: z.coerce.number().int().positive().default(3000),

    DOCKER_SOCKET: z.string().default('/var/run/docker.sock'),

    AGENT_WS_PATH: z.string().default('/ws/agents'),
    AGENT_ID: z.string().optional(), // if not set, default to hostname
});

export const ENV = EnvSchema.parse(process.env);
