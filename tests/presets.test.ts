import { expect, test } from "loyal-server/test";

test("presets are saved, replaced by name, listed and deleted", async ({ app }) => {
  const ann = app.as("listener", "ann");
  const made = (await ann.call("presets.save", { name: "Focus", frequency: 14.5, mode: "am" })).output!;
  expect(made.settings).toMatchObject({ frequency: 14.5, mode: "am", carrier: 200 });
  const again = (await ann.call("presets.save", { name: "focus", frequency: 15 })).output!;
  expect(again.id).toBe(made.id);
  const listed = (await ann.call("presets.list")).output!;
  expect(listed.mine.length).toBe(1);
  expect(listed.mine[0]).toMatchObject({ name: "focus", settings: { frequency: 15 } });
  expect(listed.builtin.length).toBe(18);
  expect((await ann.call("presets.delete", { id: made.id })).output).toEqual({ deleted: true });
  expect((await ann.call("presets.list")).output!.mine).toEqual([]);
});

test("a user's presets are their own", async ({ app }) => {
  const bob = app.as("listener", "bob");
  const made = (await bob.call("presets.save", { name: "Mine", frequency: 100 })).output!;
  const cy = app.as("listener", "cy");
  expect((await cy.call("presets.list")).output!.mine).toEqual([]);
  expect((await cy.call("presets.delete", { id: made.id })).output).toEqual({ deleted: false });
  expect((await cy.call("device.set", { preset: "Mine" })).error?.code).toBe("no_preset");
  expect((await app.call("presets.list")).error?.code).toBe("sign_in_required");
});

test("what cannot be saved is refused", async ({ app }) => {
  const di = app.as("listener", "di");
  expect((await di.call("presets.save", { name: "Schumann", frequency: 1 })).error?.code).toBe("reserved_name");
  expect((await di.call("presets.save", { name: "   " })).error?.code).toBe("invalid_input");
  expect((await di.call("presets.save", { name: "x", frequency: 10000 })).error?.code).toBe("invalid_input");
  await app.set({ presetLimit: 1 });
  expect((await di.call("presets.save", { name: "one" })).error).toBe(undefined);
  expect((await di.call("presets.save", { name: "two" })).error?.code).toBe("full");
  // Replacing one is still allowed.
  expect((await di.call("presets.save", { name: "one", frequency: 3 })).error).toBe(undefined);
});
