// The user's presets: in this browser for a guest, on the server once signed in.
import { signal } from "@preact/signals";
import { call, CallError } from "loyal-server/client";
import { builtin, type Preset } from "../shared/presets.ts";
import { tidy } from "../shared/settings.ts";
import { change, settings, store, stored, user } from "./state.ts";

const KEY = "freq.presets";
const local = (): Preset[] => {
  const all = stored(KEY);
  return Array.isArray(all) ? all.map((p) => ({ id: String(p.id), name: String(p.name), note: "", settings: tidy(p.settings) })) : [];
};

// `crypto.randomUUID` is only there over HTTPS and on localhost, and a static page may be on neither.
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");

export const mine = signal<Preset[]>([]);
/** Presets saved before signing in, which can be copied to the account. */
export const guest = signal<Preset[]>([]);
export const problem = signal("");

async function refresh() {
  if (user.value) mine.value = (await call("presets.list")).mine;
  else mine.value = local();
}

/** Run a change, say what went wrong, and show what there is now. */
async function attempt(run: () => Promise<unknown>) {
  problem.value = "";
  try {
    await run();
    await refresh();
  } catch (error) {
    if (!(error instanceof CallError)) throw error;
    problem.value = error.message;
    await refresh().catch(() => {});
  }
}

export async function startPresets() {
  guest.value = user.value ? local() : [];
  await attempt(async () => {});
}

export const load = (preset: Preset) => change(preset.settings);

export function save(name: string) {
  name = name.trim().slice(0, 40);
  if (!name) return;
  if (builtin(name)) {
    problem.value = "A built-in preset has this name. Choose another";
    return;
  }
  return attempt(async () => {
    if (user.value) return call("presets.save", { name, ...settings.value });
    const others = local().filter((p) => p.name.toLowerCase() !== name.toLowerCase());
    store(KEY, [...others, { id: newId(), name, note: "", settings: settings.value }]);
  });
}

export const remove = (preset: Preset) =>
  attempt(async () => {
    if (user.value) return call("presets.delete", { id: preset.id });
    store(KEY, local().filter((p) => p.id !== preset.id));
  });

export const copyGuest = () =>
  attempt(async () => {
    const taken = new Set((await call("presets.list")).mine.map((p) => p.name.toLowerCase()));
    for (const preset of local()) {
      // A name that the account already has keeps what the account has.
      if (!taken.has(preset.name.toLowerCase())) await call("presets.save", { name: preset.name, ...preset.settings });
      store(KEY, local().filter((p) => p.id !== preset.id));
      guest.value = local();
    }
  });
