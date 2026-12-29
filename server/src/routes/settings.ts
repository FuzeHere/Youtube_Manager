import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { logAudit } from "../services/audit.js";
import { getYoutubeSettings, saveYoutubeSettings } from "../services/settings.js";

const updateYoutubeSettingsSchema = z.object({
  clientId: z.string().trim().max(300),
  clientSecret: z.string().trim().max(300).optional(),
  clearClientSecret: z.boolean().optional(),
});

export async function settingsRoutes(app: FastifyInstance): Promise<void> {
  app.get("/api/settings/youtube", async () => {
    const youtube = await getYoutubeSettings(app.db, app.config.appUrl);
    return { youtube };
  });

  app.put("/api/settings/youtube", async (request, reply) => {
    const parsed = updateYoutubeSettingsSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: parsed.error.issues[0]?.message ?? "Pengaturan YouTube tidak valid.",
      });
    }

    const { view, secretUpdated } = await saveYoutubeSettings(
      app.db,
      app.config.encryptionKey,
      app.config.appUrl,
      parsed.data,
    );

    await logAudit(app.db, {
      actor: request.user!.email,
      action: "settings.youtube.update",
      entity: "settings",
      entityId: "youtube",
      detail: {
        hasClientId: Boolean(view.clientId),
        secretUpdated,
        oauthConfigured: view.oauthConfigured,
      },
    });

    return { youtube: view };
  });
}
