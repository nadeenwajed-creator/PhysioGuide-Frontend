import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowUp,
  faArrowDown,
  faHospital,
  faUsers,
  faUserDoctor,
} from '@fortawesome/free-solid-svg-icons';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import FilterSelect from '../../components/shared/FilterSelect/FilterSelect.jsx';
import { Panel } from '../../components/center/CenterUI.jsx';
import { localized, formatDate } from '../../utils/centerFormat.js';
import useAdminQuery from './useAdminQuery.js';
import { QueryState } from './AdminUI.jsx';
import { activityPath } from './activityLinks.js';
import './Dashboard.css';

// One KPI card with its icon, value, change and chart. The change badge is a
// month-over-month comparison, so a flat 0% stays neutral and shows no arrow.
function MetricCard({ icon, label, value, change, changeHint, chart }) {
  const hasChange = change !== null && change !== undefined && Number.isFinite(Number(change));
  const direction = !hasChange || Number(change) === 0 ? 'flat' : Number(change) > 0 ? 'up' : 'down';
  const modifier =
    direction === 'down'
      ? ' admin-metric-card__badge--down'
      : direction === 'flat'
        ? ' admin-metric-card__badge--flat'
        : '';

  return (
    <div className="admin-metric-card">
      <div className="admin-metric-card__header">
        <div className="admin-metric-card__info">
          <span className="admin-metric-card__label">{label}</span>
          <div className="admin-metric-card__value-row">
            <strong className="admin-metric-card__value">{value}</strong>
            {hasChange && (
              <span
                // className={`admin-metric-card__badge${modifier}`}
                title={changeHint}
              >
                {/*{direction !== 'flat' && (
                  <FontAwesomeIcon icon={direction === 'down' ? faArrowDown : faArrowUp} />
                )}
                 {`${Number(change) > 0 ? '+' : ''}${change}%`} */}
              </span>
            )}
          </div>
        </div>
        <span className="admin-metric-card__icon">
          <FontAwesomeIcon icon={icon} />
        </span>
      </div>
      {/* {chart && <div className="admin-metric-card__chart">{chart}</div>} */}
    </div>
  );
}

// Every sparkline plots the metric's real monthly series. The peak month fills
// the box so the shape stays readable whatever the absolute numbers are; each
// month keeps a thin baseline bar, so an empty month still draws its line.
function MiniBarChart({ values = [] }) {
  const peak = Math.max(1, ...values);
  const step = 100 / Math.max(1, values.length);
  return (
    <svg className="admin-mini-chart" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">
      {values.map((value, index) => {
        const height = Math.max(2, (Math.max(0, value) / peak) * 26);
        return (
          <rect
            key={index}
            x={index * step + step * 0.15}
            y={28 - height}
            width={step * 0.7}
            height={height}
            rx="1"
          />
        );
      })}
    </svg>
  );
}

// Admin overview: KPIs, charts and the recent activity feed.
function AdminDashboard() {
  const { t, language } = useLanguage();
  const { session } = useAuth();
  // Relative activity times and the year list need a clock; snapshot it once
  // instead of reading Date.now() during render.
  const [now] = useState(() => Date.now());
  const [year, setYear] = useState(() => String(new Date(now).getFullYear()));
  const currentYear = new Date(now).getFullYear();
  const yearOptions = [currentYear, currentYear - 1].map((value) => ({
    value: String(value),
    label: String(value),
  }));
  const state = useAdminQuery('getAdminDashboard', { year });

  const number = new Intl.NumberFormat(language);
  const decimal = new Intl.NumberFormat(language, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const monthFormatter = new Intl.DateTimeFormat(language, { month: 'short' });

  const data = state.data;
  const monthly = data?.monthly ?? [];

  // The bar plot scales to however many months the payload returns. Months
  // without bookings keep their real zero, so no artificial bar is drawn.
  const plotWidth = 340;
  const step = plotWidth / Math.max(1, monthly.length);
  const peak = Math.max(0, ...monthly);

  // Activity timestamps read as relative times while they are recent: under a
  // minute is "Just now", then whole minutes, then whole hours; older entries
  // fall back to a plain date.
  const activityTime = (value) => {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    // A timestamp slightly in the future still reads as "Just now".
    const minutes = Math.floor(Math.max(0, now - date.getTime()) / 60000);
    if (minutes < 1) return t('admin.dashboard.justNow');
    if (minutes < 60) {
      return minutes === 1
        ? t('admin.dashboard.minutesAgoOne', { count: minutes })
        : t('admin.dashboard.minutesAgo', { count: minutes });
    }
    const hours = Math.floor(minutes / 60);
    if (hours < 48) {
      return hours === 1
        ? t('admin.dashboard.hoursAgoOne', { count: hours })
        : t('admin.dashboard.hoursAgo', { count: hours });
    }
    return formatDate(String(value), language);
  };

  const approvalResponse = data?.health?.approvalResponse;
  const satisfaction = data?.health?.satisfaction;

  // The API sends null when no appointment has been resolved yet (completed,
  // cancelled or rejected), which is not the same as a real 0% completion.
  const healthPercent = data?.health?.percent;
  const hasCompletionRate = typeof healthPercent === 'number' && Number.isFinite(healthPercent);
  const completionRate = hasCompletionRate ? Math.min(100, Math.max(0, healthPercent)) : 0;
  const changeHint = t('admin.dashboard.changeNote');

  return (
    <div className="admin-dashboard">
      <header className="admin-dashboard__header">
        <div>
          <h1>
            {t("admin.dashboard.welcome", { name: session?.name || "Admin" })}
          </h1>
          <p>{t("admin.dashboard.subtitle")}</p>
        </div>
      </header>

      <QueryState state={state}>
         <div className="admin-dashboard__metrics">
          <MetricCard
            icon={faHospital}
            label={t("admin.dashboard.activeCenters")}
            value={number.format(data?.metrics?.centers?.value ?? 0)}
            change={data?.metrics?.centers?.change}
            changeHint={changeHint}
            chart={<MiniBarChart values={data?.metrics?.centers?.series} />}
          />
          <MetricCard
            icon={faUsers}
            label={t("admin.dashboard.registeredPatients")}
            value={number.format(data?.metrics?.patients?.value ?? 0)}
            change={data?.metrics?.patients?.change}
            changeHint={changeHint}
            chart={<MiniBarChart values={data?.metrics?.patients?.series} />}
          />
          <MetricCard
            icon={faUserDoctor}
            label={t("admin.dashboard.physiotherapists")}
            value={number.format(data?.metrics?.therapists?.value ?? 0)}
            change={data?.metrics?.therapists?.change}
            changeHint={changeHint}
            chart={<MiniBarChart values={data?.metrics?.therapists?.series} />}
          />
        </div>
        <p className="admin-dashboard__note">{changeHint}</p> 

        <div className="admin-dashboard__grid">
          <Panel
            title={t("admin.dashboard.monthlyBookings")}
            className="admin-panel"
          >
            <div className="admin-panel__header-actions">
              <FilterSelect
                value={year}
                onChange={setYear}
                ariaLabel={t("admin.dashboard.monthlyBookings")}
                options={yearOptions}
              />
            </div>
            <div className="admin-chart">
              <svg viewBox="0 0 400 200" aria-label={t("admin.dashboard.monthlyBookings")}>
                <g stroke="var(--color-border)" strokeWidth="1">
                  {[40, 80, 120, 160].map((y) => (
                    <line key={y} x1="40" y1={y} x2="380" y2={y} />
                  ))}
                </g>
                <g fill="var(--color-primary)" opacity="0.8">
                  {monthly.map((value, idx) => {
                    // Zero bookings draw no bar; the axis and labels stay.
                    const height = peak > 0 ? (Math.max(0, value) / peak) * 140 : 0;
                    if (height <= 0) return null;
                    const width = step * 0.6;
                    const x = 40 + step * idx + step * 0.2;
                    return (
                      <rect
                        key={idx}
                        x={x}
                        y={160 - height}
                        width={width}
                        height={height}
                        rx="3"
                      />
                    );
                  })}
                </g>
                <g fill="var(--color-text-secondary)" fontSize="10">
                  {monthly.map((_, idx) => (
                    <text
                      key={idx}
                      x={40 + step * idx + step / 2}
                      y="190"
                      textAnchor="middle"
                    >
                      {monthFormatter.format(new Date(Number(year), idx, 1))}
                    </text>
                  ))}
                </g>
              </svg>
            </div>
          </Panel>

          <Panel
            title={t("admin.dashboard.platformHealth")}
            className="admin-panel"
          >
            <div className="admin-health">
              <div className="admin-health__circle">
                <svg viewBox="0 0 42 42" role="img" aria-label={t("admin.dashboard.completionRate")}>
                  <circle
                    cx="21"
                    cy="21"
                    r="15.91549430918954"
                    fill="transparent"
                    stroke="var(--color-border)"
                    strokeWidth="3"
                  />
                  {hasCompletionRate && completionRate > 0 && (
                    <circle
                      cx="21"
                      cy="21"
                      r="15.91549430918954"
                      fill="transparent"
                      stroke="var(--color-primary)"
                      strokeWidth="3"
                      strokeDasharray={`${completionRate} ${100 - completionRate}`}
                      strokeDashoffset="25"
                      strokeLinecap="round"
                    />
                  )}
                </svg>
                <div className="admin-health__circle-text">
                  <strong>
                    {hasCompletionRate
                      ? `${completionRate}%`
                      : t("admin.dashboard.notAvailable")}
                  </strong>
                  <span>{t("admin.dashboard.completionRate")}</span>
                </div>
              </div>
              <div className="admin-health__metrics">
                <div>
                  <span>{t("admin.dashboard.averageReviewTime")}</span>
                  <strong>
                    {approvalResponse == null
                      ? "—"
                      : t("admin.dashboard.hours", {
                          count:
                            typeof approvalResponse === "number"
                              ? decimal.format(approvalResponse)
                              : approvalResponse,
                        })}
                  </strong>
                </div>
                <div>
                  <span>{t("admin.dashboard.satisfaction")}</span>
                  <strong>
                    {satisfaction == null
                      ? "—"
                      : `${decimal.format(satisfaction)} / 5.0`}
                  </strong>
                </div>
              </div>
            </div>
          </Panel>
        </div>
        <Panel
          title={t("admin.dashboard.recentActivity")}
          action={
            <Link to="/admin/activity" className="admin-panel__link-button">
              {t("center.viewAll")}
            </Link>
          }
          className="admin-panel"
        >
          <ul className="admin-activity">
            {(data?.activity ?? []).map((a) => {
              const target = activityPath(a.kind, a.relatedId);
              const body = (
                <>
                  <span className="admin-activity__text">
                    {localized(a.text, language)}
                  </span>
                  {a.subject ? (
                    <span className="admin-activity__subject">{a.subject}</span>
                  ) : null}
                  <span className="admin-activity__time">
                    {a.detail ? `${a.detail} · ` : ''}
                    {activityTime(a.at)}
                  </span>
                </>
              );
              return (
                <li key={a.id} className="admin-activity__item">
                  {target ? (
                    <Link to={target} className="admin-activity__item-link">
                      {body}
                    </Link>
                  ) : (
                    <div>{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
          {(data?.activity ?? []).length === 0 && (
            <p className="admin-panel__empty">
              {t("admin.dashboard.noActivity")}
            </p>
          )}
        </Panel>
      </QueryState>
    </div>
  );
}

export default AdminDashboard;
