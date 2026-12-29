// ============================================================================
// Spiżarnia Domowa — Interactive 3D Kitchen & Pantry Diorama (Offline-ready)
// ============================================================================

const ZONES = [
  {
    key: "apteczka",
    icon: "💊",
    name: "Apteczka",
    accent: "rgba(248, 113, 113, 0.9)",
    glow: "rgba(248, 113, 113, 0.22)",
    box: { left: 12.2, top: 12.0, width: 14.5, height: 15.8 },
    origin: "19% 20%"
  },
  {
    key: "lodowka",
    icon: "❄️",
    name: "Lodówka",
    accent: "rgba(96, 165, 250, 0.85)",
    glow: "rgba(96, 165, 250, 0.22)",
    box: { left: 12.2, top: 28.5, width: 14.5, height: 36.5 },
    origin: "19% 46%"
  },
  {
    key: "zamrazarka",
    icon: "🧊",
    name: "Zamrażarka",
    accent: "rgba(56, 189, 248, 0.9)",
    glow: "rgba(56, 189, 248, 0.24)",
    box: { left: 12.2, top: 65.5, width: 14.5, height: 23.5 },
    origin: "19% 77%"
  },
  {
    key: "kuchnia",
    icon: "🥣",
    name: "Kuchnia",
    accent: "rgba(82, 183, 136, 0.9)",
    glow: "rgba(82, 183, 136, 0.22)",
    box: { left: 27.2, top: 14.5, width: 40.0, height: 74.5 },
    origin: "47% 52%"
  },
  {
    key: "lazienka",
    icon: "🧺",
    name: "Łazienka",
    accent: "rgba(45, 212, 191, 0.9)",
    glow: "rgba(45, 212, 191, 0.24)",
    box: { left: 54.8, top: 61.5, width: 12.4, height: 27.5 },
    origin: "61% 75%"
  },
  {
    key: "spizarnia",
    icon: "📦",
    name: "Spiżarnia",
    accent: "rgba(245, 158, 11, 0.9)",
    glow: "rgba(245, 158, 11, 0.22)",
    box: { left: 69.5, top: 13.0, width: 19.2, height: 77.0 },
    origin: "79% 52%"
  }
];

export class Pantry3DScene {
  constructor(containerEl, { onSelectZone, initialZone = null, zoneStats = {} } = {}) {
    this.containerEl = containerEl;
    this.onSelectZone = onSelectZone || (() => {});
    this.activeZone = initialZone;
    this.zoneStats = zoneStats;
    this.disposed = false;
    this.zoneEls = {};
    this.tiltX = 0;
    this.tiltY = 0;
  }

  init() {
    if (this.disposed || !this.containerEl) return;

    const hotspotsHtml = ZONES.map((z) => {
      return `
        <button
          type="button"
          class="diorama-zone"
          data-zone="${z.key}"
          style="left:${z.box.left}%; top:${z.box.top}%; width:${z.box.width}%; height:${z.box.height}%; --zone-accent:${z.accent}; --zone-glow:${z.glow};"
          aria-label="Otwórz strefę ${z.name}"
        >
          <span class="diorama-badge">
            <span class="diorama-badge-icon">${z.icon}</span>
            <span class="diorama-badge-name">${z.name}</span>
            <span class="diorama-badge-count">0</span>
            <span class="diorama-badge-dots"></span>
          </span>
        </button>
      `;
    }).join("");

    this.containerEl.innerHTML = `
      <div class="diorama-viewport" id="diorama-viewport">
        <div class="diorama-plane" id="diorama-plane">
          <img
            src="icons/kitchen-3d.jpg?v=4"
            alt="Rustykalno-nowoczesna kuchnia, spiżarnia, pralka i drewniana apteczka 3D"
            class="diorama-img"
            draggable="false"
          />
          <div class="diorama-vignette"></div>
          <div class="diorama-hotspots">${hotspotsHtml}</div>
        </div>
        <button type="button" class="diorama-reset-btn hidden" data-action="reset-3d-camera" title="Oddal widok" aria-label="Oddal widok">↺</button>
      </div>
    `;

    this.viewportEl = this.containerEl.querySelector("#diorama-viewport");
    this.planeEl = this.containerEl.querySelector("#diorama-plane");
    this.resetBtnEl = this.containerEl.querySelector(".diorama-reset-btn");

    ZONES.forEach((z) => {
      const el = this.containerEl.querySelector(`.diorama-zone[data-zone="${z.key}"]`);
      if (el) {
        this.zoneEls[z.key] = el;
        el.addEventListener("click", (e) => {
          e.stopPropagation();
          this.onSelectZone(z.key);
        });
      }
    });

    this._onPointerMove = (e) => {
      if (!this.viewportEl || e.pointerType === "touch") return;
      const rect = this.viewportEl.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2; // -1..1
      const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2; // -1..1
      this.tiltY = nx * 4.2;
      this.tiltX = -ny * 3.2;
      this._applyTransform();
    };

    this._onPointerLeave = () => {
      this.tiltX = 0;
      this.tiltY = 0;
      this._applyTransform();
    };

    this.viewportEl?.addEventListener("pointermove", this._onPointerMove);
    this.viewportEl?.addEventListener("pointerleave", this._onPointerLeave);

    this.updateStats(this.zoneStats);
    this.setActiveZone(this.activeZone, false);
  }

  _applyTransform() {
    if (!this.planeEl) return;
    const z = ZONES.find((item) => item.key === this.activeZone);
    if (z) {
      this.planeEl.style.transformOrigin = z.origin;
      this.planeEl.style.transform = `perspective(1100px) rotateX(${(this.tiltX * 0.45).toFixed(2)}deg) rotateY(${(this.tiltY * 0.45).toFixed(2)}deg) scale(1.22)`;
    } else {
      this.planeEl.style.transformOrigin = "50% 50%";
      this.planeEl.style.transform = `perspective(1100px) rotateX(${this.tiltX.toFixed(2)}deg) rotateY(${this.tiltY.toFixed(2)}deg) scale(1.01)`;
    }
  }

  updateStats(zoneStats = {}) {
    this.zoneStats = zoneStats;
    ZONES.forEach((z) => {
      const st = zoneStats[z.key] || { count: 0, opened: 0, low: 0, expiring: 0 };
      const el = this.zoneEls[z.key];
      if (!el) return;
      const countEl = el.querySelector(".diorama-badge-count");
      if (countEl) countEl.textContent = String(st.count);
      const dotsEl = el.querySelector(".diorama-badge-dots");
      if (dotsEl) {
        const dots = [];
        if (st.expiring > 0) dots.push(`<span class="s3d-dot dot-exp" title="Krótki termin"></span>`);
        if (st.low > 0) dots.push(`<span class="s3d-dot dot-low" title="Kończy się"></span>`);
        if (st.opened > 0) dots.push(`<span class="s3d-dot dot-open" title="Otwarte"></span>`);
        dotsEl.innerHTML = dots.join("");
      }
    });
  }

  setActiveZone(zoneKey) {
    this.activeZone = zoneKey || null;
    if (this.planeEl) {
      this.planeEl.classList.toggle("has-focus", Boolean(this.activeZone));
    }
    if (this.resetBtnEl) {
      this.resetBtnEl.classList.toggle("hidden", !this.activeZone);
    }
    Object.keys(this.zoneEls).forEach((k) => {
      this.zoneEls[k].classList.toggle("is-active", k === this.activeZone);
    });
    this._applyTransform();
  }

  resetView() {
    this.activeZone = null;
    this.tiltX = 0;
    this.tiltY = 0;
    this.setActiveZone(null);
  }

  destroy() {
    this.disposed = true;
    if (this.viewportEl) {
      if (this._onPointerMove) this.viewportEl.removeEventListener("pointermove", this._onPointerMove);
      if (this._onPointerLeave) this.viewportEl.removeEventListener("pointerleave", this._onPointerLeave);
    }
    this.zoneEls = {};
    this.viewportEl = null;
    this.planeEl = null;
  }
}
