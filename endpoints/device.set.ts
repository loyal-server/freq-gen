import { defineEndpoint, schema, sql } from "loyal-server";
import { tidy } from "../shared/settings.ts";
import { deviceSchema, findPreset, readDevice, settingsPatch } from "../server/schema.ts";

export default defineEndpoint({
  name: "device.set",
  description:
    "Change what the user's freq device is set to. An open page follows within about a second. Give only what you want to change, " +
    "or the name of a preset to load, with any changes to it. `stop` stops the sound. You cannot start it or set the volume: " +
    "the user presses Power on the device.",
  path: "/api/device",
  access: "user",
  db: { read: ["presets"], write: ["device"] },
  input: schema.object({
    preset: schema.string().max(40).optional().describe("Load this preset first: a built-in or one of the user's, by name"),
    stop: schema.boolean().optional().describe("Stop the sound"),
    ...settingsPatch,
  }),
  output: deviceSchema,
  errors: { no_preset: { status: 404, message: "There is no preset with this name. See presets.list" } },
  scope: "freq:write",
  mcp: { expose: true },
  limits: { perMinute: 240 },
  async handler({ input, user, db, error }) {
    const { preset: name, stop, ...patch } = input;
    return await db.transaction(async (tx) => {
      const current = await readDevice(tx, user.id);
      const loaded = name === undefined ? undefined : await findPreset(tx, user.id, name);
      if (name !== undefined && !loaded) throw error("no_preset");
      const changed = loaded !== undefined || Object.values(patch).some((v) => v !== undefined);
      if (!changed && !stop) return current;
      const next = tidy(patch, loaded?.settings ?? current.settings);
      await tx.run(
        sql`INSERT INTO device (user_id, settings, revision, stops) VALUES (${user.id}, ${JSON.stringify(next)}, ${changed ? 1 : 0}, ${stop ? 1 : 0})
            ON CONFLICT (user_id) DO UPDATE SET settings = excluded.settings, revision = revision + excluded.revision, stops = stops + excluded.stops`,
      );
      return await readDevice(tx, user.id);
    });
  },
});
