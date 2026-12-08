// Header center search for the patient and admin portals. The directory is
// loaded the first time a query is typed, then every keystroke filters it
// locally on the center's name, city, specialties and services.

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import SearchBar from '../SearchBar/SearchBar.jsx';
import { useLanguage } from '../../../context/LanguageContext.jsx';
import { labels, normalizeSpecialty } from '../../../services/patient/specialtyMatching.js';
import './CenterSearch.css';

// Everything one center can be found by, in comparison form.
function centerSearchText(center) {
  return normalizeSpecialty(
    [
      center.name,
      center.city,
      center.location,
      center.address,
      ...(center.specialties || []),
      ...(center.services || []).flatMap((service) => [service.name, service.specialty]),
      ...(center.therapists || []).flatMap((person) => labels(person.specialty)),
    ]
      .flatMap(labels)
      .join(' ')
  );
}

// Display name of a bilingual value.
function displayName(value, language) {
  return typeof value === 'string' ? value : value?.[language] || value?.en || value?.ar || '';
}

function CenterSearch({ loadCenters, href, placeholder, ariaLabel, emptyLabel, limit = 6 }) {
  const navigate = useNavigate();
  const { language } = useLanguage();
  const [query, setQuery] = useState('');
  const [centers, setCenters] = useState(null);
  // One fetch per mount: a failed load retries on the next keystroke.
  const requested = useRef(false);

  useEffect(() => {
    if (!query.trim() || requested.current) return undefined;
    requested.current = true;
    let live = true;
    Promise.resolve()
      .then(loadCenters)
      .then((list) => {
        if (live) setCenters(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        requested.current = false;
      });
    return () => {
      live = false;
    };
  }, [query, loadCenters]);

  const term = normalizeSpecialty(query);
  const matches = useMemo(() => {
    if (!term || !centers) return [];
    return centers.filter((center) => centerSearchText(center).includes(term)).slice(0, limit);
  }, [centers, term, limit]);

  return (
    <div className="pg-center-search">
      <SearchBar
        value={query}
        onChange={setQuery}
        placeholder={placeholder}
        ariaLabel={ariaLabel || placeholder}
        onSearch={() => {
          if (matches[0]) {
            navigate(href(matches[0]));
            setQuery('');
          }
        }}
      />

      {term && centers && (
        <div className="pg-center-search__results">
          {matches.length ? (
            matches.map((center) => (
              <Link key={center.id} to={href(center)} onClick={() => setQuery('')}>
                <strong>{displayName(center.name, language)}</strong>
                <span>{center.city || center.location || ''}</span>
              </Link>
            ))
          ) : (
            <p role="status">{emptyLabel}</p>
          )}
        </div>
      )}
    </div>
  );
}

export default CenterSearch;
