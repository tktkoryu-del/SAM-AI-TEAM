declare module "@vercel/node" {
  export interface VercelRequest {
    method?: string;
    headers: Record<string, string | undefined>;
    socket: { remoteAddress?: string };
    body: any;
    query: Record<string, string | string[] | undefined>;
    params?: Record<string, string>;
  }

  export interface VercelResponse {
    setHeader(name: string, value: string | number | readonly string[]): this;
    status(code: number): this;
    json(body: unknown): this;
    send(body: unknown): this;
  }
}
