import { z } from "zod";

export type AIFeature = "default" | "skill" | "comments" | "ideas" | "report" | "strategy";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface AIServiceOptions {
  baseUrl: string;
  apiKey: string;
  models: {
    default: string;
    skill?: string;
    comments?: string;
    ideas?: string;
    report?: string;
    strategy?: string;
  };
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export interface AIHealthResult {
  ok: boolean;
  configured: boolean;
  baseUrl: string;
  modelDefault: string;
  featureModels: Record<AIFeature, string>;
  modelsCount?: number;
  sampleModels?: string[];
  statusCode?: number;
  error?: string;
}

const modelsResponseSchema = z.object({
  data: z
    .array(
      z.object({
        id: z.string(),
      }),
    )
    .optional(),
});

const chatCompletionResponseSchema = z.object({
  choices: z
    .array(
      z.object({
        message: z.object({
          content: z.string().nullable().optional(),
        }),
      }),
    )
    .min(1),
});

function sanitizeText(text: string, secret: string): string {
  if (!secret) return text;
  return text.split(secret).join("[REDACTED]");
}

function stripJsonCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenceMatch ? fenceMatch[1].trim() : trimmed;
}

export class AIService {
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly models: AIServiceOptions["models"];
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(options: AIServiceOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, "");
    this.apiKey = options.apiKey.trim();
    this.models = options.models;
    this.timeoutMs = options.timeoutMs ?? 8000;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  getModelForFeature(feature: AIFeature = "default"): string {
    if (feature === "default") {
      return this.models.default;
    }
    return this.models[feature] || this.models.default;
  }

  getFeatureModelMap(): Record<AIFeature, string> {
    return {
      default: this.getModelForFeature("default"),
      skill: this.getModelForFeature("skill"),
      comments: this.getModelForFeature("comments"),
      ideas: this.getModelForFeature("ideas"),
      report: this.getModelForFeature("report"),
      strategy: this.getModelForFeature("strategy"),
    };
  }

  async checkHealth(): Promise<AIHealthResult> {
    const baseInfo = {
      baseUrl: this.baseUrl,
      modelDefault: this.models.default,
      featureModels: this.getFeatureModelMap(),
    };

    if (!this.baseUrl) {
      return {
        ok: false,
        configured: false,
        ...baseInfo,
        error: "AI_BASE_URL belum diatur di .env.",
      };
    }

    if (!this.apiKey) {
      return {
        ok: false,
        configured: false,
        ...baseInfo,
        error: "AI_API_KEY belum diatur di .env. Buat API key di dashboard 9router lalu masukkan ke .env.",
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await this.fetchImpl(`${this.baseUrl}/models`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          Accept: "application/json",
        },
        signal: controller.signal,
      });

      if (!response.ok) {
        let detail = `HTTP ${response.status}`;
        try {
          const errJson = (await response.json()) as { error?: string | { message?: string } };
          if (typeof errJson?.error === "string") {
            detail = errJson.error;
          } else if (errJson?.error?.message) {
            detail = errJson.error.message;
          }
        } catch {
          // ignore non-json error bodies
        }

        return {
          ok: false,
          configured: true,
          ...baseInfo,
          statusCode: response.status,
          error: sanitizeText(`9router menolak permintaan (${response.status}): ${detail}`, this.apiKey),
        };
      }

      const body = await response.json();
      const parsed = modelsResponseSchema.safeParse(body);
      const modelIds = parsed.success && parsed.data.data ? parsed.data.data.map((m) => m.id) : [];

      return {
        ok: true,
        configured: true,
        ...baseInfo,
        statusCode: response.status,
        modelsCount: modelIds.length,
        sampleModels: modelIds.slice(0, 10),
      };
    } catch (err) {
      const rawMessage = err instanceof Error ? err.message : "Gagal terhubung ke 9router";
      const error =
        err instanceof Error && err.name === "AbortError"
          ? `Waktu koneksi ke 9router habis (${this.timeoutMs} ms).`
          : sanitizeText(`Tidak dapat terhubung ke 9router: ${rawMessage}`, this.apiKey);

      return {
        ok: false,
        configured: true,
        ...baseInfo,
        error,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  async completeJson<T>(
    feature: AIFeature,
    messages: ChatMessage[],
    schema: z.ZodType<T>,
    options?: { temperature?: number; maxRetries?: number },
  ): Promise<T> {
    if (!this.baseUrl || !this.apiKey) {
      throw new Error("AIService belum dikonfigurasi (AI_BASE_URL / AI_API_KEY kosong).");
    }

    const model = this.getModelForFeature(feature);
    const maxRetries = options?.maxRetries ?? 1;
    let lastError: unknown;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), Math.max(this.timeoutMs, 30000));

      try {
        const response = await this.fetchImpl(`${this.baseUrl}/chat/completions`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            model,
            messages,
            temperature: options?.temperature ?? 0.2,
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`Permintaan AI gagal dengan status HTTP ${response.status}.`);
        }

        const rawBody = await response.json();
        const completion = chatCompletionResponseSchema.parse(rawBody);
        const content = completion.choices[0]?.message?.content;
        if (!content) {
          throw new Error("Respons AI kosong.");
        }

        const jsonPayload = JSON.parse(stripJsonCodeFences(content));
        return schema.parse(jsonPayload);
      } catch (err) {
        lastError = err;
      } finally {
        clearTimeout(timer);
      }
    }

    const message = lastError instanceof Error ? lastError.message : "Gagal memproses respons AI.";
    throw new Error(sanitizeText(message, this.apiKey));
  }
}
