import('./harness.mjs').catch(error => {
  document.getElementById('status').textContent = `Laboratory failed to load: ${error.message}. Check npm ci and the browser console.`;
});
