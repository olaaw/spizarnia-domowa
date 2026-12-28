import { escapeHtml, normSimple } from "./utils.js";

export function createVoiceController({ showToast, addVoiceParsedItemToShopping }) {
  let activeSpeechRec = null;
  let continuousVoiceActive = false;
  let continuousVoiceRec = null;
  let continuousVoiceBuffer = "";

  function startVoiceDictation(targetInput, triggerBtn, appendMode = false, onCustomTranscript = null) {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      showToast("Ta przeglądarka nie obsługuje dyktowania głosowego (użyj Chrome na telefonie lub komputerze)");
      return;
    }
    if (activeSpeechRec) {
      try {
        activeSpeechRec.stop();
      } catch {}
      activeSpeechRec = null;
      return;
    }
    const rec = new SpeechRec();
    rec.lang = "pl-PL";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    activeSpeechRec = rec;
    if (triggerBtn) triggerBtn.classList.add("listening");
    showToast("🎤 Słucham... mów teraz");

    rec.onresult = (event) => {
      const transcript = (event.results?.[0]?.[0]?.transcript || "").trim();
      if (!transcript) return;
      if (typeof onCustomTranscript === "function") {
        onCustomTranscript(transcript);
        return;
      }
      if (!targetInput) return;
      if (appendMode && targetInput.value.trim()) {
        targetInput.value = `${targetInput.value.trim()} ${transcript}`;
      } else {
        targetInput.value = transcript;
      }
      targetInput.dispatchEvent(new Event("input", { bubbles: true }));
      showToast(`🎤 Podyktowano: „${transcript}”`);
    };
    rec.onerror = (ev) => {
      if (ev.error === "not-allowed") {
        showToast("Brak zgody na mikrofon — włącz dostęp w przeglądarce");
      } else if (ev.error !== "aborted") {
        showToast("Nie udało się rozpoznać mowy — spróbuj ponownie");
      }
    };
    rec.onend = () => {
      activeSpeechRec = null;
      if (triggerBtn) triggerBtn.classList.remove("listening");
    };
    try {
      rec.start();
    } catch {
      activeSpeechRec = null;
      if (triggerBtn) triggerBtn.classList.remove("listening");
    }
  }

  function stopContinuousShoppingVoice() {
    continuousVoiceActive = false;
    continuousVoiceBuffer = "";
    if (continuousVoiceRec) {
      try {
        continuousVoiceRec.onend = null;
        continuousVoiceRec.stop();
      } catch {}
      continuousVoiceRec = null;
    }
    document.getElementById("btn-voice-manual")?.classList.remove("listening");
    document.getElementById("voice-dictation-bar")?.classList.add("hidden");
  }

  function startContinuousShoppingVoice(triggerBtn) {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      showToast("Ta przeglądarka nie obsługuje dyktowania głosowego (użyj Chrome)");
      return;
    }
    if (continuousVoiceActive) {
      stopContinuousShoppingVoice();
      showToast("🎤 Zakończono dyktowanie");
      return;
    }

    continuousVoiceActive = true;
    continuousVoiceBuffer = "";
    triggerBtn?.classList.add("listening");
    const bar = document.getElementById("voice-dictation-bar");
    const statusLbl = document.getElementById("voice-status-label");
    bar?.classList.remove("hidden");
    if (statusLbl) {
      statusLbl.innerHTML =
        'Słucham ciągle — mów produkt i na końcu powiedz <strong>„dopisz”</strong> (np. „mleko 2 litry dopisz”). Powiedz <strong>„stop”</strong>, aby zakończyć.';
    }

    const launchRecognizer = () => {
      if (!continuousVoiceActive) return;
      const rec = new SpeechRec();
      rec.lang = "pl-PL";
      rec.continuous = true;
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      continuousVoiceRec = rec;

      rec.onresult = (event) => {
        for (let i = event.resultIndex; i < event.results.length; i++) {
          if (!event.results[i].isFinal) continue;
          const chunk = (event.results[i][0]?.transcript || "").trim();
          if (!chunk) continue;
          const lower = normSimple(chunk);
          if (/^(stop|koniec|zakoncz|wystarczy)$/.test(lower)) {
            stopContinuousShoppingVoice();
            showToast("🎤 Zakończono dyktowanie");
            return;
          }
          const combined = `${continuousVoiceBuffer} ${chunk}`.trim();
          if (/\bdopisz\b/i.test(combined)) {
            const parts = combined.split(/\bdopisz\b/i);
            const addedNames = [];
            for (let pIdx = 0; pIdx < parts.length - 1; pIdx++) {
              const seg = parts[pIdx].trim();
              if (!seg) continue;
              const subItems = seg.split(/\s*,\s*|\s+oraz\s+/i).filter(Boolean);
              subItems.forEach((s) => {
                const added = addVoiceParsedItemToShopping(s);
                if (added) addedNames.push(added);
              });
            }
            continuousVoiceBuffer = (parts[parts.length - 1] || "").trim();
            if (addedNames.length > 0) {
              showToast(`🎤 Dopisano: ${addedNames.join(", ")}`);
              if (statusLbl) {
                statusLbl.innerHTML = `✅ Dopisano: <strong>${escapeHtml(addedNames.join(", "))}</strong> — mów kolejną rzecz + <strong>„dopisz”</strong> (lub „stop”)`;
              }
            }
          } else {
            continuousVoiceBuffer = combined;
            const nameInput = document.getElementById("manual-item-name");
            if (nameInput) nameInput.value = continuousVoiceBuffer;
            if (statusLbl) {
              statusLbl.innerHTML = `Usłyszano: <em>„${escapeHtml(continuousVoiceBuffer)}”</em> — powiedz <strong>„dopisz”</strong>, aby dodać na listę`;
            }
          }
        }
      };

      rec.onerror = (ev) => {
        if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
          stopContinuousShoppingVoice();
          showToast("Brak zgody na mikrofon — włącz dostęp w przeglądarce");
        } else if (ev.error === "audio-capture") {
          stopContinuousShoppingVoice();
          showToast("Nie wykryto mikrofonu — sprawdź ustawienia urządzenia");
        }
      };

      rec.onend = () => {
        if (continuousVoiceActive) {
          setTimeout(() => {
            if (continuousVoiceActive) launchRecognizer();
          }, 250);
        }
      };

      try {
        rec.start();
      } catch {
        stopContinuousShoppingVoice();
      }
    };

    launchRecognizer();
  }

  return {
    startVoiceDictation,
    startContinuousShoppingVoice,
    stopContinuousShoppingVoice
  };
}
