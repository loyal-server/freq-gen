import { defineEndpoint, schema, sql } from "loyal-server";

export default defineEndpoint({
  name: "presets.delete",
  description: "Delete one of the user's presets by its ID. It cannot be brought back, so ask the user first.",
  path: "/api/presets/delete",
  access: "user",
  db: { write: ["presets"] },
  input: schema.object({ id: schema.string().max(20) }),
  output: schema.object({ deleted: schema.boolean() }),
  scope: "freq:write",
  mcp: { expose: true },
  async handler({ input, user, db }) {
    return { deleted: (await db.run(sql`DELETE FROM presets WHERE id = ${Number(input.id) || 0} AND user_id = ${user.id}`)) > 0 };
  },
});
