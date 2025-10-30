import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import CodeMirror from "@uiw/react-codemirror";
import { html as htmlLanguage } from "@codemirror/lang-html";
import { css as cssLanguage } from "@codemirror/lang-css";

const AUTOSAVE_DEBOUNCE_MS = 500;
const DEFAULT_PARAMS = [
  { key: "title", value: "Liquid Playground" },
  { key: "description", value: "Pass ?title=Hello to override." },
];

export default function SnippetPlayground({ initialSnippetId }) {
  const [snippet, setSnippet] = useState(null);
  const [activeTab, setActiveTab] = useState("html");
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState(null);
  const [hasCustomSlug, setHasCustomSlug] = useState(false);
  const [previewNonce, setPreviewNonce] = useState(0);
  const [previewParams, setPreviewParams] = useState(() =>
    paramsFromLocation()
  );

  const autosaveTimer = useRef(null);
  const pendingChanges = useRef({});
  const csrfToken = useMemo(
    () => document.querySelector("meta[name='csrf-token']")?.content || "",
    []
  );

  const refreshPreview = useCallback(() => {
    setPreviewNonce((nonce) => nonce + 1);
  }, []);

  useEffect(
    () => () => autosaveTimer.current && clearTimeout(autosaveTimer.current),
    []
  );

  useEffect(() => {
    if (initialSnippetId) {
      fetchSnippet(initialSnippetId);
    } else {
      createSnippet();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSnippetId]);

  useEffect(() => {
    const params = new URLSearchParams();
    previewParams
      .filter((param) => param.key)
      .forEach((param) => params.set(param.key, param.value));

    const query = params.toString();
    const newUrl = `${window.location.pathname}${query ? `?${query}` : ""}`;
    window.history.replaceState({}, "", newUrl);
  }, [previewParams]);

  useEffect(() => {
    if (status === "saved") {
      refreshPreview();
    }
  }, [status, refreshPreview]);

  const fetchSnippet = useCallback(async (identifier) => {
    try {
      setStatus("loading");
      const response = await fetch(
        `/api/snippets/${encodeURIComponent(identifier)}`
      );
      if (!response.ok)
        throw new Error(`Unable to load snippet (${response.status})`);
      const data = await response.json();
      setSnippet(data);
      setStatus("ready");
      setHasCustomSlug(false);
      setError(null);
      refreshPreview();
    } catch (err) {
      setError(err.message);
      setStatus("error");
    }
  }, []);

  const createSnippet = useCallback(async () => {
    try {
      setStatus("loading");
      const response = await fetch("/api/snippets", {
        method: "POST",
        headers: buildHeaders(csrfToken),
        body: JSON.stringify({ snippet: {} }),
      });
      if (!response.ok)
        throw new Error(`Unable to create snippet (${response.status})`);
      const data = await response.json();
      setSnippet(data);
      setStatus("ready");
      setHasCustomSlug(false);
      setError(null);
      refreshPreview();
    } catch (err) {
      setError(err.message);
      setStatus("error");
    }
  }, [csrfToken]);

  const persistChanges = useCallback(async () => {
    if (!snippet) return;

    const changes = pendingChanges.current;
    pendingChanges.current = {};

    if (Object.keys(changes).length === 0) return;

    setStatus("saving");

    try {
      const response = await fetch(
        `/api/snippets/${encodeURIComponent(snippet.id)}`,
        {
          method: "PUT",
          headers: buildHeaders(csrfToken),
          body: JSON.stringify({ snippet: changes }),
        }
      );

      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(
          (payload.errors && payload.errors.join(", ")) ||
            "Unable to save snippet"
        );
      }

      const data = await response.json();
      setSnippet(data);
      setStatus("saved");
      setError(null);
    } catch (err) {
      setError(err.message);
      setStatus("error");
    }
  }, [csrfToken, snippet]);

  const queueAutosave = useCallback(
    (changes) => {
      pendingChanges.current = { ...pendingChanges.current, ...changes };

      if (autosaveTimer.current) clearTimeout(autosaveTimer.current);

      autosaveTimer.current = setTimeout(() => {
        autosaveTimer.current = null;
        persistChanges();
      }, AUTOSAVE_DEBOUNCE_MS);
    },
    [persistChanges]
  );

  const handleFieldChange = useCallback(
    (field, value) => {
      setSnippet((prev) => (prev ? { ...prev, [field]: value } : prev));
      queueAutosave({ [field]: value });
    },
    [queueAutosave]
  );

  const handleTitleChange = useCallback(
    (event) => {
      const value = event.target.value;
      handleFieldChange("title", value);

      if (!hasCustomSlug) {
        const generatedSlug = parameterize(value);
        handleFieldChange("slug", generatedSlug);
      }
    },
    [handleFieldChange, hasCustomSlug]
  );

  const handleSlugChange = useCallback(
    (event) => {
      setHasCustomSlug(true);
      handleFieldChange("slug", parameterize(event.target.value));
    },
    [handleFieldChange]
  );

  const handleEditorChange = useCallback(
    (field) => (value) => handleFieldChange(field, value),
    [handleFieldChange]
  );

  const handleAddParam = useCallback(() => {
    setPreviewParams((params) => [...params, { key: "", value: "" }]);
  }, []);

  const handleParamChange = useCallback((index, key, value) => {
    setPreviewParams((params) => {
      const next = [...params];
      next[index] = { ...next[index], [key]: value };
      return next;
    });
  }, []);

  const handleRemoveParam = useCallback((index) => {
    setPreviewParams((params) => params.filter((_, idx) => idx !== index));
  }, []);

  const previewQuery = useMemo(() => {
    const params = new URLSearchParams();
    previewParams
      .filter(({ key }) => key)
      .forEach(({ key, value }) => params.set(key, value));
    return params.toString();
  }, [previewParams]);

  useEffect(() => {
    if (snippet) {
      refreshPreview();
    }
  }, [previewQuery, refreshPreview, snippet]);

  const previewSrc = useMemo(() => {
    if (!snippet) return "about:blank";
    const identifier = snippet.slug || snippet.id;
    const base = `/render/${encodeURIComponent(identifier)}`;
    const nonceParam = `_=${previewNonce}`;
    if (previewQuery && previewQuery.length > 0) {
      return `${base}?${previewQuery}&${nonceParam}`;
    }
    return `${base}?${nonceParam}`;
  }, [previewNonce, previewQuery, snippet]);

  const shareUrl = useMemo(() => {
    if (!snippet) return "";
    const identifier = snippet.slug || snippet.id;
    const params = previewQuery ? `?${previewQuery}` : "";
    return `${window.location.origin}/t/${encodeURIComponent(
      identifier
    )}${params}`;
  }, [previewQuery, snippet]);

  const statusMessage = useMemo(() => {
    switch (status) {
      case "loading":
        return "Loading snippet...";
      case "saving":
        return "Saving...";
      case "saved":
        return "All changes saved.";
      case "error":
        return error || "An error occurred.";
      default:
        return "";
    }
  }, [error, status]);

  if (!snippet) {
    return (
      <div className="w-full min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
        <p className="text-sm text-slate-300">
          {statusMessage || "Loading..."}
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-6 py-6 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:gap-6">
            <div>
              <label className="block text-xs uppercase tracking-wide text-slate-400">
                Title
              </label>
              <input
                className="mt-1 w-72 rounded border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-400/40"
                value={snippet.title || ""}
                onChange={handleTitleChange}
              />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wide text-slate-400">
                Slug
              </label>
              <input
                className="mt-1 w-60 rounded border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-400/40"
                value={snippet.slug || ""}
                onChange={handleSlugChange}
              />
            </div>
          </div>
          <div className="flex flex-col items-start gap-2 md:items-end">
            <p className="text-xs font-medium text-slate-400">
              {statusMessage}
            </p>
            {error && <p className="text-xs text-red-400">{error}</p>}
            {shareUrl && (
              <a
                href={shareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-indigo-300 underline hover:text-indigo-200">
                Open shareable URL
              </a>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto grid min-h-[calc(100vh-5rem)] max-w-7xl grid-rows-[auto,1fr] gap-6 px-6 py-6 lg:grid-cols-2 lg:grid-rows-1">
        <section className="flex flex-col rounded-lg border border-slate-800 bg-slate-900/70">
          <div className="flex border-b border-slate-800 text-sm font-medium">
            <button
              type="button"
              className={`cursor-pointer w-100 px-4 py-3 ${
                activeTab === "html"
                  ? "bg-slate-900 text-indigo-300"
                  : "text-slate-400 hover:text-slate-200"
              }`}
              onClick={() => setActiveTab("html")}>
              HTML
            </button>
            <button
              type="button"
              className={`cursor-pointer w-100 px-4 py-3 ${
                activeTab === "css"
                  ? "bg-slate-900 text-indigo-300"
                  : "text-slate-400 hover:text-slate-200"
              }`}
              onClick={() => setActiveTab("css")}>
              CSS
            </button>
          </div>

          <div className="overflow-hidden min-h-[500px] w-full">
            {activeTab === "html" && (
              <CodeMirror
                value={snippet.html_content || ""}
                height="500px"
                theme="dark"
                lineNumbers={true}
                extensions={[htmlLanguage()]}
                onChange={handleEditorChange("html_content")}
              />
            )}
            {activeTab === "css" && (
              <CodeMirror
                value={snippet.css_content || ""}
                height="500px"
                theme="dark"
                lineNumbers={true}
                extensions={[cssLanguage()]}
                onChange={handleEditorChange("css_content")}
              />
            )}
          </div>
        </section>

        <section className="flex flex-col gap-4">
          <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-4">
            <h2 className="text-sm font-semibold text-slate-200">
              Preview Parameters
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Values populate Liquid variables. They also sync to the page URL.
            </p>
            <div className="mt-4 flex flex-col gap-3">
              {previewParams.map((param, index) => (
                <div key={`param-${index}`} className="flex items-center gap-2">
                  <input
                    className="w-48 rounded border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-400/40"
                    placeholder="key"
                    value={param.key}
                    onChange={(event) =>
                      handleParamChange(index, "key", event.target.value)
                    }
                  />
                  <input
                    className="flex-1 rounded border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-400/40"
                    placeholder="value"
                    value={param.value}
                    onChange={(event) =>
                      handleParamChange(index, "value", event.target.value)
                    }
                  />
                  <button
                    type="button"
                    className="rounded border border-transparent px-2 py-2 text-xs text-slate-400 hover:text-red-300"
                    onClick={() => handleRemoveParam(index)}
                    aria-label="Remove parameter">
                    ✕
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={handleAddParam}
                className="mt-1 self-start rounded border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:border-indigo-400 hover:text-indigo-200">
                Add parameter
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-hidden rounded-lg border border-slate-800 bg-white shadow-inner">
            <iframe
              key={previewSrc}
              src={previewSrc}
              title="Snippet preview"
              className="h-full w-full"
              sandbox="allow-same-origin allow-popups allow-forms"
            />
          </div>
        </section>
      </main>
    </div>
  );
}

function paramsFromLocation() {
  const params = new URLSearchParams(window.location.search);
  const entries = Array.from(params.entries()).map(([key, value]) => ({
    key,
    value,
  }));
  return entries.length > 0 ? entries : DEFAULT_PARAMS;
}

function parameterize(value) {
  return value
    .toString()
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60);
}

function buildHeaders(csrfToken) {
  return {
    "Content-Type": "application/json",
    Accept: "application/json",
    ...(csrfToken ? { "X-CSRF-Token": csrfToken } : {}),
  };
}
