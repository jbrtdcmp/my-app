import { useEffect, useState } from 'react';
import { IconX } from '../../components/Icons';
import { TricycleColorDot, tricycleColorName } from '../../components/TricycleColor';
import { AppSelect, ErrorState, Skeleton, StatusBadge } from '../../components/ui';
import { getDriverIdPhoto, type AdminDriver } from '../../services/api';
import { formatWhen } from '../../services/time';
import { validIdLabel } from '../../services/validIds';

const TOWNS = ['Carrascal', 'Cantilan', 'Madrid', 'Carmen', 'Lanuza'];

// Shows a driver's valid ID photo beside the details they signed up with, so the admin
// can compare them before approving, and check the tricycle's franchise town.
export default function DriverIdDialog({ driver, busy, onClose, onDecision, onTownChange, townColors }: {
  driver: AdminDriver;
  busy: boolean;
  onClose: () => void;
  onDecision: (status: 'verified' | 'rejected') => void;
  onTownChange: (town: string) => Promise<void>;
  townColors: Record<string, string | null>;
}) {
  const [photo, setPhoto] = useState<{ photo: string; uploaded_at: string | null } | null>(null);
  const [error, setError] = useState('');
  const [town, setTown] = useState(driver.franchise_town ?? '');
  const [townBusy, setTownBusy] = useState(false);
  const [townMessage, setTownMessage] = useState('');

  useEffect(() => {
    let active = true;
    if (!driver.has_id_photo) return;
    getDriverIdPhoto(driver.id)
      .then(result => { if (active) setPhoto(result); })
      .catch(loadError => { if (active) setError(loadError instanceof Error ? loadError.message : 'Could not load the ID photo.'); });
    return () => { active = false; };
  }, [driver.id, driver.has_id_photo]);

  useEffect(() => setTown(driver.franchise_town ?? ''), [driver.franchise_town]);

  const saveTown = async () => {
    if (!town || town === driver.franchise_town || townBusy) return;
    setTownBusy(true);
    setTownMessage('');
    try {
      await onTownChange(town);
      setTownMessage(`Franchise town set to ${town}. The driver was notified.`);
    } catch (saveError) {
      setTownMessage(saveError instanceof Error ? saveError.message : 'Could not save the franchise town.');
    } finally {
      setTownBusy(false);
    }
  };

  const details: [string, string | null][] = [
    ['Phone', driver.phone],
    ['License no.', driver.license_number],
    ['Plate', driver.plate_number],
    ['Body no.', driver.body_number],
    ['Valid ID', validIdLabel(driver.id_type) ?? (driver.has_id_photo ? 'Type not given' : null)],
    ['Vehicle', driver.vehicle_type ? driver.vehicle_type.charAt(0).toUpperCase() + driver.vehicle_type.slice(1) : null],
  ];
  const savedColor = driver.franchise_town ? townColors[driver.franchise_town] ?? null : null;

  return (
    <div className="dialog-backdrop fixed inset-0 z-50 flex items-end justify-center px-4 md:items-center" onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="dialog-card dialog-sheet driver-id-dialog w-full" role="dialog" aria-modal="true" aria-labelledby="driver-id-title">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 id="driver-id-title" className="truncate">{driver.full_name}</h3>
            <StatusBadge status={driver.verification_status}/>
          </div>
          <button type="button" onClick={onClose} className="btn-icon" aria-label="Close"><IconX size={18}/></button>
        </div>

        {!driver.has_id_photo && <p className="notice notice--info">This driver hasn’t uploaded a valid ID yet. They can add one in Profile.</p>}
        {error && <ErrorState message={error}/>}
        {driver.has_id_photo && !photo && !error && <Skeleton className="driver-id-dialog__loading"/>}
        {photo && (
          <figure className="driver-id-dialog__photo">
            <img src={photo.photo} alt={`Valid ID of ${driver.full_name}`}/>
            {photo.uploaded_at && <figcaption>Uploaded {formatWhen(photo.uploaded_at)}</figcaption>}
          </figure>
        )}

        <dl className="driver-id-dialog__details">
          {details.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || '—'}</dd></div>)}
        </dl>

        <div className="driver-town-field">
          <label htmlFor="driver-franchise-town" className="field-label">Franchise town</label>
          <div className="driver-town-field__row">
            <AppSelect id="driver-franchise-town" value={town} onChange={event => { setTown(event.target.value); setTownMessage(''); }} disabled={townBusy}>
              <option value="">Not set</option>
              {TOWNS.map(name => <option key={name} value={name}>{name}</option>)}
            </AppSelect>
            <button type="button" className="btn-secondary btn-small" disabled={!town || town === driver.franchise_town || townBusy} onClick={() => void saveTown()}>
              {townBusy ? 'Saving…' : 'Save town'}
            </button>
          </div>
          {driver.franchise_town && (
            <p className="driver-town-field__hint">
              <TricycleColorDot color={savedColor}/>
              {savedColor
                ? `${driver.franchise_town} tricycles are ${tricycleColorName(savedColor)?.toLowerCase()}. Check that this driver’s tricycle is too.`
                : `No tricycle color is set for ${driver.franchise_town} yet (Fares → Towns).`}
            </p>
          )}
          {townMessage && <p className="driver-town-field__hint" role="status">{townMessage}</p>}
        </div>
        <p className="mb-4 text-xs text-ink-soft">Check that the photo and name on the ID match this driver, and that the plate and color fit the franchise town.</p>

        <div className="flex gap-2">
          {driver.verification_status !== 'rejected' && <button type="button" disabled={busy} onClick={() => onDecision('rejected')} className="btn-secondary flex-1 text-danger">Reject</button>}
          {driver.verification_status !== 'verified' && (
            <button type="button" disabled={busy || !driver.has_id_photo || !driver.franchise_town} onClick={() => onDecision('verified')} className="btn-primary flex-1" title={!driver.franchise_town ? 'Set the franchise town first' : undefined}>
              {busy ? 'Saving…' : 'Approve'}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
