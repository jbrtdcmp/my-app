import { useEffect, useMemo, useState } from 'react';
import { IconAdmin, IconAlerts, IconBookings, IconChart, IconCheckCircle, IconDriver, IconFile, IconMap, IconProfile, IconSearch, IconShield, IconUsers } from '../components/Icons';
import { DataTable, ErrorState, StatCard as SharedStatCard, StatusBadge } from '../components/ui';
import { TricycleColorDot } from '../components/TricycleColor';
import { getAdminDrivers, getAdminSos, getAdminSummary, getEmergencyContacts, getTownRules, resolveSos, setDriverFranchiseTown, updateEmergencyContact, verifyDriver, type AdminDriver, type AdminSummary, type EmergencyContact, type SosEvent } from '../services/api';
import AccountManager from './admin/AccountManager';
import AlertComposer from './admin/AlertComposer';
import DriverIdDialog from './admin/DriverIdDialog';
import FareEditor from './admin/FareEditor';
import PasswordResets from './admin/PasswordResets';
import TownSettings from './admin/TownSettings';

const DRIVERS_PER_PAGE = 8;

export type AdminTab = 'overview' | 'drivers' | 'accounts' | 'fares' | 'alerts' | 'sos';

const TAB_LABELS: { id: AdminTab; label: string; Icon: React.FC<{ size?: number; className?: string }> }[] = [
  { id: 'overview', label: 'Overview', Icon: IconAdmin },
  { id: 'drivers', label: 'Drivers', Icon: IconDriver },
  { id: 'accounts', label: 'Accounts', Icon: IconUsers },
  { id: 'fares', label: 'Fares', Icon: IconMap },
  { id: 'alerts', label: 'Alerts', Icon: IconAlerts },
  { id: 'sos', label: 'SOS', Icon: IconShield },
];

function BarChart({ data }: { data: { name: string; rides: number; drivers: number }[] }) {
  const max = Math.max(...data.map(d => d.rides));
  return (
    <div className="space-y-3">
      {data.map(d => (
        <div key={d.name}>
          <div className="flex justify-between text-xs mb-1">
            <span className="font-medium text-ink">{d.name}</span>
            <span className="text-ink-soft">{d.rides} rides</span>
          </div>
          <div className="flex h-6 items-center">
            <div
              className="h-full rounded-full bg-orange transition-all duration-700"
              style={{ width: `${(d.rides / max) * 100}%`, minWidth: 24 }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function AdminDashboard({ initialTab = 'overview', onTabChange }: { initialTab?: AdminTab; onTabChange: (tab: AdminTab) => void }) {
  const [tab, setTab] = useState<AdminTab>(initialTab);

  useEffect(() => setTab(initialTab), [initialTab]);
  const [summary, setSummary] = useState<AdminSummary | null>(null);
  const [summaryError, setSummaryError] = useState('');
  const [drivers, setDrivers] = useState<Awaited<ReturnType<typeof getAdminDrivers>>>([]);
  const [driversError, setDriversError] = useState('');
  const [updatingDriver, setUpdatingDriver] = useState<number | null>(null);
  const [reviewDriver, setReviewDriver] = useState<AdminDriver | null>(null);
  const [driverQuery, setDriverQuery] = useState('');
  const [driverPage, setDriverPage] = useState(1);
  const [townColors, setTownColors] = useState<Record<string, string | null>>({});
  // Search matches name, phone, plate, body number, franchise town, TODA or status.
  const filteredDrivers = useMemo(() => {
    const query = driverQuery.trim().toLowerCase();
    if (!query) return drivers;
    return drivers.filter(driver => [driver.full_name, driver.phone, driver.plate_number, driver.body_number, driver.franchise_town, driver.toda_name, driver.verification_status]
      .some(value => String(value ?? '').toLowerCase().includes(query)));
  }, [drivers, driverQuery]);
  const driverPageCount = Math.max(1, Math.ceil(filteredDrivers.length / DRIVERS_PER_PAGE));
  const currentDriverPage = Math.min(driverPage, driverPageCount);
  const pageDrivers = filteredDrivers.slice((currentDriverPage - 1) * DRIVERS_PER_PAGE, currentDriverPage * DRIVERS_PER_PAGE);
  const [exporting, setExporting] = useState<'pdf' | 'excel' | null>(null);
  const [exportError, setExportError] = useState('');
  const exportReport = async (format: 'pdf' | 'excel') => {
    if (exporting) return;
    setExporting(format);
    setExportError('');
    try {
      const reports = await import('../services/reports');
      const report = await reports.loadAdminReport();
      await (format === 'pdf' ? reports.downloadReportPdf(report) : reports.downloadReportExcel(report));
    } catch (error) { setExportError(error instanceof Error ? error.message : 'Could not create the report. Try again.'); }
    finally { setExporting(null); }
  };
  useEffect(() => {
    if (tab !== 'overview') return;
    let mounted = true;
    getAdminSummary().then(data => { if (mounted) { setSummary(data); setSummaryError(''); } }).catch(error => { if (mounted) setSummaryError(error instanceof Error ? error.message : 'Could not load dashboard metrics.'); });
    return () => { mounted = false; };
  }, [tab]);
  const [sosEvents, setSosEvents] = useState<SosEvent[]>([]);
  const [sosError, setSosError] = useState('');
  const [resolvingSos, setResolvingSos] = useState<number | null>(null);
  const [contactTown, setContactTown] = useState('Carrascal');
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [contactPhones, setContactPhones] = useState<Record<number, string>>({});
  const [contactMessage, setContactMessage] = useState('');
  useEffect(() => {
    if (tab !== 'sos') return;
    let mounted = true;
    const load = async () => { try { const events = await getAdminSos(); if (mounted) { setSosEvents(events); setSosError(''); } } catch (error) { if (mounted) setSosError(error instanceof Error ? error.message : 'Could not load SOS alerts.'); } };
    void load();
    // Only while the dashboard is on screen; catch up as soon as it is shown again.
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void load(); }, 5000);
    const onVisible = () => { if (document.visibilityState === 'visible') void load(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { mounted = false; window.clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, [tab]);
  useEffect(() => {
    if (tab !== 'sos') return;
    let mounted = true;
    getEmergencyContacts(contactTown).then(rows => { if (mounted) { setContacts(rows); setContactPhones(Object.fromEntries(rows.map(row => [row.id, row.phone || '']))); } }).catch(error => { if (mounted) setContactMessage(error instanceof Error ? error.message : 'Could not load emergency contacts.'); });
    return () => { mounted = false; };
  }, [tab, contactTown]);
  const saveContact = async (contact: EmergencyContact) => {
    try { await updateEmergencyContact(contact.id, contactPhones[contact.id] || ''); setContactMessage(`${contact.label} saved.`); setContacts(rows => rows.map(row => row.id === contact.id ? { ...row, phone: contactPhones[contact.id] || null, is_placeholder: contactPhones[contact.id] ? 0 : 1 } : row)); }
    catch (error) { setContactMessage(error instanceof Error ? error.message : 'Could not save emergency contact.'); }
  };
  useEffect(() => {
    if (tab !== 'drivers') return;
    let mounted = true;
    getAdminDrivers().then(rows => { if (mounted) { setDrivers(rows); setDriversError(''); } }).catch(error => { if (mounted) setDriversError(error instanceof Error ? error.message : 'Could not load drivers.'); });
    getTownRules().then(rules => { if (mounted) setTownColors(Object.fromEntries(rules.towns.map(town => [town.municipality, town.tricycle_color]))); }).catch(() => undefined);
    return () => { mounted = false; };
  }, [tab]);
  const changeFranchiseTown = async (id: number, town: string) => {
    await setDriverFranchiseTown(id, town);
    const update = (row: AdminDriver) => row.id === id ? { ...row, franchise_town: town, tricycle_color: townColors[town] ?? null } : row;
    setDrivers(rows => rows.map(update));
    setReviewDriver(current => current ? update(current) : current);
  };
  const setDriverStatus = async (id: number, status: 'verified' | 'rejected') => {
    setUpdatingDriver(id);
    try { await verifyDriver(id, status); setDrivers(rows => rows.map(row => row.id === id ? { ...row, verification_status: status } : row)); }
    catch (error) { setDriversError(error instanceof Error ? error.message : 'Could not update driver status.'); }
    finally { setUpdatingDriver(null); }
  };
  const resolveAlert = async (id: number) => {
    setResolvingSos(id);
    try { await resolveSos(id); setSosEvents(items => items.map(item => item.id === id ? { ...item, status: 'resolved' } : item)); }
    catch (error) { setSosError(error instanceof Error ? error.message : 'Could not resolve SOS alert.'); }
    finally { setResolvingSos(null); }
  };
  const driverColumns = [
    { key: 'driver', label: 'Driver', render: (driver: typeof drivers[number]) => <><p className="text-sm font-medium">{driver.full_name}</p><p className="text-xs text-ink-soft">{driver.phone}</p></> },
    { key: 'plate', label: 'Plate', render: (driver: typeof drivers[number]) => driver.plate_number },
    { key: 'body', label: 'Body No.', render: (driver: typeof drivers[number]) => driver.body_number },
    { key: 'town', label: 'Franchise town', render: (driver: typeof drivers[number]) => driver.franchise_town
      ? <><p className="flex items-center gap-2 text-sm font-medium"><TricycleColorDot color={driver.tricycle_color}/>{driver.franchise_town}</p>{driver.toda_name && <p className="text-xs text-ink-soft">{driver.toda_name}</p>}</>
      : <span className="text-xs font-semibold text-danger">Not set</span> },
    { key: 'location', label: 'Last location', render: (driver: typeof drivers[number]) => driver.last_seen_at ? new Date(driver.last_seen_at).toLocaleString() : 'Never shared location' },
    { key: 'id', label: 'License', render: (driver: typeof drivers[number]) => driver.has_id_photo ? <span className="text-xs font-semibold text-success">Uploaded</span> : <span className="text-xs font-semibold text-danger">Missing</span> },
    { key: 'status', label: 'Status', render: (driver: typeof drivers[number]) => <StatusBadge status={driver.verification_status}/> },
    // Approving happens in the ID dialog, so the admin always sees the license first.
    { key: 'actions', label: 'Actions', render: (driver: typeof drivers[number]) => <button type="button" onClick={() => setReviewDriver(driver)} className="text-link text-xs">{driver.verification_status === 'pending' ? 'Review ID' : 'View ID'}</button> },
  ];

  return (
    <div className="flex-1 overflow-y-auto bg-warm">
      {/* Header */}
      <div className="admin-dashboard-header">
        <div className="admin-dashboard-header__content">
          <div className="admin-dashboard-header__copy">
            <h2>Today across five towns</h2>
            <p>Carrascal · Cantilan · Madrid · Carmen · Lanuza</p>
          </div>
          <div className="admin-dashboard-header__actions">
            <button type="button" disabled={exporting !== null} aria-busy={exporting === 'pdf'} onClick={() => void exportReport('pdf')} aria-label="Download report as PDF" className="admin-header-button">
              <IconFile size={16}/>{exporting === 'pdf' ? 'Preparing…' : 'PDF'}
            </button>
            <button type="button" disabled={exporting !== null} aria-busy={exporting === 'excel'} onClick={() => void exportReport('excel')} aria-label="Download report as Excel" className="admin-header-button">
              <IconChart size={16}/>{exporting === 'excel' ? 'Preparing…' : 'Excel'}
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="admin-tabs" role="toolbar" aria-label="Dashboard sections">
        {TAB_LABELS.map(t => (
          <button
            key={t.id}
            type="button"
            data-admin-tab={t.id}
            aria-pressed={tab === t.id}
            onClick={() => { setTab(t.id); onTabChange(t.id); }}
            className="admin-tab"
          >
            <t.Icon size={16}/>
            {t.label}
          </button>
        ))}
      </div>

      <div className="admin-page-content">
        {exportError && <ErrorState message={exportError}/>}

        {tab === 'overview' && (
          <>
            {summaryError && <ErrorState message={summaryError}/>}
            <PasswordResets/>
            {/* Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <SharedStatCard icon={<IconDriver size={20}/>} label="Total drivers" value={summary?.total_drivers ?? '—'}/>
              <SharedStatCard icon={<IconProfile size={20}/>} label="Total passengers" value={summary?.total_passengers ?? '—'}/>
              <SharedStatCard icon={<IconBookings size={20}/>} label="Active bookings" value={summary?.active_rides ?? '—'}/>
              <SharedStatCard icon={<IconCheckCircle size={20}/>} label="Completed today" value={summary?.completed_today ?? '—'} color="text-success"/>
            </div>

            {/* Municipality comparison */}
            <div className="app-card">
              <h3 className="section-title">Rides this week by town</h3>
              <BarChart data={summary?.by_municipality ?? []}/>
            </div>

            {/* Booking status donut-like */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="app-card">
                <h3 className="section-title">Booking Status Today</h3>
                <div className="space-y-3">
                  {[
                    { label: 'Completed', value: summary?.status_today.completed ?? 0, color: 'bg-success' },
                    { label: 'Cancelled', value: summary?.status_today.cancelled ?? 0, color: 'bg-danger' },
                    { label: 'In Progress', value: summary?.status_today.in_progress ?? 0, color: 'bg-warning' },
                  ].map(s => (
                    <div key={s.label}>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-ink-soft">{s.label}</span>
                        <span className="font-semibold text-ink">{s.value}</span>
                      </div>
                      <div className="h-2.5 bg-warm rounded-full overflow-hidden">
                        <div className={`h-full rounded-full ${s.color} transition-all duration-700`} style={{ width: `${Math.min(100, s.value / Math.max(1, summary?.active_rides ?? 1) * 100)}%` }}/>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="app-card">
                <h3 className="section-title">Drivers on rides, by municipality (7 days)</h3>
                <div className="space-y-3">
                  {(summary?.by_municipality ?? []).map(m => (
                    <div key={m.name} className="flex items-center gap-3">
                      <span className="text-sm text-ink w-20 flex-shrink-0">{m.name}</span>
                      <div className="flex-1 h-2.5 bg-warm rounded-full overflow-hidden">
                        <div className="h-full rounded-full bg-orange" style={{ width: `${Math.min(100, m.drivers / Math.max(1, summary?.total_drivers ?? 1) * 100)}%` }}/>
                      </div>
                      <span className="text-xs font-semibold text-orange-dark w-8 text-right">{m.drivers}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}

        {tab === 'drivers' && (
          <div className="app-card p-0 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-4">
              <h3 className="section-title m-0">Driver management</h3>
              <label className="relative min-w-0 flex-1 basis-48">
                <span className="sr-only">Search drivers</span>
                <IconSearch size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft"/>
                <input type="search" value={driverQuery} onChange={event => { setDriverQuery(event.target.value); setDriverPage(1); }} placeholder="Search name, phone, plate or TODA" className="app-input pl-8"/>
              </label>
            </div>
            {driversError && <ErrorState className="mx-4 my-3" message={driversError}/>}
            <DataTable columns={driverColumns} rows={pageDrivers} getRowKey={driver => driver.id}/>
            {filteredDrivers.length === 0 && <p className="p-4 text-center text-sm text-ink-soft">{drivers.length === 0 ? 'No driver accounts found.' : `No drivers match “${driverQuery.trim()}”.`}</p>}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 text-sm text-ink-soft">
              <span aria-live="polite">
                {filteredDrivers.length === 0 ? `${drivers.length} registered drivers` : `Showing ${(currentDriverPage - 1) * DRIVERS_PER_PAGE + 1}–${Math.min(currentDriverPage * DRIVERS_PER_PAGE, filteredDrivers.length)} of ${filteredDrivers.length}${driverQuery.trim() ? ` matching (${drivers.length} total)` : ' drivers'}`}
              </span>
              {driverPageCount > 1 && <nav className="flex gap-2" aria-label="Driver pages">
                <button type="button" disabled={currentDriverPage === 1} onClick={() => setDriverPage(currentDriverPage - 1)} className="btn-quiet btn-small">Prev</button>
                {Array.from({ length: driverPageCount }, (_, index) => index + 1).map(page => (
                  <button key={page} type="button" onClick={() => setDriverPage(page)} aria-current={page === currentDriverPage ? 'page' : undefined} className={page === currentDriverPage ? 'btn-secondary btn-small' : 'btn-quiet btn-small'}>{page}</button>
                ))}
                <button type="button" disabled={currentDriverPage === driverPageCount} onClick={() => setDriverPage(currentDriverPage + 1)} className="btn-quiet btn-small">Next</button>
              </nav>}
            </div>
          </div>
        )}
        {reviewDriver && (
          <DriverIdDialog
            driver={reviewDriver}
            busy={updatingDriver === reviewDriver.id}
            onClose={() => setReviewDriver(null)}
            onDecision={status => { void setDriverStatus(reviewDriver.id, status).then(() => setReviewDriver(null)); }}
            onTownChange={town => changeFranchiseTown(reviewDriver.id, town)}
            townColors={townColors}
          />
        )}

        {tab === 'accounts' && <AccountManager/>}

        {tab === 'fares' && (
          <>
            <div className="app-card">
              <h3 className="section-title mb-1">Fares</h3>
              <FareEditor/>
            </div>
            <div className="app-card">
              <h3 className="section-title mb-1">Towns and tricycle colors</h3>
              <TownSettings/>
            </div>
          </>
        )}

        {tab === 'alerts' && (
          <div className="app-card">
            <h3 className="section-title">Community alerts</h3>
            <AlertComposer/>
          </div>
        )}

        {tab === 'sos' && (
          <section className="space-y-3" aria-label="SOS alerts">
            <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="section-title m-0">Emergency alerts</h2><span className="text-xs text-ink-soft">Refreshes every 5 seconds</span></div>
            {sosError && <ErrorState message={sosError}/>}
            {sosEvents.length === 0 && !sosError && <p className="app-card text-sm text-ink-soft">No SOS alerts have been sent.</p>}
            {sosEvents.map(event => <article key={event.id} className={`app-card ${event.status === 'active' ? 'border-danger' : ''}`}>
              <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-semibold text-ink">{event.full_name || 'PASAKJA user'} <span className="font-normal capitalize text-ink-soft">· {event.role}</span></p><p className="mt-1 text-xs text-ink-soft">{event.municipality || event.user_municipality || 'Town not set'}{event.phone ? ` · ${event.phone}` : ''} · {new Date(event.created_at).toLocaleString()}{event.latitude === null || event.longitude === null ? ' · No location shared' : ''}</p></div><StatusBadge status={event.status === 'active' ? 'sos-active' : event.status} label={event.status}/></div>
              {(event.latitude !== null && event.longitude !== null) && <a className="mt-2 inline-block text-sm text-orange-dark underline" href={`https://www.openstreetmap.org/?mlat=${event.latitude}&mlon=${event.longitude}#map=16/${event.latitude}/${event.longitude}`} target="_blank" rel="noreferrer">Open reported location</a>}
              {(event.driver_name || event.plate_number) && <p className="mt-2 text-sm text-ink-soft">Driver: {event.driver_name || '—'}{event.plate_number ? ` · ${event.plate_number}` : ''}</p>}
              {event.status === 'active' && <button type="button" disabled={resolvingSos === event.id} onClick={() => void resolveAlert(event.id)} className="btn-secondary mt-3 px-4 py-2">{resolvingSos === event.id ? 'Updating…' : 'Mark resolved'}</button>}
            </article>)}
            <section className="app-card mt-6" aria-label="Emergency contact settings">
              <h3 className="section-title mb-1">Emergency contacts</h3>
              <p className="mb-4 text-xs text-ink-soft">Only save verified local contact numbers. Blank numbers stay unconfigured.</p>
              <label className="form-field mb-4">
                <span className="field-label">Municipality</span>
                <select value={contactTown} onChange={event => { setContactTown(event.target.value); setContactMessage(''); }} className="app-select">
                  {['Carrascal', 'Cantilan', 'Madrid', 'Carmen', 'Lanuza'].map(town => <option key={town}>{town}</option>)}
                </select>
              </label>
              {contacts.map(contact => <div key={contact.id} className="mb-2 flex flex-wrap items-end gap-2 rounded-xl bg-warm p-3">
                <label className="form-field min-w-0 flex-1 basis-48"><span className="field-label">{contact.label}</span><input type="tel" value={contactPhones[contact.id] ?? ''} onChange={event => setContactPhones(value => ({ ...value, [contact.id]: event.target.value }))} placeholder="Unconfigured" className="app-input" /></label>
                <button type="button" onClick={() => void saveContact(contact)} className="btn-secondary">Save</button>
              </div>)}
              {contactMessage && <p role="status" className="mt-2 text-xs text-ink-soft">{contactMessage}</p>}
            </section>
          </section>
        )}
      </div>
    </div>
  );
}
