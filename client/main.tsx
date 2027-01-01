import { render } from "preact";
import { useSignal } from "@preact/signals";
import { useEffect } from "preact/hooks";
import { getUser } from "loyal-server/client";
import "loyal-server/ui";
import { Controls } from "./views.tsx";
import { startPresets } from "./presets.ts";
import { user } from "./state.ts";
import { startSync } from "./sync.ts";

function App() {
  const ready = useSignal(false);
  useEffect(() => {
    ready.value = true;
  }, []);
  return (
    <>
    <loyal-bar name="freq">
      <h1 slot="brand">
        freq <small>FQ-1 signal synthesizer</small>
      </h1>
    </loyal-bar>
    <main class="device">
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
    </>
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
