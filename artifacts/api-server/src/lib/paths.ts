import path from "node:path";

/** Resolve the workspace root whether running from the artifact dir or repo root. */
export function workspaceRoot(): string {
  return process.cwd().endsWith(path.join("artifacts", "api-server"))
    ? path.resolve(process.cwd(), "../..")
    : process.cwd();
}

export function downloadsDir(): string {
  return path.resolve(workspaceRoot(), "artifacts/api-server/data/downloads");
}
