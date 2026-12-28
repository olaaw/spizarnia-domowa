import { GEMINI_KEY_STORAGE, LOCATIONS } from "./constants.js";
import {
  findMatchingProduct,
  getPreferredLocation,
  guessCategoryByName,
  migrateCategoryName
} from "./domain.js";
import { callGeminiUnified } from "./gemini.js";
import {
  captureVideoFrameDataUrl,
  compressImage,
  escapeHtml,
  formatNum,
  getDefaultLocationForCategory,
  getStepForUnit,
  loadScriptOnce,
  normSimple,
  uid
} from "./utils.js";

export function createBarcodeScannerController({
  getState,
  getProductById,
  saveState,
  renderAll,
  openModal,
  closeModal,
  openProductModal,
  showToast
}) {
  let barcodeStream = null;
  let barcodeScanTimer = null;
  let barcodeScanning = false;
  let barcodeTorchOn = false;
  let barcodeZxingReader = null;
  let barcodeLastScannedEan = "";
  let barcodeLastScannedAt = 0;
  let barcodeBatchItems = [];
  let barcodeResumeHandler = null;

  function playBarcodeBeep() {
    try {
      if (navigator.vibrate) navigator.vibrate(60);
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = 880;
      gain.gain.value = 0.08;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.09);
      setTimeout(() => ctx.close().catch(() => {}), 200);
    } catch {}
  }

  function stopBarcodeScanner() {
    barcodeScanning = false;
    barcodeTorchOn = false;
    if (barcodeScanTimer) {
      clearTimeout(barcodeScanTimer);
      barcodeScanTimer = null;
    }
    if (barcodeZxingReader) {
      try {
        barcodeZxingReader.reset();
      } catch {}
      barcodeZxingReader = null;
    }
    if (barcodeStream) {
      barcodeStream.getTracks().forEach((t) => t.stop());
      barcodeStream = null;
    }
    const video = document.getElementById("barcode-video");
    if (video) video.srcObject = null;
    const torchBtn = document.getElementById("btn-barcode-torch");
    if (torchBtn) {
      torchBtn.classList.add("hidden");
      torchBtn.classList.remove("active");
      torchBtn.textContent = "🔦 Latarka";
    }
  }

  function renderBarcodeBatchLog() {
    const logEl = document.getElementById("barcode-batch-log");
    if (!logEl) return;
    if (barcodeBatchItems.length === 0) {
      logEl.classList.add("hidden");
      logEl.innerHTML = "";
      return;
    }
    logEl.classList.remove("hidden");
    logEl.innerHTML = `
      <div class="barcode-batch-header">🔁 Zeskanowano w serii: ${barcodeBatchItems.length}</div>
      ${barcodeBatchItems
        .map(
          (b) => `
          <div class="barcode-batch-row">
            <span>✅ <strong>${escapeHtml(b.name)}</strong> <span class="muted">(${escapeHtml(b.note)})</span></span>
            <button type="button" class="icon-btn" data-batch-edit="${b.productId}" title="Edytuj produkt">✏️</button>
          </div>`
        )
        .join("")}
    `;
  }

  function findProductByEan(cleanEan) {
    if (!cleanEan) return null;
    return getState().products.find((p) => p.ean && String(p.ean).replace(/\D/g, "") === cleanEan) || null;
  }

  function addOneUnitToExistingProduct(prod) {
    if (!prod) return "";
    if (prod.mode === "status") {
      prod.status = "ok";
      saveState();
      renderAll();
      return "ustawiono 🟢 Mam";
    }
    const loc = getPreferredLocation(prod);
    const step = prod.unit === "szt." ? 1 : getStepForUnit(prod.unit);
    if (!prod.stock) prod.stock = { lodowka: 0, kuchnia: 0, spizarnia: 0, zamrazarka: 0 };
    prod.stock[loc] = Number(((Number(prod.stock[loc]) || 0) + step).toFixed(2));
    saveState();
    renderAll();
    const locMeta = LOCATIONS.find((l) => l.id === loc);
    return `+${formatNum(step)} ${prod.unit} → ${locMeta ? locMeta.label : loc}`;
  }

  function scheduleBatchResume(statusText) {
    const statusEl = document.getElementById("barcode-status");
    if (statusEl && statusText) statusEl.textContent = statusText;
    setTimeout(() => {
      const modal = document.getElementById("modal-barcode");
      if (modal && !modal.classList.contains("hidden") && typeof barcodeResumeHandler === "function") {
        barcodeResumeHandler();
      }
    }, 1300);
  }

  async function lookupBarcodeOpenFoodFacts(ean) {
    const cleanEan = String(ean || "").replace(/\D/g, "");
    if (cleanEan.length < 6) {
      showToast("Wpisz poprawny kod kreskowy (min. 6 cyfr)");
      return;
    }
    const now = Date.now();
    if (cleanEan === barcodeLastScannedEan && now - barcodeLastScannedAt < 2000) {
      return;
    }
    barcodeLastScannedEan = cleanEan;
    barcodeLastScannedAt = now;
    playBarcodeBeep();

    const state = getState();
    const isBatch = Boolean(document.getElementById("barcode-batch-mode")?.checked);
    const statusEl = document.getElementById("barcode-status");
    const matchBox = document.getElementById("barcode-match-box");
    if (matchBox) {
      matchBox.classList.add("hidden");
      matchBox.innerHTML = "";
    }

    const existing = findProductByEan(cleanEan);
    if (existing) {
      if (isBatch) {
        const note = addOneUnitToExistingProduct(existing);
        barcodeBatchItems.unshift({ productId: existing.id, name: existing.name, note });
        renderBarcodeBatchLog();
        showToast(`✅ ${existing.name} (${note})`);
        scheduleBatchResume(`✅ Dodano: ${existing.name} — skanuj kolejny kod...`);
        return;
      }
      if (statusEl) statusEl.textContent = `✅ Rozpoznano produkt z Twojej Spiżarni (EAN ${cleanEan})`;
      if (matchBox) {
        const loc = getPreferredLocation(existing);
        const locMeta = LOCATIONS.find((l) => l.id === loc);
        const addLabel =
          existing.mode === "status"
            ? "🟢 Oznacz jako Mam"
            : `+${formatNum(existing.unit === "szt." ? 1 : getStepForUnit(existing.unit))} ${existing.unit} (${locMeta ? locMeta.label : loc})`;
        matchBox.classList.remove("hidden");
        matchBox.innerHTML = `
          <div class="barcode-match-card">
            <div>
              <strong>✅ Masz już w Spiżarni: ${escapeHtml(existing.name)}</strong>
              <div class="muted" style="font-size:0.8rem">${escapeHtml(existing.category)}</div>
            </div>
            <div class="barcode-match-actions">
              <button type="button" class="btn btn-sm btn-primary" data-barcode-action="add-existing" data-prod-id="${existing.id}">${escapeHtml(addLabel)}</button>
              <button type="button" class="btn btn-sm btn-secondary" data-barcode-action="edit-existing" data-prod-id="${existing.id}">✏️ Edytuj</button>
              <button type="button" class="btn btn-sm btn-secondary" data-barcode-action="resume-scan">📷 Skanuj inny</button>
            </div>
          </div>
        `;
      }
      return;
    }

    if (statusEl) statusEl.textContent = `⏳ Szukam kodu ${cleanEan} w Open Food Facts...`;
    try {
      const resp = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(cleanEan)}.json`);
      const data = await resp.json().catch(() => ({}));
      if (data?.status === 1 && data?.product) {
        const p = data.product;
        const name = (p.product_name_pl || p.product_name || p.generic_name_pl || p.generic_name || "").trim();
        const brand = (p.brands || "").split(",")[0].trim();
        const fullName =
          brand && name && !normSimple(name).includes(normSimple(brand))
            ? `${name} (${brand})`
            : name || `Produkt ${cleanEan}`;

        let pkgAmt = null;
        let pkgUnit = "g";
        const qStr = String(p.quantity || "").toLowerCase();
        const qMatch = qStr.match(/(\d+(?:[.,]\d+)?)\s*(kg|g|ml|l)\b/);
        if (qMatch) {
          let val = Number(qMatch[1].replace(",", "."));
          let u = qMatch[2];
          if (u === "kg") {
            val = Math.round(val * 1000);
            u = "g";
          }
          if (u === "l") {
            val = Math.round(val * 1000);
            u = "ml";
          }
          pkgAmt = val;
          pkgUnit = u;
        }

        const carbs100 = p.nutriments?.carbohydrates_100g;
        const carbsVal =
          carbs100 !== undefined && carbs100 !== null && !Number.isNaN(Number(carbs100))
            ? Number(Number(carbs100).toFixed(1))
            : null;

        const guessedCat = guessCategoryByName(state, fullName);

        const byName = findMatchingProduct(state, fullName);
        if (byName && isBatch) {
          byName.ean = cleanEan;
          const note = addOneUnitToExistingProduct(byName);
          barcodeBatchItems.unshift({ productId: byName.id, name: byName.name, note });
          renderBarcodeBatchLog();
          showToast(`✅ ${byName.name} (${note})`);
          scheduleBatchResume(`✅ Dodano: ${byName.name} — skanuj kolejny kod...`);
          return;
        }

        if (isBatch) {
          const isSpice = guessedCat === "Przyprawy";
          const defLoc = isSpice ? "kuchnia" : getDefaultLocationForCategory(guessedCat);
          const newProd = isSpice
            ? {
                id: uid("p"),
                name: fullName,
                category: "Przyprawy",
                ean: cleanEan,
                mode: "status",
                location: "kuchnia",
                kitchenCabinetId: "cab_przyprawy",
                zoneShelves: { kuchnia: "cab_przyprawy" },
                status: "ok",
                pantrySpareCount: 0
              }
            : {
                id: uid("p"),
                name: fullName,
                category: guessedCat,
                ean: cleanEan,
                mode: "quantity",
                unit: "szt.",
                minThreshold: 0,
                stock: { lodowka: 0, kuchnia: 0, spizarnia: 0, zamrazarka: 0, [defLoc]: 1 },
                expiryEntries: []
              };
          if (!isSpice && pkgAmt) {
            newProd.packageAmount = pkgAmt;
            newProd.packageUnit = pkgUnit;
          }
          if (!isSpice && carbsVal !== null) {
            newProd.carbsPerBase = carbsVal;
            newProd.carbsBasis = pkgUnit === "ml" ? "100ml" : "100g";
          }
          state.products.unshift(newProd);
          saveState();
          renderAll();
          const locMeta = LOCATIONS.find((l) => l.id === defLoc);
          barcodeBatchItems.unshift({
            productId: newProd.id,
            name: fullName,
            note: isSpice
              ? "nowa przyprawa · 🟢 Mam → Kuchnia"
              : `nowy · 1 szt. → ${locMeta ? locMeta.label : defLoc}`
          });
          renderBarcodeBatchLog();
          showToast(`📷 Dodano do Spiżarni: ${fullName}`);
          scheduleBatchResume(`✅ Dodano: ${fullName} — skanuj kolejny kod...`);
          return;
        }

        stopBarcodeScanner();
        closeModal("modal-barcode");
        openProductModal(null, false, {
          ean: cleanEan,
          name: fullName,
          category: guessedCat,
          unit: "szt.",
          packageAmount: pkgAmt,
          packageUnit: pkgUnit,
          carbsPerBase: carbsVal,
          carbsBasis: pkgUnit === "ml" ? "100ml" : "100g"
        });
        showToast(`📷 Rozpoznano: ${fullName}`);
      } else {
        if (statusEl) statusEl.textContent = `Nie znaleziono kodu ${cleanEan} w bazie Open Food Facts.`;
        if (matchBox) {
          matchBox.classList.remove("hidden");
          matchBox.innerHTML = `
            <div class="barcode-match-card">
              <div style="font-size:0.84rem">Kod <strong>${escapeHtml(cleanEan)}</strong> nie występuje w Open Food Facts. Możesz odczytać etykietę przez AI lub wpisać produkt ręcznie (zapiszemy kod EAN na przyszłość).</div>
              <div class="barcode-match-actions">
                <button type="button" class="btn btn-sm btn-primary" data-barcode-action="ai-photo-ean" data-ean="${escapeHtml(cleanEan)}">📷 Odczytaj z etykiety (AI)</button>
                <button type="button" class="btn btn-sm btn-secondary" data-barcode-action="manual-add-ean" data-ean="${escapeHtml(cleanEan)}">➕ Dodaj ręcznie</button>
                <button type="button" class="btn btn-sm btn-secondary" data-barcode-action="resume-scan">🔄 Skanuj dalej</button>
              </div>
            </div>
          `;
        }
      }
    } catch {
      if (statusEl) statusEl.textContent = "Błąd połączenia z bazą Open Food Facts.";
      showToast("Nie udało się połączyć z bazą kodów kreskowych");
      if (isBatch) scheduleBatchResume();
    }
  }

  async function scanProductPhotoWithAi(dataUrl, fallbackEan = "") {
    const resumeLiveScannerIfActive = () => {
      if (barcodeStream && typeof barcodeResumeHandler === "function") {
        barcodeResumeHandler();
      }
    };
    const apiKey = (localStorage.getItem(GEMINI_KEY_STORAGE) || "").trim();
    if (!apiKey) {
      showToast("Wpisz najpierw klucz Gemini API w ⚙️ Ustawieniach, aby odczytywać etykiety przez AI");
      resumeLiveScannerIfActive();
      return;
    }
    const statusEl = document.getElementById("barcode-status");
    if (statusEl) statusEl.textContent = "⏳ AI odczytuje nazwę, gramaturę i węglowodany z etykiety...";
    const base64 = String(dataUrl || "").split(",")[1];
    if (!base64) {
      resumeLiveScannerIfActive();
      return;
    }
    const prompt = `Odczytaj produkt spożywczy lub domowy z tego zdjęcia opakowania / etykiety.
Zwróć WYŁĄCZNIE poprawny JSON po polsku:
{
  "name": "Nazwa produktu (krótko i konkretnie, z marką jeśli widać)",
  "category": "Jedna z: Warzywa, Owoce, Pieczywo, Wędliny, Nabiał, Mięso i ryby, Mrożonki, Sypkie, Przetwory, Przyprawy, Napoje, Słodycze, Apteczka, Chemia, Inne",
  "packageAmount": 500,
  "packageUnit": "g lub ml (albo null jeśli nie widać)",
  "carbsPerBase": 12.5,
  "carbsBasis": "100g lub 100ml (albo null jeśli nie widać tabeli wartości odżywczych)"
}`;
    try {
      const parsed = await callGeminiUnified(
        apiKey,
        [
          { text: prompt },
          { inline_data: { mime_type: "image/jpeg", data: base64 } }
        ],
        { expectJson: true, temperature: 0.2, fast: true }
      );
      const fullName = String(parsed?.name || "").trim();
      if (!fullName) {
        showToast("AI nie rozpoznało produktu na zdjęciu — spróbuj bliżej etykiety");
        if (statusEl) statusEl.textContent = "Nie udało się odczytać etykiety — spróbuj ponownie.";
        resumeLiveScannerIfActive();
        return;
      }
      const state = getState();
      const guessedCat = migrateCategoryName(state, parsed.category || guessCategoryByName(state, fullName), fullName);
      const pkgAmt = parsed.packageAmount > 0 ? Number(parsed.packageAmount) : null;
      const pkgUnit = parsed.packageUnit === "ml" ? "ml" : "g";
      const carbsVal =
        parsed.carbsPerBase !== null &&
        parsed.carbsPerBase !== undefined &&
        !Number.isNaN(Number(parsed.carbsPerBase))
          ? Number(Number(parsed.carbsPerBase).toFixed(1))
          : null;

      stopBarcodeScanner();
      closeModal("modal-barcode");
      openProductModal(null, false, {
        ean: fallbackEan,
        name: fullName,
        category: guessedCat,
        unit: "szt.",
        packageAmount: pkgAmt,
        packageUnit: pkgUnit,
        carbsPerBase: carbsVal,
        carbsBasis: parsed.carbsBasis === "100ml" || pkgUnit === "ml" ? "100ml" : "100g"
      });
      showToast(`✨ AI odczytało etykietę: ${fullName}`);
    } catch (err) {
      if (statusEl) statusEl.textContent = `⚠️ Błąd odczytu AI: ${err.message || "spróbuj ponownie"}`;
      showToast("Nie udało się odczytać etykiety przez AI");
      resumeLiveScannerIfActive();
    }
  }

  async function openBarcodeScannerModal() {
    openModal("modal-barcode");
    const statusEl = document.getElementById("barcode-status");
    const manualInput = document.getElementById("barcode-manual-input");
    const matchBox = document.getElementById("barcode-match-box");
    const torchBtn = document.getElementById("btn-barcode-torch");
    if (manualInput) manualInput.value = "";
    if (matchBox) {
      matchBox.classList.add("hidden");
      matchBox.innerHTML = "";
    }
    barcodeBatchItems = [];
    barcodeLastScannedEan = "";
    barcodeLastScannedAt = 0;
    renderBarcodeBatchLog();

    const video = document.getElementById("barcode-video");

    if (!navigator.mediaDevices?.getUserMedia) {
      if (statusEl) {
        statusEl.textContent =
          "Brak dostępu do aparatu w tej przeglądarce — wpisz kod EAN ręcznie lub użyj zdjęcia z etykiety (AI).";
      }
      return;
    }

    try {
      barcodeStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      });
      video.srcObject = barcodeStream;
      await video.play();

      const track = barcodeStream.getVideoTracks()[0];
      if (track) {
        const caps = typeof track.getCapabilities === "function" ? track.getCapabilities() : {};
        if (caps.focusMode && caps.focusMode.includes("continuous")) {
          track.applyConstraints({ advanced: [{ focusMode: "continuous" }] }).catch(() => {});
        }
        if (caps.torch && torchBtn) {
          torchBtn.classList.remove("hidden");
          torchBtn.classList.remove("active");
          torchBtn.textContent = "🔦 Latarka";
        }
      }
    } catch {
      if (statusEl) {
        statusEl.textContent =
          "Nie udało się uruchomić aparatu (sprawdź uprawnienia) — wpisz kod EAN ręcznie lub użyj „Z etykiety (AI)”.";
      }
      return;
    }

    const startNativeDetector = () => {
      try {
        const detector = new window.BarcodeDetector({
          formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128"]
        });
        const runLoop = () => {
          barcodeScanning = true;
          if (statusEl) statusEl.textContent = "📷 Nakieruj zieloną linię na kod kreskowy...";
          const tick = async () => {
            if (!barcodeScanning) return;
            if (video && video.readyState >= 2) {
              try {
                const codes = await detector.detect(video);
                if (codes && codes.length > 0 && codes[0].rawValue) {
                  barcodeScanning = false;
                  await lookupBarcodeOpenFoodFacts(codes[0].rawValue);
                  return;
                }
              } catch {}
            }
            if (barcodeScanning) barcodeScanTimer = setTimeout(tick, 180);
          };
          barcodeScanTimer = setTimeout(tick, 180);
        };
        barcodeResumeHandler = runLoop;
        runLoop();
        return true;
      } catch {
        return false;
      }
    };

    const startZxingFallback = async () => {
      if (statusEl) statusEl.textContent = "⏳ Ładuję zapasowy dekoder kodów kreskowych...";
      const loaded = await loadScriptOnce(
        "https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js",
        () => Boolean(window.ZXing?.BrowserMultiFormatReader)
      );
      if (!loaded || !barcodeStream) {
        if (statusEl) {
          statusEl.textContent =
            "Podgląd aparatu aktywny — wpisz cyfry kodu poniżej lub kliknij „📷 Z etykiety (AI)”.";
        }
        return;
      }
      try {
        barcodeZxingReader = new window.ZXing.BrowserMultiFormatReader();
        const runZxing = () => {
          barcodeScanning = true;
          if (statusEl) {
            statusEl.textContent = "📷 Nakieruj zieloną linię na kod kreskowy (tryb uniwersalny)...";
          }
          barcodeZxingReader.decodeFromVideoElementContinuously(video, (result) => {
            if (barcodeScanning && result && result.getText) {
              const code = result.getText();
              if (code) {
                barcodeScanning = false;
                lookupBarcodeOpenFoodFacts(code);
              }
            }
          });
        };
        barcodeResumeHandler = runZxing;
        runZxing();
      } catch {
        if (statusEl) statusEl.textContent = "Wpisz cyfry kodu ręcznie poniżej lub użyj „📷 Z etykiety (AI)”.";
      }
    };

    if ("BarcodeDetector" in window) {
      if (!startNativeDetector()) {
        await startZxingFallback();
      }
    } else {
      await startZxingFallback();
    }
  }

  function wireEvents() {
    document.getElementById("btn-barcode-torch")?.addEventListener("click", async () => {
      const track = barcodeStream?.getVideoTracks()?.[0];
      if (!track) return;
      barcodeTorchOn = !barcodeTorchOn;
      try {
        await track.applyConstraints({ advanced: [{ torch: barcodeTorchOn }] });
        const btn = document.getElementById("btn-barcode-torch");
        if (btn) {
          btn.classList.toggle("active", barcodeTorchOn);
          btn.textContent = barcodeTorchOn ? "🔦 Latarka: WŁ" : "🔦 Latarka";
        }
      } catch {
        barcodeTorchOn = false;
        showToast("Latarka nie jest obsługiwana w tej przeglądarce");
      }
    });

    let pendingAiPhotoEan = "";

    document.getElementById("btn-barcode-ai-photo")?.addEventListener("click", () => {
      const video = document.getElementById("barcode-video");
      const frame = captureVideoFrameDataUrl(video);
      if (frame) {
        barcodeScanning = false;
        scanProductPhotoWithAi(frame);
      } else {
        pendingAiPhotoEan = "";
        document.getElementById("barcode-ai-file")?.click();
      }
    });

    document.getElementById("barcode-ai-file")?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      const eanToUse = pendingAiPhotoEan;
      pendingAiPhotoEan = "";
      if (!file) return;
      const dataUrl = await compressImage(file, 1024);
      scanProductPhotoWithAi(dataUrl, eanToUse);
    });

    document.getElementById("barcode-match-box")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-barcode-action]");
      if (!btn) return;
      const act = btn.dataset.barcodeAction;
      if (act === "add-existing") {
        const prod = getProductById(btn.dataset.prodId);
        if (prod) {
          const note = addOneUnitToExistingProduct(prod);
          showToast(`✅ ${prod.name} (${note})`);
          stopBarcodeScanner();
          closeModal("modal-barcode");
        }
      } else if (act === "edit-existing") {
        const prodId = btn.dataset.prodId;
        stopBarcodeScanner();
        closeModal("modal-barcode");
        if (prodId) openProductModal(prodId);
      } else if (act === "ai-photo-ean") {
        const ean = btn.dataset.ean || "";
        const video = document.getElementById("barcode-video");
        const frame = captureVideoFrameDataUrl(video);
        if (frame) {
          barcodeScanning = false;
          scanProductPhotoWithAi(frame, ean);
        } else {
          pendingAiPhotoEan = ean;
          document.getElementById("barcode-ai-file")?.click();
        }
      } else if (act === "manual-add-ean") {
        const ean = btn.dataset.ean || "";
        stopBarcodeScanner();
        closeModal("modal-barcode");
        openProductModal(null, false, { ean, unit: "szt." });
      } else if (act === "resume-scan") {
        const matchBox = document.getElementById("barcode-match-box");
        if (matchBox) {
          matchBox.classList.add("hidden");
          matchBox.innerHTML = "";
        }
        barcodeLastScannedEan = "";
        if (typeof barcodeResumeHandler === "function") barcodeResumeHandler();
      }
    });

    document.getElementById("barcode-batch-log")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-batch-edit]");
      if (!btn) return;
      const prodId = btn.dataset.batchEdit;
      stopBarcodeScanner();
      closeModal("modal-barcode");
      if (prodId) openProductModal(prodId);
    });

    document.getElementById("btn-scan-barcode")?.addEventListener("click", openBarcodeScannerModal);
    document.getElementById("btn-prod-scan-barcode")?.addEventListener("click", () => {
      closeModal("modal-product");
      openBarcodeScannerModal();
    });
    document.getElementById("form-barcode-manual")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const val = document.getElementById("barcode-manual-input")?.value.trim();
      if (val) lookupBarcodeOpenFoodFacts(val);
    });
  }

  return {
    openBarcodeScannerModal,
    stopBarcodeScanner,
    wireEvents
  };
}
