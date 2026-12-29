import { desc, eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { creators } from "../db/schema.js";
import { logAudit } from "../services/audit.js";

const creatorStatusSchema = z.enum(["active", "paused", "archived"]);

const createCreatorSchema = z.object({
  name: z.string().trim().min(1, "Nama kreator wajib diisi.").max(120),
  niche: z.string().trim().max(120).optional().default(""),
  notes: z.string().trim().max(4000).optional().default(""),
  status: creatorStatusSchema.optional().default("active"),
});

const updateCreatorSchema = z
  .object({
    name: z.string().trim().min(1, "Nama kreator wajib diisi.").max(120).optional(),
    niche: z.string().trim().max(120).optional(),
    notes: z.string().trim().max(4000).optional(),
    status: creatorStatusSchema.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu kolom harus diubah.",
  });

const idParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export async function creatorRoutes(app: FastifyInstance): Promise<void> {
  app.get("/api/creators", async () => {
    const items = await app.db.select().from(creators).orderBy(desc(creators.id));
    return { creators: items };
  });

  app.get("/api/creators/:id", async (request, reply) => {
    const params = idParamSchema.safeParse(request.params);
    if (!params.success) {
      return reply.code(400).send({ error: "ID kreator tidak valid." });
    }

    const [creator] = await app.db
      .select()
      .from(creators)
      .where(eq(creators.id, params.data.id))
      .limit(1);

    if (!creator) {
      return reply.code(404).send({ error: "Kreator tidak ditemukan." });
    }

    return { creator };
  });

  app.post("/api/creators", async (request, reply) => {
    const parsed = createCreatorSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: parsed.error.issues[0]?.message ?? "Data kreator tidak valid.",
      });
    }

    const now = new Date().toISOString();
    const [created] = await app.db
      .insert(creators)
      .values({
        name: parsed.data.name,
        niche: parsed.data.niche,
        notes: parsed.data.notes,
        status: parsed.data.status,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    await logAudit(app.db, {
      actor: request.user!.email,
      action: "creator.create",
      entity: "creator",
      entityId: created.id,
      detail: { name: created.name, niche: created.niche, status: created.status },
    });

    return reply.code(201).send({ creator: created });
  });

  app.patch("/api/creators/:id", async (request, reply) => {
    const params = idParamSchema.safeParse(request.params);
    if (!params.success) {
      return reply.code(400).send({ error: "ID kreator tidak valid." });
    }

    const parsed = updateCreatorSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: parsed.error.issues[0]?.message ?? "Data perubahan tidak valid.",
      });
    }

    const [updated] = await app.db
      .update(creators)
      .set({
        ...parsed.data,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(creators.id, params.data.id))
      .returning();

    if (!updated) {
      return reply.code(404).send({ error: "Kreator tidak ditemukan." });
    }

    await logAudit(app.db, {
      actor: request.user!.email,
      action: "creator.update",
      entity: "creator",
      entityId: updated.id,
      detail: { changedFields: Object.keys(parsed.data), name: updated.name },
    });

    return { creator: updated };
  });

  app.delete("/api/creators/:id", async (request, reply) => {
    const params = idParamSchema.safeParse(request.params);
    if (!params.success) {
      return reply.code(400).send({ error: "ID kreator tidak valid." });
    }

    const [deleted] = await app.db
      .delete(creators)
      .where(eq(creators.id, params.data.id))
      .returning();

    if (!deleted) {
      return reply.code(404).send({ error: "Kreator tidak ditemukan." });
    }

    await logAudit(app.db, {
      actor: request.user!.email,
      action: "creator.delete",
      entity: "creator",
      entityId: deleted.id,
      detail: { name: deleted.name },
    });

    return { ok: true, deletedId: deleted.id };
  });
}
