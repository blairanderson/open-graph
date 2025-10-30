import React from "react";
import { createRoot } from "react-dom/client";
import SnippetPlayground from "./SnippetPlayground.jsx";

const ROOT_KEY = "__snippet_playground_root";

export function mount(el) {
  if (!el) return;

  const existingRoot = el[ROOT_KEY];
  const root = existingRoot || createRoot(el);

  if (!existingRoot) {
    el[ROOT_KEY] = root;
  }

  const initialSnippetId = el.dataset.snippetId || null;

  root.render(<SnippetPlayground initialSnippetId={initialSnippetId} />);
}

document.addEventListener("turbo:before-cache", () => {
  const el = document.getElementById("snippet-playground");

  if (el?.[ROOT_KEY]) {
    el[ROOT_KEY].unmount();
    delete el[ROOT_KEY];
  }
});
