// People only show the photo stored on their account. Records without one fall
// back to the shared avatar icon, so no portrait is fetched from an external
// face service.

// Account photo when the record has one, nothing otherwise.
export const personImage = (url) => url || '';
