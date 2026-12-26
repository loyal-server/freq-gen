// Keeps a signed-in page and the server's device in step, so that an agent can tune it. Changes
// made here are sent after a moment; changes made elsewhere are asked for once a second.
import { call } from "loyal-server/client";
import type { Settings } from "../shared/settings.ts";
import { adopt, engine, onChange, power, settings } from "./state.ts";

let revision = 0;
let stops: number | undefined;
let pending: Partial<Settings> = {};
let sending = false;
let timer: ReturnType<typeof setTimeout> | undefined;

const unsent = () => sending || Object.keys(pending).length > 0;

function heard(count: number) {
  if (stops !== undefined && count > stops) engine.stop();
  stops = count;
}

function later(ms = 300) {
  clearTimeout(timer);
  timer = setTimeout(flush, ms);
}

async function flush() {
  if (sending) return later();
  const patch = pending;
  pending = {};
  sending = true;
  let retry = 300;
  try {
    const device = await call("device.set", patch);
    heard(device.stops);
    revision = device.revision;
    sending = false;
    if (!unsent()) adopt(device.settings);
  } catch {
    // Offline, or too many calls: keep what was not sent, and try again.
    pending = { ...patch, ...pending };
    retry = 3000;
  }
  sending = false;
  if (unsent()) later(retry);
}

async function poll() {
  // A hidden page that is silent has nothing to keep in step until it is looked at again.
  if (document.hidden && power.value === "off") return;
  try {
    const device = await call("device.changes", { since: revision });
    heard(device.stops);
    if (device.settings && !unsent()) {
      revision = device.revision;
      adopt(device.settings);
    }
  } catch {
    // The next poll tries again.
  }
}

export async function startSync() {
  const device = await call("device.changes", {});
  heard(device.stops);
  onChange((patch) => {
    Object.assign(pending, patch);
    later();
  });
  if (device.settings) {
    revision = device.revision;
    adopt(device.settings);
  } else {
    // A device that was never set takes what this page has.
    pending = { ...settings.value };
    later(0);
  }
  const loop = async () => {
    await poll();
    setTimeout(loop, 1000);
  };
  void loop();
}
