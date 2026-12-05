// Admin specialty catalogue: list, add and edit the specialties centres and
// therapists pick from.

import { useState } from 'react';
import { faPen, faPlus, faTags, faTrashCan } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useLanguage } from '../../context/LanguageContext.jsx';
import ActionsMenu from '../../components/shared/ActionsMenu/ActionsMenu.jsx';
import Button from '../../components/shared/Button/Button.jsx';
import ResponsiveList from '../../components/shared/ResponsiveList/ResponsiveList.jsx';
import SearchBar from '../../components/shared/SearchBar/SearchBar.jsx';
import StatusBadge from '../../components/shared/StatusBadge/StatusBadge.jsx';
import { ConfirmDialog, Feedback } from '../../components/center/CenterUI.jsx';
import { callAdmin } from '../../services/crud/adminService.js';
import { SpecialtyEditDialog } from './AdminRecordDialogs.jsx';
import useAdminQuery, { useDebouncedValue } from './useAdminQuery.js';
import { QueryState, AdminPagination } from './AdminUI.jsx';
import './ListPages.css';

// One specialty's name in the current language, falling back to the other.
function specialtyName(row, language) {
  return language === 'ar'
    ? row.nameArabic || row.nameEnglish
    : row.nameEnglish || row.nameArabic;
}

// One specialty's description in the current language, falling back to the other.
function description(row, language) {
  return language === 'ar'
    ? row.descriptionArabic || row.descriptionEnglish
    : row.descriptionEnglish || row.descriptionArabic;
}

// Specialty catalogue with search, status and row actions.
function AdminSpecialties() {
  const { t, language } = useLanguage();
  // null when the dialog is closed; { specialty } is the row being edited
  // (or null for a new specialty).
  const [dialog, setDialog] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [notice, setNotice] = useState(null);
  const [filters, setFilters] = useState({
    search: '',
    page: 1,
    pageSize: 10,
  });

  // Changing a filter returns to the first page; page clicks keep the filters.
  const update = (values) =>
    setFilters((previous) => ({
      ...previous,
      ...values,
      ...('page' in values ? {} : { page: 1 }),
    }));

  const debounced = useDebouncedValue(filters.search, 300);
  const state = useAdminQuery('getAdminSpecialties', { search: debounced });

  // The endpoint returns the whole catalogue, so the shared pager slices it.
  const items = state.data?.items ?? [];
  const total = state.data?.total ?? items.length;
  const pages = Math.max(1, Math.ceil(total / filters.pageSize));
  const page = Math.min(filters.page, pages);
  const rows = items.slice((page - 1) * filters.pageSize, page * filters.pageSize);
  const number = new Intl.NumberFormat(language);

  return (
    <div className="admin-list-page">
      <header className="admin-list-page__header admin-list-page__header--actions">
        <div>
          <h1>{t("admin.specialties.title")}</h1>
          <p>{t("admin.specialties.subtitle")}</p>
        </div>
        <Button icon={faPlus} onClick={() => setDialog({ specialty: null })}>
          {t("admin.specialties.add")}
        </Button>
      </header>

      {notice && (
        <Feedback error={notice.error} onDismiss={() => setNotice(null)}>
          {notice.text}
        </Feedback>
      )}

      <div className="admin-table-wrapper">
        <div className="admin-list-page__filters">
          <SearchBar
            value={filters.search}
            onChange={(value) => update({ search: value })}
            placeholder={t("admin.specialties.search")}
            ariaLabel={t("admin.specialties.search")}
          />
        </div>

        <QueryState state={state} empty={!items.length}>
          <ResponsiveList
            rows={rows}
            columns={[
              {
                key: "name",
                label: t("admin.specialties.name"),
                className: "pg-list__identity",
                cell: (specialty) => (
                  <div className="admin-table__person">
                    <span className="admin-center-thumb">
                      <FontAwesomeIcon icon={faTags} aria-hidden="true" />
                    </span>
                    <div className="admin-table__primary">
                      <strong>{specialtyName(specialty, language)}</strong>
                    </div>
                  </div>
                ),
              },
              {
                key: "description",
                label: t("admin.specialties.description"),
                cell: (specialty) => description(specialty, language),
              },
              {
                key: "services",
                label: t("admin.specialties.services"),
                cell: (specialty) => specialty.services,
              },
              {
                key: "therapists",
                label: t("admin.specialties.therapists"),
                cell: (specialty) => specialty.therapists,
              },
              {
                key: "status",
                label: t("center.status"),
                className: "pg-list__status",
                cell: (specialty) => {
                  const status = specialty.isActive ? "active" : "inactive";
                  return (
                    <StatusBadge status={status}>
                      {t(`admin.status.${status}`)}
                    </StatusBadge>
                  );
                },
              },
              {
                key: "actions",
                label: t("center.actions"),
                className: "pg-list__actions",
                cell: (specialty) => (
                  <div className="admin-table__actions">
                    {/* Same row menu as the other admin lists. */}
                    <ActionsMenu
                      portal
                      compact
                      items={[
                        {
                          label: t("admin.actions.edit"),
                          icon: faPen,
                          onClick: () => setDialog({ specialty }),
                        },
                        {
                          label: t("admin.actions.delete"),
                          icon: faTrashCan,
                          variant: "danger",
                          onClick: () => setDeleteTarget(specialty),
                        },
                      ]}
                    />
                  </div>
                ),
              },
            ]}
          />
          <AdminPagination
            page={page}
            pageSize={filters.pageSize}
            total={total}
            totalLabel={t('admin.specialties.total', {
              total: number.format(total),
            })}
            onChange={(value) => update({ page: value })}
            onPageSizeChange={(value) => update({ pageSize: Number(value) })}
          />
        </QueryState>
      </div>

      {deleteTarget && (
        <ConfirmDialog
          danger
          title={t("admin.specialties.deleteTitle", {
            name: specialtyName(deleteTarget, language),
          })}
          description={t("admin.specialties.deleteBody")}
          onClose={() => setDeleteTarget(null)}
          onConfirm={async () => {
            // A refusal (the specialty is still in use) throws, so the dialog
            // shows the reason and stays open.
            await callAdmin("deleteAdminSpecialty", { id: deleteTarget.id });
            setNotice({ error: false, text: t("admin.specialties.deleted") });
            state.reload();
          }}
        />
      )}

      {dialog && (
        <SpecialtyEditDialog
          specialty={dialog.specialty}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            setNotice({ error: false, text: t("admin.specialties.saved") });
            state.reload();
          }}
        />
      )}
    </div>
  );
}

export default AdminSpecialties;
