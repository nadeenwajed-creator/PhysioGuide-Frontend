// Half-hour times offered by the appointment selects, so a time is picked
// instead of typed. A record's own time is kept in the list even when it sits
// off the grid (for example a slot booked at 09:15), so editing never loses it.
export function timeOptions(value, { start = 8, end = 20 } = {}) {
  const times = [];

  for (let minutes = start * 60; minutes <= end * 60; minutes += 30) {
    times.push(
      `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
    );
  }

  if (value && !times.includes(value)) {
    times.push(value);
    times.sort();
  }

  return [
    { value: '', label: '—' },
    ...times.map((time) => ({ value: time, label: time })),
  ];
}
