import { defineApp, schema } from "loyal-server";

export default defineApp({
  name: "freq-gen",
  version: "0.1.0",
  roles: ["member", "staff", "admin"],
  signIn: { signUp: "open", password: true, passkeys: true, tokens: true },
  scopes: {
    "freq:read": { access: "read", description: "See your presets and what your freq device is set to" },
    "freq:write": { access: "write", description: "Save and delete your presets, change your device's settings and stop its sound" },
  },
  settings: {
    presetLimit: schema.int().min(1).max(1000).default(100).describe("Most presets one user can keep"),
  },
});
