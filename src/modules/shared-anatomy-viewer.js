import { getMuscleRegionForStructure } from "./muscle-recovery.js";

const MODEL_URL = new URL("../../assets/anatomy/anatomy-female.glb", import.meta.url).href;
const THREE_LOADER_URL = "../../assets/vendor/three/examples/jsm/loaders/GLTFLoader.js";
const ORBIT_CONTROLS_URL = "../../assets/vendor/three/examples/jsm/controls/OrbitControls.js";
const MESHOPT_URL = "../../assets/vendor/three/examples/jsm/libs/meshopt_decoder.module.js";

async function loadRuntime() {
  const [THREE, loader, controls, decoder] = await Promise.all([
    import("three"), import(THREE_LOADER_URL), import(ORBIT_CONTROLS_URL), import(MESHOPT_URL)
  ]);
  return { THREE, GLTFLoader: loader.GLTFLoader, OrbitControls: controls.OrbitControls, MeshoptDecoder: decoder.MeshoptDecoder };
}

const labelFor = value => String(value || "Anatomical structure")
  .replace(/[_-]+/g, " ").replace(/\b\w/g, character => character.toUpperCase());

function smoothFemaleSkinSurface(skin, THREE) {
  if (!skin) return { modifiedVertices: 0, diagnostics: [] };
  let modifiedVertices = 0;
  skin.updateWorldMatrix(true, true);
  const bounds = new THREE.Box3().setFromObject(skin);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const halfWidth = size.x * 0.12;
  const lowerY = bounds.min.y + size.y * 0.28;
  const upperY = bounds.min.y + size.y * 0.49;
  const flattenZ = bounds.max.z - size.z * 0.28;
  const edgeY = size.y * 0.018;
  const edgeZ = size.z * 0.035;
  const smooth = (a, b, value) => {
    const t = THREE.MathUtils.clamp((value - a) / Math.max(0.00001, b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  // Derive the chest width from the torso itself rather than the full-body
  // bounds (which include the arms and can place breast landmarks too far apart).
  let chestMinX = Infinity, chestMaxX = -Infinity;
  skin.traverse(object => {
    if (!object.isMesh || !object.geometry?.attributes?.position) return;
    object.updateWorldMatrix(true, false);
    const position = object.geometry.attributes.position;
    const world = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      world.fromBufferAttribute(position, i).applyMatrix4(object.matrixWorld);
      const yFraction = (world.y - bounds.min.y) / Math.max(0.00001, size.y);
      if (yFraction >= 0.64 && yFraction <= 0.77 &&
          world.z > center.z + size.z * 0.04 &&
          Math.abs(world.x - center.x) <= size.x * 0.24) {
        chestMinX = Math.min(chestMinX, world.x);
        chestMaxX = Math.max(chestMaxX, world.x);
      }
    }
  });
  const measuredChestWidth = Number.isFinite(chestMinX) && Number.isFinite(chestMaxX)
    ? chestMaxX - chestMinX
    : size.x * 0.34;
  // Keep the augmentation tightly localized to the two breast mounds.
  // The previous broad Gaussian reached most of the torso and its diagnostics
  // misleadingly counted nearly every skin vertex as a breast vertex.
  const breastOffsetX = measuredChestWidth * 0.245;
  const breastRadiusX = measuredChestWidth * 0.235;
  const breastRadiusY = size.y * 0.058;
  const breastY = bounds.min.y + size.y * 0.728;
  const diagnostics = [];
  let breastVertexCount = 0;
  let maxBreastDisplacement = 0;
  skin.traverse(object => {
    if (!object.isMesh || !object.geometry?.attributes?.position) return;
    object.updateWorldMatrix(true, false);
    const geometry = object.geometry.clone();
    const position = geometry.attributes.position;
    const inverse = object.matrixWorld.clone().invert();
    const local = new THREE.Vector3();
    const world = new THREE.Vector3();
    let minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
    const bands = [0, 0, 0, 0, 0, 0];
    const bandZMax = Array(6).fill(-Infinity);
    const bandZMin = Array(6).fill(Infinity);
    let centralFrontCount = 0;
    for (let i = 0; i < position.count; i++) {
      local.fromBufferAttribute(position, i);
      world.copy(local).applyMatrix4(object.matrixWorld);
      const yFraction = (world.y - bounds.min.y) / Math.max(0.00001, size.y);
      minY = Math.min(minY, world.y); maxY = Math.max(maxY, world.y);
      minZ = Math.min(minZ, world.z); maxZ = Math.max(maxZ, world.z);
      if (Math.abs(world.x - center.x) < size.x * 0.15 && world.z > center.z) {
        const bandIndex = Math.max(0, Math.min(5, Math.floor(yFraction * 10) - 2));
        if (bandIndex >= 0 && bandIndex < bands.length) {
          bands[bandIndex]++;
          bandZMax[bandIndex] = Math.max(bandZMax[bandIndex], world.z);
          bandZMin[bandIndex] = Math.min(bandZMin[bandIndex], world.z);
        }
        if (yFraction >= 0.25 && yFraction <= 0.55) centralFrontCount++;
      }
      const xMask = 1 - smooth(halfWidth * 0.55, halfWidth, Math.abs(world.x - center.x));
      const yMask = smooth(lowerY, lowerY + edgeY, world.y) * (1 - smooth(upperY - edgeY, upperY, world.y));
      const frontMask = smooth(flattenZ - edgeZ, flattenZ + edgeZ, world.z);
      const mask = xMask * yMask * frontMask;
      let changed = false;
      if (mask > 0 && world.z > flattenZ) {
        world.z -= (world.z - flattenZ) * mask * 0.95;
        changed = true;
      }
      // Only deform the front-facing chest surface. A tight, paired Gaussian
      // creates two distinct rounded mounds while preserving the sternum,
      // shoulders, abdomen and side/back silhouette.
      const chestFront = smooth(center.z + size.z * 0.10, center.z + size.z * 0.30, world.z);
      const leftBreast = Math.exp(-0.5 * (
        Math.pow((world.x - (center.x - breastOffsetX)) / breastRadiusX, 2) +
        Math.pow((world.y - breastY) / breastRadiusY, 2)
      ));
      const rightBreast = Math.exp(-0.5 * (
        Math.pow((world.x - (center.x + breastOffsetX)) / breastRadiusX, 2) +
        Math.pow((world.y - breastY) / breastRadiusY, 2)
      ));
      const breastFullness = Math.max(leftBreast, rightBreast) * chestFront;
      if (breastFullness > 0.025) {
        const forwardDisplacement = size.y * 0.085 * breastFullness;
        world.z += forwardDisplacement;
        world.x += (world.x < center.x ? -1 : 1) * measuredChestWidth * 0.032 * breastFullness;
        breastVertexCount++;
        maxBreastDisplacement = Math.max(maxBreastDisplacement, forwardDisplacement);
        changed = true;
      }
      world.applyMatrix4(inverse);
      if (changed) {
        modifiedVertices++;
        position.setXYZ(i, world.x, world.y, world.z);
      }
    }
    diagnostics.push({ name: object.name, type: object.type, isSkinnedMesh: Boolean(object.isSkinnedMesh), positionCount: position.count, minY, maxY, minZ, maxZ, centralFrontCount, bands, bandZMin, bandZMax });
    position.needsUpdate = true;
    // Rebuild normals after the chest surface is reshaped so the larger,
    // rounded contours receive correct lighting instead of retaining the
    // original flat-chest shading.
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    object.geometry = geometry;
  });
  return { modifiedVertices, diagnostics, chestWidth: measuredChestWidth, breastVertexCount, maxBreastDisplacement };
}

export async function mountSharedAnatomyViewer(root, onSelect, onReady, options = {}) {
  const host = root?.querySelector("#muscle-model-viewer");
  const status = root?.querySelector("#muscle-model-status");
  const loadButton = root?.querySelector("#muscle-model-load");
  if (!host || !status || !loadButton) throw new Error("The Anatomy Centre viewer host is incomplete.");

  let disposed = false, loaded = false, loading = false, renderer = null, scene = null, camera = null;
  let breastShapeDiagnostics = null;
  let controls = null, observer = null, frame = 0, modelRoot = null, center = null, bodySize = null;
  let skin = null, fat = null, muscles = null, skeleton = null, tendons = null, skinPatch = null;
  let muscleMeshes = [], skeletalMeshes = [], selectedMesh = null, selectionLayer = "muscles", lastSelection = null;
  let autoRotate = false, explode = 0, modelScale = 1, smoothedSkinVertices = 0, skinSmoothingDiagnostics = [], lastPointerState = { down: false, up: false, selected: null };
  const visibility = { underwear: true, skin: false, fat: false, muscles: false, tendons: false, skeleton: false };
  let recoveryRegions = [], recoveryEnabled = true;

  const setStatus = message => { if (status && status.isConnected) status.textContent = message; };
  const resize = () => {
    if (disposed || !renderer || !host.isConnected) return;
    const width = Math.max(1, host.clientWidth), height = Math.max(280, host.clientHeight);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    renderer.render(scene, camera);
  };
  const materialList = material => Array.isArray(material) ? material : [material];
const createSkinMicrotexture = THREE => {
  const size = 256;
  const pixels = new Uint8Array(size * size);
  let seed = 73421;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const fine = ((seed >>> 24) / 255 - 0.5) * 13;
      const wave = Math.sin(x * 0.19 + Math.sin(y * 0.07)) * 1.8 + Math.sin(y * 0.13 + Math.cos(x * 0.05)) * 1.5;
      pixels[y * size + x] = Math.max(0, Math.min(255, 128 + fine + wave));
    }
  }
  const texture = new THREE.DataTexture(pixels, size, size, THREE.RedFormat);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
};
  const setSkinPresentation = () => {
    if (!skin) return;
    const wearing = visibility.underwear && !visibility.skin;
    const translucent = visibility.skin && (visibility.fat || visibility.muscles || visibility.tendons || visibility.skeleton);
    skin.traverse(object => {
      if (!object.isMesh || !object.userData.herSkinMaterials) return;
      object.material = wearing ? object.userData.herBriefMaterials : object.userData.herSkinMaterials;
      for (const material of materialList(object.material)) {
        material.transparent = translucent && !wearing;
        material.opacity = translucent && !wearing ? 0.22 : 1;
        material.depthWrite = !(translucent && !wearing);
        material.needsUpdate = true;
      }
    });
    if (skinPatch) {
      skinPatch.visible = !wearing;
      skinPatch.material.transparent = true;
      skinPatch.material.opacity = translucent && !wearing ? 0.22 : 0.65;
      skinPatch.material.depthWrite = false;
      skinPatch.material.needsUpdate = true;
    }
  };
  const applyLayers = () => {
    if (!skin) return;
    skin.visible = Boolean(visibility.underwear || visibility.skin);
    fat.visible = Boolean(visibility.fat);
    muscles.visible = Boolean(visibility.muscles);
    skeleton.visible = Boolean(visibility.skeleton);
    tendons.visible = Boolean(visibility.tendons && tendons.children.length);
    setSkinPresentation();
    selectionLayer = visibility.skeleton ? "skeleton" : "muscles";
    if (visibility.muscles && !visibility.skeleton) selectionLayer = "muscles";
    if (visibility.skeleton && !visibility.muscles) selectionLayer = "skeleton";
    if (!visibility.muscles && !visibility.skeleton) selectionLayer = visibility.skin ? "skin" : "muscles";
    if (visibility.tendons && !tendons.children.length) setStatus("The female reference model does not yet include a separate tendon/ligament mesh layer. HER does not load the male reference-body model as a substitute.");
    else if (loaded) setStatus("Female Anatomy Atlas ready. Tap an individual muscle or bone to inspect it.");
    if (renderer) renderer.render(scene, camera);
  };
  const applyHighlights = () => {
    const byRegion = new Map(recoveryRegions.map(region => [region.id, region]));
    for (const mesh of muscleMeshes) {
      const region = byRegion.get(mesh.userData.regionId);
      const color = recoveryEnabled && region ? region.color : "#000000";
      const selected = mesh === selectedMesh;
      for (const material of materialList(mesh.material)) {
        if (!material.emissive) continue;
        material.emissive.set(color);
        material.emissiveIntensity = recoveryEnabled && region ? (selected ? 0.9 : 0.48) : (selected ? 0.55 : 0);
      }
    }
    for (const mesh of skeletalMeshes) {
      for (const material of materialList(mesh.material)) {
        if (!material.emissive) continue;
        material.emissive.set(mesh === selectedMesh ? "#ff4da6" : "#000000");
        material.emissiveIntensity = mesh === selectedMesh ? 0.75 : 0;
      }
    }
    if (renderer) renderer.render(scene, camera);
  };
  const select = mesh => {
    if (!mesh) return false;
    selectedMesh = mesh;
    const layer = mesh.userData.layer || selectionLayer;
    const kind = layer === "skeleton" ? "bone" : layer === "muscles" ? "muscle" : layer;
    const sourceName = mesh.userData.structureName || mesh.name;
    const regionId = kind === "muscle" ? mesh.userData.regionId || getMuscleRegionForStructure(sourceName) : null;
    const structure = {
      name: labelFor(sourceName),
      kind,
      layer: layer === "skeleton" ? "Skeletal" : labelFor(layer),
      region: regionId || null
    };
    lastSelection = { name: structure.name, kind, layer, regionId };
    onSelect?.(structure.name, regionId, structure);
    applyHighlights();
    return true;
  };
  const resetView = () => {
    if (!controls) return;
    explode = 0;
    for (const group of [skin, fat, muscles, tendons, skeleton]) if (group) group.position.set(0, 0, 0);
    controls.reset();
    controls.autoRotate = autoRotate;
    renderer?.render(scene, camera);
  };
  const setExplode = value => {
    explode = Math.max(0, Math.min(100, Number(value) || 0)) / 100;
    if (!center || !bodySize) return;
    const distance = modelScale * 0.16 * explode;
    for (const [group, factor] of [[fat, 0.7], [muscles, 1.2], [tendons, 1.55], [skeleton, 1.9]]) {
      if (!group) continue;
      group.position.set(0, distance * factor, 0);
    }
    renderer?.render(scene, camera);
  };
  const setView = view => {
    if (!camera || !controls || !center || !bodySize) return false;
    const distance = modelScale * 2.2;
    if (view === "front") camera.position.set(center.x, center.y, center.z + distance);
    else if (view === "back") camera.position.set(center.x, center.y, center.z - distance);
    else if (view === "side") camera.position.set(center.x + distance, center.y, center.z);
    else camera.position.set(center.x + distance * 0.16, center.y + bodySize.y * 0.08, center.z + distance);
    controls.target.copy(center);
    controls.update();
    renderer?.render(scene, camera);
    return true;
  };

  const api = {
    meshes: muscleMeshes,
    selectRegion(regionId) {
      const target = muscleMeshes.find(mesh => mesh.userData.regionId === regionId);
      return target ? select(target) : false;
    },
    setLayer(layer, enabled) {
      if (!(layer in visibility)) return false;
      visibility[layer] = Boolean(enabled);
      if (layer === "underwear" && enabled) visibility.skin = false;
      if (layer === "skin" && enabled) visibility.underwear = false;
      applyLayers();
      return true;
    },
    setPreset(layer) {
      if (!(layer in visibility)) return false;
      for (const key of Object.keys(visibility)) visibility[key] = key === layer;
      applyLayers();
      return true;
    },
    showAllLayers() {
      Object.assign(visibility, { underwear: false, skin: true, fat: true, muscles: true, tendons: true, skeleton: true });
      applyLayers();
      return true;
    },
    setView,
    setAutoRotate(enabled) { autoRotate = Boolean(enabled); if (controls) controls.autoRotate = autoRotate; return true; },
    setExplode,
    resetView,
    send(message) {
      if (message?.type === "optimum-anatomy-recovery-highlights") {
        recoveryEnabled = message.enabled !== false;
        if (Array.isArray(message.regions)) recoveryRegions = message.regions;
        applyHighlights();
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (window.__herAnatomyDebug) delete window.__herAnatomyDebug;
      if (frame) cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("resize", resize);
      controls?.dispose();
      renderer?.dispose();
      renderer?.domElement?.remove();
      loadButton.removeEventListener("click", handleLoad);
    }
  };

  const makeBriefMaterial = (source, bounds, THREE) => {
    const material = source.clone();
    material.onBeforeCompile = shader => {
      const centerX = (bounds.min.x + bounds.max.x) / 2;
      const width = (bounds.max.x - bounds.min.x) * 0.39;
      const bottom = bounds.min.y + (bounds.max.y - bounds.min.y) * 0.365;
      const top = bounds.min.y + (bounds.max.y - bounds.min.y) * 0.565;
      shader.uniforms.herBriefs = { value: new THREE.Vector4(centerX, width, bottom, top) };
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vHerBriefWorld;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvHerBriefWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vHerBriefWorld;\nuniform vec4 herBriefs;")
        .replace("#include <color_fragment>", "#include <color_fragment>\nfloat herX = abs(vHerBriefWorld.x - herBriefs.x);\nfloat herWidth = herBriefs.y;\nfloat herBottom = herBriefs.z;\nfloat herTop = herBriefs.w;\nfloat herLegEdge = herBottom + 0.035 * smoothstep(herWidth * 0.48, herWidth, herX);\nfloat herMask = step(herX, herWidth) * step(herLegEdge, vHerBriefWorld.y) * step(vHerBriefWorld.y, herTop);\nvec3 herBlue = vec3(0.035, 0.19, 0.78);\ndiffuseColor.rgb = mix(diffuseColor.rgb, herBlue, herMask);");
      material.customProgramCacheKey = () => "optimum-her-painted-blue-boxer-briefs-v1";
    };
    material.needsUpdate = true;
    return material;
  };

  const handleLoad = async () => {
    if (loading || loaded || disposed) return;
    loading = true;
    loadButton.disabled = true;
    loadButton.textContent = "Loading anatomy…";
    setStatus("Loading the female anatomy model…");
    try {
      const { THREE, GLTFLoader, OrbitControls, MeshoptDecoder } = await loadRuntime();
      if (disposed || !host.isConnected) return;
      scene = new THREE.Scene();
      scene.background = new THREE.Color("#080d16");
      camera = new THREE.PerspectiveCamera(34, 1, 0.01, 100);
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "low-power" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.domElement.setAttribute("aria-label", "Interactive 3D female anatomy. Drag to rotate, pinch to zoom, and tap individual muscles or bones.");
      renderer.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:none";
      host.replaceChildren(renderer.domElement);
      scene.add(new THREE.HemisphereLight(0xe8f1ff, 0x253247, 2));
      const key = new THREE.DirectionalLight(0xffffff, 2.1); key.position.set(3, 4, 5); scene.add(key);
      const fill = new THREE.DirectionalLight(0xffa9d5, 0.8); fill.position.set(-4, 2, -3); scene.add(fill);
      const rim = new THREE.DirectionalLight(0xffffff, 1.1); rim.position.set(0, 2, -4); scene.add(rim);
      setStatus("Downloading the female anatomy model…");
      const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
      const gltf = await loader.loadAsync(MODEL_URL);
      if (disposed || !host.isConnected) return;
      const gltfRoot = gltf.scene;
      if (gltfRoot.matrixAutoUpdate) gltfRoot.updateMatrix();
      modelRoot = new THREE.Group();
      modelRoot.name = "her-female-anatomy-root";
      modelRoot.matrix.copy(gltfRoot.matrix);
      modelRoot.matrixAutoUpdate = false;
      for (const child of [...gltfRoot.children]) modelRoot.add(child);
      modelRoot.visible = true;
      skin = modelRoot.getObjectByName("skin");
      modelRoot.updateMatrixWorld(true);
      const smoothingResult = smoothFemaleSkinSurface(skin, THREE);
      smoothedSkinVertices = smoothingResult.modifiedVertices;
      breastShapeDiagnostics = { chestWidth: smoothingResult.chestWidth, breastVertexCount: smoothingResult.breastVertexCount, maxBreastDisplacement: smoothingResult.maxBreastDisplacement };
      skinSmoothingDiagnostics = smoothingResult.diagnostics;
      muscles = modelRoot.getObjectByName("muscles");
      skeleton = modelRoot.getObjectByName("skeleton");
      if (!skin || !muscles || !skeleton) throw new Error("The female model is missing its skin, muscle or skeletal system.");
      for (const name of ["organs", "vessels", "nerves"]) {
        const group = modelRoot.getObjectByName(name);
        if (group) group.visible = false;
      }
      const skinMicrotexture = createSkinMicrotexture(THREE);
      const skinDetailBounds = new THREE.Box3().setFromObject(skin);
      const skinDetailSize = skinDetailBounds.getSize(new THREE.Vector3());
      const measuredChestWidth = smoothingResult.chestWidth || skinDetailSize.x * 0.34;
      const breastLandmarks = {
        centerX: (skinDetailBounds.min.x + skinDetailBounds.max.x) / 2,
        centerY: skinDetailBounds.min.y + skinDetailSize.y * 0.70,
        offsetX: measuredChestWidth * 0.23,
        radiusX: measuredChestWidth * 0.34,
        radiusY: skinDetailSize.y * 0.13,
        frontZ: (skinDetailBounds.min.z + skinDetailBounds.max.z) / 2,
        frontFade: skinDetailSize.z * 0.10
      };
      skin.traverse(object => {
        object.visible = true;
        if (!object.isMesh) return;
        object.frustumCulled = false;
        const originalMaterial = object.material;
        const skinMaterials = materialList(originalMaterial).map(material => {
          const copy = material.clone();
          copy.side = THREE.DoubleSide;
          copy.visible = true;
          copy.transparent = false;
          copy.opacity = 1;
          copy.depthWrite = true;
          // The source female reference mesh uses a neutral grey material. Multiply
          // its existing maps/vertex colours by a warm, natural skin base tint.
          // Keep this on the skin material only; the blue briefs use their own shader.
          copy.color.set("#d8a88d");
          // The source GLB's vertex colors/base texture are near-black in the
          // female reference asset. They multiply the material tint to black,
          // hiding every anatomical detail in the browser preview. Use the
          // explicit HER skin base tint and generated microtexture instead.
          copy.vertexColors = false;
          copy.map = null;
          // Localized, low-contrast external anatomy details belong to the skin
          // presentation only. The separate boxer-brief material replaces this shader.
          copy.onBeforeCompile = shader => {
            shader.uniforms.herBreastLandmarks = { value: new THREE.Vector4(
              breastLandmarks.centerX, breastLandmarks.centerY,
              breastLandmarks.radiusX, breastLandmarks.radiusY
            ) };
            shader.uniforms.herBreastOffsetX = { value: breastLandmarks.offsetX };
            shader.uniforms.herFrontZ = { value: breastLandmarks.frontZ };
            shader.uniforms.herFrontFade = { value: breastLandmarks.frontFade };
            shader.uniforms.herSlitCenterY = { value: skinDetailBounds.min.y + skinDetailSize.y * 0.405 };
            shader.vertexShader = shader.vertexShader
              .replace("#include <common>", "#include <common>\nvarying vec3 vHerSkinWorld;")
              .replace("#include <begin_vertex>", "#include <begin_vertex>\nvHerSkinWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;");
            shader.fragmentShader = shader.fragmentShader
              .replace("#include <common>", "#include <common>\nvarying vec3 vHerSkinWorld;\nuniform vec4 herBreastLandmarks;\nuniform float herBreastOffsetX;\nuniform float herFrontZ;\nuniform float herFrontFade;\nuniform float herSlitCenterY;")
              .replace("#include <color_fragment>", `#include <color_fragment>
    float herFront = smoothstep(herFrontZ, herFrontZ + herFrontFade, vHerSkinWorld.z);
    float herCenterX = herBreastLandmarks.x;
    float herCenterY = herBreastLandmarks.y;
    float herRadiusX = herBreastLandmarks.z;
    float herRadiusY = herBreastLandmarks.w;
    float herAreolaL = length(vec2(
      (vHerSkinWorld.x - (herCenterX - herBreastOffsetX)) / (herRadiusX * 0.25),
      (vHerSkinWorld.y - herCenterY) / (herRadiusY * 0.22)
    ));
    float herAreolaR = length(vec2(
      (vHerSkinWorld.x - (herCenterX + herBreastOffsetX)) / (herRadiusX * 0.25),
      (vHerSkinWorld.y - herCenterY) / (herRadiusY * 0.22)
    ));
    float herAreola = (1.0 - smoothstep(0.78, 1.0, min(herAreolaL, herAreolaR))) * herFront;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.60, 0.24, 0.29), herAreola * 0.46);

    float herNippleL = length(vec2(
      (vHerSkinWorld.x - (herCenterX - herBreastOffsetX)) / (herRadiusX * 0.075),
      (vHerSkinWorld.y - herCenterY) / (herRadiusY * 0.075)
    ));
    float herNippleR = length(vec2(
      (vHerSkinWorld.x - (herCenterX + herBreastOffsetX)) / (herRadiusX * 0.075),
      (vHerSkinWorld.y - herCenterY) / (herRadiusY * 0.075)
    ));
    float herNipple = (1.0 - smoothstep(0.62, 1.0, min(herNippleL, herNippleR))) * herFront;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.48, 0.14, 0.19), herNipple * 0.62);

    float herSlitX = abs(vHerSkinWorld.x - herCenterX);
    float herSlitY = abs(vHerSkinWorld.y - herSlitCenterY);
    float herSlit = (1.0 - smoothstep(0.0009, 0.0018, herSlitX)) *
                    (1.0 - smoothstep(0.010, 0.020, herSlitY)) * herFront;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.22, 0.055, 0.08), herSlit * 0.58);`);
          };
          copy.customProgramCacheKey = () => "optimum-her-natural-skin-details-chest-landmarks-v3";
          copy.roughness = 0.78;
          copy.metalness = 0;
          copy.bumpMap = skinMicrotexture;
          copy.bumpScale = 0.0045;
          if ("sheen" in copy) {
            copy.sheen = 0.16;
            copy.sheenRoughness = 0.88;
          }
          copy.needsUpdate = true;
          return copy;
        });
        const briefMaterials = skinMaterials.map(material => makeBriefMaterial(material, new THREE.Box3().setFromObject(skin), THREE));
        object.userData.herSkinMaterials = Array.isArray(originalMaterial) ? skinMaterials : skinMaterials[0];
        object.userData.herBriefMaterials = Array.isArray(originalMaterial) ? briefMaterials : briefMaterials[0];
      });
      const bounds = new THREE.Box3().setFromObject(skin);
      center = bounds.getCenter(new THREE.Vector3());
      bodySize = bounds.getSize(new THREE.Vector3());
      fat = skin.clone(true);
      fat.name = "her-fat-illustrative-shell";
      fat.scale.setScalar(0.972);
      fat.traverse(object => {
        if (!object.isMesh) return;
        const originalMaterial = object.material;
        const fatMaterials = materialList(originalMaterial).map(material => {
          const copy = material.clone();
          copy.color = new THREE.Color("#dfbd83");
          copy.side = THREE.DoubleSide;
          copy.visible = true;
          copy.transparent = false;
          copy.opacity = 1;
          copy.depthWrite = true;
          copy.emissive = new THREE.Color("#4a3218");
          copy.emissiveIntensity = 0.06;
          return copy;
        });
        object.material = Array.isArray(originalMaterial) ? fatMaterials : fatMaterials[0];
      });

      // Add a restrained, skin-only external anatomy landmark on the smoothed
      // central pelvic surface. It is hidden with the blue boxer-brief layer.
      let skinMeshForPatch = null;
      skin.traverse(object => { if (object.isMesh && !skinMeshForPatch) skinMeshForPatch = object; });
      if (skinMeshForPatch) {
        const slitShape = new THREE.Shape();
        slitShape.moveTo(0, -0.03);
        slitShape.bezierCurveTo(0.0045, -0.015, 0.0045, 0.015, 0, 0.03);
        slitShape.bezierCurveTo(-0.0045, 0.015, -0.0045, -0.015, 0, -0.03);
        const slitGeometry = new THREE.ShapeGeometry(slitShape, 24);
        const slitMaterial = new THREE.MeshBasicMaterial({
          color: "#8f4851",
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.65,
          depthWrite: false,
          toneMapped: true
        });
        skinPatch = new THREE.Mesh(slitGeometry, slitMaterial);
        skinPatch.name = "her-external-anatomy-skin-detail";
        skinPatch.position.set(0, -0.19, 0.09);
        skinPatch.frustumCulled = false;
        skinPatch.renderOrder = 2;
        skinMeshForPatch.add(skinPatch);
      }

      tendons = modelRoot.getObjectByName("tendons") || new THREE.Group();
      tendons.name = "her-female-tendons";
      tendons.visible = false;
      modelRoot.add(fat);
      if (!modelRoot.getObjectByName("tendons")) modelRoot.add(tendons);
      scene.add(modelRoot);
      scene.updateMatrixWorld(true);
      for (const [group, layer, kind] of [[muscles, "muscles", "muscle"], [skeleton, "skeleton", "bone"]]) {
        group.traverse(object => {
          object.visible = true;
          if (!object.isMesh) return;
          object.frustumCulled = false;
          object.userData.layer = layer;
          object.userData.kind = kind;
          let structureNode = object;
          while (structureNode.parent && structureNode.parent !== group) structureNode = structureNode.parent;
          object.userData.structureName = structureNode.name || object.name;
          if (kind === "muscle") object.userData.regionId = getMuscleRegionForStructure(object.userData.structureName);
          const originalMaterial = object.material;
          const layerMaterials = materialList(originalMaterial).map(material => {
            const copy = material.clone();
            copy.side = THREE.DoubleSide;
            copy.visible = true;
            copy.transparent = false;
            copy.opacity = 1;
            copy.depthWrite = true;
            copy.needsUpdate = true;
            if (copy.emissive) copy.emissive.set("#000000");
            return copy;
          });
          object.material = Array.isArray(originalMaterial) ? layerMaterials : layerMaterials[0];
          if (kind === "muscle") muscleMeshes.push(object);
          else skeletalMeshes.push(object);
        });
      }
      const allBounds = new THREE.Box3().setFromObject(modelRoot);
      center = allBounds.getCenter(new THREE.Vector3());
      bodySize = allBounds.getSize(new THREE.Vector3());
      modelScale = Math.max(bodySize.x, bodySize.y, bodySize.z, 0.1);
      camera.position.set(center.x + modelScale * 0.12, center.y + modelScale * 0.08, center.z + modelScale * 2.2);
      camera.near = Math.max(0.001, modelScale / 1000);
      camera.far = modelScale * 20;
      camera.updateProjectionMatrix();
      controls = new OrbitControls(camera, renderer.domElement);
      controls.target.copy(center);
      controls.enableDamping = true;
      controls.dampingFactor = 0.075;
      controls.minDistance = modelScale * 0.8;
      controls.maxDistance = modelScale * 4.5;
      controls.maxPolarAngle = Math.PI - 0.08;
      controls.update();
      const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
      raycaster.layers.enableAll();
      camera.layers.enableAll();
      const pickMeshAtPointer = layer => {
        const group = layer === "skeleton" ? skeleton : muscles;
        const targets = layer === "skeleton" ? skeletalMeshes : muscleMeshes;
        const exactHit = raycaster.intersectObject(group, true)[0];
        if (exactHit?.object) return exactHit.object;
        const candidates = [];
        for (const mesh of targets) {
          if (!mesh.geometry) continue;
          const bounds = new THREE.Box3().setFromObject(mesh);
          const point = raycaster.ray.intersectBox(bounds, new THREE.Vector3());
          if (!point) continue;
          const size = bounds.getSize(new THREE.Vector3());
          candidates.push({ mesh, distance: raycaster.ray.origin.distanceTo(point), volume: size.x * size.y * size.z });
        }
        candidates.sort((a, b) => a.distance - b.distance || a.volume - b.volume);
        return candidates[0]?.mesh || null;
      };
      let down = null;
      renderer.domElement.addEventListener("pointerdown", event => { down = { x: event.clientX, y: event.clientY }; lastPointerState.down = true; lastPointerState.up = false; });
      renderer.domElement.addEventListener("pointerup", event => {
        if (!down || Math.hypot(event.clientX - down.x, event.clientY - down.y) > 7) { down = null; return; }
        down = null;
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
        camera.updateMatrixWorld(true);
        scene.updateMatrixWorld(true);
        raycaster.setFromCamera(pointer, camera);
        const hit = pickMeshAtPointer(selectionLayer);
        lastPointerState.up = true;
        lastPointerState.selected = hit ? (hit.userData.structureName || hit.name) : null;
        if (hit) select(hit);
      });
      if (new URLSearchParams(window.location.search).get("anatomy-test") === "1") {
        window.__herAnatomyDebug = {
          getState: () => ({ loaded, visibility: { ...visibility }, skinVisible: skin?.visible, musclesVisible: muscles?.visible, skeletonVisible: skeleton?.visible, bodySize: bodySize ? { x: bodySize.x, y: bodySize.y, z: bodySize.z } : null, modelScale, center: center ? { x: center.x, y: center.y, z: center.z } : null, cameraPosition: camera ? { x: camera.position.x, y: camera.position.y, z: camera.position.z } : null, smoothedSkinVertices, skinSmoothingDiagnostics, breastShapeDiagnostics, muscleMeshCount: muscleMeshes.length, mappedMuscleMeshCount: muscleMeshes.filter(mesh => mesh.userData.regionId).length, boneMeshCount: skeletalMeshes.length, visibleMuscleMeshCount: muscleMeshes.filter(mesh => mesh.visible).length, renderCalls: renderer?.info?.render?.calls || 0, renderedTriangles: renderer?.info?.render?.triangles || 0, firstMesh: muscleMeshes[0] ? { name: muscleMeshes[0].name, structureName: muscleMeshes[0].userData.structureName, positionCount: muscleMeshes[0].geometry?.attributes?.position?.count || 0, drawRange: muscleMeshes[0].geometry?.drawRange, material: materialList(muscleMeshes[0].material).map(m => ({ visible: m.visible, opacity: m.opacity, transparent: m.transparent, side: m.side })) } : null, muscleNames: muscleMeshes.slice(0, 8).map(mesh => mesh.userData.structureName || mesh.name), lastSelection, lastPointerState: { ...lastPointerState } }),
          pickPoint(layer) {
            const targetGroup = layer === "skeleton" ? skeleton : muscles;
            const rect = renderer.domElement.getBoundingClientRect();
            for (let y = 0.65; y >= -0.65; y -= 0.1) {
              for (let x = -0.55; x <= 0.55; x += 0.1) {
                pointer.set(x, y);
                camera.updateMatrixWorld(true);
                scene.updateMatrixWorld(true);
                raycaster.setFromCamera(pointer, camera);
                const hit = pickMeshAtPointer(layer);
                if (hit && (layer === "skeleton" || hit.userData.regionId)) return { x: (x + 1) * rect.width / 2, y: (1 - y) * rect.height / 2, name: hit.userData.structureName || hit.name };
              }
            }
            return null;
          }
        };
      }
      controls.addEventListener("change", () => renderer?.render(scene, camera));
      visibility.underwear = true;
      applyLayers();
      applyHighlights();
      controls.saveState();
      resize();
      if (typeof ResizeObserver !== "undefined") { observer = new ResizeObserver(resize); observer.observe(host); }
      window.addEventListener("resize", resize);
      loaded = true;
      loadButton.hidden = true;
      setStatus("Female Anatomy Atlas ready. Select Muscle or Skeletal, then tap an individual structure.");
      onReady?.();
      const animate = () => {
        if (disposed) return;
        if (!host.isConnected) { api.dispose(); return; }
        controls.update();
        renderer.render(scene, camera);
        frame = requestAnimationFrame(animate);
      };
      frame = requestAnimationFrame(animate);
    } catch (error) {
      controls?.dispose(); controls = null;
      renderer?.dispose(); renderer?.domElement?.remove(); renderer = null;
      host.innerHTML = '<div class="muscle-model-placeholder"><strong>Female anatomy could not be loaded</strong><span>Check your connection, then try again.</span></div>';
      const detail = String(error?.message || error || "Unknown error").slice(0, 220);
      setStatus("Female anatomy failed to load: " + detail + ". Tap Try loading again.");
      loadButton.textContent = "Try loading again";
      loadButton.disabled = false;
      loading = false;
      return;
    }
    loading = false;
  };
  loadButton.addEventListener("click", handleLoad);
  if (options.autoLoad) await handleLoad();
  if (!loaded && !disposed) loadButton.disabled = false;
  return api;
}
