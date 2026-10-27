import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";

it("mantiene SDK y variables privadas fuera del cliente", () => {
  const pkg = JSON.parse(readFileSync(resolve("package.json"), "utf8"));
  expect(pkg.dependencies.openai).toBeUndefined();
  expect(pkg.dependencies["@supabase/supabase-js"]).toBeUndefined();
  function files(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
      entry.isDirectory()
        ? files(resolve(dir, entry.name))
        : [resolve(dir, entry.name)],
    );
  }
  const sources = files(resolve("src"))
    .filter((file) => /\.tsx?$/.test(file))
    .map((file) => readFileSync(file, "utf8"))
    .join("\n");
  const variables = [...sources.matchAll(/process\.env\.([A-Z_]+)/g)].map(
    (match) => match[1],
  );
  expect([...new Set(variables)]).toEqual(["NEXT_PUBLIC_API_BASE_URL"]);
  expect(sources).not.toMatch(/sk-(?:proj-)?[A-Za-z0-9_-]{30,}/);
});
