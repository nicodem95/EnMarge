"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { notificationSettingsSchema, reminderDays } from "@/lib/notifications";
import { dayLoad, formatDuration, formatLoad, type Assignment } from "@/lib/demo";

function subscribeInstalled(onChange: () => void) {
  const query = window.matchMedia("(display-mode: standalone)");
  query.addEventListener("change", onChange);
  window.addEventListener("pageshow", onChange);
  return () => {
    query.removeEventListener("change", onChange);
    window.removeEventListener("pageshow", onChange);
  };
}

function isInstalled() {
  return window.matchMedia("(display-mode: standalone)").matches
    || ("standalone" in navigator && navigator.standalone === true);
}

export function PwaSupport() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    let active = true;
    let registration: ServiceWorkerRegistration | undefined;
    const found = () => {
      const worker = registration?.installing;
      worker?.addEventListener("statechange", () => {
        if (active && worker.state === "installed" && navigator.serviceWorker.controller) setWaiting(worker);
      });
    };
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).then((result) => {
      registration = result;
      if (active && result.waiting) setWaiting(result.waiting);
      result.addEventListener("updatefound", found);
    }).catch(() => {
      if (active) setError("Le service d’installation et de notifications n’a pas pu démarrer. Vérifie la connexion puis recharge la page.");
    });
    return () => { active = false; registration?.removeEventListener("updatefound", found); };
  }, []);
  return <>
    {error && <p className="error-banner" role="alert">{error}</p>}
    {waiting && <div className="pwa-update" role="status">
      <span>Une nouvelle version d’En Marge est disponible.</span>
      <button className="secondary-button" onClick={() => {
        if (!window.confirm("Recharger En Marge ? Termine d’abord tes saisies : les formulaires non validés seront fermés.")) return;
        navigator.serviceWorker.addEventListener("controllerchange", () => window.location.reload(), { once: true });
        waiting.postMessage({ type: "ACTIVATE_UPDATE" });
      }}>Mettre à jour</button>
    </div>}
  </>;
}

async function settings(endpoint?: string) {
  const response = await fetch(`/api/notifications${endpoint ? `?endpoint=${encodeURIComponent(endpoint)}` : ""}`, { cache: "no-store" });
  if (!response.ok) throw new Error("Impossible de charger les rappels. Vérifie ta connexion et réessaie.");
  return notificationSettingsSchema.parse(await response.json());
}

async function saveSubscription(subscription: PushSubscription, method: "POST" | "DELETE") {
  const response = await fetch("/api/notifications", {
    method, headers: { "Content-Type": "application/json" },
    body: JSON.stringify(method === "POST" ? subscription.toJSON() : { endpoint: subscription.endpoint }),
  });
  if (!response.ok) {
    throw new Error(method === "POST"
      ? "Impossible d’activer les rappels. Réessaie ; si tu as changé de compte, réinitialise l’abonnement de cet appareil."
      : "Impossible de désactiver les rappels sur le serveur. Réessaie avant de fermer l’app.");
  }
}

function applicationServerKey(value: string) {
  const decoded = atob(value.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(decoded, (character) => character.charCodeAt(0));
}

export function PwaProfile({ userId, assignments, onOpen }: {
  userId: string | null; assignments: Assignment[]; onOpen: (id: string) => void;
}) {
  const installed = useSyncExternalStore(subscribeInstalled, isInstalled, () => false);
  const [ios, setIos] = useState(false);
  const [supported, setSupported] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [configured, setConfigured] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [subscription, setSubscription] = useState<PushSubscription | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [day, setDay] = useState(() => reminderDays(new Date()).today);
  const [retry, setRetry] = useState(0);
  const operation = useRef(false);
  const settingsVersion = useRef(0);

  useEffect(() => {
    let active = true;
    async function refresh() {
      if (operation.current) return;
      const version = ++settingsVersion.current;
      const onIos = /iPad|iPhone|iPod/.test(navigator.userAgent)
        || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      const available = window.isSecureContext && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
      try {
        const registration = available ? await navigator.serviceWorker.getRegistration("/") : undefined;
        const current = await registration?.pushManager.getSubscription() ?? null;
        if (active && version === settingsVersion.current) {
          setIos(onIos);
          setSupported(available);
          setPermission(available ? Notification.permission : "default");
        }
        const config = userId ? await settings(current?.endpoint) : null;
        if (active && version === settingsVersion.current) {
          setSubscription(current);
          setConfigured(config?.configured ?? false);
          setEnabled(Boolean(config?.enabled && (current?.expirationTime == null || current.expirationTime > Date.now())));
          setDay(reminderDays(new Date()).today);
          setError("");
        }
      } catch (failure) {
        if (active && version === settingsVersion.current) setError(failure instanceof Error ? failure.message : "Impossible de charger les rappels.");
      } finally {
        if (active && version === settingsVersion.current) setBusy(false);
      }
    }
    void refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    return () => { active = false; window.removeEventListener("focus", refresh); window.removeEventListener("pageshow", refresh); };
  }, [userId, installed, retry]);

  async function enable() {
    operation.current = true; settingsVersion.current++;
    setBusy(true); setError(""); setMessage("");
    try {
      // Call immediately from the tap: Safari requires a user gesture.
      const granted = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
      setPermission(granted);
      if (granted !== "granted") {
        setMessage(granted === "denied" ? "Autorisation refusée. Les rappels restent consultables ci-dessous." : "Autorisation non accordée. Aucun rappel push n’a été activé.");
        return;
      }
      const registration = await navigator.serviceWorker.getRegistration("/");
      if (!registration?.active) throw new Error("Le service n’est pas prêt. Recharge la page et réessaie.");
      const config = await settings();
      if (!config.publicKey || !config.configured) throw new Error("Les notifications ne sont pas encore configurées sur le serveur.");
      let current = await registration.pushManager.getSubscription();
      if (current && (!enabled || (current.expirationTime !== null && current.expirationTime <= Date.now()))) {
        if (!await current.unsubscribe()) throw new Error("Impossible de renouveler l’abonnement de cet appareil.");
        current = null;
      }
      current ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: applicationServerKey(config.publicKey) });
      setSubscription(current);
      await saveSubscription(current, "POST");
      setEnabled(true);
      setMessage("Rappels activés : programme du jour vers 9 h, veille du dépôt vers 18 h et échéance proche. Aucun envoi entre 22 h et 8 h.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Impossible d’activer les rappels.");
    } finally { operation.current = false; setBusy(false); }
  }

  async function disable() {
    if (!subscription) return;
    operation.current = true; settingsVersion.current++;
    setBusy(true); setError(""); setMessage("");
    try {
      await saveSubscription(subscription, "DELETE");
      setEnabled(false);
      if (!await subscription.unsubscribe()) throw new Error("Les envois sont arrêtés, mais l’abonnement local n’a pas pu être supprimé. Réessaie.");
      setSubscription(null);
      setMessage("Rappels désactivés sur cet appareil.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Impossible de désactiver les rappels.");
    } finally { operation.current = false; setBusy(false); }
  }

  const tomorrow = reminderDays(new Date(`${day}T12:00:00Z`)).tomorrow;
  const reminders = assignments.filter((item) => !item.submittedAt && item.deadline.slice(0, 10) <= tomorrow)
    .sort((a, b) => a.deadline.localeCompare(b.deadline));
  const work = assignments.flatMap((assignment) => assignment.steps
    .filter((step) => !step.done && step.date === day).map((step) => ({ assignment, step })));
  return <div className="pwa-profile">
    {!installed && <section className="pwa-panel" aria-labelledby="install-heading">
      <h2 id="install-heading">En Marge sur ton iPhone</h2>
      <p>Une icône rose sur l’écran d’accueil, et ton carnet qui s’ouvre comme une app.</p>
      <ol><li>Ouvre En Marge dans <strong>Safari</strong>.</li><li>Touche <strong>Partager</strong>, puis <strong>Ajouter à l’écran d’accueil</strong>.</li><li>Si proposé, active <strong>Ouvrir comme app web</strong>, puis touche <strong>Ajouter</strong>.</li></ol>
      <p className="muted">Sur ordinateur ou Android, utilise l’option d’installation du menu de ton navigateur.</p>
    </section>}
    <section className="pwa-panel" aria-labelledby="notifications-heading">
      <h2 id="notifications-heading">Tes rappels</h2>
      <p>Ton programme vers 9 h : étapes à faire, durée prévue et dépôts proches. Un rappel la veille du dépôt vers 18 h, puis environ 2 h avant, même lorsque l’app est fermée.</p>
      <p className="muted">Heure de Paris/Bruxelles. Aucun envoi entre 22 h et 8 h : les rappels rapprochés qui tomberaient la nuit sont avancés au soir. Les horaires peuvent avoir jusqu’à environ 30 minutes de retard ; ils ne sont pas garantis à la minute.</p>
      <p className="muted">Pas de programme push si rien n’est prévu. Les titres restent privés sur l’écran verrouillé. Une échéance modifiée ou un dépôt effectué actualise les prochains rappels.</p>
      {!userId ? <p>Connecte-toi avec Google pour recevoir tes propres rappels.</p>
        : ios && !installed ? <p>Sur iPhone (iOS 16.4 minimum), ajoute d’abord En Marge à l’écran d’accueil, puis ouvre-la depuis son icône.</p>
        : !supported && !busy ? <p>Les notifications ne sont pas disponibles dans ce navigateur. Sur iPhone, vérifie iOS 16.4 minimum et ouvre l’app installée.</p>
        : permission === "denied" ? <p>Les notifications sont refusées. Réactive-les dans les réglages de notifications de l’iPhone ou du navigateur ; aucune nouvelle demande ne sera faite ici.</p>
        : error ? null
        : !configured && !busy ? <p>Les rappels push ne sont pas encore configurés sur le serveur.</p>
        : <button className="primary-button" disabled={busy} onClick={enabled ? disable : enable}>{busy ? "Chargement…" : enabled ? "Désactiver les rappels" : "Activer les rappels sur cet appareil"}</button>}
      {subscription && !enabled && userId && supported && !(ios && !installed) && <button className="secondary-button" disabled={busy} onClick={disable}>Réinitialiser l’abonnement de cet appareil</button>}
      {enabled && permission === "denied" && <button className="secondary-button" disabled={busy} onClick={disable}>Désactiver les rappels sur cet appareil</button>}
      {enabled && !busy && permission === "granted" && <p role="status">Rappels activés sur cet appareil. Une déconnexion arrête ses envois.</p>}
      {error && <><p className="form-error" role="alert">{error}</p><button className="secondary-button" disabled={busy} onClick={() => { setBusy(true); setRetry((value) => value + 1); }}>Réessayer</button></>}
      {message && <p role="status">{message}</p>}
      <h3>Ton programme aujourd’hui</h3>
      <p>{formatLoad(dayLoad(assignments, day))}</p>
      {work.length ? <ul className="reminder-list">{work.map(({ assignment, step }) => <li key={`${assignment.id}-${step.id}`}>
        <button onClick={() => onOpen(assignment.id)}><strong>{step.title}</strong><span>{assignment.title} · {step.durationMinutes ? formatDuration(step.durationMinutes) : "Sans durée estimée"}</span></button>
      </li>)}</ul> : <p>Aucune étape à faire planifiée aujourd’hui.</p>}
      <h3>À surveiller dans ton carnet</h3>
      <p className="muted">Accessible même sans autoriser les notifications.</p>
      {reminders.length ? <ul className="reminder-list">{reminders.map((item) => <li key={item.id}>
        <button onClick={() => onOpen(item.id)}><strong>{item.title}</strong><span>{item.deadline.slice(0, 10) < day ? "Date dépassée" : item.deadline.slice(0, 10) === day ? "Aujourd’hui" : "Demain"} · {item.deadline.slice(11).replace(":", "h")}</span></button>
      </li>)}</ul> : <p>Aucun rendu à déposer aujourd’hui ou demain.</p>}
    </section>
  </div>;
}
