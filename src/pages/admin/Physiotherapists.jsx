// Admin therapists list: verification status, filters and record actions.

import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { faEye, faPen, faPlus, faTrashCan } from '@fortawesome/free-solid-svg-icons';
import ActionsMenu from '../../components/shared/ActionsMenu/ActionsMenu.jsx';
import Avatar from '../../components/shared/Avatar/Avatar.jsx';
import Button from '../../components/shared/Button/Button.jsx';
import FilterSelect from '../../components/shared/FilterSelect/FilterSelect.jsx';
import FormField from '../../components/shared/FormField/FormField.jsx';
import Modal from '../../components/shared/Modal/Modal.jsx';
import RatingStars from '../../components/shared/RatingStars/RatingStars.jsx';
import ResponsiveList from '../../components/shared/ResponsiveList/ResponsiveList.jsx';
import SearchBar from '../../components/shared/SearchBar/SearchBar.jsx';
import { ConfirmDialog, Feedback } from '../../components/center/CenterUI.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { callAdmin } from '../../services/crud/adminService.js';
import { fieldMessage } from '../../utils/fieldMessage.js';
import useAdminQuery, { useDebouncedValue, errorText } from './useAdminQuery.js';
import { QueryState, AdminPagination } from './AdminUI.jsx';
import { TherapistViewDialog } from './AdminViewDialogs.jsx';
import { TherapistEditDialog } from './AdminRecordDialogs.jsx';
import './ListPages.css';

// Therapists carry the account's IsActive flag only, so the two statuses the
// API can filter and store are Active and Suspended.
const therapistStatuses = ['active', 'suspended'];

// Form that creates a therapist from the admin portal.
function AddTherapistModal({ centers, specialties, onClose, onAdded }) {
  const { t } = useLanguage();
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    PhoneNumber: "",
    Password: "",
    specialty: "",
    centerId: "",
  });
  const [error, setError] = useState('');
  const [fields, setFields] = useState({});
  const [saving, setSaving] = useState(false);

  // Updates one field of the new therapist and clears its error.
  const set = (key, value) => {
    setForm((previous) => ({ ...previous, [key]: value }));
    setFields((previous) => (previous[key] ? { ...previous, [key]: undefined } : previous));
  };

  // Validates and creates the therapist.
  async function submit(event) {
    event.preventDefault();
    const invalid = {};
    if (!form.fullName.trim()) invalid.fullName = 'required';
    if (!form.email.trim()) invalid.email = 'required';
    else if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) invalid.email = 'email';
    if (!form.PhoneNumber.trim()) invalid.PhoneNumber = 'required';
    if (!form.Password) invalid.Password = 'required';
    if (!form.specialty) invalid.specialty = 'required';
    if (!form.centerId) invalid.centerId = 'required';
    setFields(invalid);
    if (Object.keys(invalid).length) {
      setError('');
      return;
    }
    setSaving(true);
    setError('');
    setFields({});
    try {
      await callAdmin('addAdminPhysiotherapist', form);
      onAdded();
    } catch (failure) {
      // The API names the fields in its own casing; align them with this form.
      const apiFields = failure?.fields || {};
      setFields({
        fullName: apiFields.fullName || apiFields.name,
        email: apiFields.email,
        PhoneNumber: apiFields.PhoneNumber || apiFields.phone,
        Password: apiFields.Password || apiFields.password,
        specialty: apiFields.specialty || apiFields.specialtyId,
        centerId: apiFields.centerId,
      });
      setError(errorText(t, failure));
    } finally {
      setSaving(false);
    }
  }

  const centerOptions = [
    { value: '', label: t('admin.allCenters') },
    ...(centers || []).map((center) => ({ value: center.id, label: center.name })),
  ];

  // The form sends the specialty id; the server resolves it against the
  // specialty catalog it already uses for the list filter.
  const specialtyOptions = [
    { value: '', label: '—' },
    ...(specialties || []).map((specialty) => ({
      value: specialty.id,
      label: specialty.name,
    })),
  ];

  return (
    <Modal
      isOpen
      title={t("admin.therapists.form.title")}
      onClose={saving ? undefined : onClose}
      footer={
        <>
          <Button variant="outline" disabled={saving} onClick={onClose}>
            {t("center.cancel")}
          </Button>
          <Button type="submit" form="add-therapist-form" loading={saving}>
            {t("admin.therapists.add")}
          </Button>
        </>
      }
    >
      <form
        id="add-therapist-form"
        className="admin-form"
        onSubmit={submit}
        noValidate
      >
        <FormField
          label={t("admin.therapists.form.name")}
          required
          error={fields.fullName ? fieldMessage(t, fields.fullName) : undefined}
          value={form.fullName}
          onChange={(value) => set("fullName", value)}
          disabled={saving}
          autoComplete="name"
        />
        <FormField
          label={t("admin.therapists.form.email")}
          type="email"
          required
          error={fields.email ? fieldMessage(t, fields.email) : undefined}
          value={form.email}
          onChange={(value) => set("email", value)}
          disabled={saving}
          autoComplete="email"
        />
        <FormField
          label={t("admin.therapists.form.phoneNumber")}
          required
          error={fields.PhoneNumber ? fieldMessage(t, fields.PhoneNumber) : undefined}
          value={form.PhoneNumber}
          onChange={(value) => set("PhoneNumber", value)}
          disabled={saving}
        />
        <FormField
          label={t("admin.therapists.form.password")}
          type="password"
          required
          error={fields.Password ? fieldMessage(t, fields.Password) : undefined}
          value={form.Password}
          onChange={(value) => set("Password", value)}
          disabled={saving}
        />
        <FormField
          label={t("admin.therapists.form.specialty")}
          as="select"
          required
          error={fields.specialty ? fieldMessage(t, fields.specialty) : undefined}
          value={form.specialty}
          onChange={(value) => set("specialty", value)}
          options={specialtyOptions}
          disabled={saving}
        />
        <FormField
          label={t("admin.therapists.form.center")}
          as="select"
          required
          error={fields.centerId ? fieldMessage(t, fields.centerId) : undefined}
          value={form.centerId}
          onChange={(value) => set("centerId", value)}
          options={centerOptions}
          disabled={saving}
        />
        <Feedback error>{error}</Feedback>
      </form>
    </Modal>
  );
}

// Therapist list with verification state and record actions.
function AdminPhysiotherapists() {
  const { t, language } = useLanguage();
  const [filters, setFilters] = useState({
    search: '',
    specialty: '',
    center: '',
    status: '',
    page: 1,
    pageSize: 10,
  });
  const [showAdd, setShowAdd] = useState(false);
  const [savingId, setSavingId] = useState(null);
  const [notice, setNotice] = useState(null);
  const [viewTarget, setViewTarget] = useState(null);
  const [editId, setEditId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  // Changes one filter and goes back to the first page.
  const update = (values) =>
    setFilters((previous) => ({
      ...previous,
      ...values,
      ...('page' in values ? {} : { page: 1 }),
    }));

  const search = useDebouncedValue(filters.search, 300);
  const state = useAdminQuery('getAdminPhysiotherapists', { ...filters, search });

  // The activity log links here with ?therapist=<id>; the view dialog below is
  // the therapist profile, so the record is fetched and opened on arrival.
  const [searchParams, setSearchParams] = useSearchParams();
  const linkedId = searchParams.get('therapist');
  const linkedState = useAdminQuery(
    'getAdminPhysiotherapist',
    { id: linkedId },
    { enabled: Boolean(linkedId) }
  );
  const linkedTherapist = linkedState.data;

  const data = state.data;
  const options = data?.filters ?? { specialties: [], centers: [] };
  const number = new Intl.NumberFormat(language);

  // Activates, deactivates or suspends one therapist.
  async function changeStatus(id, status) {
    setSavingId(id);
    setNotice(null);
    try {
      await callAdmin('setAdminPhysiotherapistStatus', { id, status });
      state.reload();
    } catch (failure) {
      setNotice({ error: true, text: errorText(t, failure) });
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="admin-list-page">
      <header className="admin-list-page__header admin-list-page__header--actions">
        <div>
          <h1>{t('admin.therapists.title')}</h1>
          <p>{t('admin.therapists.subtitle')}</p>
        </div>
        <Button icon={faPlus} onClick={() => setShowAdd(true)}>
          {t('admin.therapists.add')}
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
            placeholder={t('admin.therapists.search')}
            ariaLabel={t('admin.therapists.search')}
          />
          <FilterSelect
            value={filters.specialty}
            onChange={(value) => update({ specialty: value })}
            ariaLabel={t('admin.allSpecialties')}
            options={[
              { value: '', label: t('admin.allSpecialties') },
              ...options.specialties.map((specialty) => ({
                value: specialty.id,
                label: specialty.name,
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
          <FilterSelect
            value={filters.status}
            onChange={(value) => update({ status: value })}
            ariaLabel={t('admin.allStatuses')}
            options={[
              { value: '', label: t('admin.allStatuses') },
              ...therapistStatuses.map((status) => ({
                value: status,
                label: t(`admin.status.${status}`),
              })),
            ]}
          />
        </div>

        <QueryState state={state} empty={!data?.items?.length}>
          <ResponsiveList
            rows={data?.items ?? []}
            columns={[
              {
                key: 'name',
                label: t('admin.therapists.name'),
                className: 'pg-list__identity',
                cell: (therapist) => (
                  <div className="admin-table__person">
                    <Avatar
                      src={therapist.imageUrl}
                      name={therapist.name}
                      email={therapist.email}
                      seed={therapist.id}
                      size="sm"
                    />
                    <div className="admin-table__primary">
                      <strong>{therapist.name}</strong>
                      <span>{therapist.email || '—'}</span>
                      <span>{therapist.license || therapist.id}</span>
                    </div>
                  </div>
                ),
              },
              {
                key: 'specialty',
                label: t('admin.therapists.specialty'),
                cell: (therapist) => therapist.specialty || '—',
              },
              {
                key: 'center',
                label: t('admin.therapists.center'),
                cell: (therapist) => therapist.center || '—',
              },
              {
                key: 'rating',
                label: t('admin.therapists.rating'),
                cell: (therapist) => (
                  <span className="admin-table__rating">
                    <RatingStars rating={therapist.rating ?? 0} />
                    {therapist.rating ?? '—'}
                    {therapist.reviews ? ` (${therapist.reviews})` : ''}
                  </span>
                ),
              },
              {
                key: 'status',
                label: t('center.status'),
                className: 'pg-list__status',
                cell: (therapist) => (
                  <select
                    className={`admin-badge admin-badge--${therapist.status}`}
                    value={therapist.status}
                    aria-label={t('center.status')}
                    disabled={savingId === therapist.id}
                    onChange={(e) => changeStatus(therapist.id, e.target.value)}
                  >
                    {therapistStatuses.map((status) => (
                      <option key={status} value={status}>
                        {t(`admin.status.${status}`)}
                      </option>
                    ))}
                  </select>
                ),
              },
              {
                key: 'actions',
                label: t('center.actions'),
                className: 'pg-list__actions',
                cell: (therapist) => (
                  <ActionsMenu
                    portal
                    compact
                    items={[
                      {
                        label: t('admin.actions.view'),
                        icon: faEye,
                        onClick: () => setViewTarget(therapist),
                      },
                      {
                        label: t('admin.actions.edit'),
                        icon: faPen,
                        onClick: () => setEditId(therapist.id),
                      },
                      {
                        label: t('admin.actions.delete'),
                        icon: faTrashCan,
                        variant: 'danger',
                        onClick: () => setDeleteTarget(therapist),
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
            totalLabel={t('admin.therapists.total', {
              total: number.format(data?.total ?? 0),
            })}
            onChange={(page) => update({ page })}
            onPageSizeChange={(value) => update({ pageSize: Number(value) })}
          />
        </QueryState>
      </div>

      {viewTarget && (
        <TherapistViewDialog therapist={viewTarget} onClose={() => setViewTarget(null)} />
      )}

      {linkedId && linkedTherapist && (
        <TherapistViewDialog
          therapist={linkedTherapist}
          onClose={() => setSearchParams({}, { replace: true })}
        />
      )}

      {editId && (
        <TherapistEditDialog
          id={editId}
          centers={options.centers}
          specialties={options.specialties}
          onClose={() => setEditId(null)}
          onSaved={() => {
            setEditId(null);
            setNotice({ error: false, text: t('admin.actions.updated') });
            state.reload();
          }}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          danger
          title={t('admin.actions.deleteTitle', { name: deleteTarget.name })}
          description={t('admin.actions.deleteTherapistBody')}
          onClose={() => setDeleteTarget(null)}
          onConfirm={async () => {
            await callAdmin('deleteAdminPhysiotherapist', { id: deleteTarget.id });
            setNotice({ error: false, text: t('admin.actions.deleted') });
            state.reload();
          }}
        />
      )}

      {showAdd && (
        <AddTherapistModal
          centers={options.centers}
          specialties={options.specialties}
          onClose={() => setShowAdd(false)}
          onAdded={() => {
            setShowAdd(false);
            setNotice({ error: false, text: t('admin.therapists.added') });
            state.reload();
          }}
        />
      )}
    </div>
  );
}

export default AdminPhysiotherapists;
