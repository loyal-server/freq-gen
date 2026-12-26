import { defineSeed, sql } from "loyal-server";
import { DEFAULTS } from "./shared/settings.ts";

// Only for `dev` and `test`. A finished app starts with what the migrations make.
export default defineSeed(async ({ db }) => {
  await db.run(
    sql`INSERT INTO presets (user_id, name, note, settings)
        VALUES ('dev-listener', 'Evening wind-down', 'A slow beat on a low carrier', ${JSON.stringify({ ...DEFAULTS, mode: "binaural", frequency: 4.5, carrier: 160, timer: 20 })})`,
  );
});
