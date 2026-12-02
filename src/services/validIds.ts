// Government IDs a driver may upload for approval. Same list as VALID_ID_TYPES in
// api/features_service.php. Drivers belong to different organizations, so PASAKJA asks
// for a valid ID rather than a TODA membership.
export const VALID_ID_TYPES: { value: string; label: string }[] = [
  { value: 'national_id', label: 'National ID (PhilSys)' },
  { value: 'drivers_license', label: 'Driver’s license (LTO)' },
  { value: 'umid', label: 'UMID' },
  { value: 'sss', label: 'SSS ID' },
  { value: 'philhealth', label: 'PhilHealth ID' },
  { value: 'passport', label: 'Passport' },
  { value: 'postal', label: 'Postal ID' },
  { value: 'voters', label: 'Voter’s ID' },
  { value: 'prc', label: 'PRC ID' },
  { value: 'tin', label: 'TIN ID' },
];

export function validIdLabel(value: string | null | undefined): string | null {
  if (!value) return null;
  return VALID_ID_TYPES.find(type => type.value === value)?.label ?? null;
}
