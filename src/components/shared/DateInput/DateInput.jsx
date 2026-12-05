import { DATE_HINTS, formatDateValue } from './dateFormat.js';

import './DateInput.css';

function DateInput({
  type = 'date',
  className = '',
  value,
  defaultValue,
  onChange,
  placeholder,
  ...rest
}) {
  const text = formatDateValue(type, value ?? defaultValue);
  const hint = placeholder || DATE_HINTS[type] || '';

  return (
    <span className="pg-date-input">
      <input
        {...rest}
        type={type}
        className={`${className} pg-date-input__control`.trim()}
        value={value}
        defaultValue={defaultValue}
        onChange={onChange}
        dir="ltr"
        lang="en-GB"
      />

      {text ? (
        <span
          className="pg-date-input__value"
          aria-hidden="true"
        >
          {text}
        </span>
      ) : (
        <span
          className="pg-date-input__value pg-date-input__value--empty"
          aria-hidden="true"
        >
          {hint}
        </span>
      )}
    </span>
  );
}

export default DateInput;
