import { ArrowRight, Check, CircleCheck, CircleDashed } from "lucide-react";
import type { CVLanguage, ProfileBundle } from "../types";

interface ProfileSetupProps {
  bundle: ProfileBundle;
  onChooseCV: (language: CVLanguage) => void;
}

export function ProfileSetup({ bundle, onChooseCV }: ProfileSetupProps) {
  const { profile, readiness } = bundle;
  const steps = [
    {
      label: "Add a target role",
      completedLabel: "Target roles saved",
      done: profile.targetRoles.length > 0,
      action: () => document.getElementById("target-roles")?.focus(),
    },
    ...readiness.requiredLanguages.map(language => ({
      label: language === "en" ? "Upload English CV" : "Upload Spanish CV",
      completedLabel: language === "en" ? "English CV saved" : "Spanish CV saved",
      done: !readiness.missingLanguages.includes(language),
      action: () => onChooseCV(language),
    })),
  ];
  const completed = steps.filter(step => step.done).length;
  return (
    <section className="setup-banner" aria-labelledby="setup-title">
      <div className="setup-progress" aria-live="polite">
        <svg viewBox="0 0 80 80" aria-hidden="true">
          <circle cx="40" cy="40" r="36" />
          <circle cx="40" cy="40" r="36" pathLength={steps.length}
            strokeDasharray={`${completed} ${steps.length}`} />
        </svg>
        {readiness.ready ? <Check size={32} /> : (
          <span>{completed}<span className="progress-total"> / {steps.length}</span></span>
        )}
        <span className="visually-hidden">{readiness.ready ? "All " : ""}setup steps completed</span>
      </div>
      <div className="setup-content">
        <h2 id="setup-title">{readiness.ready ? "Your profile is ready" : "Complete your setup"}</h2>
        {readiness.ready ? (
          <p>You can now evaluate vacancies against your CV.</p>
        ) : (
          <div className="setup-steps">
            {steps.map(step => step.done ? (
              <span key={step.label} className="setup-done">
                <CircleCheck /> {step.completedLabel}
              </span>
            ) : (
              <button type="button" key={step.label} onClick={step.action}>
                <CircleDashed /> {step.label} <ArrowRight />
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
