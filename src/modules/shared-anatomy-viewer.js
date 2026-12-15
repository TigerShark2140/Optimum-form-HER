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
  const diagnostics = [];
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
      if (mask <= 0 || world.z <= flattenZ) continue;
      world.z -= (world.z - flattenZ) * mask * 0.95;
      modifiedVertices++;
      world.applyMatrix4(inverse);
      position.setXYZ(i, world.x, world.y, world.z);
    }
    diagnostics.push({ name: object.name, type: object.type, isSkinnedMesh: Boolean(object.isSkinnedMesh), positionCount: position.count, minY, maxY, minZ, maxZ, centralFrontCount, bands, bandZMin, bandZMax });
    position.needsUpdate = true;
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    object.geometry = geometry;
  });
  return { modifiedVertices, diagnostics };
}

export async function mountSharedAnatomyViewer(root, onSelect, onReady, options = {}) {
  const host = root?.querySelector("#muscle-model-viewer");
  const status = root?.querySelector("#muscle-model-status");
  const loadButton = root?.querySelector("#muscle-model-load");
  if (!host || !status || !loadButton) throw new Error("The Anatomy Centre viewer host is incomplete.");

  let disposed = false, loaded = false, loading = false, renderer = null, scene = null, camera = null;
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
      skinPatch.material.transparent = translucent && !wearing;
      skinPatch.material.opacity = translucent && !wearing ? 0.22 : 1;
      skinPatch.material.depthWrite = !(translucent && !wearing);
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
      skinSmoothingDiagnostics = smoothingResult.diagnostics;
      muscles = modelRoot.getObjectByName("muscles");
      skeleton = modelRoot.getObjectByName("skeleton");
      if (!skin || !muscles || !skeleton) throw new Error("The female model is missing its skin, muscle or skeletal system.");
      for (const name of ["organs", "vessels", "nerves"]) {
        const group = modelRoot.getObjectByName(name);
        if (group) group.visible = false;
      }
      const skinMicrotexture = createSkinMicrotexture(THREE);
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
          // Localized, low-contrast external anatomy details belong to the skin
          // presentation only. The separate boxer-brief material replaces this shader.
          copy.onBeforeCompile = shader => {
            shader.vertexShader = shader.vertexShader
              .replace("#include <common>", "#include <common>\nvarying vec3 vHerSkinLocal;")
              .replace("#include <begin_vertex>", "#include <begin_vertex>\nvHerSkinLocal = transformed;");
            shader.fragmentShader = shader.fragmentShader
              .replace("#include <common>", "#include <common>\nvarying vec3 vHerSkinLocal;")
              .replace("#include <color_fragment>", `#include <color_fragment>
    float herNX = vHerSkinLocal.x * 0.5 + 0.5;
    float herNY = vHerSkinLocal.y * 0.5 + 0.5;
    float herFront = smoothstep(0.005, 0.025, vHerSkinLocal.z);

    // Small, softly blended areolae with a slightly deeper central nipple tone.
    float herAreolaL = length(vec2((herNX - 0.435) / 0.010, (herNY - 0.735) / 0.009));
    float herAreolaR = length(vec2((herNX - 0.565) / 0.010, (herNY - 0.735) / 0.009));
    float herAreola = (1.0 - smoothstep(0.72, 1.0, min(herAreolaL, herAreolaR))) * herFront;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.52, 0.20, 0.23), herAreola * 0.34);

    float herNippleL = length(vec2((herNX - 0.435) / 0.0035, (herNY - 0.735) / 0.003));
    float herNippleR = length(vec2((herNX - 0.565) / 0.0035, (herNY - 0.735) / 0.003));
    float herNipple = (1.0 - smoothstep(0.55, 1.0, min(herNippleL, herNippleR))) * herFront;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.38, 0.105, 0.14), herNipple * 0.42);

    // A restrained midline vulvar landmark for clinical anatomy reference.
    float herSlitX = abs(herNX - 0.5);
    float herSlitY = abs(herNY - 0.405);
    float herSlit = (1.0 - smoothstep(0.0009, 0.0018, herSlitX)) *
                    (1.0 - smoothstep(0.010, 0.020, herSlitY)) * herFront;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.29, 0.095, 0.12), herSlit * 0.46);`);
          };
          copy.customProgramCacheKey = () => "optimum-her-natural-skin-details-v1";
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

      // The female reference skin mesh leaves the central external-pelvis area open.
      // Add a small curved skin surface there so the clinical midline landmark has
      // actual skin beneath it. It is deliberately excluded from the fat shell and
      // hidden whenever the blue boxer-brief presentation is active.
      let skinMeshForPatch = null;
      skin.traverse(object => { if (object.isMesh && !skinMeshForPatch) skinMeshForPatch = object; });
      if (skinMeshForPatch) {
        const patchGeometry = new THREE.BufferGeometry();
        const patchPositions = [], patchUvs = [], patchIndices = [];
        const rings = 12, segments = 48, radiusX = 0.07, radiusY = 0.08, centerY = -0.19;
        for (let ring = 0; ring <= rings; ring++) {
          const radius = ring / rings;
          for (let segment = 0; segment <= segments; segment++) {
            const angle = (segment / segments) * Math.PI * 2;
            const x = Math.cos(angle) * radiusX * radius;
            const y = centerY + Math.sin(angle) * radiusY * radius;
            const z = 0.005 + 0.015 * (1 - radius * radius);
            patchPositions.push(x, y, z);
            patchUvs.push(0.5 + x / (radiusX * 2), 0.5 + (y - centerY) / (radiusY * 2));
          }
        }
        for (let ring = 0; ring < rings; ring++) {
          for (let segment = 0; segment < segments; segment++) {
            const a = ring * (segments + 1) + segment;
            const b = a + segments + 1;
            patchIndices.push(a, b, a + 1, b, b + 1, a + 1);
          }
        }
        patchGeometry.setAttribute("position", new THREE.Float32BufferAttribute(patchPositions, 3));
        patchGeometry.setAttribute("uv", new THREE.Float32BufferAttribute(patchUvs, 2));
        patchGeometry.setIndex(patchIndices);
        patchGeometry.computeVertexNormals();
        const sourceSkinMaterial = Array.isArray(skinMeshForPatch.userData.herSkinMaterials)
          ? skinMeshForPatch.userData.herSkinMaterials[0]
          : skinMeshForPatch.userData.herSkinMaterials;
        if (sourceSkinMaterial) {
          const patchMaterial = sourceSkinMaterial.clone();
          patchMaterial.side = THREE.DoubleSide;
          patchMaterial.transparent = true;
          patchMaterial.opacity = 1;
          patchMaterial.depthWrite = false;
          patchMaterial.alphaTest = 0.01;
          const skinPatchShader = patchMaterial.onBeforeCompile;
          patchMaterial.onBeforeCompile = shader => {
            skinPatchShader(shader);
            shader.vertexShader = shader.vertexShader
              .replace("void main() {", "varying vec2 vHerPatchUv;\\nvoid main() {")
              .replace("#include <uv_vertex>", "#include <uv_vertex>\\nvHerPatchUv = uv;");
            shader.fragmentShader = shader.fragmentShader
              .replace("void main() {", "varying vec2 vHerPatchUv;\\nvoid main() {")
              .replace("#include <alphatest_fragment>", "float herPatchRadius = length((vHerPatchUv - vec2(0.5)) * 2.0);\\ndiffuseColor.a *= 1.0 - smoothstep(0.72, 1.0, herPatchRadius);\\n#include <alphatest_fragment>");
          };
          patchMaterial.customProgramCacheKey = () => "optimum-her-pelvic-skin-patch-v2";
          patchMaterial.needsUpdate = true;
          skinPatch = new THREE.Mesh(patchGeometry, patchMaterial);
          skinPatch.name = "her-external-anatomy-skin-detail";
          skinPatch.frustumCulled = false;
          skinPatch.renderOrder = 1;
          skinMeshForPatch.add(skinPatch);
        }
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
          getState: () => ({ loaded, visibility: { ...visibility }, skinVisible: skin?.visible, musclesVisible: muscles?.visible, skeletonVisible: skeleton?.visible, bodySize: bodySize ? { x: bodySize.x, y: bodySize.y, z: bodySize.z } : null, modelScale, center: center ? { x: center.x, y: center.y, z: center.z } : null, cameraPosition: camera ? { x: camera.position.x, y: camera.position.y, z: camera.position.z } : null, smoothedSkinVertices, skinSmoothingDiagnostics, muscleMeshCount: muscleMeshes.length, mappedMuscleMeshCount: muscleMeshes.filter(mesh => mesh.userData.regionId).length, boneMeshCount: skeletalMeshes.length, visibleMuscleMeshCount: muscleMeshes.filter(mesh => mesh.visible).length, renderCalls: renderer?.info?.render?.calls || 0, renderedTriangles: renderer?.info?.render?.triangles || 0, firstMesh: muscleMeshes[0] ? { name: muscleMeshes[0].name, structureName: muscleMeshes[0].userData.structureName, positionCount: muscleMeshes[0].geometry?.attributes?.position?.count || 0, drawRange: muscleMeshes[0].geometry?.drawRange, material: materialList(muscleMeshes[0].material).map(m => ({ visible: m.visible, opacity: m.opacity, transparent: m.transparent, side: m.side })) } : null, muscleNames: muscleMeshes.slice(0, 8).map(mesh => mesh.userData.structureName || mesh.name), lastSelection, lastPointerState: { ...lastPointerState } }),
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
