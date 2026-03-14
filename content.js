(function() {
  if (window.aracapLoaded) return;
  window.aracapLoaded = true;

  let overlay = null;
  let rect = null;
  let startX, startY;

  function createOverlay() {
    overlay = document.createElement('div');
    overlay.id = 'aracap-overlay';
    document.body.appendChild(overlay);

    overlay.addEventListener('mousedown', startSelection);
  }

  function startSelection(e) {
    startX = e.clientX;
    startY = e.clientY;

    rect = document.createElement('div');
    rect.id = 'aracap-selection-rect';
    rect.style.left = startX + 'px';
    rect.style.top = startY + 'px';
    overlay.appendChild(rect);

    overlay.addEventListener('mousemove', updateSelection);
    overlay.addEventListener('mouseup', endSelection);
  }

  function updateSelection(e) {
    const currentX = e.clientX;
    const currentY = e.clientY;

    const left = Math.min(startX, currentX);
    const top = Math.min(startY, currentY);
    const width = Math.abs(startX - currentX);
    const height = Math.abs(startY - currentY);

    rect.style.left = left + 'px';
    rect.style.top = top + 'px';
    rect.style.width = width + 'px';
    rect.style.height = height + 'px';
  }

  function endSelection(e) {
    overlay.removeEventListener('mousemove', updateSelection);
    overlay.removeEventListener('mouseup', endSelection);

    const selection = {
      x: parseInt(rect.style.left),
      y: parseInt(rect.style.top),
      width: parseInt(rect.style.width),
      height: parseInt(rect.style.height),
      devicePixelRatio: window.devicePixelRatio || 1
    };

    if (selection.width > 5 && selection.height > 5) {
      browser.runtime.sendMessage({
        type: 'CAPTURE_SELECTED_AREA',
        selection: selection
      }).then(response => {
        if (response && response.text) {
          showResultModal(response.text);
        } else if (response && response.error) {
          alert('OCR Error: ' + response.error);
        }
      }).catch(err => {
        console.error('Capture failed:', err);
      });
    }

    removeOverlay();
  }

  function removeOverlay() {
    if (overlay) {
      overlay.remove();
      overlay = null;
      rect = null;
    }
  }

  function showResultModal(text) {
    const existing = document.getElementById('aracap-modal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.id = 'aracap-modal';

    const title = document.createElement('h3');
    title.textContent = 'النتائج المستخرجة (Arabic OCR)';
    modal.appendChild(title);

    const textArea = document.createElement('div');
    textArea.id = 'aracap-modal-text';
    textArea.textContent = text;
    modal.appendChild(textArea);

    const buttonContainer = document.createElement('div');
    buttonContainer.id = 'aracap-modal-buttons';

    const copyBtn = document.createElement('button');
    copyBtn.id = 'aracap-copy-btn';
    copyBtn.textContent = 'نسخ النص';
    copyBtn.onclick = () => {
      navigator.clipboard.writeText(text).then(() => {
        const originalText = copyBtn.textContent;
        copyBtn.textContent = 'تم النسخ!';
        setTimeout(() => copyBtn.textContent = originalText, 2000);
      });
    };

    const closeBtn = document.createElement('button');
    closeBtn.id = 'aracap-close-btn';
    closeBtn.textContent = 'إغلاق';
    closeBtn.onclick = () => modal.remove();

    buttonContainer.appendChild(copyBtn);
    buttonContainer.appendChild(closeBtn);
    modal.appendChild(buttonContainer);

    document.body.appendChild(modal);

    // Simple drag logic (optional but helpful)
    let isDragging = false;
    let offset = [0,0];
    modal.onmousedown = (e) => {
        if (e.target.tagName === 'BUTTON' || e.target.id === 'aracap-modal-text') return;
        isDragging = true;
        offset = [
            modal.offsetLeft - e.clientX,
            modal.offsetTop - e.clientY
        ];
    };
    document.onmousemove = (e) => {
        if (!isDragging) return;
        modal.style.left = (e.clientX + offset[0]) + 'px';
        modal.style.top  = (e.clientY + offset[1]) + 'px';
        modal.style.transform = 'none'; // Disable initial centering transform
    };
    document.onmouseup = () => { isDragging = false; };
  }

  browser.runtime.onMessage.addListener((message) => {
    if (message.type === 'START_SELECTION') {
      createOverlay();
    }
  });
})();
