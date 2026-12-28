/**
 * https://localhost:<port> for the panel in Microsoft Word: hands requests to the server that already runs on
 * http://127.0.0.1. Only the panel's own paths are reachable here – neither the settings nor the MCP endpoint.
 */
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import type { Duplex } from 'node:stream';
import type { FastifyInstance } from 'fastify';

/** `localhost` leads to either of them, depending on the system. */
const HOSTS = ['127.0.0.1', '::1'];
const PANEL_PATHS = /^\/(word|v1)\//;
const BRIDGE_PATH = /^\/v1\/bridge(\?|$)/;

/** The computer has no IPv6: then `localhost` does not lead there either. */
function missingAddress(host: string, err: NodeJS.ErrnoException): boolean {
  return host === '::1' && ['EADDRNOTAVAIL', 'EAFNOSUPPORT'].includes(err.code ?? '');
}

function listen(server: net.Server, host: string, port: number): Promise<void> {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen({ host, port, exclusive: true }, () => {
      server.off('error', reject);
      resolve();
    });
  });
}

export class SecureServer {
  private readonly servers: https.Server[] = [];
  private readonly sockets = new Set<net.Socket>();

  private constructor(readonly port: number) {}

  static async start(app: FastifyInstance, port: number, certificate: { cert: string; key: string }): Promise<SecureServer> {
    const self = new SecureServer(port);
    try {
      for (const host of HOSTS) {
        const server = https.createServer(certificate, (req: http.IncomingMessage, res: http.ServerResponse) => {
          if (PANEL_PATHS.test(req.url ?? '')) app.routing(req, res);
          else res.writeHead(404).end();
        });
        server.on('upgrade', (req: http.IncomingMessage, socket: Duplex, head: Buffer) => {
          if (!BRIDGE_PATH.test(req.url ?? '') || !app.server.emit('upgrade', req, socket, head)) socket.destroy();
        });
        server.on('secureConnection', (socket) => {
          self.sockets.add(socket);
          socket.once('close', () => self.sockets.delete(socket));
        });
        try {
          await listen(server, host, port);
          server.on('error', () => {});
          self.servers.push(server);
        } catch (err) {
          if (!missingAddress(host, err as NodeJS.ErrnoException)) throw err;
        }
      }
    } catch (err) {
      await self.close();
      throw err;
    }
    return self;
  }

  async close(): Promise<void> {
    const closed = this.servers.map((s) => new Promise((resolve) => s.close(resolve)));
    for (const s of this.sockets) s.destroySoon(); // open editors keep their connection for hours
    await Promise.all(closed);
  }
}

/** The first port from this one on that is free on all addresses of `localhost`. */
export async function nextFreePort(from: number): Promise<number> {
  for (let port = from; port < Math.min(from + 200, 65536); port++) {
    let free = true;
    for (const host of HOSTS) {
      const probe = net.createServer();
      try {
        await listen(probe, host, port);
        await new Promise((resolve) => probe.close(resolve));
      } catch (err) {
        if (!missingAddress(host, err as NodeJS.ErrnoException)) free = false;
      }
    }
    if (free) return port;
  }
  throw new Error(`no free port from ${from} on`);
}
