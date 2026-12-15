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

export async function mountSharedAnatomyViewer(root, onSelect, onReady, options = {}) {
  const host = root?.querySelector("#muscle-model-viewer");
  const status = root?.querySelector("#muscle-model-status");
  const loadButton = root?.querySelector("#muscle-model-load");
  if (!host || !status || !loadButton) throw new Error("The Anatomy Centre viewer host is incomplete.");

  let disposed = false, loaded = false, loading = false, renderer = null, scene = null, camera = null;
  let controls = null, observer = null, frame = 0, modelRoot = null, center = null, bodySize = null;
  let skin = null, fat = null, muscles = null, skeleton = null, tendons = null;
  let muscleMeshes = [], skeletalMeshes = [], selectedMesh = null, selectionLayer = "muscles", lastSelection = null;
  let autoRotate = false, explode = 0, modelScale = 1, lastPointerState = { down: false, up: false, selected: null };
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
    const distance = modelScale * 2.6;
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
      muscles = modelRoot.getObjectByName("muscles");
      skeleton = modelRoot.getObjectByName("skeleton");
      if (!skin || !muscles || !skeleton) throw new Error("The female model is missing its skin, muscle or skeletal system.");
      for (const name of ["organs", "vessels", "nerves"]) {
        const group = modelRoot.getObjectByName(name);
        if (group) group.visible = false;
      }
      const skinMicrotexture = createSkinMicrotexture(THREE);
      const skinBounds = new THREE.Box3().setFromObject(skin);
      const skinSize = skinBounds.getSize(new THREE.Vector3());
      const skinCenter = skinBounds.getCenter(new THREE.Vector3());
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
          copy.roughness = 0.78;
          copy.metalness = 0;
          copy.bumpMap = skinMicrotexture;
          copy.bumpScale = 0.0045;
          // Warm the source model's grayscale diffuse appearance without replacing its texture detail.
          copy.onBeforeCompile = shader => {
            shader.uniforms.herSkinBounds = { value: new THREE.Vector4(skinCenter.x, skinBounds.min.y, skinSize.x, skinSize.y) };
            shader.uniforms.herSkinFront = { value: skinBounds.max.z };
            shader.vertexShader = shader.vertexShader
              .replace("#include <common>", "#include <common>\\nvarying vec3 vHerSkinWorld;")
              .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\\nvHerSkinWorld = worldPosition.xyz;");
            shader.fragmentShader = shader.fragmentShader
              .replace("#include <common>", "#include <common>\\nvarying vec3 vHerSkinWorld;\\nuniform vec4 herSkinBounds;\\nuniform float herSkinFront;")
              .replace("#include <color_fragment>", `#include <color_fragment>
    // A restrained warm undertone makes the reference skin read as human rather than grey.
    diffuseColor.rgb *= vec3(1.16, 0.91, 0.80);
    float herNX = (vHerSkinWorld.x - herSkinBounds.x) / max(herSkinBounds.z, 0.001) + 0.5;
    float herNY = (vHerSkinWorld.y - herSkinBounds.y) / max(herSkinBounds.w, 0.001);
    float herFront = step(herSkinFront - herSkinBounds.w * 0.075, vHerSkinWorld.z);
    // Subtle areolar tone variation, mirrored across the chest.
    float herChestY = 0.735;
    float herNippleL = length(vec2((herNX - 0.455) * 2.1, (herNY - herChestY) * 2.0));
    float herNippleR = length(vec2((herNX - 0.545) * 2.1, (herNY - herChestY) * 2.0));
    float herAreola = (1.0 - smoothstep(0.010, 0.021, min(herNippleL, herNippleR))) * herFront;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.34, 0.34), herAreola * 0.42);
    // A fine, understated external-anatomy landmark for educational reference.
    float herPelvisY = 0.405;
    float herSlitX = abs(herNX - 0.5);
    float herSlitY = abs(herNY - herPelvisY);
    float herSlit = (1.0 - smoothstep(0.0018, 0.0045, herSlitX)) *
                    (1.0 - smoothstep(0.018, 0.030, herSlitY)) * herFront;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.43, 0.20, 0.23), herSlit * 0.58);`);
            shader.vertexShader = shader.vertexShader.replace(
              "#include <worldpos_vertex>",
              "#include <worldpos_vertex>\\nvHerSkinWorld = worldPosition.xyz;"
            );
          };
          copy.customProgramCacheKey = () => "optimum-her-natural-skin-details-v1";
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
      camera.position.set(center.x + modelScale * 0.12, center.y + modelScale * 0.08, center.z + modelScale * 2.6);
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
          getState: () => ({ loaded, visibility: { ...visibility }, skinVisible: skin?.visible, musclesVisible: muscles?.visible, skeletonVisible: skeleton?.visible, bodySize: bodySize ? { x: bodySize.x, y: bodySize.y, z: bodySize.z } : null, modelScale, center: center ? { x: center.x, y: center.y, z: center.z } : null, cameraPosition: camera ? { x: camera.position.x, y: camera.position.y, z: camera.position.z } : null, muscleMeshCount: muscleMeshes.length, mappedMuscleMeshCount: muscleMeshes.filter(mesh => mesh.userData.regionId).length, boneMeshCount: skeletalMeshes.length, visibleMuscleMeshCount: muscleMeshes.filter(mesh => mesh.visible).length, renderCalls: renderer?.info?.render?.calls || 0, renderedTriangles: renderer?.info?.render?.triangles || 0, firstMesh: muscleMeshes[0] ? { name: muscleMeshes[0].name, structureName: muscleMeshes[0].userData.structureName, positionCount: muscleMeshes[0].geometry?.attributes?.position?.count || 0, drawRange: muscleMeshes[0].geometry?.drawRange, material: materialList(muscleMeshes[0].material).map(m => ({ visible: m.visible, opacity: m.opacity, transparent: m.transparent, side: m.side })) } : null, muscleNames: muscleMeshes.slice(0, 8).map(mesh => mesh.userData.structureName || mesh.name), lastSelection, lastPointerState: { ...lastPointerState } }),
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
