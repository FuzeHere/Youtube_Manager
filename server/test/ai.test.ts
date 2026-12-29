import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { AIService } from "../src/ai/AIService.js";

describe("AIService", () => {
  it("memetakan fitur ke model spesifik atau fallback ke default", () => {
    const ai = new AIService({
      baseUrl: "http://127.0.0.1:20128/v1",
      apiKey: "dummy-router-key-123",
      models: {
        default: "combo-default",
        skill: "claude-strong",
        comments: "flash-cheap",
      },
    });

    expect(ai.getModelForFeature("default")).toBe("combo-default");
    expect(ai.getModelForFeature("skill")).toBe("claude-strong");
    expect(ai.getModelForFeature("comments")).toBe("flash-cheap");
    expect(ai.getModelForFeature("ideas")).toBe("combo-default");
    expect(ai.getModelForFeature("strategy")).toBe("combo-default");
  });

  it("mengembalikan configured=false saat AI_API_KEY kosong", async () => {
    const ai = new AIService({
      baseUrl: "http://127.0.0.1:20128/v1",
      apiKey: "",
      models: { default: "combo-default" },
    });

    const health = await ai.checkHealth();
    expect(health.ok).toBe(false);
    expect(health.configured).toBe(false);
    expect(health.error).toContain("AI_API_KEY");
  });

  it("checkHealth sukses saat 9router merespons daftar model dan tidak membocorkan key", async () => {
    const apiKey = "dummy-router-key-999";
    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe("http://127.0.0.1:20128/v1/models");
      expect((init?.headers as Record<string, string>)?.Authorization).toBe(`Bearer ${apiKey}`);

      return new Response(
        JSON.stringify({
          data: [{ id: "combo-default" }, { id: "claude-sonnet" }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }) as unknown as typeof fetch;

    const ai = new AIService({
      baseUrl: "http://127.0.0.1:20128/v1/",
      apiKey,
      models: { default: "combo-default" },
      fetchImpl: mockFetch,
    });

    const health = await ai.checkHealth();
    expect(health.ok).toBe(true);
    expect(health.configured).toBe(true);
    expect(health.modelsCount).toBe(2);
    expect(health.sampleModels).toEqual(["combo-default", "claude-sonnet"]);
    expect(JSON.stringify(health)).not.toContain(apiKey);
  });

  it("checkHealth menyamarkan apiKey jika muncul dalam pesan error", async () => {
    const apiKey = "dummy-router-key-rahasia";
    const mockFetch = vi.fn(async () => {
      return new Response(
        JSON.stringify({ error: `Invalid key ${apiKey}` }),
        { status: 401, headers: { "Content-Type": "application/json" } },
      );
    }) as unknown as typeof fetch;

    const ai = new AIService({
      baseUrl: "http://127.0.0.1:20128/v1",
      apiKey,
      models: { default: "combo-default" },
      fetchImpl: mockFetch,
    });

    const health = await ai.checkHealth();
    expect(health.ok).toBe(false);
    expect(health.statusCode).toBe(401);
    expect(JSON.stringify(health)).not.toContain(apiKey);
    expect(health.error).toContain("[REDACTED]");
  });

  it("completeJson memvalidasi output AI dengan skema zod", async () => {
    const mockFetch = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: '```json\n{"title":"Judul Baru","score":88}\n```',
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }) as unknown as typeof fetch;

    const ai = new AIService({
      baseUrl: "http://127.0.0.1:20128/v1",
      apiKey: "dummy-router-key",
      models: { default: "combo-default", ideas: "creative-model" },
      fetchImpl: mockFetch,
    });

    const resultSchema = z.object({
      title: z.string(),
      score: z.number(),
    });

    const result = await ai.completeJson(
      "ideas",
      [{ role: "user", content: "Beri ide judul" }],
      resultSchema,
    );

    expect(result).toEqual({ title: "Judul Baru", score: 88 });
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });
});
