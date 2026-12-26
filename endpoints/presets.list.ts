import { defineEndpoint, schema, sql } from "loyal-server";
import { BUILTIN } from "../shared/presets.ts";
import { presetSchema, toPreset, type PresetRow } from "../server/schema.ts";

export default defineEndpoint({
  name: "presets.list",
  description: "List the presets: those built into freq, and the user's own, by name. Load one with device.set and its name.",
  method: "GET",
  path: "/api/presets",
  access: "user",
  db: { read: ["presets"] },
  output: schema.object({ builtin: schema.array(presetSchema), mine: schema.array(presetSchema) }),
  scope: "freq:read",
  mcp: { expose: true, readOnly: true },
  async handler({ user, db }) {
    const rows = await db.all<PresetRow>(sql`SELECT id, name, note, settings FROM presets WHERE user_id = ${user.id} ORDER BY name`);
    return { builtin: BUILTIN, mine: rows.map(toPreset) };
  },
});
