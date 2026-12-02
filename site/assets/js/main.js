(() => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const panels = [
    ...document.querySelectorAll(".hero-art"),
    ...document.querySelectorAll(".project-visual")
  ];

  if (!panels.length) return;

  const TAU = Math.PI * 2;
  const canvases = [];

  function setupCanvas(panel, index) {
    const canvas = document.createElement("canvas");
    canvas.className = "telemetry-canvas";
    canvas.setAttribute("aria-hidden", "true");

    Object.assign(canvas.style, {
      position: "absolute",
      inset: "0",
      width: "100%",
      height: "100%",
      pointerEvents: "none",
      zIndex: "0"
    });

    panel.prepend(canvas);

    panel.querySelectorAll("svg").forEach(svg => {
      svg.style.position = "relative";
      svg.style.zIndex = "1";
    });

    const ctx = canvas.getContext("2d");
    const state = { canvas, ctx, panel, index, width: 0, height: 0 };

    function resize() {
      const rect = panel.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      state.width = rect.width;
      state.height = rect.height;
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    new ResizeObserver(resize).observe(panel);
    resize();
    canvases.push(state);
  }

  function project(x, y, z, cx, cy, scale) {
    const perspective = 3.5 / (3.5 + z);
    return {
      x: cx + x * scale * perspective,
      y: cy + y * scale * perspective
    };
  }

  function drawSphere(ctx, cx, cy, radius, time) {
    const rotate = time * 0.00022;
    const tilt = 0.48;

    ctx.lineWidth = 0.65;
    ctx.strokeStyle = "rgba(0, 230, 118, 0.30)";

    // Latitude lines
    for (let lat = -5; lat <= 5; lat++) {
      const angle = (lat / 6) * (Math.PI / 2);
      ctx.beginPath();

      for (let step = 0; step <= 90; step++) {
        const lon = (step / 90) * TAU;
        const x = radius * Math.cos(angle) * Math.cos(lon + rotate);
        const y = radius * Math.sin(angle);
        const z = radius * Math.cos(angle) * Math.sin(lon + rotate);

        const ty = y * Math.cos(tilt) - z * Math.sin(tilt);
        const tz = y * Math.sin(tilt) + z * Math.cos(tilt);
        const point = project(x, ty, tz, cx, cy, 1);

        if (step === 0) ctx.moveTo(point.x, point.y);
        else ctx.lineTo(point.x, point.y);
      }

      ctx.stroke();
    }

    // Longitude lines
    ctx.strokeStyle = "rgba(212, 175, 55, 0.34)";

    for (let lon = 0; lon < 12; lon++) {
      const angle = (lon / 12) * TAU + rotate;
      ctx.beginPath();

      for (let step = 0; step <= 90; step++) {
        const lat = (step / 90) * Math.PI - Math.PI / 2;
        const x = radius * Math.cos(lat) * Math.cos(angle);
        const y = radius * Math.sin(lat);
        const z = radius * Math.cos(lat) * Math.sin(angle);

        const ty = y * Math.cos(tilt) - z * Math.sin(tilt);
        const tz = y * Math.sin(tilt) + z * Math.cos(tilt);
        const point = project(x, ty, tz, cx, cy, 1);

        if (step === 0) ctx.moveTo(point.x, point.y);
        else ctx.lineTo(point.x, point.y);
      }

      ctx.stroke();
    }

    // Orbital ellipse
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.28 + rotate * 0.7);
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 1.48, radius * 0.43, 0, 0, TAU);
    ctx.strokeStyle = "rgba(212, 175, 55, 0.55)";
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();
  }

  function drawSignal(ctx, width, height, time) {
    const left = 28;
    const right = width - 24;
    const top = 42;
    const bottom = height - 32;
    const graphWidth = right - left;
    const graphHeight = bottom - top;

    // Plot grid
    ctx.lineWidth = 0.6;
    ctx.strokeStyle = "rgba(150, 165, 155, 0.12)";

    for (let i = 0; i <= 4; i++) {
      const y = top + (graphHeight / 4) * i;
      ctx.beginPath();
      ctx.moveTo(left, y);
      ctx.lineTo(right, y);
      ctx.stroke();
    }

    for (let i = 0; i <= 6; i++) {
      const x = left + (graphWidth / 6) * i;
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x, bottom);
      ctx.stroke();
    }

    const curves = [
      { color: "rgba(0, 230, 118, 0.8)", phase: 0, amp: 0.22 },
      { color: "rgba(84, 214, 208, 0.58)", phase: 1.8, amp: 0.15 },
      { color: "rgba(212, 175, 55, 0.65)", phase: 3.2, amp: 0.10 }
    ];

    curves.forEach(curve => {
      ctx.beginPath();

      for (let i = 0; i <= 160; i++) {
        const t = i / 160;
        const envelope = Math.exp(2.1 * (t - 1));
        const wave =
          Math.sin(t * 9 + time * 0.00065 + curve.phase) * curve.amp +
          Math.sin(t * 23 + curve.phase) * 0.035;

        const x = left + t * graphWidth;
        const y = bottom - (0.12 + envelope * (0.52 + wave)) * graphHeight;

        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }

      ctx.strokeStyle = curve.color;
      ctx.lineWidth = 1.15;
      ctx.stroke();
    });

    const scanX = left + ((time * 0.025) % graphWidth);
    ctx.beginPath();
    ctx.moveTo(scanX, top);
    ctx.lineTo(scanX, bottom);
    ctx.strokeStyle = "rgba(212, 175, 55, 0.42)";
    ctx.lineWidth = 0.8;
    ctx.stroke();

    ctx.fillStyle = "#8d9a91";
    ctx.font = "9px 'IBM Plex Mono', monospace";
    ctx.fillText("SIGNAL / RESPONSE", left, 24);
    ctx.fillText("LIVE", right - 24, 24);
  }

  function render(time) {
    canvases.forEach(({ ctx, width, height, index }) => {
      ctx.clearRect(0, 0, width, height);

      if (index === 0) {
        const radius = Math.min(width, height) * 0.29;
        drawSphere(ctx, width * 0.5, height * 0.51, radius, reduceMotion ? 0 : time);
      } else {
        drawSignal(ctx, width, height, reduceMotion ? 0 : time);
      }
    });
  }

  panels.forEach(setupCanvas);

  let frame;

  function animate(time) {
    render(time);

    if (!reduceMotion && !document.hidden) {
      frame = requestAnimationFrame(animate);
    }
  }

  function start() {
    cancelAnimationFrame(frame);
    render(0);

    if (!reduceMotion && !document.hidden) {
      frame = requestAnimationFrame(animate);
    }
  }

  document.addEventListener("visibilitychange", start);
  start();
})();
