import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { listAuditLogs } from "../services/audit.js";

const querySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(30),
});

export async function auditRoutes(app: FastifyInstance): Promise<void> {
  app.get("/api/audit-logs", async (request) => {
    const parsed = querySchema.safeParse(request.query);
    const limit = parsed.success ? parsed.data.limit : 30;
    const logs = await listAuditLogs(app.db, limit);
    return { logs };
  });
}
