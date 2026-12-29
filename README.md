# freq-gen

[Try it in your browser](https://loyal-server.github.io/freq-gen/): no sign-in, and your work stays in the browser.

A frequency synthesizer that looks like a bench instrument, built on
[loyal-server](https://github.com/loyal-server/loyal-server).
Dial any frequency from 0.01 to 9999.99 Hz in steps of 0.01, choose how to hear it, and keep the
settings you like as presets. A connected AI agent can manage your presets and tune your device.

It is a vintage ivory and brass instrument in light, and a gunmetal one in dark. Colors, text size,
padding, margins and borders follow the theme chosen on the loyal-server dashboard.

It makes sound, and only sound. It does not make an electromagnetic field, it is not a medical
device, and it claims no health effect. Preset notes say what a number is *associated with*.

With the `loyal-server` CLI installed:

```sh
loyal-server dev      # sign in with one click
loyal-server test
```

It works without signing in, with presets kept in the browser. Signing in keeps them on the server,
offers to copy the ones from before, and lets agents reach your device.

It also runs with no server at all, as guest only, with nothing to sign in to:

```sh
loyal-server build --static
```

The files are in `dist/static/`, and any web server can serve them, at any address.

## Modes

| Mode | What the dialed frequency is |
|---|---|
| Tone | The pitch itself. Below 20 Hz it cannot be heard |
| Pulse | The rate at which a carrier is switched on and off (isochronic) |
| AM | The rate at which a carrier swells |
| Binaural | The difference between the tones in the two ears. Needs headphones |
| Monaural | The difference between two tones that are mixed |

The waveform, carrier, depth, duty, softness, added harmonics, balance, fade and session timer shape
the sound. A warning shows when a rate is too fast for its mode to do what it says.

## Programs: sessions for the body

A program plays timed steps by itself, for a speaker or a tactile transducer held on the body.
Five come with it (Speaker check, Unwind, Massage, Wake up, Focus), and you can copy them or write
your own, which are kept in this browser. A program starts only from a button. Its strength can
only turn down from your Volume, and tuning is locked while it plays.

1. Set the Volume low and run **Speaker check**. It tries the left side, the right side, then a tone
   rising from 20 to 200 Hz. Note the lowest pitch you can feel in the readout.
2. Set **Body pitch** to that or a little above. The built-in programs move their pitches to it.
3. With a single amplifier, switch on **One output (mono)**.

For a subwoofer amplifier and a transducer: match the transducer's impedance and power rating to
the amplifier, turn the amplifier's low-pass filter to its highest, and start with its gain low.

**On the body:** do not use one with a pacemaker or another implanted device, and keep its magnets
away from anybody who has one. Keep it off injuries, recent surgery and anywhere there is or may be
a blood clot, and off the belly and lower back in pregnancy. Stop if it hurts, goes numb or gets hot.

## The code

| | |
|---|---|
| `shared/settings.ts` | What the device is set to, its ranges, and the sums. The page, endpoints and tests use it |
| `shared/presets.ts` | The built-in presets |
| `shared/programs.ts` | Programs: the built-in ones, and what the device does at each moment |
| `client/engine/audio.ts` | The sound, with native Web Audio. `buildVoice` also works offline, to measure it |
| `client/state.ts`, `sync.ts`, `presets.ts`, `programs.ts` | The page's settings, remote control, presets and programs |
| `client/components/` | The readout, dial, knobs, keys and screens |

## Agent tools

`presets.list`, `presets.save`, `presets.delete`, `device.get` and `device.set`, with the scopes
`freq:read` and `freq:write`. `device.set` changes an open page within about a second, and can stop
the sound. It cannot start it or change the volume, which stay with the person at the device.

## Safety in the design

Nothing plays until Power is pressed. Volume starts low, stays in the browser, and passes a limiter.
Starts, stops and changes are faded. The pulse lamp follows rates of 2 Hz or less only, and the
oscilloscope moves at half a turn a second at most, so that nothing on the screen flashes quickly.
Both hold still for those who ask their system for less motion.

## Limits

- A phone may stop web audio when its screen locks, and an iPhone's silent switch can mute it.
- Small speakers cannot play low pitches. Use headphones for a carrier below about 150 Hz.
- Open sign-up needs email in production: `SMTP_URL` and `MAIL_FROM`.

What is next is in [pre.plan.md](pre.plan.md).

## License

[MIT](LICENSE-MIT) or [Apache-2.0](LICENSE-APACHE), at your choice.
