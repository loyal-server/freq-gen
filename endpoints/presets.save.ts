import { defineEndpoint, schema, sql } from "loyal-server";
import { builtin } from "../shared/presets.ts";
import { tidy } from "../shared/settings.ts";
import { presetSchema, settingsPatch, toPreset, type PresetRow } from "../server/schema.ts";

export default defineEndpoint({
  name: "presets.save",
  description:
    "Save a preset of the user's under a name. A name they already use is replaced. Give the settings that matter: " +
    "what is left out is the usual value, not what the device is set to now (see device.get for that).",
  path: "/api/presets",
  access: "user",
  db: { write: ["presets"] },
  input: schema.object({
    name: schema.string().min(1).max(40).pattern("\\S"),
    note: schema.string().max(200).default(""),
    ...settingsPatch,
    frequency: settingsPatch.frequency,
  }),
  output: presetSchema,
  errors: {
    reserved_name: { status: 400, message: "A built-in preset has this name. Choose another" },
    full: { status: 409, message: "You have as many presets as this server allows. Delete one first" },
  },
  scope: "freq:write",
  mcp: { expose: true },
  async handler({ input, user, db, error, settings }) {
    const { name: given, note, ...wanted } = input;
    const name = given.trim();
    if (builtin(name)) throw error("reserved_name");
    const stored = JSON.stringify(tidy(wanted));
    return await db.transaction(async (tx) => {
      const current = await tx.first<{ id: number }>(sql`SELECT id FROM presets WHERE user_id = ${user.id} AND name = ${name}`);
      if (!current) {
        const count = await tx.first<{ n: number }>(sql`SELECT count(*) AS n FROM presets WHERE user_id = ${user.id}`);
        if ((count?.n ?? 0) >= settings.presetLimit) throw error("full");
      }
      const row = await tx.first<PresetRow>(
        sql`INSERT INTO presets (user_id, name, note, settings) VALUES (${user.id}, ${name}, ${note}, ${stored})
            ON CONFLICT (user_id, name) DO UPDATE SET name = excluded.name, note = excluded.note, settings = excluded.settings
            RETURNING id, name, note, settings`,
      );
      return toPreset(row!);
    });
  },
});
