browser.runtime.onMessage.addListener(async (message, sender) => {
  if (message.type === 'CAPTURE_SELECTED_AREA') {
    try {
      const dataUrl = await browser.tabs.captureVisibleTab(null, { format: 'png' });
      const croppedDataUrl = await cropInOffscreen(dataUrl, message.selection);
      const text = await performOCR(croppedDataUrl);
      return { text: text };
    } catch (error) {
      console.error('Background error:', error);
      return { error: error.message };
    }
  }
});

async function cropInOffscreen(dataUrl, selection) {
  // In Firefox, we can use a hidden iframe or similar if offscreen is not directly supported 
  // but for simplicity and following the plan, we'll try to use a temporary tab or hidden document.
  // Actually, Firefox MV3 supports background pages/scripts directly.
  // We can just create a hidden canvas in the background script if it's a non-service worker background.
  // Since we defined background.scripts in manifest, it's a persistent/non-persistent background page.
  
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      
      const dpr = selection.devicePixelRatio || 1;
      canvas.width = selection.width * dpr;
      canvas.height = selection.height * dpr;

      ctx.drawImage(
        img,
        selection.x * dpr,
        selection.y * dpr,
        selection.width * dpr,
        selection.height * dpr,
        0,
        0,
        selection.width * dpr,
        selection.height * dpr
      );

      resolve(canvas.toDataURL('image/png'));
    };
    img.src = dataUrl;
  });
}

async function performOCR(base64Image) {
  const storage = await browser.storage.local.get('googleApiKey');
  const apiKey = storage.googleApiKey;

  if (!apiKey) {
    throw new Error('Please set your Google Cloud Vision API key in the extension popup.');
  }

  const base64Content = base64Image.split(',')[1];

  const response = await fetch(`https://vision.googleapis.com/v1/images:annotate?key=${apiKey}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      requests: [
        {
          image: {
            content: base64Content
          },
          features: [
            {
              type: 'TEXT_DETECTION'
            }
          ],
          imageContext: {
            languageHints: ['ar']
          }
        }
      ]
    })
  });

  const data = await response.json();

  if (data.error) {
    throw new Error(data.error.message);
  }

  if (data.responses && data.responses[0] && data.responses[0].fullTextAnnotation) {
    return data.responses[0].fullTextAnnotation.text;
  } else {
    return 'No text found in selection.';
  }
}
