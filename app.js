(() => {
  "use strict";

  const state = {
    emulator: null,
    imageUrl: null,
    imageName: "",
    imageObjectUrl: null
  };

  const status = document.getElementById("status");
  const statusText = document.getElementById("statusText");
  const screen = document.getElementById("screen");
  const machine = document.getElementById("machine");
  const setupPanel = document.getElementById("setupPanel");
  const placeholder = document.getElementById("bootPlaceholder");
  const toast = document.getElementById("toast");
  const imageInput = document.getElementById("imageInput");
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

  async function start() {
    try {
      setStatus("Запуск компьютера");
      await ensureV86();

      if (state.emulator) {
        state.emulator.stop();
        state.emulator.destroy();
        state.emulator = null;
      }

      const ramMegabytes = Number(document.getElementById("ramSelect").value);
      const ramSize = ramMegabytes * 1024 * 1024;
      const diskSize = Number(document.getElementById("diskSelect").value) * 1024 * 1024;
      const extension = state.imageName.toLowerCase().split(".").pop();
      const isIso = extension === "iso";
      const isHardDiskImage = extension === "img";
      const image = state.imageUrl
        ? { url: state.imageUrl, async: true }
        : { url: "./boot.img?v=2", async: true };
      const name = state.imageName || "Встроенная система";
      const options = {
        wasm_path: cdn("build/v86.wasm"),
        bios: { url: cdn("bios/seabios.bin") },
        vga_bios: { url: cdn("bios/vgabios.bin") },
        hda: isHardDiskImage ? image : { buffer: new ArrayBuffer(diskSize) },
        memory_size: ramSize,
        vga_memory_size: 8 * 1024 * 1024,
        screen_container: screen,
        autostart: true,
        disable_mouse: false,
        boot_order: isIso ? 0x123 : isHardDiskImage ? 0x312 : 0x321
      };

      if (isIso) {
        options.cdrom = image;
      } else if (isHardDiskImage) {
        options.hdb = { buffer: new ArrayBuffer(diskSize) };
      } else {
        options.fda = image;
      }

      if (document.getElementById("cpuSelect").value === "legacy") {
        options.cpuid_level = 1;
      }

      placeholder?.remove();
      const emulator = new V86(options);
      state.emulator = emulator;
      setupPanel.hidden = true;
      machine.hidden = false;
      const runningStatus = "Запущено: " + name + " · " + ramMegabytes + " МБ RAM";
      setStatus(runningStatus, "ready");

      emulator.add_listener("emulator-ready", () => setStatus(runningStatus, "ready"));
    } catch (error) {
      console.error(error);
      setStatus("Ошибка запуска", "error");
      if (!machine.hidden && placeholder) {
        placeholder.querySelector("span").textContent = error.message || "Не удалось запустить образ";
        placeholder.querySelector(".loader")?.remove();
      }
      showToast("Не удалось загрузить эмулятор");
    }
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

  function setImage(file, url = null) {
    if (state.imageObjectUrl) URL.revokeObjectURL(state.imageObjectUrl);
    state.imageObjectUrl = url || (file ? URL.createObjectURL(file) : null);
    state.imageUrl = state.imageObjectUrl;
    state.imageName = file?.name || "";
    document.getElementById("imageName").textContent = state.imageName || "Встроенный загрузочный образ";
    document.getElementById("imageHint").textContent = state.imageName
      ? (state.imageName.toLowerCase().endsWith(".iso")
        ? "Будет подключён как CD/DVD"
        : state.imageName.toLowerCase().endsWith(".img")
          ? "Будет подключён как жёсткий диск"
          : "Будет подключён как дискета")
      : "Можно выбрать ISO, IMG или другой образ";
    setStatus(state.imageName ? "Образ выбран" : "Готов к настройке");
  }

  imageInput.addEventListener("change", (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setImage(file);
  });

  document.getElementById("chooseImageButton").addEventListener("click", () => imageInput.click());
  document.getElementById("startButton").addEventListener("click", start);

  document.getElementById("settingsButton").addEventListener("click", async () => {
    if (state.emulator) {
      await state.emulator.stop();
      state.emulator.destroy();
      state.emulator = null;
    }
    machine.hidden = true;
    setupPanel.hidden = false;
    setStatus("Готов к настройке");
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
    const url = params.get("image");
    setImage({ name: url.split("/").pop() || "образ.iso" }, url);
  } else {
    setStatus("Готов к настройке");
  }

  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
})();
