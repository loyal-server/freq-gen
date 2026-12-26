import { expect, test } from "loyal-server/test";

test("settings change in part, and the revision says so", async ({ app }) => {
  const ann = app.as("listener", "ann");
  expect((await ann.call("device.get")).output).toMatchObject({ revision: 0, stops: 0, settings: { frequency: 7.83 } });
  await ann.call("device.set", { frequency: 432, mode: "tone" });
  const second = (await ann.call("device.set", { waveform: "square" })).output!;
  expect(second).toMatchObject({ revision: 2, settings: { frequency: 432, mode: "tone", waveform: "square" } });
  expect((await ann.call("device.changes", { since: 2 })).output).toMatchObject({ revision: 2, settings: null });
  expect((await ann.call("device.changes", { since: 1 })).output!.settings).toMatchObject({ frequency: 432 });
});

test("a preset is loaded, with changes over it", async ({ app }) => {
  const bob = app.as("listener", "bob");
  expect((await bob.call("device.set", { preset: "Alpha", carrier: 300 })).output!.settings).toMatchObject({ frequency: 10, mode: "pulse", carrier: 300 });
});

test("stop is counted and changes no settings", async ({ app }) => {
  const cy = app.as("listener", "cy");
  expect((await cy.call("device.set", { stop: true })).output).toMatchObject({ revision: 0, stops: 1 });
  expect((await cy.call("device.set", {})).output).toMatchObject({ revision: 0, stops: 1 });
});

test("an agent reads with one scope and changes with the other", async ({ app }) => {
  const reader = app.agentFor("listener", { scopes: ["freq:read"] });
  expect(await reader.call("device.get")).toMatchObject({ revision: 0 });
  await expect(() => reader.call("device.set", { frequency: 10 })).toThrow();
  const writer = app.agentFor("listener", { scopes: ["freq:read", "freq:write"] });
  expect(await writer.call("device.set", { frequency: 10 })).toMatchObject({ settings: { frequency: 10 } });
});
