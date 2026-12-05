// A native date field draws its own day/month/year segments and lays them out
// from the direction and language it inherits. Chrome on mobile reorders those
// segments when the app switches from Arabic (rtl) to English (ltr), so a value
// like 06/08/2000 came out as 062000/08/. DateInput therefore writes the text
// itself: the same characters in the same places in either language.

export const DATE_SPECS = {
  date: { digits: 8, groups: [2, 2, 4], hint: 'DD/MM/YYYY', picker: true },
  time: { digits: 4, groups: [2, 2], hint: 'HH:MM', picker: false },
  month: { digits: 6, groups: [2, 4], hint: 'MM/YYYY', picker: true },
};

function specOf(type) {
  return DATE_SPECS[type] ?? DATE_SPECS.date;
}

// Arabic keyboards type Arabic-Indic (٠٦) or Persian (۰۶) digits; they are the
// same numbers as the Latin ones, so they are read that way.
export function digitsOnly(raw) {
  return String(raw ?? '')
    .replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/\D/g, '');
}

// Groups the typed digits the way they are written: 06082000 -> 06/08/2000.
export function maskDigits(type, digits) {
  const spec = specOf(type);
  const parts = [];
  let start = 0;

  for (const size of spec.groups) {
    if (start >= digits.length) {
      break;
    }

    parts.push(digits.slice(start, start + size));
    start += size;
  }

  return parts.join(type === 'time' ? ':' : '/');
}

// Turns the stored value (2000-08-06, 09:05 or 2000-08) into the shown text.
export function formatDateValue(type, value) {
  const raw = typeof value === 'string' ? value : '';

  if (!raw) {
    return '';
  }

  if (type === 'date') {
    const [year, month, day] = raw.split('-');
    return year && month && day ? `${day}/${month}/${year}` : raw;
  }

  if (type === 'month') {
    const [year, month] = raw.split('-');
    return year && month ? `${month}/${year}` : raw;
  }

  if (type === 'time') {
    const [hour, minute] = raw.split(':');
    return hour && minute ? `${hour}:${minute}` : raw;
  }

  return raw;
}

// Reads the written text back into the value to store, or null while it is
// still incomplete or cannot be a real date (31/02, 25:10, month 13).
export function parseDateValue(type, text) {
  const digits = digitsOnly(text);

  if (digits.length !== specOf(type).digits) {
    return null;
  }

  if (type === 'time') {
    const hour = Number(digits.slice(0, 2));
    const minute = Number(digits.slice(2));

    if (hour > 23 || minute > 59) {
      return null;
    }

    return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  }

  if (type === 'month') {
    const month = Number(digits.slice(0, 2));
    const year = Number(digits.slice(2));

    if (month < 1 || month > 12 || year < 1000) {
      return null;
    }

    return `${year}-${String(month).padStart(2, '0')}`;
  }

  const day = Number(digits.slice(0, 2));
  const month = Number(digits.slice(2, 4));
  const year = Number(digits.slice(4));

  if (year < 1000 || month < 1 || month > 12 || day < 1) {
    return null;
  }

  if (day > new Date(year, month, 0).getDate()) {
    return null;
  }

  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
