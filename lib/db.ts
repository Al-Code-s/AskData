import { PrismaClient } from "@prisma/client";
const shared = globalThis as typeof globalThis & { askdataPrisma?: PrismaClient };
export const db = shared.askdataPrisma ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") shared.askdataPrisma = db;
