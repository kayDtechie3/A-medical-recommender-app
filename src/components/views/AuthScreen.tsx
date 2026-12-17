import { useState } from 'react';
import { ROLE_LABELS, type UserRole } from '../../types/clinical.ts';
import { BrandMark } from '../layout/AppShell.tsx';
import { Button, InlineNotice, SelectInput } from '../ui/Primitives.tsx';

export function AuthScreen({
  onEnterPreview,
}: {
  onEnterPreview: (role: UserRole, verified: boolean) => void;
}) {
  const [selectedRole, setSelectedRole] = useState<UserRole>('system_admin');
  const [verified, setVerified] = useState(true);

  return (
    <div className="flex min-h-screen flex-col justify-between bg-canvas px-4 py-10 sm:px-6">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center">
        <div className="rounded-lg border border-hairline bg-surface p-6 sm:p-8">
          <div className="flex items-center gap-2.5">
            <BrandMark />
            <span className="font-display text-base font-semibold tracking-tight text-ink">
              AI Suspension Recommender
            </span>
          </div>

          <h1 className="mt-6 text-2xl font-bold tracking-tight text-ink">
            Authorized clinical sign in
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            Access is restricted to verified healthcare professionals and institutional administrators.
          </p>

          <InlineNotice variant="info" className="mt-5">
            Live Google sign-in via Firebase Authentication and PostgreSQL persistence connect in Milestone 3. Use the preview entry below to inspect role-based views now.
          </InlineNotice>

          <div className="mt-6 space-y-4">
            <SelectInput
              label="Preview role"
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value as UserRole)}
            >
              {(Object.keys(ROLE_LABELS) as UserRole[]).map((role) => (
                <option key={role} value={role}>
                  {ROLE_LABELS[role]}
                </option>
              ))}
            </SelectInput>

            <label className="flex items-center gap-2.5 text-sm text-ink-secondary">
              <input
                type="checkbox"
                checked={verified}
                onChange={(e) => setVerified(e.target.checked)}
                className="h-4 w-4 rounded border-hairline-strong text-clinical-700 focus:ring-clinical-700"
              />
              <span>Enter as credential-verified account</span>
            </label>

            <Button
              variant="primary"
              className="w-full"
              onClick={() => onEnterPreview(selectedRole, verified)}
            >
              Continue to workspace preview
            </Button>
          </div>
        </div>
      </div>

      <p className="mx-auto mt-8 max-w-xl text-center text-xs leading-relaxed text-ink-muted">
        Clinical decision-support tool only. Not an autonomous diagnostic or prescribing system. Subject to applicable NAFDAC, NDPA 2023, and institutional governance requirements prior to live patient care.
      </p>
    </div>
  );
}
