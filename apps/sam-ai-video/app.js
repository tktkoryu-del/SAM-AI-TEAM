// Shared studio toast helper. Studio actions and account widgets are implemented in workspace.js and studio-enhancements.js.
window.showToast = function(message) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = String(message || "");
  toast.classList.add("show");
  window.clearTimeout(window.__samToastTimer);
  window.__samToastTimer = window.setTimeout(() => toast.classList.remove("show"), 4200);
};
