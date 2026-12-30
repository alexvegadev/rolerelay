import { useEffect, useId, useRef, useState } from "react";
import {
  BriefcaseBusiness, Building2, CheckCircle2, House, Languages, Laptop,
  Mail, MapPin, PanelsTopLeft, Save, SlidersHorizontal, UserRound,
} from "lucide-react";
import type { FormEvent } from "react";
import type { LanguageMode, Profile, ProfileUpdatePayload, WorkArrangement } from "../types";

interface ProfileFormProps {
  profile: Profile;
  saving: boolean;
  errorMessage: string | null;
  successMessage: string | null;
  onEdit: () => void;
  onSave: (payload: ProfileUpdatePayload) => Promise<void>;
}

const WORK_OPTIONS = [
  { value: "remote", label: "Remote", icon: House },
  { value: "hybrid", label: "Hybrid", icon: Laptop },
  { value: "onsite", label: "On-site", icon: Building2 },
  { value: "any", label: "Any", icon: PanelsTopLeft },
] as const;

const LANGUAGE_OPTIONS = [
  { value: "en", label: "English" },
  { value: "es", label: "Spanish" },
  { value: "both", label: "Both" },
] as const;

export function ProfileForm({
  profile,
  saving,
  errorMessage,
  successMessage,
  onEdit,
  onSave,
}: ProfileFormProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const headingId = useId();
  const fullNameId = useId();
  const emailId = useId();
  const emailErrId = useId();
  const rolesId = "target-roles";
  const rolesHintId = useId();
  const rolesErrId = useId();
  const locationId = useId();
  const thresholdId = useId();
  const limitId = useId();

  const [fullName, setFullName] = useState(profile.fullName);
  const [email, setEmail] = useState(profile.email);
  const [rolesText, setRolesText] = useState(profile.targetRoles.join(", "));
  const [location, setLocation] = useState(profile.location);
  const [workArrangement, setWorkArrangement] = useState<WorkArrangement>(profile.workArrangement);
  const [languageMode, setLanguageMode] = useState<LanguageMode>(profile.languageMode);
  const [fitThreshold, setFitThreshold] = useState(profile.fitThreshold);
  const [dailySendLimit, setDailySendLimit] = useState(profile.dailySendLimit);

  const [touched, setTouched] = useState<{ email: boolean; roles: boolean }>({
    email: false,
    roles: false,
  });
  const [submittedOnce, setSubmittedOnce] = useState(false);

  useEffect(() => {
    if (errorMessage) formRef.current?.querySelector<HTMLElement>('[role="alert"]')?.focus();
  }, [errorMessage]);

  useEffect(() => {
    setFullName(profile.fullName);
    setEmail(profile.email);
    setRolesText(profile.targetRoles.join(", "));
    setLocation(profile.location);
    setWorkArrangement(profile.workArrangement);
    setLanguageMode(profile.languageMode);
    setFitThreshold(profile.fitThreshold);
  }, [profile.fullName, profile.email, profile.targetRoles, profile.location,
    profile.workArrangement, profile.languageMode, profile.fitThreshold]);

  useEffect(() => {
    setDailySendLimit(profile.dailySendLimit);
  }, [profile.dailySendLimit]);

  const parsedRoles = rolesText
    .split(/[,\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const emailInvalid =
    (touched.email || submittedOnce) &&
    email.trim().length > 0 &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  const rolesInvalid = (touched.roles || submittedOnce) && parsedRoles.length === 0;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmittedOnce(true);

    const isEmailBad =
      email.trim().length > 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
    const isRolesBad = parsedRoles.length === 0;

    if (isEmailBad) {
      formRef.current?.querySelector<HTMLInputElement>(`#${CSS.escape(emailId)}`)?.focus();
      return;
    }
    if (isRolesBad) {
      formRef.current?.querySelector<HTMLTextAreaElement>(`#${CSS.escape(rolesId)}`)?.focus();
      return;
    }

    await onSave({
      fullName: fullName.trim(),
      email: email.trim(),
      targetRoles: parsedRoles,
      location: location.trim(),
      workArrangement,
      languageMode,
      fitThreshold,
      dailySendLimit,
    });
  };

  return (
    <section className="card profile-card" aria-labelledby={headingId}>
      <div className="card-header">
        <h2 id={headingId} className="card-title">
          <span className="title-icon"><UserRound /></span>
          Profile &amp; preferences
        </h2>
        {successMessage && (
          <span className="saved" role="status"><CheckCircle2 /> {successMessage}</span>
        )}
      </div>

      <form
        id="profile-form"
        onChange={onEdit}
        ref={formRef}
        className="profile-form"
        method="POST"
        action="/api/profile"
        aria-labelledby={headingId}
        noValidate
        onSubmit={handleSubmit}
      >
        <div className="field-grid-two">
          <div className="field">
            <label htmlFor={fullNameId}>Full name</label>
            <div className="input-wrap">
              <UserRound />
              <input
                id={fullNameId}
                name="fullName"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor={emailId}>Contact email</label>
            <div className="input-wrap">
              <Mail />
              <input
                id={emailId}
                name="email"
                type="email"
                autoComplete="email"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onBlur={() => setTouched((prev) => ({ ...prev, email: true }))}
                aria-invalid={emailInvalid ? "true" : "false"}
                aria-describedby={emailInvalid ? emailErrId : undefined}
                className={emailInvalid ? "user-invalid-fallback" : undefined}
                placeholder="you@example.com"
              />
            </div>
            {emailInvalid && (
              <div id={emailErrId} className="field-error">
                <span className="error-prefix">Error:</span> Enter an email address in the format
                you@example.com.
              </div>
            )}
          </div>
        </div>

        <div className="field">
          <label htmlFor={rolesId}>
            Target roles <span aria-hidden="true">*</span>
          </label>
          <div className="input-wrap">
            <BriefcaseBusiness />
            <textarea
              id={rolesId}
              name="targetRoles"
              rows={2}
              required
              value={rolesText}
              onChange={(e) => setRolesText(e.target.value)}
              onBlur={() => setTouched((prev) => ({ ...prev, roles: true }))}
              aria-invalid={rolesInvalid ? "true" : "false"}
              aria-describedby={rolesInvalid ? `${rolesHintId} ${rolesErrId}` : rolesHintId}
              className={rolesInvalid ? "user-invalid-fallback" : undefined}
              placeholder="e.g. Backend Engineer, Full Stack Developer"
            />
          </div>
          <span id={rolesHintId} className="field-hint">Separate roles with commas or new lines.</span>
          {rolesInvalid && (
            <div id={rolesErrId} className="field-error">
              <span className="error-prefix">Error:</span> Enter at least one target role.
            </div>
          )}
        </div>

        <div className="field">
          <label htmlFor={locationId}>Preferred location</label>
          <div className="input-wrap">
            <MapPin />
            <input
              id={locationId}
              name="location"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="City, country, or region"
            />
          </div>
        </div>

        <fieldset className="choice-fieldset">
          <legend>Work arrangement</legend>
          <div className="option-row work-options">
            {WORK_OPTIONS.map(({ value, label, icon: Icon }) => (
              <label key={value}>
                <input
                  type="radio"
                  className="visually-hidden"
                  name="workArrangement"
                  value={value}
                  checked={workArrangement === value}
                  onChange={() => setWorkArrangement(value)}
                />
                <Icon /> {label}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="choice-fieldset">
          <legend>Application language</legend>
          <div className="option-row language-options">
            {LANGUAGE_OPTIONS.map(({ value, label }) => (
              <label key={value}>
                <input
                  type="radio"
                  className="visually-hidden"
                  name="languageMode"
                  value={value}
                  checked={languageMode === value}
                  onChange={() => setLanguageMode(value)}
                />
                {value === "both" ? <Languages /> : <span className={`flag flag-${value}`} aria-hidden="true" />}
                {label}
              </label>
            ))}
          </div>
          {languageMode === "both" && (
            <span className="field-hint">Upload a separate CV for each language.</span>
          )}
        </fieldset>

        <h3 className="form-divider"><SlidersHorizontal /> Application limits</h3>
        <div className="field-grid-two">
          <div className="field">
            <label htmlFor={thresholdId}>Minimum fit <span className="fit-value">{fitThreshold}%</span></label>
            <input
              id={thresholdId}
              name="fitThreshold"
              type="range"
              min={0}
              max={100}
              step={5}
              value={fitThreshold}
              onChange={(e) => setFitThreshold(Number(e.target.value))}
            />
          </div>

          <div className="field">
            <label htmlFor={limitId}>Daily send limit</label>
            <input
              id={limitId}
              name="dailySendLimit"
              type="text"
              inputMode="numeric"
              pattern="[0-9]+"
              value={String(dailySendLimit)}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D+/g, "");
                const num = digits ? Math.min(500, Math.max(1, Number(digits))) : 1;
                setDailySendLimit(num);
              }}
            />
          </div>
        </div>

        {errorMessage && (
          <div className="inline-alert alert-error" role="alert" tabIndex={-1}>
            <strong>Error:</strong> {errorMessage}
          </div>
        )}

        <div className="form-actions">
          {successMessage && <span className="saved"><CheckCircle2 /> {successMessage}</span>}
          <button type="submit" className="btn btn-primary" disabled={saving}>
            <Save /> {saving ? "Saving…" : "Save profile"}
          </button>
        </div>
      </form>
    </section>
  );
}
