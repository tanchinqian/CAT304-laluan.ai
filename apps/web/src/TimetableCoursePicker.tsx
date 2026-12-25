import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { Icon } from "./Icon";

export type TimetableChoice = { value: string; label: string };

export default function TimetableCoursePicker({ value, choices, inputRef, disabled = false, onChange }: {
  value: string;
  choices: TimetableChoice[];
  inputRef: RefObject<HTMLInputElement | null>;
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const list = useRef<HTMLDivElement>(null);
  const query = value.trim().toLowerCase();
  const options = choices.filter(choice => !query || `${choice.value} ${choice.label}`.toLowerCase().includes(query));

  useEffect(() => {
    const panel = list.current;
    const option = panel?.children[active] as HTMLElement | undefined;
    if (!panel || !option) return;
    if (option.offsetTop < panel.scrollTop) panel.scrollTop = option.offsetTop;
    else if (option.offsetTop + option.offsetHeight > panel.scrollTop + panel.clientHeight)
      panel.scrollTop = option.offsetTop + option.offsetHeight - panel.clientHeight;
  }, [active]);

  useEffect(() => {
    if (disabled) {
      setOpen(false);
      setActive(-1);
    }
  }, [disabled]);

  function select(choice: TimetableChoice) {
    if (disabled) return;
    onChange(choice.value);
    setOpen(false);
    setActive(-1);
    inputRef.current?.focus();
  }

  return (
    <div className="timetable-course-picker" onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget as Node)) {
        setOpen(false);
        setActive(-1);
      }
    }}>
      <label htmlFor={id}>Course</label>
      <div className="career-input">
        <input id={id} ref={inputRef} role="combobox" aria-autocomplete="list"
          aria-expanded={open && !disabled} aria-controls={`${id}-options`}
          aria-activedescendant={open && !disabled && active >= 0 ? `${id}-option-${active}` : undefined}
          required maxLength={100} autoComplete="off" placeholder="e.g. CCA202" value={value} disabled={disabled}
          onFocus={() => { if (!disabled) setOpen(true); }} onClick={() => { if (!disabled) setOpen(true); }}
          onChange={event => { if (disabled) return; onChange(event.target.value); setActive(-1); setOpen(true); }}
          onKeyDown={event => {
            if (disabled) return;
            if (event.key === "Escape" && open) {
              event.preventDefault();
              event.stopPropagation();
              setOpen(false);
              setActive(-1);
            } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              setOpen(true);
              setActive(index => event.key === "ArrowDown" ? Math.min(index + 1, options.length - 1) : Math.max(index - 1, 0));
            } else if (event.key === "Enter" && open && active >= 0 && options[active]) {
              event.preventDefault();
              select(options[active]);
            }
          }} />
        <Icon name="chevron" className="career-chevron" />
        {open && !disabled && options.length > 0 && (
          <div ref={list} id={`${id}-options`} className="career-options" role="listbox" aria-label="Course suggestions">
            {options.map((choice, index) => (
              <div key={choice.value} id={`${id}-option-${index}`} role="option" aria-selected={active === index}
                className={`career-option${active === index ? " active" : ""}`}
                onPointerDown={event => event.preventDefault()} onClick={() => select(choice)}>
                <span>{choice.value}</span><span className="career-option-note">{choice.label}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
