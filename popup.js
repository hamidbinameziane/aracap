document.addEventListener('DOMContentLoaded', async () => {
  const apiKeyInput = document.getElementById('apiKey');
  const saveBtn = document.getElementById('save-btn');
  const captureBtn = document.getElementById('capture-btn');
  const status = document.getElementById('save-status');

  // Load existing key
  const storage = await browser.storage.local.get('googleApiKey');
  if (storage.googleApiKey) {
    apiKeyInput.value = storage.googleApiKey;
  }

  saveBtn.addEventListener('click', async () => {
    const key = apiKeyInput.value.trim();
    if (key) {
      await browser.storage.local.set({ googleApiKey: key });
      status.innerText = 'Key saved successfully!';
      setTimeout(() => status.innerText = '', 3000);
    } else {
      status.innerText = 'Please enter a valid key.';
    }
  });

  captureBtn.addEventListener('click', async () => {
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    
    // Check if we can inject script (not on privileged pages)
    if (tab.url.startsWith('about:') || tab.url.startsWith('chrome:') || tab.url.startsWith('mozilla:')) {
      alert('This extension cannot run on this page.');
      return;
    }

    // Send message to content script to start selection
    try {
      await browser.tabs.sendMessage(tab.id, { type: 'START_SELECTION' });
      window.close(); // Close popup
    } catch (err) {
      // Script might not be loaded yet
      await browser.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content.js']
      });
      await browser.scripting.insertCSS({
        target: { tabId: tab.id },
        files: ['content.css']
      });
      await browser.tabs.sendMessage(tab.id, { type: 'START_SELECTION' });
      window.close();
    }
  });
});
