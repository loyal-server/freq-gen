import { defineEndpoint, schema } from "loyal-server";
import { readDevice, settingsSchema } from "../server/schema.ts";

// The page asks this about once a second. It is not a tool for agents: they have `device.get`.
export default defineEndpoint({
  name: "device.changes",
  description: "What changed on the device since a revision. The page polls this.",
  method: "GET",
  path: "/api/device/changes",
  access: "user",
  db: { read: ["device"] },
  input: schema.object({ since: schema.int().min(0).default(0).describe("The revision that the page has") }),
  output: schema.object({ revision: schema.int(), stops: schema.int(), settings: settingsSchema.nullable() }),
  scope: "freq:read",
  // Nothing is kept between calls, so the worker can be reused, which saves time on each poll.
  reuse: true,
  limits: { perMinute: 240 },
  async handler({ input, user, db }) {
    const device = await readDevice(db, user.id);
    return { ...device, settings: device.revision === input.since ? null : device.settings };
  },
});
