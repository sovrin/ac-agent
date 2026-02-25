import { z } from 'zod';

export const PortBindingSchema = z.object({
    containerPort: z.number(),
    protocol: z.string(),
    hostIp: z.string().optional(),
    hostPort: z.number().optional(),
});

export const ContainerInfoSchema = z.object({
    id: z.string(),
    name: z.string(),
    state: z.string(),
    status: z.string(),
    createdAt: z.number(),
    startedAt: z.string().optional(),
    finishedAt: z.string().optional(),
    restartCount: z.number(),
    labels: z.record(z.string(), z.string()),
    ports: z.array(PortBindingSchema),
    healthStatus: z.string().optional(),
});

export type ContainerInfo = z.infer<typeof ContainerInfoSchema>;

export const ContainerEventSchema = z.object({
    type: z.literal('container_event'),
    event: z.string(),
    container: ContainerInfoSchema,
    timestamp: z.number(),
});

export const FullStateSchema = z.object({
    type: z.literal('full_state'),
    containers: z.array(ContainerInfoSchema),
    timestamp: z.number(),
});

export const AgentMessageSchema = z.discriminatedUnion('type', [
    ContainerEventSchema,
    FullStateSchema,
]);

export type AgentMessage = z.infer<typeof AgentMessageSchema>;
