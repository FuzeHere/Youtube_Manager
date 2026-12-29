import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { logAudit } from "../services/audit.js";
import {
  authenticateUser,
  createSession,
  deleteSession,
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
} from "../services/auth.js";

const loginSchema = z.object({
  email: z.string().email("Format email tidak valid."),
  password: z.string().min(1, "Kata sandi wajib diisi."),
});

export async function authRoutes(app: FastifyInstance): Promise<void> {
  app.post("/api/auth/login", async (request, reply) => {
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: parsed.error.issues[0]?.message ?? "Data login tidak valid.",
      });
    }

    const user = await authenticateUser(app.db, parsed.data.email, parsed.data.password);
    if (!user) {
      await logAudit(app.db, {
        actor: parsed.data.email.toLowerCase(),
        action: "auth.login_failed",
        entity: "session",
      });
      return reply.code(401).send({
        error: "Email atau kata sandi salah.",
      });
    }

    const { token } = await createSession(app.db, user.id);

    reply.setCookie(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: app.config.nodeEnv === "production",
      path: "/",
      maxAge: SESSION_TTL_SECONDS,
    });

    await logAudit(app.db, {
      actor: user.email,
      action: "auth.login",
      entity: "session",
      entityId: user.id,
    });

    return reply.send({ user });
  });

  app.post("/api/auth/logout", async (request, reply) => {
    const token = request.cookies[SESSION_COOKIE_NAME];
    if (token) {
      await deleteSession(app.db, token);
    }

    if (request.user) {
      await logAudit(app.db, {
        actor: request.user.email,
        action: "auth.logout",
        entity: "session",
        entityId: request.user.id,
      });
    }

    reply.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: true,
      sameSite: "lax",
      secure: app.config.nodeEnv === "production",
      path: "/",
    });

    return reply.send({ ok: true });
  });

  app.get("/api/auth/me", async (request) => {
    return { user: request.user };
  });
}
