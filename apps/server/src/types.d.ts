import 'fastify';
import type { SessionUser } from '@chengxing/contracts';

declare module 'fastify' {
  interface FastifyRequest {
    authUser: SessionUser | null;
    sessionTokenHash: string | null;
  }
}
