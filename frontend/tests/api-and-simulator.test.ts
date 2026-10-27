import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "@/services/api";
import { accumulatorSchema, gamePageSchema } from "@/types/domain";
import { game } from "./fixtures";
afterEach(() => vi.unstubAllGlobals());
describe("API y entradas del simulador", () => {
  it("valida la carga de partidos", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          items: [game],
          total: 1,
          page: 1,
          page_size: 50,
          updated_at: null,
          demo: true,
        }),
      }),
    );
    const result = await api("/games", gamePageSchema);
    expect(result.items[0].home.name).toBe(game.home.name);
  });
  it("rechaza respuestas incompatibles", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ items: [{ id: "bad" }] }),
      }),
    );
    await expect(api("/games", gamePageSchema)).rejects.toThrow(
      "formato inesperado",
    );
  });
  it("explica fallos del backend y de red", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        json: async () => ({ error: { message: "Cuota agotada" } }),
      }),
    );
    await expect(api("/games", gamePageSchema)).rejects.toThrow(
      "Cuota agotada",
    );
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("network")));
    await expect(api("/games", gamePageSchema)).rejects.toThrow(
      "Inicia el backend",
    );
  });
  it("no admite cuotas inválidas ni selecciones duplicadas", () => {
    const selection = { game_id: game.id, market: "home", odds: 2 };
    expect(
      accumulatorSchema.safeParse({ selections: [selection], stake: 10 })
        .success,
    ).toBe(true);
    expect(
      accumulatorSchema.safeParse({
        selections: [{ ...selection, odds: 1 }],
        stake: 10,
      }).success,
    ).toBe(false);
    expect(
      accumulatorSchema.safeParse({
        selections: [selection, selection],
        stake: 10,
      }).success,
    ).toBe(false);
    expect(
      accumulatorSchema.safeParse({ selections: [selection], stake: -1 })
        .success,
    ).toBe(false);
  });
});
