import fs from "node:fs";
import { getHistoryPath } from "./config.js";
import type { RenderRecord } from "./types.js";

export function listRenders(): RenderRecord[] {
  const p = getHistoryPath();
  if (!fs.existsSync(p)) return [];
  try {
    const items = JSON.parse(fs.readFileSync(p, "utf8")) as RenderRecord[];
    return items.filter((r) => fs.existsSync(r.filePath));
  } catch {
    return [];
  }
}

export function getRender(id: string): RenderRecord | undefined {
  return listRenders().find((r) => r.id === id);
}

export function saveRender(record: RenderRecord): void {
  const all = listRenders().filter((r) => r.id !== record.id);
  all.unshift(record);
  fs.writeFileSync(getHistoryPath(), JSON.stringify(all.slice(0, 200), null, 2), "utf8");
}

export function deleteRender(id: string): boolean {
  const all = listRenders();
  const target = all.find((r) => r.id === id);
  if (!target) return false;
  const next = all.filter((r) => r.id !== id);
  fs.writeFileSync(getHistoryPath(), JSON.stringify(next, null, 2), "utf8");
  for (const fp of [target.filePath, target.rawFilePath, target.srtPath]) {
    if (fp && fs.existsSync(fp)) {
      try {
        fs.unlinkSync(fp);
      } catch {
        // ignore
      }
    }
  }
  return true;
}
