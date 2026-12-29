import { render } from "preact";
import { useSignal } from "@preact/signals";
import { useEffect } from "preact/hooks";
import { getTheme, getUser, isStatic, setTheme, signIn, signOut } from "loyal-server/client";
import { Controls } from "./views.tsx";
import { startPresets } from "./presets.ts";
import { user } from "./state.ts";
import { startSync } from "./sync.ts";

function Account() {
  // A static page has no accounts: everything is kept in this browser.
  if (isStatic || user.value === undefined) return null;
  if (!user.value) {
    return (
      <button type="button" class="key" id="sign-in" onClick={() => signIn()}>
        Sign in
      </button>
    );
  }
  return (
    <span class="account">
      <a href="/auth/account">{user.value.email}</a>
      <button type="button" class="key" onClick={async () => (await signOut(), location.reload())}>
        Sign out
      </button>
    </span>
  );
}

/** Light, dark, or as the system has it. The server's theme remembers it in this browser. */
function ThemeChoice() {
  const theme = useSignal(getTheme());
  return (
    <select
      aria-label="Light or dark"
      value={theme.value}
      onChange={(e) => {
        theme.value = e.currentTarget.value as ReturnType<typeof getTheme>;
        setTheme(theme.value);
      }}
    >
      <option value="system">System</option>
      <option value="light">Light</option>
      <option value="dark">Dark</option>
    </select>
  );
}

function App() {
  const ready = useSignal(false);
  useEffect(() => {
    ready.value = true;
  }, []);
  return (
    <main class="device">
      <header class="plate">
        <h1>
          freq <small>FQ-1 signal synthesizer</small>
        </h1>
        <div class="controls">
          <ThemeChoice />
          <Account />
        </div>
      </header>
      {ready.value ? <Controls /> : null}
      <details class="about">
        <summary>About this instrument</summary>
        <p>
          freq makes sound, and only sound. It does not make an electromagnetic field, and it is not a medical device:
          it does not treat, cure or prevent anything. What the preset notes say is what a number is associated with,
          not what it will do to you.
        </p>
        <p>
          Listen quietly. Do not use it while driving or using machines. If you have epilepsy or are prone to seizures,
          ask a doctor before listening to pulsed or beating sounds, and stop if you feel unwell.
        </p>
        <p>
          A speaker or transducer held on the body is felt as well as heard. Do not use one if you have a pacemaker or
          another implanted device, and keep its magnets away from anybody who does. Keep it off injuries, recent surgery
          and anywhere there is or may be a blood clot, and off the belly and lower back in pregnancy. Stop if it hurts,
          goes numb or gets hot.
        </p>
        <p>On a phone, sound may stop when the screen locks, and an iPhone's silent switch can mute it.</p>
      </details>
    </main>
  );
}

render(<App />, document.body);

try {
  user.value = await getUser();
} catch {
  // Without a connection it still plays, with what this browser keeps.
  user.value = null;
}
await startPresets();
if (user.value) await startSync();
