// Date, time and month field whose text is written by the app, never by the
// browser: a native field's segments are reordered when the page direction
// changes, which turned 06/08/2000 into 062000/08/ on mobile Chrome. The
// native field is still there, but only as the picker behind the calendar
// button - its own text is never shown.

import { useRef, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCalendarDays } from '@fortawesome/free-solid-svg-icons';

import { useLanguage } from '../../../context/LanguageContext.jsx';
import {
  DATE_SPECS,
  digitsOnly,
  formatDateValue,
  maskDigits,
  parseDateValue,
} from './dateFormat.js';

import './DateInput.css';

function DateInput({
  type = 'date',
  className = '',
  value,
  defaultValue,
  onChange,
  placeholder,
  min,
  max,
  ...rest
}) {
  const { t } = useLanguage();
  const spec = DATE_SPECS[type] ?? DATE_SPECS.date;
  const nativeRef = useRef(null);

  const [text, setText] = useState(() =>
    formatDateValue(type, value ?? defaultValue ?? '')
  );

  // Follow a value the form changed, but leave the text alone while it is
  // being typed: a half-typed date has no value yet.
  const [seenValue, setSeenValue] = useState(value);

  if (value !== seenValue) {
    setSeenValue(value);

    if ((parseDateValue(type, text) ?? '') !== (value ?? '')) {
      setText(formatDateValue(type, value ?? ''));
    }
  }

  const picked = parseDateValue(type, text) ?? '';
  const disabled = Boolean(rest.disabled);
  const readOnly = Boolean(rest.readOnly);

  function handleTextChange(event) {
    const masked = maskDigits(type, digitsOnly(event.target.value));

    setText(masked);
    onChange?.(parseDateValue(type, masked) ?? '');
  }

  // An unfinished or impossible date is dropped instead of left on screen.
  function handleBlur() {
    const parsed = parseDateValue(type, text);

    setText(parsed ? formatDateValue(type, parsed) : formatDateValue(type, value ?? ''));
  }

  function openPicker() {
    const field = nativeRef.current;

    if (!field) {
      return;
    }

    try {
      if (typeof field.showPicker === 'function') {
        field.showPicker();
        return;
      }
    } catch {
      // Some browsers refuse showPicker; opening the field still works.
    }

    field.focus();
    field.click();
  }

  function handlePick(event) {
    setText(formatDateValue(type, event.target.value));
    onChange?.(event.target.value);
  }

  return (
    <span
      className={`pg-date-input${spec.picker ? ' pg-date-input--picker' : ''}`}
    >
      <input
        {...rest}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        className={['pg-date-input__text', className].filter(Boolean).join(' ')}
        placeholder={placeholder || spec.hint}
        value={text}
        onChange={handleTextChange}
        onBlur={handleBlur}
        dir="ltr"
      />

      {spec.picker && (
        <>
          <button
            type="button"
            className="pg-date-input__picker"
            aria-label={t('formField.pickDate')}
            disabled={disabled || readOnly}
            onClick={openPicker}
          >
            <FontAwesomeIcon
              icon={faCalendarDays}
              aria-hidden="true"
            />
          </button>

          {/* Only the picker: the browser's own text is never visible. */}
          <input
            ref={nativeRef}
            type={type}
            className="pg-date-input__native"
            aria-hidden="true"
            tabIndex={-1}
            value={picked}
            min={min}
            max={max}
            disabled={disabled}
            onChange={handlePick}
          />
        </>
      )}
    </span>
  );
}

export default DateInput;
