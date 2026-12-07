// Appointment actions (request, status) through the center gateway.

import { callCenter } from './centerPortalService.js';
// Creates or updates a center appointment.
export const saveCenterAppointment = (actor, values, id) => callCenter('saveAppointment', actor, values, id);
// Changes the status of one appointment, with the reason a cancel needs.
export const updateAppointmentStatus = (actor, id, status, reason) => callCenter('updateAppointmentStatus', actor, id, status, reason);
// Books an appointment as a patient.
export const requestPatientAppointment = (actor, values) => callCenter('requestAppointment', actor, values);
