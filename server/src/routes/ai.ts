import type { FastifyInstance } from "fastify";

export async function aiRoutes(app: FastifyInstance): Promise<void> {
  app.get("/api/ai/health", async (request) => {
    const query = request.query as { force?: string } | undefined;
    const force = query?.force === "1" || query?.force === "true";
    const health = await app.ai.checkHealth({ force });
    return { ai: health };
  });
}
