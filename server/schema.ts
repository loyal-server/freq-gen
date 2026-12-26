import { schema, sql, type Queries } from "loyal-server";
import { builtin, type Preset } from "../shared/presets.ts";
import { MODES, RANGES, tidy, WAVEFORMS, type Settings } from "../shared/settings.ts";

const range = (name: keyof typeof RANGES) => schema.number().min(RANGES[name][0]).max(RANGES[name][1]);

const fields = {
  frequency: range("frequency").describe("Hz, to a hundredth. In tone mode the pitch heard. In the other modes the rate of the pulse or beat"),
  mode: schema.oneOf(...MODES).describe("tone: the frequency itself. pulse: a carrier switched on and off. am: a carrier swelling. binaural: two tones, one in each ear (headphones). monaural: the two tones mixed"),
  waveform: schema.oneOf(...WAVEFORMS),
  carrier: range("carrier").describe("Hz. The pitch that carries the rate, in every mode but tone"),
  harmonics: range("harmonics").describe("Added overtones, 0 to 1"),
  depth: range("depth").describe("How far pulse and am turn the carrier down"),
  duty: range("duty").describe("The share of each pulse that is on"),
  softness: range("softness").describe("How gentle the edges of a pulse are"),
  balance: range("balance").describe("-1 left, 1 right"),
  fade: range("fade").describe("Seconds to fade in and out"),
  timer: schema.int().min(0).max(60).describe("Minutes until it stops by itself: 0 (never), 5, 10, 15, 20, 30, 45 or 60"),
};

export const settingsSchema = schema.object(fields);

export const settingsPatch = {
  frequency: fields.frequency.optional(),
  mode: fields.mode.optional(),
  waveform: fields.waveform.optional(),
  carrier: fields.carrier.optional(),
  harmonics: fields.harmonics.optional(),
  depth: fields.depth.optional(),
  duty: fields.duty.optional(),
  softness: fields.softness.optional(),
  balance: fields.balance.optional(),
  fade: fields.fade.optional(),
  timer: fields.timer.optional(),
};

export const presetSchema = schema.object({
  id: schema.string(),
  name: schema.string(),
  note: schema.string(),
  settings: settingsSchema,
});

export type PresetRow = { id: number; name: string; note: string; settings: string };

export const toPreset = (row: PresetRow): Preset => ({
  id: String(row.id),
  name: row.name,
  note: row.note,
  settings: tidy(JSON.parse(row.settings)),
});

/** A preset by name: a built-in one, or one of this user's. */
export async function findPreset(db: Queries, userId: string, name: string): Promise<Preset | undefined> {
  const found = builtin(name);
  if (found) return found;
  const row = await db.first<PresetRow>(sql`SELECT id, name, note, settings FROM presets WHERE user_id = ${userId} AND name = ${name.trim()}`);
  return row ? toPreset(row) : undefined;
}

export type DeviceRow = { settings: string; revision: number; stops: number };
export type Device = { revision: number; stops: number; settings: Settings };

export async function readDevice(db: Queries, userId: string): Promise<Device> {
  const row = await db.first<DeviceRow>(sql`SELECT settings, revision, stops FROM device WHERE user_id = ${userId}`);
  return { revision: row?.revision ?? 0, stops: row?.stops ?? 0, settings: tidy(row ? JSON.parse(row.settings) : {}) };
}

export const deviceSchema = schema.object({
  revision: schema.int().describe("Goes up with each change to the settings. 0: never set"),
  stops: schema.int().describe("How often a stop was asked for"),
  settings: settingsSchema,
});
