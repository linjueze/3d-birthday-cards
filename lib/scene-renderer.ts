import * as THREE from "three";
import { TEMPLATES, type TemplateSlug } from "./cards";
import {
  buildBook, buildEnvelope, buildPaperMaps, CARD_HEIGHT, CARD_WIDTH, createShadow, disposeScene, ENVELOPE_WIDTH,
} from "./scene-model";
import { drawingCanvas } from "./drawing-canvas";
import { galleryOffset, GALLERY_SLOTS, isGallerySlotHidden, MAX_ZOOM, MIN_ZOOM, type ModelDraft, type PageProjection, type SceneCommand, type SceneEvent, type SceneImpulse, type SceneProps, type SceneState } from "./scene-layout";

type Book = ReturnType<typeof buildBook>;

function unit(value: number) {
  return THREE.MathUtils.clamp(value, 0, 1);
}

function ease(value: number) {
  const t = unit(value);
  return t * t * (3 - 2 * t);
}

function span(value: number, start: number, end: number) {
  return ease((value - start) / (end - start));
}

function lights(scene: THREE.Scene) {
  const ambient = new THREE.HemisphereLight("#fffdf8", "#b19583", 1.22);
  const key = new THREE.DirectionalLight("#fff5e7", 1.66);
  key.position.set(-3.9, 5.85, 5);
  const fill = new THREE.DirectionalLight("#fffdef", .66);
  fill.position.set(3.7, -.4, 5);
  const rim = new THREE.DirectionalLight("#ffffff", .22);
  rim.position.set(2.8, 3.8, -3);
  scene.add(ambient, key, fill, rim);
  return { key, fill, rim };
}

/**
 * Builds a gentle warm-atelier reflection map scoped ONLY to metallic foil, gilded edges,
 * and wax seals — NEVER applied globally to paper or inside pages so text & art stay crisp!
 */
function createAtelierEnvironment(renderer: THREE.WebGLRenderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color("#4a382c");

  const addLightPanel = (color: string, intensity: number, w: number, h: number, x: number, y: number, z: number) => {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    envScene.add(mesh);
    return { mesh, mat };
  };

  const panels = [
    addLightPanel("#fff3dc", 1.85, 9, 6, -5.5, 7.2, 6.5),
    addLightPanel("#ffe6b8", 1.35, 4.5, 9, 7.2, 2.2, 5.0),
    addLightPanel("#e8d2be", 0.95, 12, 10, 0, -7.5, 2.0),
  ];

  const target = pmrem.fromScene(envScene, 0.055);
  for (const p of panels) {
    p.mesh.geometry.dispose();
    p.mat.dispose();
  }
  pmrem.dispose();
  return target;
}

function resolution(aspect: number) {
  // Preserve enough negative space around the main object on narrow stages.
  return Math.max(5.63, 4.05 / aspect);
}

export function createRenderer(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  initialState: SceneState,
  emit: (message: SceneEvent) => void,
) {
  let state = initialState;
  const read = () => state;
  const onZoomChange = (value: number) => emit({ type: "zoom", value });
  const onWaxAnchor = (x: number, y: number) => emit({ type: "wax", x, y });
  const options = { alpha: true, antialias: true, powerPreference: "high-performance" as const };
  const context = canvas.getContext("webgl2", options) as WebGL2RenderingContext | null;
  if (!context) throw new Error("WebGL2 unavailable");
  const renderer = new THREE.WebGLRenderer({ canvas, context, ...options });
  let precompile = typeof document !== "undefined" && renderer.extensions.has("KHR_parallel_shader_compile");
  let compiling = false;
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const envTarget = createAtelierEnvironment(renderer);
  const metalEnv = envTarget.texture;
  const camera = new THREE.OrthographicCamera(-4, 4, 3, -3, .1, 40);
  camera.position.z = 14;
  const allMaps = buildPaperMaps();
  const books = new Map<TemplateSlug, { book: Book; shadow: ReturnType<typeof createShadow>; contact: ReturnType<typeof createShadow> }>();
  let envelope: ReturnType<typeof buildEnvelope> | undefined;
  const envShadow = createShadow(.27);
  envShadow.renderOrder = -2;
  envShadow.position.z = -5.0;
  scene.add(envShadow);
  const rig = lights(scene);

  let width = 0;
  let height = 0;
  let cameraSize = 0;
  let open = read().open ? 1 : 0;
  let previousTime = 0;
  let elapsed = 0;
  let frame = 0;
  let initial = true;
  let inViewport = false;
  let renderUntil = 0;
  let lastProjection = -Infinity;
  let activeSlug = read().draft.template;
  let activeEnvelope: SceneProps["envelope"];
  let animationTime = 0;
  let completed = false;
  let lost = false;
  let activeDraft: ModelDraft | null = null;
  let activeSticker: string | null | undefined;
  let requestedPitch = 0;
  let requestedYaw = 0;
  let pitch = 0;
  let yaw = 0;
  let velYaw = 0;
  let velPitch = 0;
  let targetGyroPitch = 0;
  let targetGyroYaw = 0;
  let gyroPitch = 0;
  let gyroYaw = 0;

  let requestedZoom = 1;
  let zoom = 1;
  let requestedPanX = 0;
  let requestedPanY = 0;
  let panX = 0;
  let panY = 0;
  let activeFocusMessage = false;
  let lastImpulseId = 0;
  let impulseKind: SceneImpulse["kind"] | null = null;
  let impulseStart = 0;
  let lastWaxX = -1;
  let lastWaxY = -1;
  const waxWorld = new THREE.Vector3();
  let reducedMotion = false;
  const damp = THREE.MathUtils.damp;
  const mix = THREE.MathUtils.lerp;

  function wake(duration = 690) {
    renderUntil = Math.max(renderUntil, performance.now() + duration);
    if (!frame && !lost) frame = requestAnimationFrame(render);
  }

  function clampPan(zLevel = requestedZoom) {
    if (!width || !height || !cameraSize || zLevel <= 1.001) {
      requestedPanX = 0;
      requestedPanY = 0;
      return;
    }
    const aspect = width / height;
    const factor = 1 - 1 / zLevel;
    const maxX = Math.max(activeFocusMessage ? CARD_WIDTH / 2 : 0, cameraSize * aspect * .54 * factor);
    const maxY = cameraSize * .52 * factor;
    requestedPanX = THREE.MathUtils.clamp(requestedPanX, -maxX, maxX);
    requestedPanY = THREE.MathUtils.clamp(requestedPanY, -maxY, maxY);
  }

  function createBook(slug: TemplateSlug, draft: ModelDraft) {
    let entry = books.get(slug);
    if (!entry) {
      const book = buildBook(slug, draft, allMaps, metalEnv);
      const shadow = createShadow(.38);
      const contact = createShadow(.23);
      shadow.position.z = -5.2;
      contact.position.z = -5.2;
      shadow.renderOrder = contact.renderOrder = -3;
      entry = { book, shadow, contact };
      books.set(slug, entry);
      scene.add(book.root, shadow, contact);
      if (read().mode === "gallery") {
        const slot = GALLERY_SLOTS[galleryOffset(slug, read().draft.template)];
        book.root.position.set(slot.x, slot.y, slot.z);
        book.root.scale.setScalar(slot.scale);
        book.root.rotation.set(slot.pitch, slot.yaw, slot.roll);
      }
    }
    return entry;
  }

  function updateProjection(aspect: number, nextSize: number) {
    camera.top = nextSize / 2;
    camera.bottom = -nextSize / 2;
    camera.left = -nextSize * aspect / 2;
    camera.right = nextSize * aspect / 2;
    camera.updateProjectionMatrix();
  }

  function updateViewport(view: Extract<SceneCommand, { type: "viewport" }>) {
    reducedMotion = view.reduced;
    inViewport = view.visible;
    width = view.width;
    height = view.height;
    if (!width || !height) return;
    if (renderer.getPixelRatio() !== view.ratio || canvas.width !== Math.floor(width * view.ratio) || canvas.height !== Math.floor(height * view.ratio)) {
      renderer.setDrawingBufferSize(width, height, view.ratio);
    }
    if (!cameraSize) cameraSize = resolution(width / height);
    updateProjection(width / height, cameraSize / zoom);
    wake();
  }

  function handleContextLoss(event: Event) {
    event.preventDefault();
    lost = true;
    cancelAnimationFrame(frame);
    emit({ type: "failed" });
  }

  renderer.domElement.addEventListener("webglcontextlost", handleContextLoss);
  function updateBookPose(book: Book, x: number, y: number, z: number, rx: number, ry: number, rz: number, scale: number, fraction: number, dt: number, direct = false) {
    const root = book.root;
    if (direct) {
      root.position.set(x, y, z);
      root.rotation.set(rx, ry, rz);
      root.scale.setScalar(scale);
    } else {
      root.position.x = damp(root.position.x, x, 10, dt);
      root.position.y = damp(root.position.y, y, 10, dt);
      root.position.z = damp(root.position.z, z, 10, dt);
      root.rotation.x = damp(root.rotation.x, rx, 10, dt);
      root.rotation.y = damp(root.rotation.y, ry, 10, dt);
      root.rotation.z = damp(root.rotation.z, rz, 10, dt);
      root.scale.setScalar(damp(root.scale.x, scale, 12, dt));
    }
    book.hinge.rotation.y = -fraction * (Math.PI - .068);
    book.stickerGroup.visible = fraction > .36;
  }

  function updateBookShadow(entry: ReturnType<typeof createBook>, opacity: number, offset = 0) {
    const { book, shadow, contact } = entry;
    const { x, y } = book.root.position;
    const scale = book.root.scale.x;
    shadow.position.x = x + .14 - offset * .7;
    shadow.position.y = y - 2.17 * scale;
    shadow.scale.set((4.25 + offset) * scale, .72, 1);
    shadow.material.opacity = opacity * .88;
    contact.position.x = x + .27 - offset / 2;
    contact.position.y = y - .09;
    contact.scale.set((3.96 + offset * 1.7) * scale, 4.34 * scale, 1);
    contact.material.opacity = opacity * .35;
  }

  function render(now: number) {
    frame = 0;
    if (lost || compiling) return;
    const props = read();
    const envelopePhase = props.envelope ?? "none";
    const timing = (envelopePhase === "packing" || envelopePhase === "breaking") && (activeEnvelope !== envelopePhase || !completed);
    const visible = inViewport && width > 0 && height > 0;
    if (!visible && !timing) return;
    const staticSeal = props.mode === "pack" && (envelopePhase === "unsealed" || envelopePhase === "sealed");
    const idle = !initial && !timing && now > renderUntil;
    // No frame callbacks or worker messages at rest. Input and resize wake the scene.
    if (idle && (reducedMotion || staticSeal)) return;
    frame = requestAnimationFrame(render);
    if (idle && now - previousTime < (width < 500 ? 33 : 20)) return;
    const dt = initial ? .05 : Math.min(.11, (now - previousTime) / 1000);
    previousTime = now;

    const { draft, mode, selectedSticker } = props;
    const gallery = mode === "gallery";
    const mobile = width < 500 || width / height < 1.17;
    elapsed += dt;
    if (activeSlug !== draft.template) {
      activeSlug = draft.template;
      requestedPitch = 0;
      requestedYaw = 0;
      velYaw = 0;
      velPitch = 0;
      if (requestedZoom !== 1 || requestedPanX !== 0 || requestedPanY !== 0) {
        requestedZoom = 1;
        requestedPanX = 0;
        requestedPanY = 0;
        onZoomChange?.(1);
      }
    }

    if (activeEnvelope !== envelopePhase) {
      activeEnvelope = envelopePhase;
      animationTime = now;
      completed = false;
      if (envelopePhase !== "none" && envelopePhase !== "opened") {
        requestedPitch = 0;
        requestedYaw = 0;
        if (requestedZoom !== 1 || requestedPanX !== 0 || requestedPanY !== 0) {
          requestedZoom = 1;
          requestedPanX = 0;
          requestedPanY = 0;
          onZoomChange?.(1);
        }
      }
    }

    const wantFocus = Boolean(props.focusMessage) && Boolean(props.open) && ! (envelopePhase !== "none" && envelopePhase !== "opened");
    if (activeFocusMessage !== wantFocus) {
      activeFocusMessage = wantFocus;
      if (wantFocus) {
        const spreadHeight = (2 * CARD_WIDTH + .56) * height / Math.max(width, 1);
        requestedZoom = mode === "letter" && mobile
          ? THREE.MathUtils.clamp(spreadHeight * .94 / CARD_HEIGHT, 1.6, 1.92)
          : 1.85;
        velPitch = velYaw = 0;
        requestedPitch = 0;
        requestedYaw = 0;
        requestedPanX = CARD_WIDTH * .5;
        requestedPanY = mode === "letter" && mobile ? -.065 : 0;
        onZoomChange?.(requestedZoom);
      } else if (requestedZoom > 1.01) {
        requestedZoom = 1;
        requestedPanX = 0;
        requestedPanY = 0;
        onZoomChange?.(1);
      }
      wake(900);
    }

    const wallTime = now - animationTime;
    const time = reducedMotion && wallTime >= 125 ? 3 : wallTime / 1000;
    const showEnvelope = envelopePhase !== "none" && envelopePhase !== "opened";
    const packaging = envelopePhase === "packing";
    const breaking = envelopePhase === "breaking";
    // During packing keep the tucked card visible inside the V-cutout until the closing flap covers it;
    // during breaking reveal the card inside the pocket as soon as the flap starts lifting.
    const displayBook = !showEnvelope || (packaging && time < 2.28) || (breaking && time > .45);
    const targetOpen = Number(Boolean(props.open) && !showEnvelope);
    open = reducedMotion || initial ? targetOpen : damp(open, targetOpen, 8.7, dt);
    if (!reducedMotion && (Math.abs(velYaw) > .0004 || Math.abs(velPitch) > .0004)) {
      requestedYaw = THREE.MathUtils.clamp(requestedYaw + velYaw * dt, -.73, .73);
      requestedPitch = THREE.MathUtils.clamp(requestedPitch + velPitch * dt, -.49, .49);
      const decay = Math.exp(-5.4 * dt);
      velYaw *= decay;
      velPitch *= decay;
      if (Math.abs(velYaw) <= .0004) velYaw = 0;
      if (Math.abs(velPitch) <= .0004) velPitch = 0;
    }
    pitch = damp(pitch, requestedPitch, 14, dt);
    yaw = damp(yaw, requestedYaw, 14, dt);
    const gyroWeight = !reducedMotion && zoom < 1.08 && !showEnvelope ? (1 - open * .55) : 0;
    gyroPitch = damp(gyroPitch, targetGyroPitch * gyroWeight, 7, dt);
    gyroYaw = damp(gyroYaw, targetGyroYaw * gyroWeight, 7, dt);

    if (props.impulse && props.impulse.id !== lastImpulseId) {
      lastImpulseId = props.impulse.id;
      impulseKind = props.impulse.kind;
      impulseStart = now;
      wake(1300);
    }
    let impYaw = 0;
    let impPitch = 0;
    let impScale = 1;
    if (!reducedMotion && impulseKind) {
      const dur = impulseKind === "paper" ? 1150 : impulseKind === "inspire" ? 880 : 620;
      const t = (now - impulseStart) / dur;
      if (t >= 1) {
        impulseKind = null;
      } else {
        const decay = Math.pow(1 - t, 1.35);
        if (impulseKind === "paper") {
          // Gentle left-right light inspection sweep so cardstock grain & pearl sheen catch the light.
          impYaw = Math.sin(t * Math.PI * 2) * .31 * decay;
          impPitch = Math.sin(t * Math.PI) * .06 * decay;
        } else if (impulseKind === "cover") {
          impYaw = Math.sin(t * Math.PI * 1.4) * .22 * decay;
          impScale = 1 + Math.sin(t * Math.PI) * .032 * decay;
        } else {
          impYaw = Math.sin(t * Math.PI * 2) * .26 * decay;
          impPitch = Math.sin(t * Math.PI * 1.5) * .08 * decay;
          impScale = 1 + Math.sin(t * Math.PI) * .04 * decay;
        }
      }
    }

    const totalPitch = pitch + gyroPitch + impPitch;
    const totalYaw = yaw + gyroYaw + impYaw;
    // Subtle grazing light response ONLY when card is closed; keep inside reading light steady & calm.
    rig.key.position.set(-3.9 + totalYaw * (1 - open) * 1.35, 5.85 - totalPitch * (1 - open) * .95, 5);
    zoom = reducedMotion ? requestedZoom : damp(zoom, requestedZoom, 12, dt);
    panX = reducedMotion ? requestedPanX : damp(panX, requestedPanX, 12, dt);
    panY = reducedMotion ? requestedPanY : damp(panY, requestedPanY, 12, dt);

    const selected = createBook(activeSlug, draft);
    if (activeDraft !== draft || activeSticker !== selectedSticker) {
      selected.book.update(draft, selectedSticker);
      activeDraft = draft;
      activeSticker = selectedSticker;
    }

    if (gallery && open < .76) {
      for (const { slug } of TEMPLATES) {
        if (!isGallerySlotHidden(galleryOffset(slug, activeSlug))) createBook(slug, draft);
      }
    }

    if (width && height) {
      const aspect = width / height;
      // During the exchange, reserve vertical headroom for the card rising cleanly clear of the envelope mouth.
      const wideBook = (CARD_WIDTH * 2 + .56) / aspect;
      const envelopeView = (ENVELOPE_WIDTH + .44) / aspect;
      const baseSize = mobile && mode !== "gallery" ? Math.max(5.40, 3.85 / aspect) : resolution(aspect);
      const openFit = Math.max(baseSize, wideBook);
      // The send drawer leaves a short preview on phones. Fit the sealed envelope to that space.
      const sealPreview = mode === "pack" && envelopePhase === "sealed" && width < 500;
      const envFit = Math.max(sealPreview ? 3.96 : baseSize, envelopeView, breaking || packaging ? 7.25 : 0);
      const desiredSize = showEnvelope ? envFit : mix(baseSize, openFit, open);
      cameraSize = !cameraSize || initial || reducedMotion ? desiredSize : damp(cameraSize, desiredSize, 10, dt);
      clampPan(requestedZoom);
      updateProjection(aspect, cameraSize / zoom);
      camera.position.set(panX, panY, 14);
    }

    const drift = reducedMotion ? 0 : Math.sin(elapsed * 1.18) * .021;
    const envSlotY = -.76;
    const cardAboveY = 2.26;
    const cardPocketZ = .08;
    const packEnvY = -3.1 * (1 - span(time, 0, .64)) + envSlotY * (1 - span(time, 1.88, 2.55));
    const breakEnvY = envSlotY * span(time, .24, .78) - 3.8 * span(time, 1.56, 2.34);

    for (const [slug, entry] of books) {
      const active = slug === activeSlug;
      const { book, shadow, contact } = entry;
      const sideOffset = gallery ? galleryOffset(slug, activeSlug) : 0;
      const sideSlot = GALLERY_SLOTS[sideOffset] ?? GALLERY_SLOTS[0];
      const visible = active ? displayBook : gallery && open < .76 && !isGallerySlotHidden(sideOffset);
      book.root.visible = shadow.visible = contact.visible = visible;
      if (!visible) {
        if (gallery && isGallerySlotHidden(sideOffset)) {
          updateBookPose(book, sideSlot.x, sideSlot.y, sideSlot.z, sideSlot.pitch, sideSlot.yaw, sideSlot.roll, sideSlot.scale, 0, dt, true);
        }
        continue;
      }
      const spotDim = !gallery || active ? 1 : (sideOffset === 1 || sideOffset === 6 ? .96 : .92);
      book.setSpotlight(spotDim);
      book.animate(elapsed, active ? totalYaw : sideSlot.yaw * .3, active ? totalPitch : 0, active ? open : 0, reducedMotion, active ? props.draggingSticker : null);

      if (gallery) {
        const mobileX = mobile ? .86 : 1;
        const direction = Math.sign(sideSlot.x);
        const displaced = active ? sideSlot.x + open * CARD_WIDTH / 2 : (sideSlot.x + direction * open * 1.65) * mobileX;
        const scale = active ? 1 : sideSlot.scale * (mobile && sideSlot.z < -3.5 ? .93 : 1) * (1 - open * .70);
        const travel = Math.abs(book.root.position.x - displaced);
        const targetZ = active ? sideSlot.z + Math.min(1.1, travel * .55) : sideSlot.z - Math.min(.9, travel * .3);
        updateBookPose(
          book, displaced, sideSlot.y + drift * (active ? 1 : .4), targetZ,
          sideSlot.pitch + (active ? totalPitch : 0), sideSlot.yaw * (1 - open * .75) + (active ? totalYaw : 0),
          sideSlot.roll * (1 - open * .84), scale, active ? open : 0, dt, reducedMotion,
        );
        updateBookShadow(entry, active ? .47 : .31 * (1 - open), active ? open * 1.55 : 0);
      } else if (packaging) {
        const prep = span(time, .04, .78);
        const insert = span(time, .86, 1.72);
        const followEnv = span(time, 1.88, 2.55);
        const x = mix(open * CARD_WIDTH / 2, 0, prep);
        const y = insert > 0
          ? mix(cardAboveY, envSlotY * (1 - followEnv), insert)
          : mix(.035, cardAboveY, prep);
        const z = mix(.30, cardPocketZ, span(time, .08, .72));
        const scale = mix(1, .84, prep);
        updateBookPose(book, x, y, z, .057 * (1 - prep), -.10 * (1 - prep), mix(-.025, Math.PI / 2, prep), scale, open, dt, true);
        updateBookShadow(entry, .32 * (1 - insert));
      } else if (breaking) {
        const pull = span(time, .82, 1.54);
        const present = span(time, 1.56, 2.34);
        const x = 0;
        const y = present > 0
          ? mix(cardAboveY, .035, present)
          : mix(breakEnvY, cardAboveY, pull);
        const z = mix(cardPocketZ, .30, span(time, 1.62, 2.30));
        const scale = mix(.84, 1, present);
        updateBookPose(book, x, y, z, .057 * present, -.10 * present, mix(Math.PI / 2, -.025, present), scale, 0, dt, true);
        updateBookShadow(entry, pull * .43);
      } else {
        const x = open * CARD_WIDTH / 2;
        const baseYaw = -.10 * (1 - open * .84);
        updateBookPose(book, x, .035 + drift, .30, .057 + totalPitch, baseYaw + totalYaw, -.025 * (1 - open * .75), impScale, open, dt, initial || reducedMotion);
        updateBookShadow(entry, .46, open * 1.58);
      }
    }

    envShadow.visible = showEnvelope;
    if (envelope) envelope.root.visible = showEnvelope;
    if (showEnvelope) {
      if (!envelope) {
        envelope = buildEnvelope(allMaps, metalEnv);
        scene.add(envelope.root);
      }
      envelope.setWax(draft.wax ?? "rose");
      const env = envelope.root;
      // The press target follows the envelope, so keep it still while sealing.
      let positionY = mode === "pack" ? 0 : drift;
      let envRx = .02;
      let envRy = -.048;
      let envRz = -.014;
      let flap = 0;
      let wax = 0;
      let fracture = 0;
      let envelopeScale = 1;
      const progress = unit(props.sealProgress ?? 0);
      const beadProgress = envelopePhase === "unsealed" ? Math.max(.26, progress) : progress;
      if (packaging) {
        positionY = packEnvY;
        // Keep envelope strictly parallel to card during insertion, then settle to poised tilt once sealed shut.
        const settleTilt = span(time, 2.24, 2.58);
        envRx *= settleTilt;
        envRy *= settleTilt;
        envRz *= settleTilt;
        flap = 3.06 * span(time, .06, .62) * (1 - span(time, 1.85, 2.52));
      } else if (breaking) {
        positionY = breakEnvY;
        const flattenTilt = 1 - span(time, 0, .42);
        envRx *= flattenTilt;
        envRy *= flattenTilt;
        envRz *= flattenTilt;
        envelopeScale = mix(1, .84, span(time, 1.56, 2.34));
        flap = 3.06 * span(time, .36, .88);
        fracture = span(time, .02, .55);
        wax = 1;
      } else if (envelopePhase === "sealed") {
        wax = .001 + .999 * span(time, 0, .48);
        if (mode === "letter") wax = 1;
      }

      env.position.set(0, positionY, -.12);
      env.rotation.set(envRx, envRy, envRz);
      env.scale.setScalar(envelopeScale);
      envelope.update(flap, beadProgress, wax, fracture);
      if (envelopePhase === "unsealed" || envelopePhase === "sealed") {
        env.updateMatrixWorld(true);
        envelope.waxSpot.getWorldPosition(waxWorld);
        waxWorld.project(camera);
        const wx = Math.round(((waxWorld.x + 1) * 50) * 10) / 10;
        const wy = Math.round(((1 - waxWorld.y) * 50) * 10) / 10;
        if (Math.abs(wx - lastWaxX) >= .2 || Math.abs(wy - lastWaxY) >= .2) {
          lastWaxX = wx;
          lastWaxY = wy;
          onWaxAnchor(wx, wy);
        }
      }
      envShadow.position.x = .035;
      envShadow.position.y = positionY - 1.59;
      envShadow.scale.set(ENVELOPE_WIDTH * 1.05 * envelopeScale, .58, 1);
      envShadow.material.opacity = .28 * (1 - (breaking ? span(time, 1.56, 2.26) : 0));
    }

    if (visible && precompile) {
      // Keep inputs live while the browser compiles shaders on the non-worker path.
      // Disposing materials earlier would invalidate Three's program readiness checks.
      precompile = false;
      compiling = true;
      void renderer.compileAsync(scene, camera).then(finishCompilation, finishCompilation);
      return;
    }
    if (visible) {
      renderer.render(scene, camera);
      // Tiny idle drift barely moves hit areas. Keep full-rate projections during gestures.
      if ((!idle || now - lastProjection >= 90) && (showEnvelope || (selected.book.printed && (!props.open || selected.book.hasPages)))) {
        publishView(props);
        lastProjection = now;
      }
      initial = false;
    }

    if (!completed && ((packaging && time >= 2.6) || (breaking && time >= 2.4))) {
      completed = true;
      emit({ type: "complete", phase: packaging ? "packing" : "breaking" });
    }
  }

  function publishView(props: SceneState) {
    const pixels = height * zoom / cameraSize;
    const pages: PageProjection[] = [];
    function project(slug: TemplateSlug, side: PageProjection["side"], mesh: THREE.Mesh) {
      const e = mesh.matrixWorld.elements;
      // Only the printed face can receive a pointer.
      if (e[10] <= 0) return;
      pages.push({
        slug, side,
        x: width / 2 + (e[12] - panX) * pixels, y: height / 2 - (e[13] - panY) * pixels, z: e[14],
        ux: e[0] * CARD_WIDTH * pixels, uy: -e[1] * CARD_WIDTH * pixels, uz: e[2] * CARD_WIDTH,
        vx: -e[4] * CARD_HEIGHT * pixels, vy: e[5] * CARD_HEIGHT * pixels, vz: -e[6] * CARD_HEIGHT,
      });
    }
    for (const [slug, { book }] of books) {
      if (!book.root.visible) continue;
      project(slug, "cover", book.panel);
      if (book.rightInner.visible) {
        project(slug, "left", book.leftInner);
        project(slug, "right", book.rightInner);
      }
    }
    emit({ type: "frame", pages, slug: props.draft.template, open: Boolean(props.open), envelope: props.envelope });
  }

  function rotate(dx: number, dy: number) {
    velYaw = 0;
    velPitch = 0;
    requestedYaw = THREE.MathUtils.clamp(requestedYaw + dx * .006, -.73, .73);
    requestedPitch = THREE.MathUtils.clamp(requestedPitch + dy * .006, -.49, .49);
    wake();
  }

  function fling(vx: number, vy: number) {
    if (reducedMotion) return;
    velYaw = THREE.MathUtils.clamp(vx * .0055, -2.4, 2.4);
    velPitch = THREE.MathUtils.clamp(vy * .0045, -1.6, 1.6);
    if (Math.abs(velYaw) > .04 || Math.abs(velPitch) > .04) wake(950);
  }

  function zoomTo(nextZoom: number) {
    const props = read();
    if (props.envelope && props.envelope !== "none" && props.envelope !== "opened") return 1;
    const prev = requestedZoom;
    const clamped = Math.round(THREE.MathUtils.clamp(nextZoom, MIN_ZOOM, MAX_ZOOM) * 100) / 100;
    requestedZoom = clamped;
    // On narrow portrait screens, zooming into an unfolded card naturally biases toward the right message page.
    if (prev <= 1.05 && clamped > 1.15 && props.open && width > 0 && height > 0 && width / height < 1.15 && Math.abs(requestedPanX) < .05) {
      requestedPanX = CARD_WIDTH * .44;
    }
    clampPan(clamped);
    wake(900);
    onZoomChange?.(clamped);
    return clamped;
  }

  function zoomBy(factor: number) {
    return zoomTo(requestedZoom * factor);
  }

  function pan(dx: number, dy: number) {
    if (requestedZoom <= 1.01 || !height || !cameraSize) return;
    const unitsPerPx = (cameraSize / zoom) / height;
    requestedPanX -= dx * unitsPerPx;
    requestedPanY += dy * unitsPerPx;
    clampPan(requestedZoom);
    wake();
  }

  function resetView() {
    requestedZoom = 1;
    requestedPanX = 0;
    requestedPanY = 0;
    requestedPitch = 0;
    requestedYaw = 0;
    wake(900);
    onZoomChange?.(1);
  }

  function releaseGpu() {
    scene.environment = null;
    envTarget.dispose();
    disposeScene(scene, allMaps);
    renderer.dispose();
  }

  function finishCompilation() {
    compiling = false;
    if (lost) releaseGpu();
    else wake();
  }

  function destroy() {
    lost = true;
    cancelAnimationFrame(frame);
    renderer.domElement.removeEventListener("webglcontextlost", handleContextLoss);
    if (!compiling) releaseGpu();
  }

  function receive(command: SceneCommand) {
    if (lost) return;
    switch (command.type) {
      case "state":
        state = command.props;
        wake();
        break;
      case "viewport": updateViewport(command); break;
      case "print": {
        const images = command.images.map((image, index) => {
          if (!("close" in image)) return image;
          const sheet = drawingCanvas();
          sheet.width = image.width;
          sheet.height = image.height;
          const readPixels = command.layer === "relief" && (index === 0 || index === 2);
          const ctx = sheet.getContext("2d", readPixels ? { willReadFrequently: true } : undefined)!;
          ctx.drawImage(image, 0, 0);
          image.close();
          return sheet;
        });
        createBook(command.slug, state.draft).book.applyPrint(command.layer, images);
        wake();
        break;
      }
      case "gyro":
        targetGyroYaw = command.x;
        targetGyroPitch = command.y;
        wake(360);
        break;
      case "rotate": rotate(command.x, command.y); break;
      case "fling": fling(command.x, command.y); break;
      case "pan": pan(command.x, command.y); break;
      case "zoomTo": zoomTo(command.value); break;
      case "zoomBy": zoomBy(command.value); break;
      case "reset": resetView(); break;
    }
  }
  return { destroy, receive };
}
