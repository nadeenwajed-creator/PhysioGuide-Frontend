// Admin appointments list: filters, status changes and create/edit/delete dialogs.

import { useState } from 'react';
import { faEye, faPen, faPlus, faTrashCan } from '@fortawesome/free-solid-svg-icons';
import ActionsMenu from '../../components/shared/ActionsMenu/ActionsMenu.jsx';
import Avatar from '../../components/shared/Avatar/Avatar.jsx';
import Button from '../../components/shared/Button/Button.jsx';
import DateInput from '../../components/shared/DateInput/DateInput.jsx';
import FilterSelect from '../../components/shared/FilterSelect/FilterSelect.jsx';
import FormField from '../../components/shared/FormField/FormField.jsx';
import Modal from '../../components/shared/Modal/Modal.jsx';
import ResponsiveList from '../../components/shared/ResponsiveList/ResponsiveList.jsx';
import SearchBar from '../../components/shared/SearchBar/SearchBar.jsx';
import StatusBadge from '../../components/shared/StatusBadge/StatusBadge.jsx';
import { ConfirmDialog, Feedback } from '../../components/center/CenterUI.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { callAdmin } from '../../services/crud/adminService.js';
import { fieldMessage } from '../../utils/fieldMessage.js';
import { timeOptions } from '../../utils/timeOptions.js';
import useAdminQuery, { useDebouncedValue, errorText } from './useAdminQuery.js';
import { QueryState, AdminPagination } from './AdminUI.jsx';
import { AppointmentViewDialog } from './AdminViewDialogs.jsx';
import { AppointmentEditDialog } from './AdminRecordDialogs.jsx';
import './ListPages.css';

// Fallback only: the list endpoint reports the statuses actually stored in the
// table, and the filter renders those so it can always match the status column.
const appointmentStatuses = ['pending', 'confirmed', 'approved', 'completed', 'cancelled', 'rejected'];

// The options endpoint feeds every select, so the form stays in sync with the
// centers, therapists, patients and services the backend currently allows.
function NewAppointmentModal({ onClose, onCreated }) {
  const { t } = useLanguage();
  const optionsState = useAdminQuery('getAdminAppointmentOptions');
  const options = optionsState.data;

  const [form, setForm] = useState({
    patientId: '',
    centerId: '',
    therapistId: '',
    serviceId: '',
    date: '',
    time: '',
  });
  const [error, setError] = useState('');
  const [fields, setFields] = useState({});
  const [saving, setSaving] = useState(false);

  // Updates one field of the new appointment and clears its error.
  const set = (key, value) => {
    setForm((previous) => ({ ...previous, [key]: value }));
    setFields((previous) => (previous[key] ? { ...previous, [key]: undefined } : previous));
  };

  // Select options with the empty choice in front.
  const toOptions = (items, placeholder) => [
    { value: '', label: placeholder },
    ...(items || []).map((item) => ({ value: item.id, label: item.name })),
  ];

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
    setForm((previous) => ({
      ...previous,
      therapistId: value,
      serviceId:
        value === '' || (offered.length && offered.includes(previous.serviceId))
          ? previous.serviceId
          : '',
    }));
    setFields((previous) => ({ ...previous, therapistId: undefined, serviceId: undefined }));
  };

  // Validates and books the appointment.
  async function submit(event) {
    event.preventDefault();
    const invalid = {};
    if (!form.patientId) invalid.patientId = 'required';
    if (!form.centerId) invalid.centerId = 'required';
    if (!form.serviceId) invalid.serviceId = 'required';
    if (!form.date) invalid.date = 'required';
    if (!form.time) invalid.time = 'required';
    setFields(invalid);
    if (Object.keys(invalid).length) {
      setError('');
      return;
    }
    setSaving(true);
    setError('');
    setFields({});
    try {
      await callAdmin('createAdminAppointment', form);
      onCreated();
    } catch (failure) {
      setFields(failure?.fields || {});
      setError(errorText(t, failure));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      isOpen
      title={t('admin.appointments.form.title')}
      onClose={saving ? undefined : onClose}
      footer={
        <>
          <Button variant="outline" disabled={saving} onClick={onClose}>
            {t('center.cancel')}
          </Button>
          <Button
            type="submit"
            form="new-appointment-form"
            loading={saving}
            disabled={!options}
          >
            {t('admin.appointments.new')}
          </Button>
        </>
      }
    >
      {optionsState.error && (
        <div className="admin-state">
          <Feedback error>{errorText(t, optionsState.error)}</Feedback>
          <Button variant="outline" onClick={optionsState.reload}>
            {t('admin.state.retry')}
          </Button>
        </div>
      )}

      {optionsState.loading && (
        <p className="admin-state" role="status">
          {t('admin.state.loading')}
        </p>
      )}

      {options && (
        <form id="new-appointment-form" className="admin-form" onSubmit={submit} noValidate>
          <FormField
            label={t('admin.appointments.form.patient')}
            as="select"
            required
            error={fields.patientId ? fieldMessage(t, fields.patientId) : undefined}
            value={form.patientId}
            onChange={(value) => set('patientId', value)}
            options={toOptions(options.patients, '—')}
            disabled={saving}
          />
          <FormField
            label={t('admin.appointments.form.center')}
            as="select"
            required
            error={fields.centerId ? fieldMessage(t, fields.centerId) : undefined}
            value={form.centerId}
            onChange={(value) => {
              set('centerId', value);
              set('therapistId', '');
              set('serviceId', '');
            }}
            options={toOptions(options.centers, '—')}
            disabled={saving}
          />
          <FormField
            label={t('admin.appointments.form.therapist')}
            as="select"
            error={fields.therapistId ? fieldMessage(t, fields.therapistId) : undefined}
            value={form.therapistId}
            onChange={changeTherapist}
            options={toOptions(therapists, '—')}
            disabled={saving}
          />
          <FormField
            label={t('admin.appointments.form.service')}
            as="select"
            required
            error={fields.serviceId ? fieldMessage(t, fields.serviceId) : undefined}
            value={form.serviceId}
            onChange={(value) => set('serviceId', value)}
            options={toOptions(services, '—')}
            disabled={saving}
          />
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
          <Feedback error>{error}</Feedback>
        </form>
      )}
    </Modal>
  );
}

// Appointment list with filters, status changes and CRUD dialogs.
function AdminAppointments() {
  const { t, language } = useLanguage();
  const [filters, setFilters] = useState({
    search: '',
    status: '',
    center: '',
    date: '',
    page: 1,
    pageSize: 10,
  });
  const [showNew, setShowNew] = useState(false);
  const [notice, setNotice] = useState(null);
  const [viewTarget, setViewTarget] = useState(null);
  const [editTarget, setEditTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  // Changes one filter and goes back to the first page.
  const update = (values) =>
    setFilters((previous) => ({
      ...previous,
      ...values,
      ...('page' in values ? {} : { page: 1 }),
    }));

  const search = useDebouncedValue(filters.search, 300);
  const state = useAdminQuery('getAdminAppointments', { ...filters, search });

  const data = state.data;
  const options = data?.filters ?? { centers: [], statuses: [] };
  const statuses = options.statuses?.length ? options.statuses : appointmentStatuses;
  const number = new Intl.NumberFormat(language);

  // The API sends the booked slot as local wall-clock text, so the parts are
  // read directly: new Date(string) would treat it as UTC and shift the time by
  // the browser's offset (moving late appointments to the wrong day).
  const formatDateTime = (value) => {
    if (!value) return '—';
    const parts = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(String(value));
    if (!parts) return String(value);
    const [, year, month, day, hour, minute] = parts;
    const date = new Date(
      Number(year),
      Number(month) - 1,
      Number(day),
      Number(hour ?? 12),
      Number(minute ?? 0)
    );
    if (Number.isNaN(date.getTime())) return String(value);
    return new Intl.DateTimeFormat(language, {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      ...(hour == null ? {} : { hour: '2-digit', minute: '2-digit' }),
    }).format(date);
  };

  return (
    <div className="admin-list-page">
      <header className="admin-list-page__header admin-list-page__header--actions">
        <div>
          <h1>{t('admin.appointments.title')}</h1>
          <p>{t('admin.appointments.subtitle')}</p>
        </div>
        <Button icon={faPlus} onClick={() => setShowNew(true)}>
          {t('admin.appointments.new')}
        </Button>
      </header>

      {notice && (
        <Feedback error={notice.error} onDismiss={() => setNotice(null)}>
          {notice.text}
        </Feedback>
      )}

      <div className="admin-table-wrapper">
        {/* Filters live inside the table card, like the center pages. */}
        <div className="admin-list-page__filters">
          <SearchBar
            value={filters.search}
            onChange={(value) => update({ search: value })}
            placeholder={t('admin.appointments.search')}
            ariaLabel={t('admin.appointments.search')}
          />
          <FilterSelect
            value={filters.status}
            onChange={(value) => update({ status: value })}
            ariaLabel={t('center.status')}
            options={[
              { value: '', label: t('admin.allStatuses') },
              ...statuses.map((status) => ({
                value: status,
                label: t(`admin.status.${status}`),
              })),
            ]}
          />
          <FilterSelect
            value={filters.center}
            onChange={(value) => update({ center: value })}
            ariaLabel={t('admin.allCenters')}
            options={[
              { value: '', label: t('admin.allCenters') },
              ...options.centers.map((center) => ({
                value: center.id,
                label: center.name,
              })),
            ]}
          />
          <DateInput
            type="date"
            className="admin-date"
            value={filters.date}
            onChange={(value) => update({ date: value })}
            aria-label={t('admin.appointments.form.date')}
            title={t('admin.appointments.form.date')}
          />
        </div>

        <QueryState state={state} empty={!data?.items?.length}>
          <ResponsiveList
            rows={data?.items ?? []}
            columns={[
              {
                key: 'id',
                label: t('admin.appointments.id'),
                className: 'pg-list__identity',
                cell: (appointment) => <strong>{appointment.id}</strong>,
              },
              {
                key: 'patient',
                label: t('admin.appointments.patient'),
                cell: (appointment) => (
                  <div className="admin-table__person">
                    <Avatar
                      src={appointment.patientImage}
                      name={appointment.patient}
                      seed={appointment.patientId}
                      size="sm"
                    />
                    <div className="admin-table__primary">
                      <strong>{appointment.patient || '—'}</strong>
                    </div>
                  </div>
                ),
              },
              {
                key: 'center',
                label: t('admin.appointments.center'),
                cell: (appointment) => appointment.center || '—',
              },
              {
                key: 'therapist',
                label: t('admin.appointments.therapist'),
                cell: (appointment) => appointment.therapist || '—',
              },
              {
                key: 'service',
                label: t('admin.appointments.service'),
                cell: (appointment) => appointment.service || '—',
              },
              {
                key: 'dateTime',
                label: t('admin.appointments.dateTime'),
                cell: (appointment) => formatDateTime(appointment.datetime),
              },
              {
                key: 'status',
                label: t('center.status'),
                className: 'pg-list__status',
                cell: (appointment) => <StatusBadge status={appointment.status} />,
              },
              {
                key: 'actions',
                label: t('center.actions'),
                className: 'pg-list__actions',
                cell: (appointment) => (
                  <ActionsMenu
                    portal
                    compact
                    items={[
                      {
                        label: t('admin.actions.view'),
                        icon: faEye,
                        onClick: () => setViewTarget(appointment),
                      },
                      {
                        label: t('admin.actions.edit'),
                        icon: faPen,
                        onClick: () => setEditTarget(appointment),
                      },
                      {
                        label: t('admin.actions.delete'),
                        icon: faTrashCan,
                        variant: 'danger',
                        onClick: () => setDeleteTarget(appointment),
                      },
                    ]}
                  />
                ),
              },
            ]}
          />
          <AdminPagination
            page={filters.page}
            pageSize={filters.pageSize}
            total={data?.total ?? 0}
            totalLabel={t('admin.appointments.total', {
              total: number.format(data?.total ?? 0),
            })}
            onChange={(page) => update({ page })}
            onPageSizeChange={(value) => update({ pageSize: Number(value) })}
          />
        </QueryState>
      </div>

      {viewTarget && (
        <AppointmentViewDialog
          appointment={viewTarget}
          onClose={() => setViewTarget(null)}
        />
      )}

      {editTarget && (
        <AppointmentEditDialog
          appointment={editTarget}
          onClose={() => setEditTarget(null)}
          onSaved={() => {
            setEditTarget(null);
            setNotice({ error: false, text: t('admin.actions.updated') });
            state.reload();
          }}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          danger
          title={t('admin.actions.deleteTitle', { name: deleteTarget.id })}
          description={t('admin.actions.deleteAppointmentBody')}
          onClose={() => setDeleteTarget(null)}
          onConfirm={async () => {
            await callAdmin('deleteAdminAppointment', { id: deleteTarget.id });
            setNotice({ error: false, text: t('admin.actions.deleted') });
            state.reload();
          }}
        />
      )}

      {showNew && (
        <NewAppointmentModal
          onClose={() => setShowNew(false)}
          onCreated={() => {
            setShowNew(false);
            setNotice({ error: false, text: t('admin.appointments.created') });
            state.reload();
          }}
        />
      )}
    </div>
  );
}

export default AdminAppointments;
