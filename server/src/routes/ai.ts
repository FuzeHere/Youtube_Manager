import type { FastifyInstance } from "fastify";

export async function aiRoutes(app: FastifyInstance): Promise<void> {
  app.get("/api/ai/health", async () => {
    const health = await app.ai.checkHealth();
    return { ai: health };
  });
}
