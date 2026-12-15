(() => {
  "use strict";

  const HONDA_HARD_LIMIT_BYTES = 2 * 1024 * 1024; // 2.00 MB (2,097,152 bytes)

  const PRESETS = {
    "960x468": {
      width: 960,
      height: 468,
      housingLabel: 'LIVE 5" i-MID SCREEN PREVIEW',
      viewportLabel: '5" i-MID Display Viewport',
      help: "Exact 2× multiple of the 480×234 5\" i-MID LCD panel (Civic Mk9, CR-V Mk4). Sharp scaling & fast import."
    },
    "840x468": {
      width: 840,
      height: 468,
      housingLabel: 'LIVE 5" / 8" i-MID SCREEN PREVIEW',
      viewportLabel: '5" / 8" Universal i-MID Viewport',
      help: "Community-favourite ~16:9 fit across both 5\" and 8\" i-MID displays to avoid side cropping."
    },
    "480x234": {
      width: 480,
      height: 234,
      housingLabel: 'LIVE 5" i-MID SCREEN PREVIEW',
      viewportLabel: '5" i-MID Display Viewport',
      help: "1:1 native pixel match to the physical 5\" i-MID screen. Smallest file & instant load."
    },
    "1680x936": {
      width: 1680,
      height: 936,
      housingLabel: 'LIVE 8" i-MID SCREEN PREVIEW',
      viewportLabel: '8" Upper i-MID Display Viewport',
      help: "Crisp high-res fit tailored for larger 8\" upper i-MID screens (9th-Gen Accord, Crosstour & Odyssey)."
    },
    "1920x936": {
      width: 1920,
      height: 936,
      housingLabel: "LIVE i-MID SCREEN PREVIEW (MAX RES)",
      viewportLabel: "i-MID Max-Res Display Viewport",
      help: "Maximum pixel dimensions permitted by Honda owner's manuals before 'File too large' errors."
    }
  };

  // DOM Elements
  const dropzone = document.getElementById("dropzone");
  const dropzoneEmpty = document.getElementById("dropzoneEmpty");
  const sourceBar = document.getElementById("sourceBar");
  const fileInput = document.getElementById("fileInput");
  const changeImageBtn = document.getElementById("changeImageBtn");

  const origNameEl = document.getElementById("origName");
  const origDimsEl = document.getElementById("origDims");
  const origSizeEl = document.getElementById("origSize");

  const canvasStage = document.getElementById("canvasStage");
  const previewCanvas = document.getElementById("previewCanvas");
  const ctx = previewCanvas.getContext("2d", { alpha: false });
  const housingLabelEl = document.getElementById("housingLabel");
  const stagePlaceholder = document.getElementById("stagePlaceholder");
  const stageTitleLabel = document.getElementById("stageTitleLabel");
  const stageRatioLabel = document.getElementById("stageRatioLabel");

  const hudGuideToggle = document.getElementById("hudGuideToggle");
  const hudGuide = document.getElementById("hudGuide");

  const dragHint = document.getElementById("dragHint");
  const zoomSlider = document.getElementById("zoomSlider");
  const zoomReadout = document.getElementById("zoomReadout");
  const resetCropBtn = document.getElementById("resetCropBtn");

  const outDimsEl = document.getElementById("outDims");
  const outSizeEl = document.getElementById("outSize");
  const outFormatEl = document.getElementById("outFormat");
  const statusBadge = document.getElementById("statusBadge");

  const presetSelect = document.getElementById("presetSelect");
  const presetHelp = document.getElementById("presetHelp");
  const fitButtons = Array.from(document.querySelectorAll(".seg-btn[data-fit]"));

  const formatSelect = document.getElementById("formatSelect");
  const jpegControls = document.getElementById("jpegControls");
  const maxSizeSelect = document.getElementById("maxSizeSelect");
  const qualitySlider = document.getElementById("qualitySlider");
  const qualityReadout = document.getElementById("qualityReadout");
  const compressionNote = document.getElementById("compressionNote");

  const filenameInput = document.getElementById("filenameInput");
  const extAddon = document.getElementById("extAddon");
  const charCount = document.getElementById("charCount");
  const downloadBtn = document.getElementById("downloadBtn");
  const downloadBtnText = document.getElementById("downloadBtnText");

  // Application State
  const state = {
    img: null,
    imgUrl: null,
    origFile: null,
    presetKey: "960x468",
    fitMode: "cover", // 'cover' | 'blur' | 'contain' | 'stretch'
    format: "jpeg",   // 'jpeg' | 'bmp'
    maxTargetKB: 500,
    maxQuality: 0.90,
    zoom: 1.0,
    panX: 0, // normalized [-1, 1]
    panY: 0, // normalized [-1, 1]
    isDragging: false,
    dragStartX: 0,
    dragStartY: 0,
    dragStartOffsetX: 0,
    dragStartOffsetY: 0,
    outputBlob: null,
    usedQuality: 0.90,
    encodeSeq: 0
  };

  let encodeTimer = null;

  // Formatting Helpers
  function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function sanitizeFilenameBase(rawName) {
    const withoutExt = rawName.replace(/\.[^/.]+$/, "");
    const cleaned = withoutExt
      .normalize("NFKD")
      .replace(/[^\w\- ]+/g, "")
      .trim()
      .replace(/\s+/g, "_")
      .slice(0, 56);
    return cleaned || "imid_wallpaper";
  }

  function updateFilenameCounter() {
    const ext = state.format === "bmp" ? ".bmp" : ".jpg";
    extAddon.textContent = ext;
    const totalLen = filenameInput.value.length + ext.length;
    charCount.textContent = `${totalLen} / 60`;
  }

  function getTargetDimensions() {
    return PRESETS[state.presetKey] || PRESETS["960x468"];
  }

  // Multi-step 0.5x downsampler to prevent aliasing when shrinking large photos
  function createSteppedCanvas(img, targetDrawW, targetDrawH) {
    let curW = img.naturalWidth;
    let curH = img.naturalHeight;

    if (curW <= targetDrawW * 1.8 && curH <= targetDrawH * 1.8) {
      return img;
    }

    let stepCanvas = document.createElement("canvas");
    let stepCtx = stepCanvas.getContext("2d");
    stepCtx.imageSmoothingEnabled = true;
    stepCtx.imageSmoothingQuality = "high";

    let nextW = Math.max(Math.round(targetDrawW), Math.floor(curW * 0.5));
    let nextH = Math.max(Math.round(targetDrawH), Math.floor(curH * 0.5));
    stepCanvas.width = nextW;
    stepCanvas.height = nextH;
    stepCtx.drawImage(img, 0, 0, nextW, nextH);

    curW = nextW;
    curH = nextH;

    while (curW > targetDrawW * 1.8 || curH > targetDrawH * 1.8) {
      nextW = Math.max(Math.round(targetDrawW), Math.floor(curW * 0.5));
      nextH = Math.max(Math.round(targetDrawH), Math.floor(curH * 0.5));
      if (nextW === curW && nextH === curH) break;
      const tmp = document.createElement("canvas");
      tmp.width = nextW;
      tmp.height = nextH;
      const tmpCtx = tmp.getContext("2d");
      tmpCtx.imageSmoothingEnabled = true;
      tmpCtx.imageSmoothingQuality = "high";
      tmpCtx.drawImage(stepCanvas, 0, 0, curW, curH, 0, 0, nextW, nextH);
      stepCanvas = tmp;
      curW = nextW;
      curH = nextH;
    }

    return stepCanvas;
  }

  function getCoverMetrics(targetW, targetH) {
    const imgW = state.img.naturalWidth;
    const imgH = state.img.naturalHeight;
    const baseScale = Math.max(targetW / imgW, targetH / imgH);
    const drawW = imgW * baseScale * state.zoom;
    const drawH = imgH * baseScale * state.zoom;
    const maxOffsetX = Math.max(0, (drawW - targetW) / 2);
    const maxOffsetY = Math.max(0, (drawH - targetH) / 2);
    const offsetX = state.panX * maxOffsetX;
    const offsetY = state.panY * maxOffsetY;
    const dx = (targetW - drawW) / 2 + offsetX;
    const dy = (targetH - drawH) / 2 + offsetY;
    return { drawW, drawH, maxOffsetX, maxOffsetY, offsetX, offsetY, dx, dy };
  }

  // Render image onto previewCanvas
  function renderCanvas(highQuality = true) {
    const { width: targetW, height: targetH, housingLabel, viewportLabel, help } = getTargetDimensions();

    if (previewCanvas.width !== targetW || previewCanvas.height !== targetH) {
      previewCanvas.width = targetW;
      previewCanvas.height = targetH;
    }
    canvasStage.style.aspectRatio = `${targetW} / ${targetH}`;
    if (housingLabelEl) housingLabelEl.textContent = housingLabel;
    if (stageTitleLabel) stageTitleLabel.textContent = viewportLabel;
    stageRatioLabel.textContent = `${targetW} × ${targetH} px`;
    outDimsEl.textContent = `${targetW} × ${targetH} px`;
    presetHelp.textContent = help;

    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, targetW, targetH);

    if (!state.img) {
      return;
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    const imgW = state.img.naturalWidth;
    const imgH = state.img.naturalHeight;

    if (state.fitMode === "cover") {
      const { drawW, drawH, dx, dy } = getCoverMetrics(targetW, targetH);
      const src = highQuality ? createSteppedCanvas(state.img, drawW, drawH) : state.img;
      ctx.drawImage(src, dx, dy, drawW, drawH);
    } else if (state.fitMode === "contain") {
      const scale = Math.min(targetW / imgW, targetH / imgH);
      const drawW = imgW * scale;
      const drawH = imgH * scale;
      const dx = (targetW - drawW) / 2;
      const dy = (targetH - drawH) / 2;
      const src = highQuality ? createSteppedCanvas(state.img, drawW, drawH) : state.img;
      ctx.drawImage(src, dx, dy, drawW, drawH);
    } else if (state.fitMode === "blur") {
      // Blurred ambient backdrop
      const bgScale = Math.max(targetW / imgW, targetH / imgH) * 1.08;
      const bgW = imgW * bgScale;
      const bgH = imgH * bgScale;
      const bgX = (targetW - bgW) / 2;
      const bgY = (targetH - bgH) / 2;

      ctx.save();
      const blurPx = Math.max(8, Math.round(targetH * 0.04));
      ctx.filter = `blur(${blurPx}px) brightness(0.52)`;
      ctx.drawImage(state.img, bgX, bgY, bgW, bgH);
      ctx.restore();

      // Sharp foreground image
      const fgScale = Math.min(targetW / imgW, targetH / imgH);
      const drawW = imgW * fgScale;
      const drawH = imgH * fgScale;
      const dx = (targetW - drawW) / 2;
      const dy = (targetH - drawH) / 2;
      const src = highQuality ? createSteppedCanvas(state.img, drawW, drawH) : state.img;
      ctx.drawImage(src, dx, dy, drawW, drawH);
    } else if (state.fitMode === "stretch") {
      const src = highQuality ? createSteppedCanvas(state.img, targetW, targetH) : state.img;
      ctx.drawImage(src, 0, 0, targetW, targetH);
    }
  }

  // Promise wrapper for canvas.toBlob (outputs standard Baseline JPEG)
  function canvasToJpegBlob(canvas, quality) {
    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), "image/jpeg", quality);
    });
  }

  // Native 24-bit uncompressed BGR Bitmap (.bmp) encoder
  function canvasToBmpBlob(canvas) {
    const w = canvas.width;
    const h = canvas.height;
    const imageData = ctx.getImageData(0, 0, w, h).data;
    const rowStride = Math.floor((24 * w + 31) / 32) * 4;
    const pixelArraySize = rowStride * h;
    const fileSize = 54 + pixelArraySize;

    const buffer = new ArrayBuffer(fileSize);
    const view = new DataView(buffer);
    const bytes = new Uint8Array(buffer);

    // BITMAPFILEHEADER (14 bytes)
    view.setUint8(0, 0x42); // 'B'
    view.setUint8(1, 0x4d); // 'M'
    view.setUint32(2, fileSize, true);
    view.setUint32(6, 0, true);
    view.setUint32(10, 54, true); // Pixel data offset

    // BITMAPINFOHEADER (40 bytes)
    view.setUint32(14, 40, true); // Header size
    view.setInt32(18, w, true);
    view.setInt32(22, h, true);   // Positive height = standard bottom-up DIB
    view.setUint16(26, 1, true);  // Color planes
    view.setUint16(28, 24, true); // 24 bits per pixel (RGB)
    view.setUint32(30, 0, true);  // BI_RGB (no compression)
    view.setUint32(34, pixelArraySize, true);
    view.setInt32(38, 2835, true); // ~72 DPI
    view.setInt32(42, 2835, true);
    view.setUint32(46, 0, true);
    view.setUint32(50, 0, true);

    // Write bottom-up BGR rows
    for (let y = 0; y < h; y++) {
      const srcRow = h - 1 - y;
      let dstOffset = 54 + y * rowStride;
      let srcOffset = srcRow * w * 4;
      for (let x = 0; x < w; x++) {
        bytes[dstOffset] = imageData[srcOffset + 2];     // Blue
        bytes[dstOffset + 1] = imageData[srcOffset + 1]; // Green
        bytes[dstOffset + 2] = imageData[srcOffset];     // Red
        dstOffset += 3;
        srcOffset += 4;
      }
    }

    return new Blob([buffer], { type: "image/bmp" });
  }

  // Compress & update telemetry
  async function encodeOutput() {
    if (!state.img) return;

    const seq = ++state.encodeSeq;
    renderCanvas(true);

    if (state.format === "bmp") {
      const blob = canvasToBmpBlob(previewCanvas);
      if (seq !== state.encodeSeq) return;
      state.outputBlob = blob;
      outFormatEl.textContent = "24-bit BMP";
      outSizeEl.textContent = formatBytes(blob.size);
      updateStatusBadge(blob.size);
      return;
    }

    // Standard Baseline JPEG with automatic target-budget binary search
    const targetBytes = Math.min(state.maxTargetKB * 1024, HONDA_HARD_LIMIT_BYTES - 32 * 1024);
    let chosenQuality = state.maxQuality;
    let blob = await canvasToJpegBlob(previewCanvas, chosenQuality);
    if (seq !== state.encodeSeq) return;

    if (blob && blob.size > targetBytes) {
      let low = 0.12;
      let high = chosenQuality;
      let bestBlob = null;
      let bestQ = low;

      for (let i = 0; i < 6; i++) {
        const mid = (low + high) / 2;
        const candidate = await canvasToJpegBlob(previewCanvas, mid);
        if (seq !== state.encodeSeq) return;
        if (candidate.size <= targetBytes) {
          bestBlob = candidate;
          bestQ = mid;
          low = mid;
        } else {
          high = mid;
        }
      }

      if (bestBlob) {
        blob = bestBlob;
        chosenQuality = bestQ;
      } else {
        blob = await canvasToJpegBlob(previewCanvas, 0.12);
        if (seq !== state.encodeSeq) return;
        chosenQuality = 0.12;
      }
    }

    state.outputBlob = blob;
    state.usedQuality = chosenQuality;

    const usedPct = Math.round(chosenQuality * 100);
    const maxPct = Math.round(state.maxQuality * 100);
    outFormatEl.textContent = `Baseline JPG (${usedPct}%)`;
    outSizeEl.textContent = formatBytes(blob.size);

    if (usedPct < maxPct) {
      compressionNote.textContent = `Auto-stepped quality to ${usedPct}% to fit under ${state.maxTargetKB} KB target.`;
    } else {
      compressionNote.textContent = "Automatically steps down quality only if needed to stay under your size target.";
    }

    updateStatusBadge(blob.size);
  }

  function scheduleEncode(delayMs = 70) {
    if (encodeTimer) clearTimeout(encodeTimer);
    encodeTimer = setTimeout(() => {
      encodeOutput();
    }, delayMs);
  }

  function updateStatusBadge(byteSize) {
    statusBadge.classList.remove("waiting", "ready", "oversize");
    if (byteSize <= HONDA_HARD_LIMIT_BYTES) {
      statusBadge.classList.add("ready");
      statusBadge.textContent = "i-MID Ready ✓";
      downloadBtn.disabled = false;
      downloadBtnText.textContent = `Download i-MID Wallpaper (${formatBytes(byteSize)})`;
    } else {
      statusBadge.classList.add("oversize");
      statusBadge.textContent = "Over 2 MB Limit!";
      downloadBtn.disabled = false;
      downloadBtnText.textContent = `Download Anyway (${formatBytes(byteSize)} > 2 MB)`;
    }
  }

  function updateInteractiveControlsState() {
    const canCrop = Boolean(state.img) && state.fitMode === "cover";
    zoomSlider.disabled = !canCrop;
    resetCropBtn.disabled = !canCrop || (state.zoom === 1 && state.panX === 0 && state.panY === 0);
    canvasStage.classList.toggle("draggable", canCrop);
    dragHint.textContent = !state.img
      ? "Upload an image to frame & preview"
      : canCrop
        ? "Drag image to pan • Scroll or use slider to zoom"
        : "Switch to 'Fill & Crop' to pan and zoom manually";
  }

  // Load Image File
  function loadFile(file) {
    if (!file || !file.type.startsWith("image/")) {
      alert("Please select a valid image file (JPG, PNG, WebP, etc.).");
      return;
    }

    const nextUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      if (state.imgUrl) {
        URL.revokeObjectURL(state.imgUrl);
      }
      state.img = img;
      state.imgUrl = nextUrl;
      state.origFile = file;
      state.zoom = 1.0;
      state.panX = 0;
      state.panY = 0;
      zoomSlider.value = "100";
      zoomReadout.textContent = "100%";

      // Update UI header & filename
      dropzone.classList.add("has-image");
      dropzoneEmpty.classList.add("hidden");
      sourceBar.classList.remove("hidden");
      stagePlaceholder.classList.add("hidden");

      origNameEl.textContent = file.name;
      origDimsEl.textContent = `${img.naturalWidth} × ${img.naturalHeight} px`;
      origSizeEl.textContent = formatBytes(file.size);

      filenameInput.value = sanitizeFilenameBase(file.name);
      updateFilenameCounter();
      updateInteractiveControlsState();
      encodeOutput();
    };

    img.onerror = () => {
      URL.revokeObjectURL(nextUrl);
      alert("Could not decode that image file in your browser. Please try a JPG, PNG, or WebP image.");
    };

    img.src = nextUrl;
  }

  // Event Listeners: Upload / Drag-Drop / Paste
  dropzone.addEventListener("click", (e) => {
    if (e.target === fileInput) return;
    if (!state.img) {
      fileInput.click();
    }
  });

  dropzone.addEventListener("keydown", (e) => {
    if ((e.key === "Enter" || e.key === " ") && !state.img) {
      e.preventDefault();
      fileInput.click();
    }
  });

  changeImageBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    fileInput.click();
  });

  fileInput.addEventListener("change", () => {
    if (fileInput.files && fileInput.files[0]) {
      loadFile(fileInput.files[0]);
      fileInput.value = "";
    }
  });

  window.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropzone.classList.add("drag-over");
  });

  window.addEventListener("dragleave", (e) => {
    if (!e.relatedTarget) {
      dropzone.classList.remove("drag-over");
    }
  });

  window.addEventListener("drop", (e) => {
    e.preventDefault();
    dropzone.classList.remove("drag-over");
    const file = e.dataTransfer?.files?.[0];
    if (file) loadFile(file);
  });

  window.addEventListener("paste", (e) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) loadFile(file);
        break;
      }
    }
  });

  // Interactive Canvas Drag-to-Pan & Wheel Zoom
  canvasStage.addEventListener("pointerdown", (e) => {
    if (!state.img || state.fitMode !== "cover") return;
    canvasStage.setPointerCapture(e.pointerId);
    state.isDragging = true;
    state.dragStartX = e.clientX;
    state.dragStartY = e.clientY;
    const { width: targetW, height: targetH } = getTargetDimensions();
    const { offsetX, offsetY } = getCoverMetrics(targetW, targetH);
    state.dragStartOffsetX = offsetX;
    state.dragStartOffsetY = offsetY;
  });

  canvasStage.addEventListener("pointermove", (e) => {
    if (!state.isDragging || !state.img || state.fitMode !== "cover") return;
    const rect = canvasStage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const { width: targetW, height: targetH } = getTargetDimensions();
    const { maxOffsetX, maxOffsetY } = getCoverMetrics(targetW, targetH);

    const dCanvasX = (e.clientX - state.dragStartX) * (targetW / rect.width);
    const dCanvasY = (e.clientY - state.dragStartY) * (targetH / rect.height);

    const nextOffsetX = Math.max(-maxOffsetX, Math.min(maxOffsetX, state.dragStartOffsetX + dCanvasX));
    const nextOffsetY = Math.max(-maxOffsetY, Math.min(maxOffsetY, state.dragStartOffsetY + dCanvasY));

    state.panX = maxOffsetX > 0 ? nextOffsetX / maxOffsetX : 0;
    state.panY = maxOffsetY > 0 ? nextOffsetY / maxOffsetY : 0;

    updateInteractiveControlsState();
    renderCanvas(false);
    scheduleEncode(90);
  });

  function endDrag() {
    if (!state.isDragging) return;
    state.isDragging = false;
    scheduleEncode(10);
  }

  canvasStage.addEventListener("pointerup", endDrag);
  canvasStage.addEventListener("pointercancel", endDrag);

  canvasStage.addEventListener(
    "wheel",
    (e) => {
      if (!state.img || state.fitMode !== "cover") return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? 8 : -8;
      const nextVal = Math.max(100, Math.min(300, Number(zoomSlider.value) + delta));
      zoomSlider.value = String(nextVal);
      state.zoom = nextVal / 100;
      zoomReadout.textContent = `${nextVal}%`;
      updateInteractiveControlsState();
      renderCanvas(false);
      scheduleEncode(90);
    },
    { passive: false }
  );

  zoomSlider.addEventListener("input", () => {
    const val = Number(zoomSlider.value);
    state.zoom = val / 100;
    zoomReadout.textContent = `${val}%`;
    updateInteractiveControlsState();
    renderCanvas(false);
    scheduleEncode(80);
  });

  resetCropBtn.addEventListener("click", () => {
    state.zoom = 1.0;
    state.panX = 0;
    state.panY = 0;
    zoomSlider.value = "100";
    zoomReadout.textContent = "100%";
    updateInteractiveControlsState();
    encodeOutput();
  });

  // HUD Guide Toggle
  hudGuideToggle.addEventListener("change", () => {
    hudGuide.classList.toggle("hidden", !hudGuideToggle.checked);
  });

  // Controls: Preset, Fit, Format, Quality, Filename
  function handlePresetChange() {
    state.presetKey = presetSelect.value;
    renderCanvas(true);
    encodeOutput();
  }

  presetSelect.addEventListener("change", handlePresetChange);
  presetSelect.addEventListener("input", handlePresetChange);

  fitButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      fitButtons.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.fitMode = btn.dataset.fit;
      updateInteractiveControlsState();
      encodeOutput();
    });
  });

  formatSelect.addEventListener("change", () => {
    state.format = formatSelect.value;
    jpegControls.classList.toggle("hidden", state.format === "bmp");
    updateFilenameCounter();
    encodeOutput();
  });

  maxSizeSelect.addEventListener("change", () => {
    state.maxTargetKB = Number(maxSizeSelect.value);
    encodeOutput();
  });

  qualitySlider.addEventListener("input", () => {
    const pct = Number(qualitySlider.value);
    state.maxQuality = pct / 100;
    qualityReadout.textContent = `${pct}%`;
    scheduleEncode(70);
  });

  filenameInput.addEventListener("input", () => {
    filenameInput.value = filenameInput.value.replace(/[^\w\- ]+/g, "").slice(0, 56);
    updateFilenameCounter();
  });

  // Download Action
  downloadBtn.addEventListener("click", () => {
    if (!state.outputBlob) return;
    const ext = state.format === "bmp" ? ".bmp" : ".jpg";
    const base = filenameInput.value.trim().replace(/\s+/g, "_") || "imid_wallpaper";
    const finalName = `${base}${ext}`;

    const dlUrl = URL.createObjectURL(state.outputBlob);
    const a = document.createElement("a");
    a.href = dlUrl;
    a.download = finalName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(dlUrl), 2000);
  });

  // Theme Toggle (Light / Dark)
  const themeToggleBtn = document.getElementById("themeToggleBtn");
  const themeToggleLabel = document.getElementById("themeToggleLabel");

  function syncThemeUI() {
    const current = document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
    themeToggleLabel.textContent = current === "light" ? "Dark Mode" : "Light Mode";
  }

  themeToggleBtn.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
    const next = current === "light" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("imid_theme", next);
    } catch (e) {}
    syncThemeUI();
  });

  // Sync DOM controls (handles browser form restoration on soft reload)
  function syncFormControls() {
    state.presetKey = presetSelect.value || "960x468";
    state.format = formatSelect.value || "jpeg";
    state.maxTargetKB = Number(maxSizeSelect.value) || 500;
    const pct = Number(qualitySlider.value) || 90;
    state.maxQuality = pct / 100;
    qualityReadout.textContent = `${pct}%`;
    jpegControls.classList.toggle("hidden", state.format === "bmp");
    hudGuide.classList.toggle("hidden", !hudGuideToggle.checked);
    syncThemeUI();
    updateFilenameCounter();
    updateInteractiveControlsState();
    renderCanvas(true);
    if (state.img) {
      encodeOutput();
    }
  }

  window.addEventListener("pageshow", syncFormControls);

  // Initial Setup
  syncFormControls();
})();
