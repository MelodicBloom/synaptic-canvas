import { useId } from "react";
import type { Control } from "../../shared/systems";
export function ParameterControl({
  control,
  value,
  onChange,
}: {
  control: Control;
  value: number;
  onChange: (v: number) => void;
}) {
  const id = useId();
  const change = (v: number) => {
    if (Number.isFinite(v))
      onChange(Math.min(control.max, Math.max(control.min, v)));
  };
  return (
    <div className="parameter">
      <label htmlFor={id}>
        {control.label}
        {control.unit && <span>{control.unit}</span>}
      </label>
      <div className="parameter-inputs">
        <input
          id={id}
          type="range"
          min={control.min}
          max={control.max}
          step={control.step}
          value={value}
          onChange={(e) => change(e.currentTarget.valueAsNumber)}
        />
        <input
          aria-label={control.label + " value"}
          type="number"
          min={control.min}
          max={control.max}
          step={control.step}
          value={Number(value.toFixed(3))}
          onChange={(e) => change(e.currentTarget.valueAsNumber)}
        />
      </div>
    </div>
  );
}
