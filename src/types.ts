export type Lifecycle = 'running' | 'stopped' | 'deleted';

export type AppPayload = {
    name: string;
    port: number;
    icon: string;
    host: string;
};

export type AppKey = { host: string; name: string; port: number };
