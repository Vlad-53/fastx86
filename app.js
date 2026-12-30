(() => {
  "use strict";

  const state = {
    emulator: null,
    libraryReady: false,
    bootUrl: "./boot.img",
    bootName: "boot.img"
  };

  const status = document.getElementById("status");
  const statusText = document.getElementById("statusText");
  const screen = document.getElementById("screen");
  const placeholder = document.getElementById("bootPlaceholder");
  const toast = document.getElementById("toast");
  let toastTimer;

  function setStatus(text, type = "") {
    statusText.textContent = text;
    status.className = "status " + type;
  }

  function showToast(text) {
    toast.textContent = text;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2200);
  }

  function loadScript(url) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = url;
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }

  async function ensureV86() {
    if (window.V86) return;
    setStatus("Загрузка ядра");
    const sources = ["./vendor/v86/libv86.js"];
    let lastError;
    for (const source of sources) {
      try {
        await loadScript(source);
        if (window.V86) return;
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError || new Error("Не удалось загрузить ядро эмулятора");
  }

  function cdn(path) {
    if (path === "build/v86.wasm") return "./vendor/v86/v86.wasm";
    if (path === "bios/seabios.bin") return "./vendor/v86/seabios.bin";
    if (path === "bios/vgabios.bin") return "./vendor/v86/vgabios.bin";
    return "./vendor/v86/" + path;
  }

  async function start(url = state.bootUrl, name = state.bootName) {
    try {
      setStatus("Загрузка образа");
      await ensureV86();

      if (state.emulator) {
        state.emulator.stop();
        state.emulator.destroy();
        state.emulator = null;
      }
      placeholder?.remove();

      const emulator = new V86({
        wasm_path: cdn("build/v86.wasm"),
        bios: { url: cdn("bios/seabios.bin") },
        vga_bios: { url: cdn("bios/vgabios.bin") },
        floppy: { url, async: true },
        memory_size: 64 * 1024 * 1024,
        vga_memory_size: 8 * 1024 * 1024,
        screen_container: screen,
        autostart: true,
        disable_mouse: false
      });

      state.emulator = emulator;
      state.bootUrl = url;
      state.bootName = name;
      state.libraryReady = true;
      setStatus("Запущено: " + name, "ready");

      emulator.add_listener("emulator-ready", () => setStatus("Запущено: " + name, "ready"));
    } catch (error) {
      console.error(error);
      setStatus("Ошибка запуска", "error");
      if (placeholder) {
        placeholder.querySelector("span").textContent = error.message || "Не удалось запустить образ";
        placeholder.querySelector(".loader")?.remove();
      }
      showToast("Не удалось загрузить эмулятор");
    }
  }

  function sendKey(key, down) {
    if (!state.emulator) return;
    const code = state.emulator.keyboard_send_key_event
      ? state.emulator.keyboard_send_key_event
      : null;
    if (!code) return;
  }

  document.querySelectorAll("[data-key]").forEach((button) => {
    const key = button.dataset.key;
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      state.emulator?.keyboard_send_text(key === "Enter" ? "\n" : "");
      if (key !== "Enter") {
        state.emulator?.keyboard_send_scancode(keyCode(key), true);
      }
    });
    button.addEventListener("pointerup", (event) => {
      event.preventDefault();
      if (key !== "Enter") state.emulator?.keyboard_send_scancode(keyCode(key), false);
    });
  });

  function keyCode(key) {
    const codes = {
      ArrowUp: 0x48, ArrowDown: 0x50, ArrowLeft: 0x4b, ArrowRight: 0x4d,
      Enter: 0x1c, Escape: 0x01
    };
    return codes[key] || 0;
  }

  document.getElementById("imageInput").addEventListener("change", (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    start(url, file.name);
  });

  document.getElementById("resetButton").addEventListener("click", () => {
    if (state.emulator) state.emulator.restart();
    else start();
  });

  document.getElementById("fullscreenButton").addEventListener("click", async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      else await document.exitFullscreen();
    } catch {
      showToast("Полный экран недоступен");
    }
  });

  screen.addEventListener("contextmenu", (event) => event.preventDefault());

  const params = new URLSearchParams(location.search);
  if (params.get("image")) {
    state.bootUrl = params.get("image");
    state.bootName = params.get("image").split("/").pop() || "образ";
  }

  start();

  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
})();
