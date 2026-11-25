import { useEffect, useState } from 'react';
import { TricycleColorDot, tricycleColorName } from '../../components/TricycleColor';
import { AppSelect, ErrorState, Skeleton } from '../../components/ui';
import { getTownRules, saveTownSettings, type TownRules } from '../../services/api';

type Status = { kind: 'saved' | 'error'; text: string } | null;

// Town franchise rules (docs/TOWN_RULES.md): each town's tricycle color, which passengers
// see when their driver is coming, and the way-back window for drivers heading home.
export default function TownSettings() {
  const [rules, setRules] = useState<TownRules | null>(null);
  const [loadError, setLoadError] = useState('');
  const [colors, setColors] = useState<Record<string, string>>({});
  const [windowDraft, setWindowDraft] = useState('');
  const [saving, setSaving] = useState<'colors' | 'window' | ''>('');
  const [status, setStatus] = useState<Record<string, Status>>({});

  const apply = (next: TownRules) => {
    setRules(next);
    setColors(Object.fromEntries(next.towns.map(town => [town.municipality, town.tricycle_color ?? ''])));
    setWindowDraft(String(next.return_window_minutes));
  };

  useEffect(() => {
    let active = true;
    getTownRules().then(next => { if (active) apply(next); }).catch(error => { if (active) setLoadError(error instanceof Error ? error.message : 'Could not load the town settings.'); });
    return () => { active = false; };
  }, []);

  if (loadError) return <ErrorState message={loadError}/>;
  if (!rules) return <Skeleton className="h-40 rounded-2xl"/>;

  const colorsChanged = rules.towns.some(town => (town.tricycle_color ?? '') !== (colors[town.municipality] ?? ''));
  const windowMinutes = Number(windowDraft);
  const windowValid = windowDraft.trim() !== '' && Number.isInteger(windowMinutes) && windowMinutes >= 0 && windowMinutes <= rules.return_window_max;
  const windowChanged = windowValid && windowMinutes !== rules.return_window_minutes;

  const save = async (key: 'colors' | 'window', settings: Parameters<typeof saveTownSettings>[0], success: string) => {
    setSaving(key);
    setStatus(current => ({ ...current, [key]: null }));
    try {
      apply(await saveTownSettings(settings));
      setStatus(current => ({ ...current, [key]: { kind: 'saved', text: success } }));
    } catch (error) {
      setStatus(current => ({ ...current, [key]: { kind: 'error', text: error instanceof Error ? error.message : 'Could not save.' } }));
    } finally {
      setSaving('');
    }
  };
  const statusLine = (key: string) => {
    const current = status[key];
    return current ? <p role="status" className={current.kind === 'saved' ? 'fare-status fare-status--saved' : 'fare-status fare-status--error'}>{current.text}</p> : null;
  };

  return (
    <div className="space-y-8">
      <section className="space-y-3" aria-labelledby="towns-colors">
        <div>
          <h4 id="towns-colors" className="fare-heading">Tricycle color by town</h4>
          <p className="text-sm text-ink-soft">Each town paints its franchised tricycles one color. Passengers see it while their driver is coming, so they can spot the right tricycle. Confirm each color with the LGU or TODA.</p>
        </div>
        <div className="fare-card fare-card--list">
          {rules.towns.map(town => {
            const value = colors[town.municipality] ?? '';
            return (
              <div key={town.municipality} className="fare-pair">
                <div className="min-w-0">
                  <p className="fare-pair__towns town-color-name"><TricycleColorDot color={value || null} size={14}/>{town.municipality}</p>
                  <p className={town.tricycle_color ? 'fare-pair__note' : 'fare-pair__note fare-pair__note--sample'}>
                    {town.tricycle_color ? `${tricycleColorName(town.tricycle_color)} tricycles` : 'Color not set — passengers see the town only'}
                  </p>
                </div>
                <AppSelect aria-label={`${town.municipality} tricycle color`} value={value} onChange={event => setColors(current => ({ ...current, [town.municipality]: event.target.value }))} className="town-color-select">
                  <option value="">Not set</option>
                  {rules.colors.map(color => <option key={color} value={color}>{tricycleColorName(color)}</option>)}
                </AppSelect>
              </div>
            );
          })}
          <div className="fare-card__foot town-colors-foot">
            {statusLine('colors') ?? <span/>}
            <button type="button" disabled={!colorsChanged || saving === 'colors'} className="btn-secondary btn-small"
              onClick={() => void save('colors', { colors: Object.fromEntries(Object.entries(colors).map(([town, color]) => [town, color || null])) }, 'Colors saved.')}>
              {saving === 'colors' ? 'Saving…' : 'Save colors'}
            </button>
          </div>
        </div>
      </section>

      <section className="space-y-3" aria-labelledby="towns-way-back">
        <div>
          <h4 id="towns-way-back" className="fare-heading">Way-back trips</h4>
          <p className="text-sm text-ink-soft">
            Drivers get ride requests picked up in their own franchise town. After dropping a passenger in another town, a driver may also take a passenger
            there who is going all the way to the driver’s town, so they don’t drive home empty. The town’s own drivers get the request first.
          </p>
        </div>
        <article className="fare-card">
          <label className="fare-field town-window-field">
            <span className="fare-field__label">Way-back window</span>
            <span className="fare-field__control">
              <input type="number" inputMode="numeric" min="0" max={rules.return_window_max} step="5" value={windowDraft} onChange={event => setWindowDraft(event.target.value)} aria-label="Way-back window in minutes"/>
              <span className="fare-field__affix">min</span>
            </span>
          </label>
          <div className="fare-card__foot">
            <span className="text-sm text-ink-soft">
              {!windowValid ? `Use 0 to ${rules.return_window_max} minutes.` : windowMinutes === 0 ? 'Way-back trips are off.' : `Drivers can take way-back passengers for ${windowMinutes} minutes after a drop-off.`}
            </span>
            <button type="button" disabled={!windowChanged || saving === 'window'} className="btn-secondary btn-small"
              onClick={() => void save('window', { return_window_minutes: windowMinutes }, 'Way-back window saved.')}>
              {saving === 'window' ? 'Saving…' : 'Save'}
            </button>
          </div>
          {statusLine('window')}
        </article>
      </section>
    </div>
  );
}
