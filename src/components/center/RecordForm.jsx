// Create/edit dialog for center records (patient, therapist, service, appointment) with per-type fields.

import { useEffect, useState } from 'react';
import Modal from '../shared/Modal/Modal.jsx';
import Button from '../shared/Button/Button.jsx';
import FormField from '../shared/FormField/FormField.jsx';
import { Feedback, SelectField } from './CenterUI.jsx';
import Avatar from '../shared/Avatar/Avatar.jsx';
import useCenter from './useCenter.js';
import { saveCenterPatient } from '../../services/crud/patientService.js';
import { saveCenterTherapist } from '../../services/crud/therapistService.js';
import { saveCenterService } from '../../services/crud/serviceService.js';
import { saveCenterAppointment } from '../../services/crud/appointmentService.js';
import { prepareCenterImage } from '../../services/crud/centerPortalService.js';
const saveMethods = {
  patient: saveCenterPatient,
  therapist: saveCenterTherapist,
  service: saveCenterService,
  appointment: saveCenterAppointment
};

// Create and edit form shared by the center records.
function RecordForm({
  kind,
  record,
  onClose
}) {
  const {
    data,
    actor,
    tr,
    name,
    dir,
    notify
  } = useCenter();
  const professionalOnly = kind === 'therapist' && Boolean(record?.id);
  const [values, setValues] = useState(() => ({
    name: record?.name?.en || '',
    nameAr: record?.name?.ar || '',
    email: record?.email || '',
    phone: record?.phone || '',
    birthDate: record?.birthDate || '',
    gender: record?.gender || 'unspecified',
    status: record?.status || 'active',
    specialty: record?.specialty?.en || '',
    specialtyAr: record?.specialty?.ar || '',
    specialtyId: record?.specialtyId != null
      ? String(record.specialtyId)
      : record ? name(record.specialty) : '',
    password: '',
    experience: record?.experience ?? '0',
    price: record?.price ?? '25',
    duration: record?.duration ?? '45',
    availability: record?.availability || 'available',
    serviceIds: Array.isArray(record?.serviceIds) ? record.serviceIds.map(String) : [],
    description: record?.description?.en || '',
    descriptionAr: record?.description?.ar || '',
    imageUrl: record?.imageUrl || '',
    patientId: record?.patientId || '',
    therapistId: record?.therapistId || '',
    serviceId: record?.serviceId || '',
    date: record?.date || data.today,
    time: record?.time || '09:00',
    note: record?.note || ''
  }));
  const [fields, setFields] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  useEffect(() => {
    // Focus after React has rendered errors and re-enabled the controls.
    const firstInvalid = Object.keys(fields)[0];
    if (!busy && firstInvalid) document.getElementById(`record-${firstInvalid}`)?.focus();
  }, [busy, fields]);
  // Updates one field of the form values.
  const set = (key, value) => setValues(current => ({
    ...current,
    [key]: value
  }));
  // Renders one labelled input of the form.
  const field = (key, options = {}) => <FormField
    key={key}
    id={`record-${key}`}
    label={tr(key)}
    value={values[key]}
    onChange={value => set(key, value)}
    error={fields[key] ? tr(`error.${fields[key]}`) : undefined}
    disabled={busy}
    {...options}
  />;
  // Renders one labelled select of the form.
  const select = (key, options, onChange) => <SelectField
    key={key}
    id={`record-${key}`}
    label={tr(key)}
    value={values[key]}
    onChange={value => (onChange ? onChange(value) : set(key, value))}
    options={options}
    required={['patientId', 'therapistId', 'serviceId', 'specialtyId'].includes(key)}
    disabled={busy}
    error={fields[key] ? tr(`error.${fields[key]}`) : undefined}
  />;
  // API mode sends the specialty catalogue; the demo derives it from the
  // therapists it already has so adding a service/therapist still works there.
  const specialtyOptions = data.specialties?.length
    ? data.specialties.map(item => ({
      value: String(item.id),
      label: name(item.name),
      name: item.name
    }))
    : [...new Map(data.therapists
      .filter(item => name(item.specialty))
      .map(item => [name(item.specialty), {
        value: name(item.specialty),
        label: name(item.specialty),
        name: item.specialty
      }])).values()];
  // The empty entry keeps the browser from silently showing the first
  // specialty as chosen while the form value is still empty.
  const specialtySelectOptions = [{
    value: '',
    label: tr('select')
  }, ...specialtyOptions];
  // Keeps the specialty label in step with the chosen specialty.
  function chooseSpecialty(value) {
    const chosen = specialtyOptions.find(option => option.value === value);
    // The demo stores the label itself, so keep both representations in sync.
    set('specialtyId', value);
    set('specialty', name(chosen?.name || value));
    set('specialtyAr', chosen?.name?.ar || name(chosen?.name || value));
  }
  // Select choices with the empty choice in front.
  const choices = list => [{
    value: '',
    label: tr('select')
  }, ...list.map(item => ({
    value: item.id,
    label: name(item.name)
  }))];

  // The appointment service select follows the chosen therapist: only the
  // services that therapist is assigned to are offered. A therapist with no
  // service mapping shows an empty list instead of every service; with no
  // therapist chosen the centre's full active list stays available.
  const allTherapists = data.therapists || [];
  const availableTherapists = allTherapists.filter((item) => item.availability === 'available');
  const selectedTherapist = allTherapists.find(
    (item) => String(item.id) === String(values.therapistId)
  );
  const offeredServiceIds = (selectedTherapist?.serviceIds || []).map(String);
  const activeServices = (data.services || []).filter((item) => item.status === 'active');
  const offeredServices = selectedTherapist
    ? (offeredServiceIds.length
        ? activeServices.filter((service) => offeredServiceIds.includes(String(service.id)))
        : [])
    : activeServices;

  // Picking another therapist drops a service they do not provide.
  const changeTherapist = (value) => {
    const therapist = allTherapists.find((item) => String(item.id) === String(value));
    const offered = (therapist?.serviceIds || []).map(String);
    setValues((current) => ({
      ...current,
      therapistId: value,
      serviceId:
        value === '' || (offered.length && offered.includes(String(current.serviceId)))
          ? current.serviceId
          : '',
    }));
  };
  // Validates and saves the record, reporting field errors inline.
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    setFields({});
    try {
      const professional = ['specialtyId', 'specialty', 'specialtyAr', 'experience', 'availability', 'serviceIds', 'status', 'imageUrl'];
      const keys = professionalOnly
        ? ['name', 'nameAr', ...professional]
        : ['name', 'nameAr', 'email', 'phone', 'password', ...professional];
      const submitted = kind === 'therapist'
        ? Object.fromEntries(keys.map(key => [key, values[key]]))
        : { ...values };
      if (imageFile) submitted.imageUrl = await prepareCenterImage(imageFile);
      await saveMethods[kind](actor, submitted, record?.id);
      notify(tr('saved'));
      onClose();
    } catch (failure) {
      setFields(failure.fields || {});
      setError(tr(`error.${failure.code || 'network'}`));
    } finally {
      setBusy(false);
    }
  }
  return <Modal className="center-modal" isOpen title={tr(`${record ? 'edit' : 'add'}.${kind}`)} dir={dir} size="lg" onClose={busy ? undefined : onClose} footer={<>
      <Button variant="outline" onClick={onClose} disabled={busy}>{tr('cancel')}</Button>
      <Button type="submit" form="center-record-form" loading={busy}>{tr('save')}</Button>
    </>}>
    <form id="center-record-form" onSubmit={submit} noValidate>
      {professionalOnly && <div className="center-record-summary">
        <Avatar src={record.imageUrl} name={name(record.name)} size="md" />
        <strong>{name(record.name)}</strong>
      </div>}
      <p className="center-form-help">{tr('requiredFields')}</p>
      <div className="center-form-grid">
        {kind === 'appointment' ? <>
          {select('patientId', choices(data.patients.filter(item => item.status === 'active')))}
          {select('therapistId', choices(availableTherapists), changeTherapist)}
          {select('serviceId', choices(offeredServices))}
          {field('date', {
            type: 'date',
            required: true
          })}
          {field('time', {
            type: 'time',
            required: true
          })}
          {field('note', {
            as: 'textarea',
            rows: 3
          })}
        </> : <>
          {!professionalOnly && <>{field('name', {
            required: true
          })}
          {field('nameAr', {
            dir: 'rtl'
          })}</>}
          {kind !== 'service' && !professionalOnly && <>
            {field('email', {
              type: 'email',
              required: true,
              dir: 'ltr'
            })}
            {field('phone', {
              type: 'tel',
              required: true,
              dir: 'ltr'
            })}
            {!record && field('password', {
              type: 'password',
              required: true,
              autoComplete: 'new-password',
              helperText: tr('passwordHelp'),
              showPasswordToggle: true
            })}
          </>}
          {kind === 'patient' && <>
            {field('birthDate', {
              type: 'date'
            })}
            {select('gender', ['unspecified', 'male', 'female'].map(value => ({
              value,
              label: tr(value)
            })))}
            {select('status', ['active', 'inactive'].map(value => ({
              value,
              label: tr(value)
            })))}
          </>}
          {kind === 'therapist' && <>
            {select('specialtyId', specialtySelectOptions, chooseSpecialty)}
            {field('experience', {
              type: 'number',
              required: true
            })}
            {select('availability', ['available', 'unavailable'].map(value => ({
              value,
              label: tr(value)
            })))}
            <fieldset className="center-form-checks">
              <legend>{tr('assignServices')}</legend>
              <p className="center-form-help">{tr('assignServicesHelp')}</p>
              {data.services.filter(item => item.status === 'active').length === 0
                ? <p className="center-form-help">{tr('noServices')}</p>
                : data.services.filter(item => item.status === 'active').map(service => (
                  <label className="remaining-check" key={service.id}>
                    <input
                      type="checkbox"
                      checked={values.serviceIds.includes(service.id)}
                      disabled={busy}
                      onChange={() => set('serviceIds', values.serviceIds.includes(service.id)
                        ? values.serviceIds.filter(id => id !== service.id)
                        : [...values.serviceIds, service.id])}
                    />
                    <span>{name(service.name)}</span>
                  </label>
                ))}
            </fieldset>
          </>}
          {kind === 'service' && <>
            {select('specialtyId', specialtySelectOptions, chooseSpecialty)}
            {field('price', {
              label: tr('servicePrice'),
              type: 'number',
              required: true
            })}
            {field('duration', {
              type: 'number',
              required: true
            })}
            {field('description', {
              as: 'textarea',
              required: true,
              rows: 3
            })}
            {field('descriptionAr', {
              as: 'textarea',
              dir: 'rtl',
              rows: 3
            })}
          </>}
          {!professionalOnly && <>{select('imageUrl', [{
            value: '',
            label: tr('noImage')
          }, ...(kind === 'service' ? data.serviceImageOptions ?? [] : data.portraitOptions ?? []).map((value, index) => ({
            value,
            label: tr('sampleImage', {
              count: index + 1
            })
          }))])}
          <label className="center-upload">
            {tr('uploadImage')}
            <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={event => setImageFile(event.target.files?.[0] || null)} />
            <small>{tr('imageHelp')}</small>
          </label>
          </>}
        </>}
      </div>
      <Feedback error>{error}</Feedback>
    </form>
  </Modal>;
}
export default RecordForm;
