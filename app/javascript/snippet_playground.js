import * as SnippetPlayground from "apps/snippet_playground";

const MOUNT_ID = "snippet-playground";

document.addEventListener("turbo:load", () => {
  const mountEl = document.getElementById(MOUNT_ID);

  if (mountEl) {
    SnippetPlayground.mount(mountEl);
  }
});
