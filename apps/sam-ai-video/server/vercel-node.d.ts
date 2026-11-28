import type { IncomingMessage, ServerResponse } from "node:http";

declare module "@vercel/node" {
  export interface VercelRequest extends IncomingMessage {
    body: any;
    query: Record<string, string | string[] | undefined>;
    params?: Record<string, string>;
  }

  export interface VercelResponse extends ServerResponse {
    status(code: number): this;
    json(body: unknown): this;
    send(body: unknown): this;
  }
}
