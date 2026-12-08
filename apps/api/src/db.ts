import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('DATABASE_URL is required');
export const guidedDemo = process.env.CRATETRACK_GUIDED_DEMO === '1';
if (guidedDemo) {
  const url = new URL(connectionString);
  if (process.env.CRATETRACK_LOCAL_DEMO !== '1' || process.env.CRATETRACK_ORIGIN !== 'http://localhost:3100' ||
    process.env.CRATETRACK_API_PORT !== '3101' || url.hostname !== '127.0.0.1' || url.port !== '55433' || url.pathname !== '/postgres') {
    throw new Error('The guided demo requires its isolated loopback services');
  }
}
export const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
