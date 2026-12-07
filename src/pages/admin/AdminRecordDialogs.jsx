import { useState } from 'react';
import Button from '../../components/shared/Button/Button.jsx';
import FormField from '../../components/shared/FormField/FormField.jsx';
import Modal from '../../components/shared/Modal/Modal.jsx';
import { Feedback } from '../../components/center/CenterUI.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { callAdmin } from '../../services/crud/adminService.js';
import useAdminQuery, { errorText } from './useAdminQuery.js';
import { fieldMessage } from '../../utils/fieldMessage.js';
import { timeOptions } from '../../utils/timeOptions.js';
import { QueryState } from './AdminUI.jsx';

// Every dialog is the same shell: a form that saves through callAdmin and
// reports the failure inline instead of closing on error.
function EditDialog({ title, formId, saving, error, onClose, onSubmit, children }) {
  const { t } = useLanguage();

  return (
    <Modal
      isOpen
      title={title}
      onClose={saving ? undefined : onClose}
      footer={
        <>
          <Button variant="outline" disabled={saving} onClick={onClose}>
            {t('center.cancel')}
          </Button>
          <Button type="submit" form={formId} loading={saving}>
            {t('admin.settingsPage.saveChanges')}
          </Button>
        </>
      }
    >
      <form id={formId} className="admin-form" onSubmit={onSubmit} noValidate>
        {children}
        <Feedback error>{error}</Feedback>
      </form>
    </Modal>
  );
}

// Two-digit number used inside a date-time string.
const pad = (value) => String(value).padStart(2, '0');
// Date part of an API date-time value.
const datePart = (value) => (value ? String(value).slice(0, 10) : '');
// Time part of an API date-time value.
const timePart = (value) => (value ? String(value).slice(11, 16) : '');

// The API reads and writes local wall-clock values without a zone, so the
// parts are assembled by hand rather than through a UTC conversion.
function toApiDateTime(date, time, minutesToAdd = 0) {
  const start = new Date(`${date}T${time}:00`);
  const end = new Date(start.getTime() + minutesToAdd * 60000);
  // Local date-time string without a time zone.
  const format = (value) =>
    `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}` +
    `T${pad(value.getHours())}:${pad(value.getMinutes())}:00`;
  return { start: format(start), end: format(end) };
}

// Minutes between two API date-time values.
function minutesBetween(start, end) {
  if (!start || !end) return 0;
  const from = new Date(`${datePart(start)}T${timePart(start)}:00`);
  const to = new Date(`${datePart(end)}T${timePart(end)}:00`);
  const minutes = Math.round((to.getTime() - from.getTime()) / 60000);
  return Number.isFinite(minutes) && minutes > 0 ? minutes : 0;
}

// Create or edit form of a patient.
export function PatientEditDialog({ id, onClose, onSaved }) {
  const { t } = useLanguage();
  const state = useAdminQuery('getAdminPatient', { id });
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  const [fields, setFields] = useState({});
  const [saving, setSaving] = useState(false);

  const patient = state.data;
  const form = draft ?? {
    name: patient?.name ?? '',
    phone: patient?.phone ?? '',
    city: patient?.city ?? '',
    gender: patient?.gender ?? '',
    dateOfBirth: patient?.dateOfBirth ?? '',
  };
  // Updates one field of the patient draft.
  const set = (key, value) => setDraft({ ...form, [key]: value });

  // A stored value outside the two known genders is kept selectable.
  const genderOptions = [
    { value: '', label: '—' },
    { value: 'male', label: t('admin.records.genderMale') },
    { value: 'female', label: t('admin.records.genderFemale') },
    ...(form.gender && !['male', 'female'].includes(form.gender)
      ? [{ value: form.gender, label: form.gender }]
      : []),
  ];

  // Validates and saves the patient, reporting errors inline.
  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setFields({});
    try {
      await callAdmin('updateAdminPatient', {
        id,
        fullName: form.name,
        phoneNumber: form.phone,
        city: form.city,
        gender: form.gender,
        dateOfBirth: form.dateOfBirth,
      });
      onSaved();
    } catch (failure) {
      setFields(failure?.fields || {});
      setError(errorText(t, failure));
    } finally {
      setSaving(false);
    }
  }

  return (
    <EditDialog
      title={t('admin.records.editPatient')}
      formId="edit-patient-form"
      saving={saving}
      error={error}
      onClose={onClose}
      onSubmit={submit}
    >
      <QueryState state={state}>
        <FormField
          label={t('admin.patients.patient')}
          required
          error={fields.name ? fieldMessage(t, fields.name) : undefined}
          value={form.name}
          onChange={(value) => set('name', value)}
          disabled={saving}
        />
        <FormField
          label={t('admin.records.phone')}
          error={fields.phone ? fieldMessage(t, fields.phone) : undefined}
          value={form.phone}
          onChange={(value) => set('phone', value)}
          disabled={saving}
        />
        <FormField
          label={t('admin.records.city')}
          error={fields.city ? fieldMessage(t, fields.city) : undefined}
          value={form.city}
          onChange={(value) => set('city', value)}
          disabled={saving}
        />
        <FormField
          label={t('admin.records.gender')}
          as="select"
          error={fields.gender ? fieldMessage(t, fields.gender) : undefined}
          value={form.gender}
          onChange={(value) => set('gender', value)}
          options={genderOptions}
          disabled={saving}
        />
        <FormField
          label={t('admin.records.dateOfBirth')}
          type="date"
          error={fields.dateOfBirth ? fieldMessage(t, fields.dateOfBirth) : undefined}
          value={form.dateOfBirth}
          onChange={(value) => set('dateOfBirth', value)}
          disabled={saving}
        />
      </QueryState>
    </EditDialog>
  );
}

// Create or edit form of a therapist.
export function TherapistEditDialog({ id, centers = [], specialties = [], onClose, onSaved }) {
  const { t } = useLanguage();
  const state = useAdminQuery('getAdminPhysiotherapist', { id });
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  const [fields, setFields] = useState({});
  const [saving, setSaving] = useState(false);

  const therapist = state.data;
  const form = draft ?? {
    name: therapist?.name ?? '',
    phone: therapist?.phone ?? '',
    centerId: therapist?.centerId ?? '',
    specialtyId: therapist?.specialtyId ?? '',
    yearsOfExperience: therapist?.yearsOfExperience ?? '',
    bio: therapist?.bio ?? '',
    isAvailable: therapist?.isAvailable !== false,
  };
  // Updates one field of the therapist draft.
  const set = (key, value) => setDraft({ ...form, [key]: value });

  // Adds the empty choice in front of a select's options.
  const withPlaceholder = (items) => [
    { value: '', label: '—' },
    ...items.map((item) => ({ value: item.id, label: item.name })),
  ];

  // Validates and saves the therapist, reporting errors inline.
  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setFields({});
    try {
      await callAdmin('updateAdminPhysiotherapist', {
        id,
        fullName: form.name,
        phoneNumber: form.phone,
        centerId: form.centerId,
        specialtyId: form.specialtyId,
        yearsOfExperience: form.yearsOfExperience,
        bio: form.bio,
        isAvailable: form.isAvailable,
      });
      onSaved();
    } catch (failure) {
      setFields(failure?.fields || {});
      setError(errorText(t, failure));
    } finally {
      setSaving(false);
    }
  }

  return (
    <EditDialog
      title={t('admin.records.editTherapist')}
      formId="edit-therapist-form"
      saving={saving}
      error={error}
      onClose={onClose}
      onSubmit={submit}
    >
      <QueryState state={state}>
        <FormField
          label={t('admin.therapists.name')}
          required
          error={fields.name ? fieldMessage(t, fields.name) : undefined}
          value={form.name}
          onChange={(value) => set('name', value)}
          disabled={saving}
        />
        <FormField
          label={t('admin.records.phone')}
          value={form.phone}
          onChange={(value) => set('phone', value)}
          disabled={saving}
        />
        <FormField
          label={t('admin.records.center')}
          as="select"
          error={fields.centerId ? fieldMessage(t, fields.centerId) : undefined}
          value={form.centerId}
          onChange={(value) => set('centerId', value)}
          options={withPlaceholder(centers)}
          disabled={saving}
        />
        <FormField
          label={t('admin.records.specialty')}
          as="select"
          error={fields.specialtyId ? fieldMessage(t, fields.specialtyId) : undefined}
          value={form.specialtyId}
          onChange={(value) => set('specialtyId', value)}
          options={withPlaceholder(specialties)}
          disabled={saving}
        />
        <FormField
          label={t('admin.records.years')}
          type="number"
          error={fields.yearsOfExperience ? fieldMessage(t, fields.yearsOfExperience) : undefined}
          value={form.yearsOfExperience}
          onChange={(value) => set('yearsOfExperience', value)}
          disabled={saving}
        />
        <FormField
          label={t('admin.records.bio')}
          as="textarea"
          error={fields.bio ? fieldMessage(t, fields.bio) : undefined}
          value={form.bio}
          onChange={(value) => set('bio', value)}
          disabled={saving}
        />
        <label className="admin-checkbox">
          <input
            type="checkbox"
            checked={form.isAvailable}
            disabled={saving}
            onChange={(event) => set('isAvailable', event.target.checked)}
          />
          <span>{t('admin.records.available')}</span>
        </label>
      </QueryState>
    </EditDialog>
  );
}

// Create, edit or reschedule form of an appointment.
export function AppointmentEditDialog({ appointment, onClose, onSaved }) {
  const { t } = useLanguage();
  const optionsState = useAdminQuery('getAdminAppointmentOptions');
  const options = optionsState.data;
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  const [fields, setFields] = useState({});
  const [saving, setSaving] = useState(false);

  const form = draft ?? {
    date: datePart(appointment?.datetime),
    time: timePart(appointment?.datetime) || '09:00',
    // The row already carries the booked records; starting empty here would
    // silently detach the appointment when the dialog is saved.
    centerId: appointment?.centerId ?? '',
    therapistId: appointment?.therapistId ?? '',
    serviceId: appointment?.serviceId ?? '',
    status: appointment?.status ?? 'pending',
    // The note the therapist and the patient see when this appointment is
    // cancelled or rejected, carried over from the stored row.
    reason:
      appointment?.cancellationReason || appointment?.rejectionReason || '',
    notes: appointment?.notes ?? '',
  };
  // Only a cancelled or rejected appointment asks for a reason.
  const needsReason = ['cancelled', 'rejected'].includes(form.status);
  // Updates one field of the appointment draft.
  const set = (key, value) => setDraft({ ...form, [key]: value });

  const allTherapists = options?.therapists || [];
  const therapists = allTherapists.filter(
    (therapist) => !form.centerId || therapist.centerId === form.centerId
  );

  // The service select follows the chosen therapist: only the services that
  // therapist provides at that centre are listed. A therapist with no service
  // mapping shows an empty list; with no therapist chosen the centre's full
  // list stays available.
  const centerServices = (options?.services || []).filter(
    (service) => !form.centerId || service.centerId === form.centerId
  );
  const selectedTherapist = allTherapists.find((item) => item.id === form.therapistId);
  const offeredServices = selectedTherapist?.serviceIds ?? [];
  const services = selectedTherapist
    ? (offeredServices.length
        ? centerServices.filter((service) => offeredServices.includes(service.id))
        : [])
    : centerServices;

  // Picking another therapist drops a service they do not provide.
  const changeTherapist = (value) => {
    const therapist = allTherapists.find((item) => item.id === value);
    const offered = therapist?.serviceIds ?? [];
    setDraft({
      ...form,
      therapistId: value,
      serviceId:
        value === '' || (offered.length && offered.includes(form.serviceId))
          ? form.serviceId
          : '',
    });
  };
  // Select options with the empty choice in front.
  const toOptions = (items) => [
    { value: '', label: '—' },
    ...items.map((item) => ({ value: item.id, label: item.name })),
  ];

  // Validates and saves the appointment, reporting errors inline.
  async function submit(event) {
    event.preventDefault();
    // A cancellation or rejection without its reason would reach the therapist
    // and the patient empty, so the form refuses it here first.
    if (needsReason && !form.reason.trim()) {
      setFields({ reason: 'required' });
      setError('');
      return;
    }
    setSaving(true);
    setError('');
    setFields({});
    try {
      const service = (options?.services || []).find((item) => item.id === form.serviceId);
      const minutes =
        Number(service?.duration) ||
        minutesBetween(appointment?.datetime, appointment?.endDateTime) ||
        30;
      const { start, end } = toApiDateTime(form.date, form.time, minutes);

      await callAdmin('updateAdminAppointment', {
        id: appointment.id,
        centerId: form.centerId,
        therapistId: form.therapistId,
        serviceId: form.serviceId,
        startDateTime: start,
        endDateTime: end,
        status: form.status,
        reason: needsReason ? form.reason.trim() : null,
        patientNotes: form.notes,
      });
      onSaved();
    } catch (failure) {
      setFields(failure?.fields || {});
      setError(errorText(t, failure));
    } finally {
      setSaving(false);
    }
  }

  return (
    <EditDialog
      title={t('admin.records.editAppointment')}
      formId="edit-appointment-form"
      saving={saving}
      error={error}
      onClose={onClose}
      onSubmit={submit}
    >
      <QueryState state={optionsState}>
        <FormField
          label={t('admin.appointments.form.date')}
          type="date"
          required
          error={fields.date ? fieldMessage(t, fields.date) : undefined}
          value={form.date}
          onChange={(value) => set('date', value)}
          disabled={saving}
        />
        <FormField
          label={t('admin.appointments.form.time')}
          as="select"
          required
          error={fields.time ? fieldMessage(t, fields.time) : undefined}
          value={form.time}
          onChange={(value) => set('time', value)}
          options={timeOptions(form.time)}
          disabled={saving}
        />
        <FormField
          label={t('admin.appointments.form.center')}
          as="select"
          error={fields.centerId ? fieldMessage(t, fields.centerId) : undefined}
          value={form.centerId}
          onChange={(value) => {
            setDraft({ ...form, centerId: value, therapistId: '', serviceId: '' });
          }}
          options={toOptions(options?.centers || [])}
          disabled={saving}
        />
        <FormField
          label={t('admin.appointments.form.therapist')}
          as="select"
          error={fields.therapistId ? fieldMessage(t, fields.therapistId) : undefined}
          value={form.therapistId}
          onChange={changeTherapist}
          options={toOptions(therapists)}
          disabled={saving}
        />
        <FormField
          label={t('admin.appointments.form.service')}
          as="select"
          error={fields.serviceId ? fieldMessage(t, fields.serviceId) : undefined}
          value={form.serviceId}
          onChange={(value) => set('serviceId', value)}
          options={toOptions(services)}
          disabled={saving}
        />
        <FormField
          label={t('admin.records.status')}
          as="select"
          error={fields.status ? fieldMessage(t, fields.status) : undefined}
          value={form.status}
          onChange={(value) => set('status', value)}
          options={['pending', 'confirmed', 'approved', 'completed', 'cancelled', 'rejected'].map(
            (status) => ({ value: status, label: t(`admin.status.${status}`) })
          )}
          disabled={saving}
        />
        {needsReason && (
          <FormField
            label={t(
              form.status === 'rejected'
                ? 'admin.records.rejectReason'
                : 'admin.records.cancelReason'
            )}
            as="textarea"
            required
            helperText={t('admin.records.reasonHelp')}
            error={fields.reason ? fieldMessage(t, fields.reason) : undefined}
            value={form.reason}
            onChange={(value) => set('reason', value)}
            disabled={saving}
          />
        )}
        <FormField
          label={t('admin.records.notes')}
          as="textarea"
          error={fields.notes ? fieldMessage(t, fields.notes) : undefined}
          value={form.notes}
          onChange={(value) => set('notes', value)}
          disabled={saving}
        />
      </QueryState>
    </EditDialog>
  );
}

// Edit form of a center.
export function CenterEditDialog({ id, onClose, onSaved }) {
  const { t } = useLanguage();
  const state = useAdminQuery('getAdminCenter', { id });
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  const [fields, setFields] = useState({});
  const [saving, setSaving] = useState(false);

  const center = state.data;
  const form = draft ?? {
    nameEnglish: center?.nameEnglish ?? '',
    nameArabic: center?.nameArabic ?? center?.name ?? '',
    city: center?.city ?? '',
    address: center?.address ?? '',
    websiteUrl: center?.websiteUrl ?? '',
    phoneNumber: center?.phone ?? '',
  };
  // Updates one field of the center draft.
  const set = (key, value) => setDraft({ ...form, [key]: value });

  // Validates and saves the center, reporting errors inline.
  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setFields({});
    try {
      await callAdmin('updateAdminCenter', { id, ...form });
      onSaved();
    } catch (failure) {
      setFields(failure?.fields || {});
      setError(errorText(t, failure));
    } finally {
      setSaving(false);
    }
  }

  return (
    <EditDialog
      title={t('admin.records.editCenter')}
      formId="edit-center-form"
      saving={saving}
      error={error}
      onClose={onClose}
      onSubmit={submit}
    >
      <QueryState state={state}>
        <FormField
          label={t('admin.records.nameEnglish')}
          error={fields.nameEnglish ? fieldMessage(t, fields.nameEnglish) : undefined}
          value={form.nameEnglish}
          onChange={(value) => set('nameEnglish', value)}
          disabled={saving}
        />
        <FormField
          label={t('admin.records.nameArabic')}
          required
          error={fields.nameArabic ? fieldMessage(t, fields.nameArabic) : undefined}
          value={form.nameArabic}
          onChange={(value) => set('nameArabic', value)}
          disabled={saving}
        />
        <FormField
          label={t('admin.records.city')}
          error={fields.city ? fieldMessage(t, fields.city) : undefined}
          value={form.city}
          onChange={(value) => set('city', value)}
          disabled={saving}
        />
        <FormField
          label={t('admin.records.address')}
          error={fields.address ? fieldMessage(t, fields.address) : undefined}
          value={form.address}
          onChange={(value) => set('address', value)}
          disabled={saving}
        />
        <FormField
          label={t('admin.records.phone')}
          error={fields.phoneNumber ? fieldMessage(t, fields.phoneNumber) : undefined}
          value={form.phoneNumber}
          onChange={(value) => set('phoneNumber', value)}
          disabled={saving}
        />
        <FormField
          label={t('admin.records.website')}
          error={fields.websiteUrl ? fieldMessage(t, fields.websiteUrl) : undefined}
          value={form.websiteUrl}
          onChange={(value) => set('websiteUrl', value)}
          disabled={saving}
        />
      </QueryState>
    </EditDialog>
  );
}

// Create or edit a specialty in the catalogue.
export function SpecialtyEditDialog({ specialty, onClose, onSaved }) {
  const { t } = useLanguage();
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  const [fields, setFields] = useState({});
  const [saving, setSaving] = useState(false);

  const form = draft ?? {
    nameEnglish: specialty?.nameEnglish ?? '',
    nameArabic: specialty?.nameArabic ?? '',
    descriptionEnglish: specialty?.descriptionEnglish ?? '',
    descriptionArabic: specialty?.descriptionArabic ?? '',
    isActive: specialty?.isActive !== false,
  };
  // Updates one field of the specialty draft.
  const set = (key, value) => setDraft({ ...form, [key]: value });

  // Validates and saves the specialty, reporting errors inline.
  async function submit(event) {
    event.preventDefault();
    if (!String(form.nameArabic || '').trim()) {
      setFields({ nameArabic: 'required' });
      setError('');
      return;
    }
    setSaving(true);
    setError('');
    setFields({});
    try {
      await callAdmin(specialty?.id ? 'updateAdminSpecialty' : 'createAdminSpecialty', {
        ...(specialty?.id ? { id: specialty.id } : {}),
        nameArabic: form.nameArabic,
        nameEnglish: form.nameEnglish,
        descriptionArabic: form.descriptionArabic,
        descriptionEnglish: form.descriptionEnglish,
        isActive: form.isActive,
      });
      onSaved();
    } catch (failure) {
      setFields(failure?.fields || {});
      setError(errorText(t, failure));
    } finally {
      setSaving(false);
    }
  }

  return (
    <EditDialog
      title={t(specialty ? 'admin.specialties.editTitle' : 'admin.specialties.newTitle')}
      formId="specialty-form"
      saving={saving}
      error={error}
      onClose={onClose}
      onSubmit={submit}
    >
      <FormField
        label={t('admin.specialties.nameEnglish')}
        error={fields.nameEnglish ? fieldMessage(t, fields.nameEnglish) : undefined}
        value={form.nameEnglish}
        onChange={(value) => set('nameEnglish', value)}
        disabled={saving}
      />
      <FormField
        label={t('admin.specialties.nameArabic')}
        required
        dir="rtl"
        error={fields.nameArabic ? fieldMessage(t, fields.nameArabic) : undefined}
        value={form.nameArabic}
        onChange={(value) => set('nameArabic', value)}
        disabled={saving}
      />
      <FormField
        label={t('admin.specialties.descriptionEnglish')}
        as="textarea"
        error={fields.descriptionEnglish ? fieldMessage(t, fields.descriptionEnglish) : undefined}
        value={form.descriptionEnglish}
        onChange={(value) => set('descriptionEnglish', value)}
        disabled={saving}
      />
      <FormField
        label={t('admin.specialties.descriptionArabic')}
        as="textarea"
        dir="rtl"
        error={fields.descriptionArabic ? fieldMessage(t, fields.descriptionArabic) : undefined}
        value={form.descriptionArabic}
        onChange={(value) => set('descriptionArabic', value)}
        disabled={saving}
      />
      <label className="admin-checkbox">
        <input
          type="checkbox"
          checked={form.isActive}
          disabled={saving}
          onChange={(event) => set('isActive', event.target.checked)}
        />
        <span>{t('admin.specialties.active')}</span>
      </label>
    </EditDialog>
  );
}
