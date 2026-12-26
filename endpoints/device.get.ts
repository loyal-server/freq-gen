import { defineEndpoint } from "loyal-server";
import { deviceSchema, readDevice } from "../server/schema.ts";

export default defineEndpoint({
  name: "device.get",
  description: "See what the user's freq device is set to. It does not say whether sound is playing.",
  method: "GET",
  path: "/api/device",
  access: "user",
  db: { read: ["device"] },
  output: deviceSchema,
  scope: "freq:read",
  mcp: { expose: true, readOnly: true },
  async handler({ user, db }) {
    return await readDevice(db, user.id);
  },
});
