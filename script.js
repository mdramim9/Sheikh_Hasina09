(() => {
  const SIZE = 1500;
  const FRAME_SRC = "frame.png";

  const canvas = document.getElementById("canvas");
  const ctx = canvas.getContext("2d");
  const fileInput = document.getElementById("fileInput");
  const uploadBtn = document.getElementById("uploadBtn");
  const slider = document.getElementById("zoomSlider");
  const zoomIn = document.getElementById("zoomIn");
  const zoomOut = document.getElementById("zoomOut");
  const resetBtn = document.getElementById("resetBtn");
  const downloadBtn = document.getElementById("downloadBtn");
  const placeholder = document.getElementById("placeholder");
  const errorEl = document.getElementById("error");

  const frame = new Image();
  let frameReady = false;
  frame.onload = () => { frameReady = true; draw(); };
  frame.onerror = () => showError("frame.png লোড হয়নি। ফাইলটি index.html এর পাশেই আছে কিনা দেখুন।");
  frame.src = FRAME_SRC;

  let photo = null;
  let baseScale = 1;   // ছবি ক্যানভাস ভরাট করার স্কেল
  let zoom = 1;        // ব্যবহারকারীর জুম (১ থেকে ৪)
  let offsetX = 0;     // ছবির কেন্দ্রের সরণ
  let offsetY = 0;

  function showError(msg) {
    errorEl.textContent = msg;
    errorEl.hidden = false;
  }

  function draw() {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, SIZE, SIZE);

    if (photo) {
      const s = baseScale * zoom;
      const w = photo.width * s;
      const h = photo.height * s;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(photo, SIZE / 2 + offsetX - w / 2, SIZE / 2 + offsetY - h / 2, w, h);
    }
    if (frameReady) ctx.drawImage(frame, 0, 0, SIZE, SIZE);
  }

  function clampOffset() {
    // ছবি যেন ক্যানভাসের ভেতরে সম্পূর্ণ ফাঁকা না হয়ে যায়
    if (!photo) return;
    const s = baseScale * zoom;
    const maxX = Math.max(0, (photo.width * s - SIZE) / 2);
    const maxY = Math.max(0, (photo.height * s - SIZE) / 2);
    offsetX = Math.min(maxX, Math.max(-maxX, offsetX));
    offsetY = Math.min(maxY, Math.max(-maxY, offsetY));
  }

  function setZoom(z) {
    zoom = Math.min(+slider.max, Math.max(+slider.min, z));
    slider.value = zoom;
    clampOffset();
    draw();
  }

  function loadFile(file) {
    if (!file || !file.type.startsWith("image/")) {
      showError("দয়া করে একটি ছবি নির্বাচন করুন।");
      return;
    }
    errorEl.hidden = true;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      photo = img;
      baseScale = Math.max(SIZE / img.width, SIZE / img.height);
      offsetX = 0; offsetY = 0; zoom = 1;
      slider.value = 1;
      slider.disabled = false;
      resetBtn.disabled = false;
      downloadBtn.disabled = false;
      placeholder.style.display = "none";
      draw();
      URL.revokeObjectURL(url);
    };
    img.onerror = () => showError("ছবিটি লোড করা যায়নি।");
    img.src = url;
  }

  // ---------- UI ইভেন্ট ----------
  uploadBtn.addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", () => loadFile(fileInput.files[0]));
  slider.addEventListener("input", () => setZoom(parseFloat(slider.value)));
  zoomIn.addEventListener("click", () => photo && setZoom(zoom + 0.15));
  zoomOut.addEventListener("click", () => photo && setZoom(zoom - 0.15));
  resetBtn.addEventListener("click", () => {
    offsetX = 0; offsetY = 0; setZoom(1);
  });

  canvas.addEventListener("wheel", (e) => {
    if (!photo) return;
    e.preventDefault();
    setZoom(zoom + (e.deltaY < 0 ? 0.08 : -0.08));
  }, { passive: false });

  // ---------- ড্র্যাগ ও পিঞ্চ জুম ----------
  const pointers = new Map();
  let lastDist = 0;

  function toCanvasScale() {
    return SIZE / canvas.getBoundingClientRect().width;
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (!photo) return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvas.classList.add("dragging");
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      lastDist = Math.hypot(a.x - b.x, a.y - b.y);
    }
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!pointers.has(e.pointerId)) return;
    const prev = pointers.get(e.pointerId);
    const cur = { x: e.clientX, y: e.clientY };
    pointers.set(e.pointerId, cur);

    if (pointers.size === 1) {
      const k = toCanvasScale();
      offsetX += (cur.x - prev.x) * k;
      offsetY += (cur.y - prev.y) * k;
      clampOffset();
      draw();
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (lastDist) setZoom(zoom * (dist / lastDist));
      lastDist = dist;
    }
  });

  function endPointer(e) {
    pointers.delete(e.pointerId);
    lastDist = 0;
    if (pointers.size === 0) canvas.classList.remove("dragging");
  }
  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", endPointer);

  // ---------- ডাউনলোড ----------
  downloadBtn.addEventListener("click", () => {
    try {
      canvas.toBlob((blob) => {
        if (!blob) return showError("ডাউনলোড করা যায়নি।");
        const url = URL.createObjectURL(blob);
        const isInApp = /FBAN|FBAV|Instagram|Messenger/i.test(navigator.userAgent);

        if (isInApp) {
          showError("ডাউনলোড না হলে উপরের ⋮ মেনু থেকে 'Open in Chrome' দিয়ে খুলুন।");
          window.open(url, "_blank");
          return;
        }

        const a = document.createElement("a");
        a.href = url;
        a.download = "dhormoghot-photoframe.png";
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
      }, "image/png");
    } catch (err) {
      showError("লোকাল ফাইল থেকে ডাউনলোড ব্লক হয়েছে। লাইভ লিংক থেকে ওপেন করুন।");
    }
  });

  draw();
})();

