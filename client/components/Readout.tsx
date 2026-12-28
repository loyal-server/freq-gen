import { useSignal } from "@preact/signals";
import { fromCenti, parseFrequency, toCenti } from "../../shared/settings.ts";
import { change, place, settings, step, unit } from "../state.ts";

// Which of the segments a to g are lit for each digit.
const LIT = ["abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgedc", "abc", "abcdefg", "abcdfg"];
const SEGMENTS: Record<string, string> = {
  a: "8,4 32,4 28,9 12,9",
  b: "33,5 33,33 29,30 29,10",
  c: "33,37 33,65 29,60 29,40",
  d: "8,66 32,66 28,61 12,61",
  e: "7,37 11,40 11,60 7,65",
  f: "7,5 11,10 11,30 7,33",
  g: "8,35 12,32.5 28,32.5 32,35 28,37.5 12,37.5",
};

const Digit = ({ value }: { value: number }) => (
  <svg viewBox="0 0 40 70" aria-hidden="true" focusable="false">
    {Object.entries(SEGMENTS).map(([name, points]) => (
      <polygon key={name} points={points} class={LIT[value]!.includes(name) ? "on" : "off"} />
    ))}
  </svg>
);

const PLACES = ["thousands", "hundreds", "tens", "ones", "tenths", "hundredths"];

const focusDigit = (i: number) => document.getElementById(`digit-${i}`)?.focus();
const select = (i: number) => (place.value = Math.min(5, Math.max(0, i)));

/** The frequency in lit digits. Choose a digit, then step it, turn the dial, or type over it. */
export function Readout({ locked }: { locked: boolean }) {
  const typed = useSignal("");
  const bad = useSignal(false);
  const centi = toCenti(settings.value.frequency);
  const digits = String(centi).padStart(6, "0").split("").map(Number);
  const first = Math.min(3, digits.findIndex((d) => d !== 0));

  const onKey = (i: number, e: KeyboardEvent) => {
    if (e.key === "ArrowUp") step(unit());
    else if (e.key === "ArrowDown") step(-unit());
    else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      select(i + (e.key === "ArrowLeft" ? -1 : 1));
      focusDigit(place.value);
    } else if (/^\d$/.test(e.key)) {
      // Typing writes over this digit and moves to the next.
      const next = digits.map((d, n) => (n === i ? Number(e.key) : d));
      change({ frequency: fromCenti(Math.max(1, Number(next.join("")))) });
      select(i + 1);
      focusDigit(place.value);
    } else return;
    e.preventDefault();
  };

  return (
    <div class="readout" inert={locked}>
      <div class="digits" role="group" aria-label={`Frequency ${settings.value.frequency} hertz`}>
        {digits.map((value, i) => (
          <>
            {i === 4 ? <span class="point" aria-hidden="true" /> : null}
            <button
              type="button"
              id={`digit-${i}`}
              class={`digit${i < first ? " leading" : ""}`}
              aria-pressed={place.value === i}
              aria-label={`${PLACES[i]} digit, ${value}`}
              onClick={() => select(i)}
              onFocus={() => select(i)}
              onKeyDown={(e) => onKey(i, e)}
              onWheel={(e) => {
                e.preventDefault();
                select(i);
                step(e.deltaY < 0 ? unit() : -unit());
              }}
            >
              <Digit value={value} />
            </button>
          </>
        ))}
        <span class="hz">Hz</span>
      </div>
      <div class="entry">
        <button type="button" class="key" aria-label={`Lower the ${PLACES[place.value]}`} onClick={() => step(-unit())}>▼</button>
        <button type="button" class="key" aria-label={`Raise the ${PLACES[place.value]}`} onClick={() => step(unit())}>▲</button>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const value = parseFrequency(typed.value);
            bad.value = value === undefined;
            if (value === undefined) return;
            change({ frequency: value });
            typed.value = "";
          }}
        >
          <input
            aria-label="Type a frequency in hertz"
            aria-invalid={bad.value}
            placeholder="0.01 – 9999.99"
            inputMode="decimal"
            value={typed.value}
            onInput={(e) => {
              typed.value = e.currentTarget.value;
              bad.value = false;
            }}
          />
          <button type="submit" class="key">Set</button>
        </form>
      </div>
    </div>
  );
}
