import { z } from "zod";
export const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000/api/v1";

export async function api<T>(
  path: string,
  schema: z.ZodType<T>,
  options?: RequestInit,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    path === "/chat" ? 120000 : path === "/matchups/refresh" ? 90000 : 15000,
  );
  try {
    const response = await fetch(`${API_BASE}${path}`, {
      ...options,
      signal: controller.signal,
      headers: { "Content-Type": "application/json", ...options?.headers },
    });
    const data: unknown = await response.json();
    if (!response.ok) {
      const error = z
        .object({ error: z.object({ message: z.string() }) })
        .safeParse(data);
      throw new Error(
        error.success
          ? error.data.error.message
          : `Error HTTP ${response.status}`,
      );
    }
    const parsed = schema.safeParse(data);
    if (!parsed.success)
      throw new Error("El servidor devolvió datos con un formato inesperado.");
    return parsed.data;
  } catch (error) {
    if (error instanceof TypeError)
      throw new Error(
        "No se pudo conectar con SportBot. Inicia el backend en el puerto 8000.",
      );
    if (error instanceof DOMException && error.name === "AbortError")
      throw new Error("La consulta tardó demasiado. Vuelve a intentarlo.");
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
