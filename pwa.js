(() => {
  'use strict';
  const install = document.getElementById('installAppBtn');
  const instructions = document.getElementById('installHelp');
  const status = document.getElementById('offlineStatus');
  const updateNotice = document.getElementById('updateNotice');
  const updateButton = document.getElementById('updateAppBtn');
  const standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  let installPrompt = null;
  let registration = null;
  let offlineReady = false;
  let reloading = false;

  // The script-based Windows installer also opens this page from file://.
  if (!/^https?:$/.test(location.protocol)) return;
  install.hidden = standalone();

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPrompt = event;
    install.hidden = standalone();
  });
  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    install.hidden = true;
    instructions.close();
  });
  install.addEventListener('click', async () => {
    if (!installPrompt) return instructions.showModal();
    const prompt = installPrompt;
    installPrompt = null;
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === 'accepted') install.hidden = true;
    } catch (_) {
      instructions.showModal();
    }
  });
  document.getElementById('closeInstallHelp').addEventListener('click', () => instructions.close());

  function updateStatus() {
    status.textContent = offlineReady
      ? (navigator.onLine ? 'Ready offline' : 'Offline · ready')
      : (navigator.onLine ? 'Online mode' : 'Offline');
  }
  window.addEventListener('online', updateStatus);
  window.addEventListener('offline', updateStatus);
  updateStatus();
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;

  function showUpdate() {
    updateNotice.hidden = !registration.waiting || !navigator.serviceWorker.controller;
  }
  updateButton.addEventListener('click', () => {
    if (!registration || !registration.waiting) return;
    if (!window.confirm('Save your recipe and export any photo you want to keep before updating. Reload Open Foto Touch now?')) return;
    reloading = true;
    updateButton.disabled = true;
    registration.waiting.postMessage('activate-update');
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // Another window can activate an update. Only reload after this window's consent.
    if (reloading) window.location.reload();
  });

  window.addEventListener('load', async () => {
    try {
      registration = await navigator.serviceWorker.register('./service-worker.js', { updateViaCache: 'none' });
      showUpdate();
      registration.addEventListener('updatefound', () => {
        const worker = registration.installing;
        if (worker) worker.addEventListener('statechange', () => {
          if (worker.state === 'installed') showUpdate();
        });
      });
      await navigator.serviceWorker.ready;
      offlineReady = true;
      updateStatus();
      // Check on return to the app, without disturbing an in-progress edit.
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && navigator.onLine) registration.update().catch(() => {});
      });
    } catch (_) {
      // Editing still works online if offline storage is unavailable or full.
      updateStatus();
    }
  });
})();
