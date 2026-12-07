import { useState } from 'preact/hooks';

const IOS_TEXT_INPUT = { type: 'text', autocomplete: 'off', autocorrect: 'off', enterkeyhint: 'next' } as const;

/**
 * A text field whose text stays local; only a valid parse is passed on. Invalid text is marked and,
 * on blur, replaced by the stored value. `initial` is read once: give the field a `key` that changes
 * with what it edits.
 */
export function NumberField({ testId, label, unit, mode, initial, placeholder, parse, onValue }: {
  testId: string; label: string; unit: string; mode: 'decimal' | 'numeric'; initial: number | null; placeholder?: string;
  parse: (t: string) => number | null | 'invalid'; onValue: (n: number | null) => void;
}) {
  const show = (n: number | null) => (n === null ? '' : String(n));
  const [text, setText] = useState(show(initial));
  const [invalid, setInvalid] = useState(false);
  return (
    <label class="num">
      <input
        {...IOS_TEXT_INPUT} inputMode={mode} class="num-input" data-testid={testId} aria-label={label}
        aria-invalid={invalid} value={text} placeholder={placeholder}
        onInput={(e) => {
          const t = e.currentTarget.value;
          setText(t);
          const parsed = parse(t);
          setInvalid(parsed === 'invalid');
          if (parsed !== 'invalid') onValue(parsed);
        }}
        onBlur={() => { if (invalid) { setText(show(initial)); setInvalid(false); } }}
      />
      <span class="num-unit" aria-hidden="true">{unit}</span>
    </label>
  );
}
