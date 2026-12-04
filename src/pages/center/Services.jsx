import { useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPlus, faPen, faClock, faTrashCan } from '@fortawesome/free-solid-svg-icons';
import Button from '../../components/shared/Button/Button.jsx';
import ActionsMenu from '../../components/shared/ActionsMenu/ActionsMenu.jsx';
import SearchBar from '../../components/shared/SearchBar/SearchBar.jsx';
import FilterSelect from '../../components/shared/FilterSelect/FilterSelect.jsx';
import {
  PageHeader,
  Pager,
  RecordImage,
  EmptyState,
  ConfirmDialog,
} from '../../components/center/CenterUI.jsx';
import RecordForm from '../../components/center/RecordForm.jsx';
import usePagination from '../../components/center/usePagination.js';
import useCenter from '../../components/center/useCenter.js';
import { includesQuery, money } from '../../utils/centerFormat.js';
import { deleteCenterService } from '../../services/crud/serviceService.js';
import '../../components/center/remaining/RemainingUI.css';
import './Services.css';
function Services() {
  const { data, actor, tr, name, language, notify } = useCenter();
  const [query, setQuery] = useState('');
  const [duration, setDuration] = useState('all');
  const [form, setForm] = useState(null);
  const [removing, setRemoving] = useState(null);
  const matches = data.services.filter(
    (item) =>
      includesQuery(query, name(item.name), name(item.description)) &&
      (duration === 'all' || String(item.duration) === duration),
  );
  const {
    page: currentPage,
    setPage,
    pageSize,
    setPageSize,
    start,
  } = usePagination(matches.length);
  function filter(setter, value) {
    setter(value);
    setPage(1);
  }
  return (
    <div className="center-remaining center-services">
      {/* Heading and primary page action. */}
      <PageHeader title={tr('services')} description={tr('servicesDescription')}>
        <Button icon={faPlus} onClick={() => setForm({})}>
          {tr('add.service')}
        </Button>
      </PageHeader>
      <div className="center-filter-bar center-services__filters">
        <SearchBar
          value={query}
          onChange={(value) => filter(setQuery, value)}
          placeholder={tr('searchServices')}
          ariaLabel={tr('searchServices')}
        />
        <FilterSelect
          value={duration}
          onChange={(value) => filter(setDuration, value)}
          ariaLabel={tr('duration')}
          options={[
            {
              value: 'all',
              label: tr('allServices'),
            },
            ...[...new Set(data.services.map((item) => item.duration))]
              .sort((a, b) => a - b)
              .map((value) => ({
                value: String(value),
                label: tr('minutes', {
                  count: value,
                }),
              })),
          ]}
        />
      </div>
      {/* Service cards: image, details, then duration and Edit. */}
      <div className="center-services__grid">
        {matches.slice(start, start + pageSize).map((service) => (
          <article className="center-panel center-services__card" key={service.id}>
            <div className="center-services__image">
              <RecordImage src={service.imageUrl} alt={name(service.name)} />
            </div>
            <div className="center-services__details">
              <h2>{name(service.name)}</h2>
              <p>{name(service.description)}</p>
              <strong>{money(service.price, language, 'ILS')}</strong>
            </div>
            <div className="center-services__actions">
              <span className="center-services__duration">
                <FontAwesomeIcon icon={faClock} />
                {tr('minutes', {
                  count: service.duration,
                })}
              </span>
              <div className="center-services__card-actions">
                {/* "⋯" menu with the card's actions, as on the other lists. */}
                <ActionsMenu
                  ariaLabel={`${tr('actions')}: ${name(service.name)}`}
                  items={[
                    {
                      label: tr('edit.service'),
                      icon: faPen,
                      onClick: () => setForm(service),
                    },
                    {
                      label: tr('delete.service'),
                      icon: faTrashCan,
                      variant: 'danger',
                      onClick: () => setRemoving(service),
                    },
                  ]}
                />
              </div>
            </div>
          </article>
        ))}
      </div>
      {!matches.length && <EmptyState>{tr('noResults')}</EmptyState>}
      <Pager
        page={currentPage}
        total={matches.length}
        onChange={setPage}
        pageSize={pageSize}
        onPageSizeChange={setPageSize}
      />
      {removing && (
        <ConfirmDialog
          danger
          title={tr('deleteServiceTitle', { name: name(removing.name) })}
          description={tr('deleteServiceBody')}
          onClose={() => setRemoving(null)}
          onConfirm={async () => {
            // Open appointments refuse the delete, so the dialog stays open
            // with the reason and the service is kept.
            await deleteCenterService(actor, removing.id);
            notify(tr('deleted'));
          }}
        />
      )}
      {form && (
        <RecordForm
          kind="service"
          record={form.id ? form : undefined}
          onClose={() => setForm(null)}
        />
      )}
    </div>
  );
}
export default Services;
