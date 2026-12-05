import { useId, useRef, useState } from "react";

type Career = { id: string; name: string; skills?: string[] };

export default function CareerPicker({
  careers,
  value,
  onChange,
}: {
  careers: Career[];
  value: string;
  onChange: (title: string, id: string) => void;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const options = careers.filter((career) =>
    career.name.toLowerCase().includes(value.trim().toLowerCase()),
  );

  function select(career: Career) {
    onChange(career.name, career.id);
    setOpen(false);
    setActive(-1);
    input.current?.focus();
  }

  return (
    <div className="career-picker" onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node)) {
        setOpen(false);
        setActive(-1);
      }
    }}>
      <label htmlFor={id}>Target career</label>
      <div className="career-input">
        <input
          id={id}
          ref={input}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={id + "-options"}
          aria-activedescendant={open && active >= 0 ? id + "-option-" + active : undefined}
          maxLength={120}
          autoComplete="off"
          placeholder="Select or type a career"
          value={value}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onChange={(event) => {
            const title = event.target.value;
            const match = careers.find((career) =>
              career.name.toLowerCase() === title.trim().toLowerCase(),
            );
            onChange(title, match?.id || "");
            setActive(-1);
            setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              setOpen(false);
              setActive(-1);
            } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              setOpen(true);
              setActive((index) => event.key === "ArrowDown"
                ? Math.min(index + 1, options.length - 1)
                : Math.max(index - 1, 0));
            } else if (event.key === "Enter" && open) {
              event.preventDefault();
              if (options[active]) select(options[active]);
              else setOpen(false);
            }
          }}
        />
        <svg className="career-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="m7 10 5 5 5-5" />
        </svg>
      </div>
      {open && (
        <div className="career-options" id={id + "-options"} role="listbox" aria-label="Career suggestions">
          {options.map((career, index) => (
            <div
              key={career.id}
              id={id + "-option-" + index}
              role="option"
              aria-selected={active === index}
              className={active === index ? "career-option active" : "career-option"}
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => select(career)}
            >
              <span>{career.name}</span>
              {career.skills && career.skills.length === 0 && (
                <span className="career-option-note">Skill data unavailable</span>
              )}
            </div>
          ))}
          {!options.length && <div className="career-empty">Save “{value.trim()}” as your target career.</div>}
        </div>
      )}
    </div>
  );
}
