import { useEffect, useMemo, useState } from "react";
import "./App.css";
import {
  connectProvider,
  disconnectProvider,
  fetchLogs,
  fetchConnectionStatus,
  runAutomation,
} from "./api";

const PROVIDERS = ["mock", "square", "stripe"];

function formatDate(value) {
  if (!value) return "-";
  return new Date(value).toLocaleString();
}

function ConnectionPanel({
  providerName,
  setProviderName,
  apiKey,
  setApiKey,
  baseUrl,
  setBaseUrl,
  onConnect,
  onDisconnect,
  connectionStatus,
  isBusy,
}) {
  const isConnected = connectionStatus.connectedProviders?.some(
    (item) => item.providerName === providerName,
  );
  const connectedRecord = connectionStatus.connectedProviders?.find(
    (item) => item.providerName === providerName,
  );

  return (
    <section className="card">
      <h2>API Connection</h2>
      <p className="muted">
        Paste your scheduling API key. Keys are encrypted server-side before storage.
      </p>
      <div className="grid">
        <label>
          Provider
          <select value={providerName} onChange={(event) => setProviderName(event.target.value)}>
            {PROVIDERS.map((provider) => (
              <option key={provider} value={provider}>
                {provider}
              </option>
            ))}
          </select>
        </label>
        <label>
          API Key
          <input
            type="password"
            value={apiKey}
            onChange={(event) => setApiKey(event.target.value)}
            placeholder="Paste API key"
          />
        </label>
        <label>
          Base URL (optional)
          <input
            type="text"
            value={baseUrl}
            onChange={(event) => setBaseUrl(event.target.value)}
            placeholder="https://api.vendor.com"
          />
        </label>
      </div>
      <div className="row">
        <button onClick={onConnect} disabled={isBusy || !apiKey.trim()}>
          Connect API
        </button>
        <button
          className="secondary"
          onClick={() => {
            window.location.href = "/api/square/connect";
          }}
          disabled={isBusy}
        >
          Connect Square
        </button>
        <button className="secondary" onClick={onDisconnect} disabled={isBusy || !isConnected}>
          Disconnect
        </button>
      </div>
      <div className="status">
        <strong>Status:</strong>{" "}
        {isConnected ? (
          <span className="ok">Connected</span>
        ) : (
          <span className="warn">Not connected for selected provider</span>
        )}
      </div>
      {isConnected && (
        <p className="muted small">
          Connected at: {formatDate(connectedRecord.connectedAt)} {connectedRecord.baseUrl ? `| ${connectedRecord.baseUrl}` : ""}
        </p>
      )}
    </section>
  );
}

function AutomationPanel({
  providerName,
  firstWaveCount,
  setFirstWaveCount,
  secondWaveDelayMinutes,
  setSecondWaveDelayMinutes,
  onRun,
  isBusy,
}) {
  return (
    <section className="card">
      <h2>Schedule Scanner Bot</h2>
      <p className="muted">
        Pull schedule, detect open slots, match likely overdue clients, and send notification waves.
      </p>
      <div className="grid">
        <label>
          Provider
          <select value={providerName} onChange={() => {}} disabled>
            <option value={providerName}>{providerName}</option>
          </select>
        </label>
        <label>
          First Wave Targets / Slot
          <input
            type="number"
            min="1"
            value={firstWaveCount}
            onChange={(event) => setFirstWaveCount(event.target.value)}
          />
        </label>
        <label>
          Second Wave Delay (minutes)
          <input
            type="number"
            min="1"
            value={secondWaveDelayMinutes}
            onChange={(event) => setSecondWaveDelayMinutes(event.target.value)}
          />
        </label>
      </div>
      <button onClick={onRun} disabled={isBusy}>
        Run Automation Cycle
      </button>
    </section>
  );
}

function ResultsPanel({ result }) {
  if (!result) {
    return (
      <section className="card">
        <h2>Automation Output</h2>
        <p className="muted">Run a cycle to view detected slots and targeted clients.</p>
      </section>
    );
  }

  return (
    <section className="card">
      <h2>Automation Output</h2>
      <div className="stats">
        <span>Total Slots: {result.totalSlots}</span>
        <span>Open Slots: {result.openSlots?.length ?? 0}</span>
        <span>Booked Slots: {result.bookedSlots?.length ?? 0}</span>
        <span>Overdue Clients: {result.overdueClients?.length ?? 0}</span>
      </div>

      <h3>Open Slot Targeting</h3>
      {(result.slotOutcomes || []).map((outcome) => (
        <div className="slot" key={outcome.slot.id}>
          <h4>
            {outcome.slot.id} - {outcome.slot.serviceType}
          </h4>
          <p className="muted">
            {formatDate(outcome.slot.start)} to {formatDate(outcome.slot.end)}
          </p>
          <p>
            First Wave Targets:{" "}
            {outcome.firstWaveTargets.length
              ? outcome.firstWaveTargets.map((client) => `${client.clientName} (${client.score})`).join(", ")
              : "None"}
          </p>
          <p>
            Overdue Candidate Pool:{" "}
            {outcome.overdueCandidates.length
              ? outcome.overdueCandidates.map((client) => client.clientName).join(", ")
              : "None"}
          </p>
          <p>Second Wave Scheduled: {outcome.secondWaveScheduled ? "Yes" : "No"}</p>
        </div>
      ))}
    </section>
  );
}

function LogsPanel({ logs }) {
  return (
    <section className="card">
      <h2>System Logs</h2>
      <p className="muted">Includes API connection status, slot detection, and targeted clients.</p>
      <div className="logs">
        {logs.length === 0 ? (
          <p className="muted">No logs yet.</p>
        ) : (
          logs.map((entry, index) => (
            <pre key={`${entry.timestamp}-${index}`}>
              [{entry.timestamp}] {entry.type}: {entry.message}
              {"\n"}
              {JSON.stringify(entry.data)}
            </pre>
          ))
        )}
      </div>
    </section>
  );
}

function App() {
  const [providerName, setProviderName] = useState("mock");
  const [apiKey, setApiKey] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [firstWaveCount, setFirstWaveCount] = useState("3");
  const [secondWaveDelayMinutes, setSecondWaveDelayMinutes] = useState("30");
  const [connectionStatus, setConnectionStatus] = useState({ connectedProviders: [] });
  const [automationResult, setAutomationResult] = useState(null);
  const [logs, setLogs] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const busyLabel = useMemo(() => (busy ? "Working..." : ""), [busy]);

  async function refreshStatusAndLogs() {
    const [statusResponse, logResponse] = await Promise.all([
      fetchConnectionStatus(),
      fetchLogs(150),
    ]);
    setConnectionStatus(statusResponse);
    setLogs(logResponse.logs || []);
  }

  useEffect(() => {
    refreshStatusAndLogs().catch((err) => setError(err.message));
  }, []);

  async function handleConnect() {
    setBusy(true);
    setError("");
    try {
      await connectProvider({
        providerName,
        apiKey: apiKey.trim(),
        baseUrl: baseUrl.trim(),
      });
      await refreshStatusAndLogs();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDisconnect() {
    setBusy(true);
    setError("");
    try {
      await disconnectProvider(providerName);
      await refreshStatusAndLogs();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleRunAutomation() {
    setBusy(true);
    setError("");
    try {
      const response = await runAutomation({
        providerName,
        firstWaveCount: Number(firstWaveCount),
        secondWaveDelayMinutes: Number(secondWaveDelayMinutes),
      });
      setAutomationResult(response);
      await refreshStatusAndLogs();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="container">
      <header>
        <h1>Open Slot Filler</h1>
        <p className="muted">
          Automatically fills open schedule slots using historical behavior and overdue detection.
        </p>
        {busyLabel && <p className="muted">{busyLabel}</p>}
        {error && <p className="error">{error}</p>}
      </header>

      <ConnectionPanel
        providerName={providerName}
        setProviderName={setProviderName}
        apiKey={apiKey}
        setApiKey={setApiKey}
        baseUrl={baseUrl}
        setBaseUrl={setBaseUrl}
        onConnect={handleConnect}
        onDisconnect={handleDisconnect}
        connectionStatus={connectionStatus}
        isBusy={busy}
      />

      <AutomationPanel
        providerName={providerName}
        firstWaveCount={firstWaveCount}
        setFirstWaveCount={setFirstWaveCount}
        secondWaveDelayMinutes={secondWaveDelayMinutes}
        setSecondWaveDelayMinutes={setSecondWaveDelayMinutes}
        onRun={handleRunAutomation}
        isBusy={busy}
      />

      <ResultsPanel result={automationResult} />
      <LogsPanel logs={logs} />
    </main>
  );
}

export default App;
