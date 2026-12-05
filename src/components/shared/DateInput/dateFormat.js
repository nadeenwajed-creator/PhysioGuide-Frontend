// The browser lays a native date field's day/month/year segments out from the
// direction and language it inherits, and Chrome on mobile reorders them when
// the app switches between Arabic (rtl) and English (ltr): 06/08/2000 becomes
// 062000/08/. Nothing in the markup reliably pins that layout, so the value is
// written here instead - the same characters in the same places in any language.

export const DATE_HINTS = {
  date: 'DD/MM/YYYY',
  time: 'HH:MM',
  'datetime-local': 'DD/MM/YYYY, HH:MM',
  month: 'MM/YYYY',
  week: 'YYYY-Www',
};

export function formatDateValue(type, value) {
  const raw = typeof value === 'string' ? value : '';

  if (!raw) {
    return '';
  }

  if (type === 'date') {
    const [year, month, day] = raw.split('-');
    return year && month && day ? `${day}/${month}/${year}` : raw;
  }

  if (type === 'time') {
    return raw.slice(0, 5);
  }

  if (type === 'datetime-local') {
    const [datePart, timePart = ''] = raw.split('T');
    return [formatDateValue('date', datePart), timePart.slice(0, 5)]
      .filter(Boolean)
      .join(', ');
  }

  if (type === 'month') {
    const [year, month] = raw.split('-');
    return year && month ? `${month}/${year}` : raw;
  }

  // Week values keep the YYYY-Www form the browser uses.
  return raw;
}
