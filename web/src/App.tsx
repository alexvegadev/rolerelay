import { useCallback, useEffect, useState } from "react";
import {
  ApiError,
  activateCV,
  addBoard,
  createManualVacancy,
  deleteBoard,
  deleteCV,
  deleteVacancy,
  disconnectEmailCredentials,
  evaluateVacancy,
  exitApp,
  fetchApplications,
  fetchBoards,
  fetchEmailSettings,
  fetchModelSettings,
  fetchProfileBundle,
  fetchStatus,
  fetchVacancies,
  pauseWorker,
  queueApplication,
  restoreBackup,
  resumeWorker,
  saveEmailSettings,
  saveModelSettings,
  saveProfile,
  syncBoard,
  testEmailConnection,
  updateApplicationState,
  uploadCV,
} from "./api";
import type { RestoreSummary } from "./api";
import { ApplicationsPanel } from "./components/ApplicationsPanel";
import { BackupRestorePanel } from "./components/BackupRestorePanel";
import { CvManager } from "./components/CvManager";
import { CvPreviewDialog } from "./components/CvPreviewDialog";
import { ExitDialog } from "./components/ExitDialog";
import { ModelSettingsPanel } from "./components/ModelSettingsPanel";
import { ProfileForm } from "./components/ProfileForm";
import { SendingSettingsPanel } from "./components/SendingSettingsPanel";
import { VacanciesPanel } from "./components/VacanciesPanel";
import type {
  AppStatus,
  ApplicationDetail,
  ApplicationState,
  CVDocument,
  CVLanguage,
  EmailSettings,
  JobBoard,
  ManualVacancyInput,
  ModelSettings,
  ProfileBundle,
  ProfileUpdatePayload,
  VacancyWithEvaluation,
} from "./types";

import { ArrowRight, DatabaseBackup, HardDrive, Mail, Save, Sparkles } from "lucide-react";
import { ProfileSetup } from "./components/ProfileSetup";
import { WorkspaceHeader, type ActiveSection } from "./components/WorkspaceHeader";

const pageTitles = {
  profile: "Profile & CVs",
  vacancies: "Vacancies",
  applications: "Applications",
  settings: "Settings",
};

const settingsSections = [
  { key: "sending", title: "Sending account", icon: Mail },
  { key: "model", title: "AI evaluation", icon: Sparkles },
  { key: "backup", title: "Backup & restore", icon: DatabaseBackup },
] as const;

export function App() {
  const [settingsPage, setSettingsPage] = useState<(typeof settingsSections)[number]["key"]>("sending");
  const [section, setSection] = useState<ActiveSection>("profile");
  const [status, setStatus] = useState<AppStatus | null>(null);
  const [bundle, setBundle] = useState<ProfileBundle | null>(null);
  const [boards, setBoards] = useState<JobBoard[]>([]);
  const [vacancies, setVacancies] = useState<VacancyWithEvaluation[]>([]);
  const [applications, setApplications] = useState<ApplicationDetail[]>([]);
  const [modelSettings, setModelSettings] = useState<ModelSettings>({
    provider: "local_heuristic",
    endpointUrl: "",
    model: "",
    hasApiKey: false,
    timeoutSeconds: 45,
  });
  const [emailSettings, setEmailSettings] = useState<EmailSettings>({
    host: "",
    port: 587,
    username: "",
    fromName: "",
    fromEmail: "",
    tlsMode: "starttls",
    hasCredentials: false,
    needsReconnect: false,
    autoSendEnabled: false,
    sendingPaused: false,
    dailySendLimit: 10,
    sentToday: 0,
  });

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);

  const [uploadLanguage, setUploadLanguage] = useState<CVLanguage>("en");
  const [uploadingCV, setUploadingCV] = useState(false);
  const [cvError, setCvError] = useState<string | null>(null);
  const [cvSuccess, setCvSuccess] = useState<string | null>(null);
  const [previewCV, setPreviewCV] = useState<CVDocument | null>(null);

  const [vacBusy, setVacBusy] = useState<string | null>(null);
  const [vacError, setVacError] = useState<string | null>(null);
  const [vacSuccess, setVacSuccess] = useState<string | null>(null);
  const [evaluatingId, setEvaluatingId] = useState<number | null>(null);
  const [syncingBoardId, setSyncingBoardId] = useState<number | null>(null);

  const [appError, setAppError] = useState<string | null>(null);
  const [appSuccess, setAppSuccess] = useState<string | null>(null);
  const [busyAppId, setBusyAppId] = useState<number | null>(null);

  const [savingEmail, setSavingEmail] = useState(false);
  const [testingEmail, setTestingEmail] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [emailSuccess, setEmailSuccess] = useState<string | null>(null);

  const [savingModel, setSavingModel] = useState(false);
  const [modelError, setModelError] = useState<string | null>(null);
  const [modelSuccess, setModelSuccess] = useState<string | null>(null);

  const [restoringBackup, setRestoringBackup] = useState(false);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [backupSuccess, setBackupSuccess] = useState<string | null>(null);
  const [lastRestoreSummary, setLastRestoreSummary] = useState<RestoreSummary | null>(null);

  const [workerError, setWorkerError] = useState<string | null>(null);
  const [workerBusy, setWorkerBusy] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [stoppedMessage, setStoppedMessage] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [st, prof, brds, vacs, apps, mdl, eml] = await Promise.all([
        fetchStatus(),
        fetchProfileBundle(),
        fetchBoards(),
        fetchVacancies(),
        fetchApplications(),
        fetchModelSettings(),
        fetchEmailSettings(),
      ]);
      setStatus(st);
      setBundle(prof);
      setUploadLanguage(prof.readiness.missingLanguages[0] ?? prof.readiness.requiredLanguages[0]);
      setBoards(brds.boards);
      setVacancies(vacs.vacancies);
      setApplications(apps.applications);
      setModelSettings(mdl.settings);
      setEmailSettings(eml.settings);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to connect to RoleRelay backend.");
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshApplications = useCallback(async () => {
    try {
      const res = await fetchApplications();
      setApplications(res.applications);
      setEmailSettings(res.emailSettings);
    } catch {
      // Ignore background refresh transient errors
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (section !== "applications" || stoppedMessage) return;
    const timer = window.setInterval(() => {
      void refreshApplications();
    }, 4000);
    return () => window.clearInterval(timer);
  }, [section, stoppedMessage, refreshApplications]);

  const handleSaveProfile = async (payload: ProfileUpdatePayload) => {
    setSavingProfile(true);
    setProfileError(null);
    setProfileSuccess(null);
    try {
      const updated = await saveProfile(payload);
      setBundle(updated);
      if (updated.profile.languageMode !== bundle?.profile.languageMode) {
        setUploadLanguage(updated.readiness.missingLanguages[0] ?? updated.readiness.requiredLanguages[0]);
      }
      setProfileSuccess("Profile saved.");
      setEmailSettings(prev => ({ ...prev, dailySendLimit: updated.profile.dailySendLimit }));
    } catch (err) {
      setProfileError(err instanceof ApiError ? err.message : "Could not save profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleUploadCV = async (language: CVLanguage, file: File): Promise<boolean> => {
    setUploadingCV(true);
    setCvError(null);
    setCvSuccess(null);
    try {
      const result = await uploadCV(language, file);
      setBundle((prev) => (prev ? { ...prev, cvs: result.cvs, readiness: result.readiness } : prev));
      setCvSuccess(
        `Saved ${result.cv.filename} (${result.cv.language.toUpperCase()} v${result.cv.version}, ${result.cv.extractedChars.toLocaleString()} characters extracted).`
      );
      return true;
    } catch (err) {
      setCvError(err instanceof ApiError ? err.message : "Failed to upload CV.");
      return false;
    } finally {
      setUploadingCV(false);
    }
  };

  const handleActivateCV = async (id: number) => {
    setCvError(null);
    setCvSuccess(null);
    try {
      const result = await activateCV(id);
      setBundle((prev) => (prev ? { ...prev, cvs: result.cvs, readiness: result.readiness } : prev));
      setUploadLanguage(result.cv.language);
      setCvSuccess(`Activated ${result.cv.filename} (v${result.cv.version}).`);
    } catch (err) {
      setCvError(err instanceof ApiError ? err.message : "Failed to activate CV.");
    }
  };

  const handleDeleteCV = async (id: number) => {
    setCvError(null);
    setCvSuccess(null);
    try {
      const result = await deleteCV(id);
      setBundle((prev) => (prev ? { ...prev, cvs: result.cvs, readiness: result.readiness } : prev));
      setCvSuccess("CV version deleted.");
    } catch (err) {
      setCvError(err instanceof ApiError ? err.message : "Failed to delete CV.");
    }
  };

  const handleCreateVacancy = async (input: ManualVacancyInput): Promise<number | null> => {
    setVacError(null);
    setVacSuccess(null);
    setVacBusy("Saving vacancy...");
    try {
      const res = await createManualVacancy(input);
      setVacancies((prev) => {
        const filtered = prev.filter((v) => v.vacancy.id !== res.item.vacancy.id);
        return [res.item, ...filtered];
      });
      setVacSuccess(
        res.deduplicated
          ? `Linked to existing vacancy (${res.matchedBy}) and updated details.`
          : `Saved "${res.item.vacancy.title}" (detected language: ${res.item.vacancy.detectedLanguage.toUpperCase()}).`
      );
      return res.item.vacancy.id;
    } catch (err) {
      setVacError(err instanceof ApiError ? err.message : "Could not save vacancy.");
      return null;
    } finally {
      setVacBusy(null);
    }
  };

  const handleDeleteVacancy = async (id: number) => {
    setVacError(null);
    setVacSuccess(null);
    try {
      await deleteVacancy(id);
      setVacancies((prev) => prev.filter((v) => v.vacancy.id !== id));
      await refreshApplications();
      setVacSuccess("Vacancy deleted.");
    } catch (err) {
      setVacError(err instanceof ApiError ? err.message : "Could not delete vacancy.");
    }
  };

  const handleEvaluateVacancy = async (id: number) => {
    setVacError(null);
    setVacSuccess(null);
    setEvaluatingId(id);
    try {
      const res = await evaluateVacancy(id);
      setVacancies((prev) =>
        prev.map((v) => (v.vacancy.id === res.item.vacancy.id ? res.item : v))
      );
      await refreshApplications();
      setVacSuccess(
        `Evaluated "${res.item.vacancy.title}" — ${res.item.application?.state ?? "updated"}.`
      );
    } catch (err) {
      setVacError(err instanceof ApiError ? err.message : "Evaluation failed.");
    } finally {
      setEvaluatingId(null);
    }
  };

  const handleAddBoard = async (
    provider: "greenhouse" | "lever",
    companyBoard: string,
    displayName: string
  ) => {
    setVacError(null);
    setVacSuccess(null);
    try {
      const res = await addBoard({ provider, companyBoard, displayName });
      setBoards((prev) => {
        const filtered = prev.filter((b) => b.id !== res.board.id);
        return [...filtered, res.board];
      });
      setVacSuccess(`Added ${res.board.provider} board "${res.board.displayName}".`);
    } catch (err) {
      setVacError(err instanceof ApiError ? err.message : "Could not add job board.");
    }
  };

  const handleSyncBoard = async (id: number) => {
    setVacError(null);
    setVacSuccess(null);
    setSyncingBoardId(id);
    try {
      const res = await syncBoard(id);
      setBoards((prev) => prev.map((b) => (b.id === res.board.id ? res.board : b)));
      setVacancies(res.vacancies);
      setVacSuccess(
        `Synced ${res.board.displayName}: ${res.fetched} fetched, ${res.created} new, ${res.deduplicated} deduplicated.`
      );
    } catch (err) {
      setVacError(err instanceof ApiError ? err.message : "Board sync failed.");
    } finally {
      setSyncingBoardId(null);
    }
  };

  const handleDeleteBoard = async (id: number) => {
    setVacError(null);
    setVacSuccess(null);
    try {
      await deleteBoard(id);
      setBoards((prev) => prev.filter((b) => b.id !== id));
      setVacSuccess("Job board removed.");
    } catch (err) {
      setVacError(err instanceof ApiError ? err.message : "Could not remove job board.");
    }
  };

  const handleQueueApplication = async (appId: number, confirmNotSent = false) => {
    setAppError(null);
    setAppSuccess(null);
    setBusyAppId(appId);
    try {
      const res = await queueApplication(appId, confirmNotSent);
      setApplications((prev) =>
        prev.map((a) => (a.application.id === appId ? res.application : a))
      );
      setAppSuccess("Application queued for email dispatch.");
    } catch (err) {
      setAppError(err instanceof ApiError ? err.message : "Could not queue application.");
    } finally {
      setBusyAppId(null);
    }
  };

  const handleUpdateAppState = async (
    appId: number,
    state: ApplicationState,
    reason: string
  ) => {
    setAppError(null);
    setAppSuccess(null);
    setBusyAppId(appId);
    try {
      const res = await updateApplicationState(appId, state, reason);
      setApplications((prev) =>
        prev.map((a) => (a.application.id === appId ? res.application : a))
      );
      setAppSuccess(`Updated status to ${state}.`);
    } catch (err) {
      setAppError(err instanceof ApiError ? err.message : "Could not update status.");
    } finally {
      setBusyAppId(null);
    }
  };

  const handleSaveEmailSettings = async (next: EmailSettings) => {
    setSavingEmail(true);
    setEmailError(null);
    setEmailSuccess(null);
    try {
      const res = await saveEmailSettings(next);
      setEmailSettings(res.settings);
      setBundle(prev => prev ? {
        ...prev, profile: { ...prev.profile, dailySendLimit: res.settings.dailySendLimit },
      } : prev);
      const st = await fetchStatus();
      setStatus(st);
      setEmailSuccess("Sending account settings saved (password stored in OS credential store).");
    } catch (err) {
      setEmailError(err instanceof ApiError ? err.message : "Could not save sending settings.");
    } finally {
      setSavingEmail(false);
    }
  };

  const handleTestEmail = async (recipient: string) => {
    setTestingEmail(true);
    setEmailError(null);
    setEmailSuccess(null);
    try {
      const res = await testEmailConnection(recipient);
      setEmailSuccess(`Test email accepted for ${res.recipient} (${res.messageId}).`);
    } catch (err) {
      setEmailError(err instanceof ApiError ? err.message : "SMTP test failed.");
    } finally {
      setTestingEmail(false);
    }
  };

  const handleDisconnectEmail = async () => {
    setEmailError(null);
    setEmailSuccess(null);
    try {
      const res = await disconnectEmailCredentials();
      setEmailSettings(res.settings);
      setEmailSuccess("Sending credentials removed from OS credential store and auto-send disabled.");
    } catch (err) {
      setEmailError(err instanceof ApiError ? err.message : "Could not remove credentials.");
    }
  };

  const handleSaveModelSettings = async (next: ModelSettings) => {
    setSavingModel(true);
    setModelError(null);
    setModelSuccess(null);
    try {
      const res = await saveModelSettings(next);
      setModelSettings(res.settings);
      setModelSuccess("Evaluation model settings saved.");
    } catch (err) {
      setModelError(err instanceof ApiError ? err.message : "Could not save model settings.");
    } finally {
      setSavingModel(false);
    }
  };

  const handleRestoreBackup = async (file: File): Promise<boolean> => {
    setRestoringBackup(true);
    setBackupError(null);
    setBackupSuccess(null);
    try {
      const res = await restoreBackup(file);
      setLastRestoreSummary(res.summary);
      await loadAll();
      setBackupSuccess(
        res.emailSettings.needsReconnect
          ? `Backup restored (${res.summary.cvCount} CVs, ${res.summary.applicationCount} applications). Reconnect your sending account password in this machine's OS credential store.`
          : `Backup restored (${res.summary.cvCount} CVs, ${res.summary.applicationCount} applications, ${res.summary.evaluationCount} evaluations).`
      );
      return true;
    } catch (err) {
      setBackupError(err instanceof ApiError ? err.message : "Could not restore backup.");
      return false;
    } finally {
      setRestoringBackup(false);
    }
  };

  const handleToggleWorker = async () => {
    if (!status) return;
    setWorkerBusy(true);
    setWorkerError(null);
    try {
      const res = status.worker.paused ? await resumeWorker() : await pauseWorker();
      setStatus((prev) => (prev ? { ...prev, worker: res.worker } : prev));
      setEmailSettings((prev) => ({ ...prev, sendingPaused: res.worker.paused }));
    } catch (err) {
      setWorkerError(err instanceof ApiError ? err.message : "Could not update the worker.");
    } finally {
      setWorkerBusy(false);
    }
  };

  const handleConfirmExit = async () => {
    setExiting(true);
    try {
      const res = await exitApp();
      setExitOpen(false);
      setStoppedMessage(res.message);
    } catch {
      setExitOpen(false);
      setStoppedMessage("RoleRelay has stopped. You can close this browser tab.");
    } finally {
      setExiting(false);
    }
  };

  function navigate(next: ActiveSection) {
    setSection(next);
    if (next === "applications") void refreshApplications();
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  if (stoppedMessage) {
    return (
      <main className="stopped-screen">
        <div className="card stopped-card">
          <h1>RoleRelay stopped</h1>
          <p>{stoppedMessage}</p>
          <p className="muted-meta">
            You can close this tab now. Launch RoleRelay again whenever you want to resume.
          </p>
        </div>
      </main>
    );
  }

  return (
    <div className="app-shell">
      <WorkspaceHeader
        section={section}
        status={status}
        counts={{ vacancies: vacancies.length, applications: applications.length }}
        workerBusy={workerBusy}
        onNavigate={navigate}
        onToggleWorker={handleToggleWorker}
        onExit={() => setExitOpen(true)}
      />

      <main className="main-container">
        {loading && (
          <div className="card" role="status">
            Loading RoleRelay workspace...
          </div>
        )}

        {!loading && loadError && (
          <div className="card inline-alert alert-error" role="alert">
            <div>
              <strong>Error:</strong> {loadError}
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => void loadAll()}>
              Retry
            </button>
          </div>
        )}

        {!loading && bundle && status && (
          <>
            <div className="page-heading">
              <h1>{pageTitles[section]}</h1>
              {section === "profile" && (
                <button className="btn btn-primary" type="submit" form="profile-form" disabled={savingProfile}>
                  <Save /> {savingProfile ? "Saving…" : "Save profile"}
                </button>
              )}
              {section !== "profile" && section !== "settings" && !bundle.readiness.ready && (
                <button className="btn btn-secondary btn-sm" type="button" onClick={() => navigate("profile")}>
                  Complete profile setup <ArrowRight />
                </button>
              )}
            </div>

            {workerError && <div className="inline-alert alert-error" role="alert">{workerError}</div>}
            <div className="profile-workspace" hidden={section !== "profile"}>
              <ProfileSetup
                bundle={bundle}
                onChooseCV={language => {
                  setUploadLanguage(language);
                  document.getElementById("cv-file")?.focus();
                }}
              />
              <div className="workspace-grid profile-grid">
                <ProfileForm
                  profile={bundle.profile}
                  saving={savingProfile}
                  errorMessage={profileError}
                  successMessage={profileSuccess}
                  onEdit={() => {
                    setProfileSuccess(null);
                    setProfileError(null);
                  }}
                  onSave={handleSaveProfile}
                />

                <CvManager
                  languageMode={bundle.profile.languageMode}
                  selectedLanguage={uploadLanguage}
                  onSelectLanguage={setUploadLanguage}
                  onChangeFile={() => {
                    setCvError(null);
                    setCvSuccess(null);
                  }}
                  cvs={bundle.cvs}
                  uploading={uploadingCV}
                  errorMessage={cvError}
                  successMessage={cvSuccess}
                  onUpload={handleUploadCV}
                  onActivate={handleActivateCV}
                  onDelete={handleDeleteCV}
                  onInspect={(cv) => setPreviewCV(cv)}
                />
              </div>
            </div>

            {section === "vacancies" && (
              <VacanciesPanel
                boards={boards}
                vacancies={vacancies}
                busyMessage={vacBusy}
                errorMessage={vacError}
                successMessage={vacSuccess}
                evaluatingId={evaluatingId}
                syncingBoardId={syncingBoardId}
                onCreateVacancy={handleCreateVacancy}
                onDeleteVacancy={handleDeleteVacancy}
                onEvaluateVacancy={handleEvaluateVacancy}
                onAddBoard={handleAddBoard}
                onSyncBoard={handleSyncBoard}
                onDeleteBoard={handleDeleteBoard}
              />
            )}

            {section === "applications" && (
              <ApplicationsPanel
                applications={applications}
                emailSettings={emailSettings}
                errorMessage={appError}
                successMessage={appSuccess}
                busyAppId={busyAppId}
                onRefresh={refreshApplications}
                onBrowseVacancies={() => navigate("vacancies")}
                onQueue={handleQueueApplication}
                onUpdateState={handleUpdateAppState}
                onA2UIUpdated={(updated, message) => {
                  setApplications((prev) =>
                    prev.map((a) => (a.application.id === updated.application.id ? updated : a))
                  );
                  setAppSuccess(message);
                }}
              />
            )}

            {section === "settings" && (
              <div className="settings-layout">
                <nav className="settings-nav" aria-label="Settings sections">
                  {settingsSections.map(({ key, title, icon: Icon }) => (
                    <button key={key} type="button" onClick={() => setSettingsPage(key)}
                      aria-current={settingsPage === key ? "page" : undefined}>
                      <Icon /> {title}
                    </button>
                  ))}
                </nav>
                <div hidden={settingsPage !== "backup"}>
                  <BackupRestorePanel
                    dbPath={status.dbPath}
                    restoring={restoringBackup}
                    errorMessage={backupError}
                    successMessage={backupSuccess}
                    lastSummary={lastRestoreSummary}
                    onRestore={handleRestoreBackup}
                  />
                </div>
                <div hidden={settingsPage !== "sending"}>
                  <SendingSettingsPanel
                    settings={emailSettings}
                    saving={savingEmail}
                    testing={testingEmail}
                    errorMessage={emailError}
                    successMessage={emailSuccess}
                    onSave={handleSaveEmailSettings}
                    onTest={handleTestEmail}
                    onDisconnect={handleDisconnectEmail}
                  />
                </div>
                <div hidden={settingsPage !== "model"}>
                  <ModelSettingsPanel
                    settings={modelSettings}
                    saving={savingModel}
                    errorMessage={modelError}
                    successMessage={modelSuccess}
                    onSave={handleSaveModelSettings}
                  />
                </div>
              </div>
            )}

            <footer className="workspace-footer">
              <span><HardDrive /> Local storage · {status.storageMode}</span>
              <span>
                RoleRelay v{status.version}
                {section === "settings" && <> · Schema v{status.schemaVersion} · {status.address}</>}
              </span>
            </footer>
          </>
        )}
      </main>

      <ExitDialog
        open={exitOpen}
        exiting={exiting}
        onCancel={() => setExitOpen(false)}
        onConfirm={() => void handleConfirmExit()}
      />

      <CvPreviewDialog cv={previewCV} onClose={() => setPreviewCV(null)} />
    </div>
  );
}
