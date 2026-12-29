import { describe, expect, it } from "vitest";
import {
  decryptSecret,
  encryptSecret,
  generateSessionToken,
  hashToken,
} from "../src/crypto.js";

describe("crypto", () => {
  const key = "kunci-rahasia-enkripsi-minimal-32-karakter-tes";

  it("mengenkripsi dan mendekripsi teks dengan AES-256-GCM", () => {
    const secret = "contoh-client-secret-dummy-123";
    const encrypted = encryptSecret(secret, key);

    expect(encrypted).not.toContain(secret);
    expect(encrypted.startsWith("v1:")).toBe(true);
    expect(decryptSecret(encrypted, key)).toBe(secret);
  });

  it("menghasilkan ciphertext berbeda setiap kali enkripsi (IV acak)", () => {
    const secret = "nilai-sama";
    const first = encryptSecret(secret, key);
    const second = encryptSecret(secret, key);

    expect(first).not.toBe(second);
    expect(decryptSecret(first, key)).toBe(secret);
    expect(decryptSecret(second, key)).toBe(secret);
  });

  it("gagal mendekripsi dengan kunci yang salah", () => {
    const encrypted = encryptSecret("rahasia", key);
    expect(() => decryptSecret(encrypted, "kunci-lain-yang-berbeda-12345678")).toThrow();
  });

  it("menghasilkan token sesi acak dan hash konsisten", () => {
    const token = generateSessionToken();
    expect(token.length).toBe(64);
    expect(hashToken(token)).toBe(hashToken(token));
    expect(hashToken(token)).not.toBe(token);
  });
});
