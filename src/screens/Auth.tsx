import { useEffect, useRef, useState } from 'react';
import {
  IconAlertCircle,
  IconArrowLeft,
  IconCamera,
  IconCheck,
  IconDriver,
  IconProfile,
  IconX,
} from '../components/Icons';
import { Logo } from '../components/Logo';
import { ApiError, getTownRules, requestPasswordReset, type AuthPayload, type TownRules } from '../services/api';
import { TricycleColorDot, tricycleColorName } from '../components/TricycleColor';
import { VALID_ID_TYPES } from '../services/validIds';
import { LegalSheet, type LegalDocument } from './Legal';
import { ID_PHOTO_SIZE, resizeImageFile } from '../services/images';
import { AppButton, AppInput, AppSelect, FormField, Stack } from '../components/ui';

type Role = 'passenger' | 'driver';
type AuthMode = 'login' | 'register';
type AuthField = 'name' | 'phone' | 'email' | 'password' | 'confirmPassword' | 'plateNumber' | 'bodyNumber' | 'licenseNumber' | 'idType' | 'franchiseTown' | 'municipality';

interface AuthProps {
  onAuth: (role: Role, payload: AuthPayload) => Promise<void>;
  notice?: string;
  onBack?: () => void;
  initialMode?: AuthMode;
  onModeChange?: (mode: AuthMode) => void;
}

const municipalities = ['Carrascal', 'Cantilan', 'Madrid', 'Carmen', 'Lanuza'];

function AuthLayout({ mode, onBack, children }: { mode: AuthMode; onBack?: () => void; children: React.ReactNode }) {
  const title = mode === 'login' ? 'Welcome back' : 'Create your account';
  const subtitle = mode === 'login' ? 'Sign in to book or manage your rides.' : 'Join PASAKJA to book or provide local rides.';
  return (
    <main className="auth-screen">
      <div className="auth-hero">
        <div className="auth-hero__inner">
          {onBack && (
            <button type="button" className="auth-back-button" aria-label="Back to onboarding" onClick={onBack}>
              <IconArrowLeft size={20}/>
            </button>
          )}
          <div className="auth-hero__brand">
            <Logo width={52} variant="inverse" tone="light" tagline="Tricycle rides across Surigao del Sur" className="brand-lockup--large"/>
          </div>
        </div>
      </div>
      <section className={mode === 'register' ? 'auth-form-shell auth-form-shell--register' : 'auth-form-shell'}>
        <header className="auth-heading">
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </header>
        {children}
      </section>
    </main>
  );
}

function EyeIcon({ hidden }: { hidden: boolean }) {
  return hidden ? (
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.2A10.9 10.9 0 0 1 12 5c5 0 8.5 4.5 9 7-.2 1-1 2.1-2.1 3.1M6.2 6.2C4.1 7.6 2.4 9.7 2 12c.5 2.5 4 7 10 7 1.3 0 2.5-.2 3.5-.7"/></svg>
  ) : (
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>
  );
}

// PASAKJA has no email or SMS service, so a reset request goes to the admins,
// who call or text the person a temporary password.
function ForgotPasswordDialog({ initialIdentifier, onClose }: { initialIdentifier: string; onClose: () => void }) {
  const [identifier, setIdentifier] = useState(initialIdentifier);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState('');
  const [error, setError] = useState('');

  const send = async () => {
    if (busy) return;
    if (!identifier.trim()) { setError('Enter the phone number or email on your account.'); return; }
    setBusy(true);
    setError('');
    try { setSent(await requestPasswordReset(identifier.trim())); }
    catch (sendError) { setError(sendError instanceof Error ? sendError.message : 'Could not send the request. Try again.'); }
    finally { setBusy(false); }
  };

  return (
    <div className="dialog-backdrop fixed inset-0 z-50 flex items-end justify-center px-4 md:items-center" onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="dialog-card dialog-sheet w-full max-w-md" role="dialog" aria-modal="true" aria-labelledby="forgot-title">
        <div className="mb-2 flex items-start justify-between gap-3">
          <h2 id="forgot-title">Reset your password</h2>
          <button type="button" onClick={onClose} className="btn-icon" aria-label="Close"><IconX size={18}/></button>
        </div>
        {sent ? (
          <>
            <p className="auth-forgot-sent" role="status"><IconCheck size={18}/><span>{sent}</span></p>
            <p className="mb-4 text-sm text-ink-soft">Then sign in with the temporary password and change it in Profile → Change password.</p>
            <AppButton type="button" size="large" onClick={onClose} className="auth-submit-button">Back to sign in</AppButton>
          </>
        ) : (
          <>
            <p className="mb-4 text-sm text-ink-soft">Enter the phone number or email on your account. A PASAKJA admin will call or text you a temporary password.</p>
            <FormField id="forgot-identifier" label="Phone number or email" error={error}>
              <AppInput id="forgot-identifier" value={identifier} autoComplete="username" onChange={event => setIdentifier(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') void send(); }} placeholder="Phone or email" className="auth-input" disabled={busy}/>
            </FormField>
            <AppButton type="button" size="large" disabled={busy} onClick={() => void send()} className="auth-submit-button">{busy ? 'Sending…' : 'Send reset request'}</AppButton>
          </>
        )}
      </section>
    </div>
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return <p id={id} className="auth-field-error" role="alert"><IconAlertCircle size={14}/><span>{message}</span></p>;
}

export default function Auth({ onAuth, notice, onBack, initialMode = 'login', onModeChange }: AuthProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [role, setRole] = useState<Role>('passenger');
  const [authError, setAuthError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [touchedFields, setTouchedFields] = useState<Set<string>>(() => new Set());
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [municipality, setMunicipality] = useState('');
  const [showForgot, setShowForgot] = useState(false);
  const [vehicleType, setVehicleType] = useState('tricycle');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [legalDoc, setLegalDoc] = useState<LegalDocument | null>(null);
  const [townRules, setTownRules] = useState<TownRules | null>(null);
  const fieldsRef = useRef<Record<string, HTMLInputElement | HTMLSelectElement | null>>({});
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [idPhoto, setIdPhoto] = useState<File | null>(null);
  const [idPhotoUrl, setIdPhotoUrl] = useState('');
  const [idPhotoError, setIdPhotoError] = useState('');
  const [form, setForm] = useState({
    phone: '', password: '', name: '', email: '',
    plateNumber: '', bodyNumber: '', licenseNumber: '', idType: '', franchiseTown: '',
  });

  useEffect(() => () => {
    if (idPhotoUrl) URL.revokeObjectURL(idPhotoUrl);
  }, [idPhotoUrl]);

  // Each town's tricycle color, shown next to the franchise town. Sign-up still works without it.
  useEffect(() => {
    if (mode !== 'register' || role !== 'driver' || townRules) return;
    let cancelled = false;
    getTownRules().then(rules => { if (!cancelled) setTownRules(rules); }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [mode, role, townRules]);
  const franchiseColor = townRules?.towns.find(town => town.municipality === form.franchiseTown)?.tricycle_color ?? null;

  const validateField = (field: string, values = form, confirmation = confirmPassword, selectedMunicipality = municipality): string => {
    const value = field === 'municipality'
      ? selectedMunicipality.trim()
      : field === 'confirmPassword'
        ? confirmation
        : values[field as keyof typeof values]?.trim() ?? '';
    if (field === 'phone' && mode === 'login') {
      if (!value) return 'Enter a phone number or email';
      const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
      const validPhone = /^\+?[0-9][0-9\s()-]{6,17}$/.test(value);
      return validEmail || validPhone ? '' : 'Enter a valid phone number or email';
    }
    if (field === 'name' && !value) return 'Enter your full name';
    if (field === 'email' && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Enter a valid email';
    if (field === 'phone' && !value) return 'Enter a valid phone number';
    if (field === 'phone' && value && !/^\+?[0-9]{7,18}$/.test(value.replace(/[^0-9+]/g, ''))) return 'Enter a valid phone number';
    if (field === 'municipality' && !value) return 'Select your municipality';
    if (field === 'password' && value.length < 8) return 'At least 8 characters';
    if (field === 'confirmPassword' && confirmation !== form.password) return "Passwords don't match";
    if (field === 'plateNumber' && !value) return 'Plate number is required';
    if (field === 'bodyNumber' && !value) return 'Body number is required';
    if (field === 'licenseNumber' && !value) return 'License number is required';
    if (field === 'franchiseTown' && !value) return 'Select the town where your tricycle is franchised';
    if (field === 'idType' && !value) return 'Select which valid ID you are uploading';
    return '';
  };

  const changeField = (field: string, value: string) => {
    setAuthError('');
    const nextForm = field in form ? { ...form, [field]: value } : form;
    if (field in form) setForm(nextForm);
    if (field === 'confirmPassword') setConfirmPassword(value);
    if (field === 'municipality') setMunicipality(value);
    if (fieldErrors[field] || touchedFields.has(field) || submitAttempted) {
      const nextConfirmation = field === 'confirmPassword' ? value : confirmPassword;
      const nextMunicipality = field === 'municipality' ? value : municipality;
      const error = validateField(field, nextForm, nextConfirmation, nextMunicipality);
      setFieldErrors(current => ({ ...current, [field]: error }));
      if (field === 'password' && (touchedFields.has('confirmPassword') || submitAttempted)) {
        setFieldErrors(current => ({
          ...current,
          password: error,
          confirmPassword: validateField('confirmPassword', nextForm, confirmPassword, nextMunicipality),
        }));
      }
    }
  };

  const handleBlur = (field: AuthField) => {
    setTouchedFields(current => new Set(current).add(field));
    setFieldErrors(current => ({
      ...current,
      [field]: validateField(field),
    }));
  };

  const handlePhoto = (file?: File) => {
    setIdPhotoError('');
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setIdPhotoError('Choose an image file');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setIdPhotoError('Image must be 15 MB or smaller');
      return;
    }
    setIdPhotoError('');
    if (idPhotoUrl) URL.revokeObjectURL(idPhotoUrl);
    setIdPhoto(file);
    setIdPhotoUrl(URL.createObjectURL(file));
    setFieldErrors(current => ({ ...current, idPhoto: '' }));
  };

  const removePhoto = () => {
    if (idPhotoUrl) URL.revokeObjectURL(idPhotoUrl);
    setIdPhoto(null);
    setIdPhotoUrl('');
    if (photoInputRef.current) photoInputRef.current.value = '';
    if (submitAttempted) setFieldErrors(current => ({ ...current, idPhoto: 'Upload a photo of your valid ID' }));
  };

  const switchMode = () => {
    const nextMode = mode === 'login' ? 'register' : 'login';
    setMode(nextMode);
    onModeChange?.(nextMode);
    setFieldErrors({});
    setTouchedFields(new Set());
    setSubmitAttempted(false);
    setAuthError('');
    setConfirmPassword('');
  };

  const submit = async () => {
    if (isSubmitting) return;
    setAuthError('');
    setSubmitAttempted(true);
    const fields: string[] = mode === 'login' ? ['phone', 'password'] : [
      'name', 'phone', 'email', 'municipality', 'password', 'confirmPassword',
      ...(role === 'driver' ? ['franchiseTown', 'plateNumber', 'bodyNumber', 'licenseNumber', 'idType', 'idPhoto'] : []),
      'acceptTerms',
    ];
    const errors: Record<string, string> = {};
    for (const field of fields) {
      const message = field === 'idPhoto'
        ? (idPhoto ? '' : 'Upload a photo of your valid ID')
        : field === 'acceptTerms'
          ? (acceptTerms ? '' : 'Tick the box to agree to the Terms of Use and Privacy Notice')
          : validateField(field);
      if (message) errors[field] = message;
    }
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      const firstField = fields.find(field => errors[field]);
      if (firstField) requestAnimationFrame(() => {
        const element = firstField === 'idPhoto' ? photoInputRef.current : fieldsRef.current[firstField];
        element?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        element?.focus();
      });
      return;
    }
    setFieldErrors({});
    setIsSubmitting(true);
    try {
      let driverDocuments: Pick<AuthPayload, 'idPhoto' | 'vehicleType'> = {};
      if (mode === 'register' && role === 'driver' && idPhoto) {
        try {
          driverDocuments = { idPhoto: await resizeImageFile(idPhoto, ID_PHOTO_SIZE), vehicleType: vehicleType || 'tricycle' };
        } catch (photoError) {
          setIdPhotoError(photoError instanceof Error ? photoError.message : 'That ID photo could not be prepared. Try another one.');
          photoInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          return;
        }
      }
      await onAuth(role, { mode, role, ...form, municipality, ...driverDocuments, ...(mode === 'register' ? { acceptTerms } : {}) });
    } catch (error) {
      // A suspended account (403) or too many wrong tries (429) gets the server's own message.
      setAuthError(mode === 'login'
        ? (error instanceof ApiError && (error.status === 403 || error.status === 429) ? error.message : 'We couldn’t sign you in with those details. Check them and try again.')
        : (error instanceof Error ? error.message : 'Unable to create your account. Please try again.'));
      if (mode === 'register' && error && typeof error === 'object' && 'details' in error && error.details && typeof error.details === 'object') {
        setFieldErrors(Object.fromEntries(Object.entries(error.details as Record<string, unknown>).map(([field, message]) => [field, typeof message === 'string' && message ? message : 'Check this field'])));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const passwordStrength = [
    form.password.length >= 8,
    /[a-z]/.test(form.password) && /[A-Z]/.test(form.password),
    /\d/.test(form.password),
    /[^A-Za-z0-9]/.test(form.password),
  ].filter(Boolean).length;

  const field = (name: AuthField) => ({
    ref: (element: HTMLInputElement | HTMLSelectElement | null) => { fieldsRef.current[name] = element; },
    onBlur: () => handleBlur(name),
    'aria-invalid': Boolean(fieldErrors[name]),
    'aria-describedby': fieldErrors[name] ? `auth-${name}-error` : undefined,
  });

  return (
    <AuthLayout mode={mode} onBack={onBack}>
      <form className="auth-form-card" noValidate onSubmit={event => { event.preventDefault(); void submit(); }}>
        {mode === 'register' && (
          <fieldset className="auth-role-field">
            <legend className="auth-fieldset-label">I want to sign up as</legend>
            <div className="auth-role-options" role="radiogroup" aria-label="Account type">
              {(['passenger', 'driver'] as Role[]).map(selectedRole => (
                <label key={selectedRole} className={`auth-role-option${role === selectedRole ? ' auth-role-option--selected' : ''}`}>
                  <input
                    className="auth-role-option__radio"
                    type="radio"
                    name="accountRole"
                    value={selectedRole}
                    checked={role === selectedRole}
                    disabled={isSubmitting}
                    onChange={() => {
                      setRole(selectedRole);
                      setAuthError('');
                      setFieldErrors(current => {
                        const next = { ...current };
                        if (selectedRole === 'passenger') {
                          for (const key of ['franchiseTown', 'plateNumber', 'bodyNumber', 'licenseNumber', 'idType', 'idPhoto']) delete next[key];
                        }
                        return next;
                      });
                    }}
                  />
                  <span className="auth-role-option__icon">{selectedRole === 'passenger' ? <IconProfile size={24}/> : <IconDriver size={24}/>}</span>
                  <span className="auth-role-option__copy">
                    <strong>{selectedRole === 'passenger' ? 'Passenger' : 'Driver'}</strong>
                    <small>{selectedRole === 'passenger' ? 'Book and track rides' : 'Accept ride requests'}</small>
                  </span>
                  {role === selectedRole && <IconCheck size={16} className="auth-role-option__check"/>}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <Stack gap="md" className="auth-field-stack">
          {mode === 'register' && (
            <div className="auth-two-columns">
              <FormField id="auth-name" label="Full name" error={fieldErrors.name}>
                <AppInput
                  {...field('name')}
                  id="auth-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  value={form.name}
                  onChange={event => changeField('name', event.target.value)}
                  disabled={isSubmitting}
                  placeholder="Juan dela Cruz"
                  className="auth-input"
                />
              </FormField>
              <FormField id="auth-phone" label="Phone number" error={fieldErrors.phone}>
                <div className="auth-phone-control">
                  <span className="auth-phone-prefix" aria-hidden="true">+63</span>
                  <AppInput
                    {...field('phone')}
                    id="auth-phone"
                    name="phone"
                    type="tel"
                    autoComplete="tel-national"
                    value={form.phone}
                    onChange={event => changeField('phone', event.target.value)}
                    disabled={isSubmitting}
                    placeholder="9XX XXX XXXX"
                    className="auth-input"
                  />
                </div>
              </FormField>
            </div>
          )}

          {mode === 'login' && (
            <FormField id="auth-phone" label="Phone number or email" error={fieldErrors.phone}>
              <AppInput
                {...field('phone')}
                id="auth-phone"
                name="phone"
                type="text"
                autoComplete="username"
                value={form.phone}
                onChange={event => changeField('phone', event.target.value)}
                disabled={isSubmitting}
                placeholder="Phone or email"
                className="auth-input"
              />
            </FormField>
          )}

          {mode === 'register' && (
            <>
              <FormField id="auth-email" label="Email (optional)" error={fieldErrors.email}>
                <AppInput
                  {...field('email')}
                  id="auth-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={form.email}
                  onChange={event => changeField('email', event.target.value)}
                  disabled={isSubmitting}
                  placeholder="juan@email.com"
                  className="auth-input"
                />
              </FormField>
              <FormField id="auth-municipality" label="Municipality" error={fieldErrors.municipality}>
                <AppSelect
                  {...field('municipality')}
                  id="auth-municipality"
                  name="municipality"
                  value={municipality}
                  onChange={event => changeField('municipality', event.target.value)}
                  disabled={isSubmitting}
                  className="auth-input"
                >
                  <option value="">Select your municipality</option>
                  {municipalities.map(name => <option key={name} value={name}>{name}</option>)}
                </AppSelect>
              </FormField>
            </>
          )}

          {mode === 'register' ? (
            <div className="auth-two-columns">
              <FormField id="auth-password" label="Password" helper="At least 8 characters" error={fieldErrors.password}>
                <div className="auth-password-wrap">
                  <AppInput
                    {...field('password')}
                    id="auth-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={form.password}
                    onChange={event => changeField('password', event.target.value)}
                    disabled={isSubmitting}
                    placeholder="At least 8 characters"
                    className="auth-input auth-password-input"
                  />
                  <button type="button" className="auth-password-toggle" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)}>
                    <EyeIcon hidden={showPassword}/>
                  </button>
                </div>
                <div className="auth-password-strength" aria-label={`Password strength: ${passwordStrength} of 4`}>
                  {[0, 1, 2, 3].map(segment => <span key={segment} className={segment < passwordStrength ? 'auth-password-strength__segment is-active' : 'auth-password-strength__segment'}/>)}
                </div>
              </FormField>
              <FormField id="auth-confirmPassword" label="Confirm password" error={fieldErrors.confirmPassword}>
                <div className="auth-password-wrap">
                  <AppInput
                    id="auth-confirmPassword"
                    name="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    ref={element => { fieldsRef.current.confirmPassword = element; }}
                    onBlur={() => handleBlur('confirmPassword')}
                    aria-invalid={Boolean(fieldErrors.confirmPassword)}
                    aria-describedby={fieldErrors.confirmPassword ? 'auth-confirmPassword-error' : undefined}
                    onChange={event => changeField('confirmPassword', event.target.value)}
                    disabled={isSubmitting}
                    placeholder="Re-enter your password"
                    className="auth-input auth-password-input"
                  />
                  <button type="button" className="auth-password-toggle" aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'} aria-pressed={showConfirmPassword} onClick={() => setShowConfirmPassword(value => !value)}>
                    <EyeIcon hidden={showConfirmPassword}/>
                  </button>
                </div>
              </FormField>
            </div>
          ) : (
            <FormField id="auth-password" label="Password" error={fieldErrors.password}>
              <div className="auth-password-wrap">
                <AppInput
                  {...field('password')}
                  id="auth-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={form.password}
                  onChange={event => changeField('password', event.target.value)}
                  disabled={isSubmitting}
                  placeholder="Password"
                  className="auth-input auth-password-input"
                />
                <button type="button" className="auth-password-toggle" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)}>
                  <EyeIcon hidden={showPassword}/>
                </button>
              </div>
              <button type="button" className="auth-forgot-link" onClick={() => setShowForgot(true)}>Forgot password?</button>
            </FormField>
          )}

          {mode === 'register' && role === 'driver' && (
            <section className="auth-driver-section" aria-label="Driver details">
              <h2><IconDriver size={20}/>Driver details</h2>
              <FormField
                id="auth-franchiseTown"
                label="Franchise town"
                helper="The town whose franchise your tricycle runs under. You get ride requests picked up there, plus way-back trips home."
                error={fieldErrors.franchiseTown}
              >
                <AppSelect {...field('franchiseTown')} id="auth-franchiseTown" value={form.franchiseTown} onChange={event => changeField('franchiseTown', event.target.value)} disabled={isSubmitting} className="auth-input">
                  <option value="">Select your franchise town</option>
                  {municipalities.map(name => <option key={name} value={name}>{name}</option>)}
                </AppSelect>
                {form.franchiseTown && townRules && (
                  <p className="auth-franchise-color">
                    <TricycleColorDot color={franchiseColor} size={14}/>
                    {franchiseColor
                      ? `${form.franchiseTown} tricycles are ${tricycleColorName(franchiseColor)?.toLowerCase()}.`
                      : `The tricycle color for ${form.franchiseTown} isn’t set yet.`}
                  </p>
                )}
              </FormField>
              <div className="auth-two-columns">
                <FormField id="auth-plateNumber" label="Plate number" error={fieldErrors.plateNumber}>
                  <AppInput {...field('plateNumber')} id="auth-plateNumber" value={form.plateNumber} onChange={event => changeField('plateNumber', event.target.value)} disabled={isSubmitting} placeholder="SDS-0000" className="auth-input"/>
                </FormField>
                <FormField id="auth-bodyNumber" label="Body number" error={fieldErrors.bodyNumber}>
                  <AppInput {...field('bodyNumber')} id="auth-bodyNumber" value={form.bodyNumber} onChange={event => changeField('bodyNumber', event.target.value)} disabled={isSubmitting} placeholder="XXX-000" className="auth-input"/>
                </FormField>
              </div>
              <FormField id="auth-licenseNumber" label="Driver’s license number" error={fieldErrors.licenseNumber}>
                <AppInput {...field('licenseNumber')} id="auth-licenseNumber" value={form.licenseNumber} onChange={event => changeField('licenseNumber', event.target.value)} disabled={isSubmitting} placeholder="N02-00-000000" className="auth-input"/>
              </FormField>
              <FormField id="auth-vehicleType" label="Vehicle type">
                <AppSelect id="auth-vehicleType" value={vehicleType} onChange={event => setVehicleType(event.target.value)} disabled={isSubmitting} className="auth-input">
                  <option value="">Select vehicle type</option>
                  <option value="tricycle">Tricycle</option>
                </AppSelect>
              </FormField>
              <div className="auth-photo-field">
                <FormField id="auth-idType" label="Valid ID" helper="Any government-issued ID with your photo and name, such as a National ID, PhilHealth ID or driver’s license." error={fieldErrors.idType}>
                  <AppSelect {...field('idType')} id="auth-idType" value={form.idType} onChange={event => changeField('idType', event.target.value)} disabled={isSubmitting} className="auth-input">
                    <option value="">Select the ID you will upload</option>
                    {VALID_ID_TYPES.map(type => <option key={type.value} value={type.value}>{type.label}</option>)}
                  </AppSelect>
                </FormField>
                <label className="field-label" htmlFor="auth-id-photo">Photo of your valid ID</label>
                <input
                  id="auth-id-photo"
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  className="auth-file-input"
                  onChange={event => handlePhoto(event.target.files?.[0])}
                  disabled={isSubmitting}
                  aria-describedby={idPhotoError || fieldErrors.idPhoto ? 'auth-idPhoto-error' : undefined}
                  aria-invalid={Boolean(idPhotoError || fieldErrors.idPhoto)}
                />
                <div className="auth-photo-actions">
                  {idPhotoUrl
                    ? <img src={idPhotoUrl} alt="Selected ID photo preview" className="auth-photo-preview"/>
                    : <div className="auth-photo-placeholder"><IconCamera size={20}/></div>}
                  <div>
                    <button type="button" className="auth-photo-button" onClick={() => photoInputRef.current?.click()} disabled={isSubmitting}>{idPhoto ? 'Replace' : 'Upload ID photo'}</button>
                    {idPhoto && <button type="button" className="auth-photo-remove" onClick={removePhoto} disabled={isSubmitting}><IconX size={14}/>Remove</button>}
                    <p className="field-helper">A clear photo of the front where the text is readable. Only PASAKJA admins can see it.</p>
                  </div>
                </div>
                <FieldError id="auth-idPhoto-error" message={idPhotoError || fieldErrors.idPhoto}/>
              </div>
              <p className="auth-review-note">Before you can go online, an admin checks your ID and that your tricycle’s color and plate match your franchise town.</p>
            </section>
          )}
        </Stack>

        {notice && <p className="auth-notice" role="status">{notice}</p>}
        {authError && <div className="auth-error-alert" role="alert"><IconAlertCircle size={16}/><span>{authError}</span></div>}
        {mode === 'register' && (
          <div className="auth-consent">
            <label className="auth-consent__label">
              <input
                ref={element => { fieldsRef.current.acceptTerms = element; }}
                type="checkbox"
                checked={acceptTerms}
                onChange={event => { setAcceptTerms(event.target.checked); setFieldErrors(errors => ({ ...errors, acceptTerms: '' })); }}
                disabled={isSubmitting}
                aria-invalid={Boolean(fieldErrors.acceptTerms)}
                aria-describedby={fieldErrors.acceptTerms ? 'auth-acceptTerms-error' : undefined}
              />
              <span>I have read and agree to the <button type="button" className="auth-inline-link" onClick={event => { event.preventDefault(); setLegalDoc('terms'); }}>Terms of Use</button> and the <button type="button" className="auth-inline-link" onClick={event => { event.preventDefault(); setLegalDoc('privacy'); }}>Privacy Notice</button>.</span>
            </label>
            <FieldError id="auth-acceptTerms-error" message={fieldErrors.acceptTerms}/>
          </div>
        )}
        <AppButton type="button" size="large" disabled={isSubmitting} onClick={() => void submit()} className="auth-submit-button">
          {isSubmitting
            ? <><span className="btn-spinner" aria-hidden="true"/>{mode === 'login' ? 'Signing in…' : 'Creating account…'}</>
            : mode === 'login' ? 'Log In' : 'Create account'}
        </AppButton>
        <p className="auth-footer">
          {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
          <button type="button" className="auth-footer-link" onClick={switchMode}>{mode === 'login' ? 'Sign up' : 'Sign in'}</button>
        </p>
        <p className="auth-legal-links"><button type="button" className="auth-inline-link" onClick={() => setLegalDoc('terms')}>Terms of Use</button> · <button type="button" className="auth-inline-link" onClick={() => setLegalDoc('privacy')}>Privacy Notice</button></p>
      </form>
      {legalDoc && <LegalSheet doc={legalDoc} onClose={() => setLegalDoc(null)}/>}
      {showForgot && <ForgotPasswordDialog initialIdentifier={form.phone} onClose={() => setShowForgot(false)}/>}
    </AuthLayout>
  );
}
