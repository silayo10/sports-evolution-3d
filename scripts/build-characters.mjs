/**
 * Builds the compact character assets in public/models/ from the original CC0 Quaternius packs.
 * The packs are NOT committed (≈260 MB); download them (see public/models/CREDITS.md) and run:
 *
 *   node scripts/build-characters.mjs <UniversalBaseCharacters dir> <UAL1 .glb> <UAL2 .glb>
 *
 * Output: athlete_m.glb, athlete_f.glb (body + eyes/brows, base color only, 512 px JPEG),
 * hair_<name>.glb (rigged to the same skeleton), anims_1.glb / anims_2.glb (only the clips we use, no meshes).
 * Everything is meshopt-compressed; the runtime loads it with MeshoptDecoder.
 */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, resample, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const [ubcDir, ual1, ual2] = process.argv.slice(2);
if (!ubcDir || !ual1 || !ual2) {
  console.error('usage: node scripts/build-characters.mjs <UBC dir> <UAL1_Standard.glb> <UAL2_Standard.glb>');
  process.exit(1);
}
const OUT = path.resolve('public/models');
fs.mkdirSync(OUT, { recursive: true });
await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

/** Clips we use, by source library. Keep in sync with ANIM in src/render/CharacterFactory.ts. */
const CLIPS = {
  anims_1: ['Idle_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop', 'Spell_Simple_Shoot', 'Punch_Cross', 'Hit_Chest', 'Dance_Loop', 'Sword_Attack'],
  anims_2: ['OverhandThrow', 'Sword_Regular_A', 'Sword_Regular_B', 'Sword_Regular_C', 'Yes', 'Hit_Knockback'],
};
const HAIR = ['Hair_Buzzed', 'Hair_SimpleParted', 'Hair_Long', 'Hair_Buns', 'Hair_BuzzedFemale'];

/** 1×1 PNG used in place of images the pack's .gltf files reference but don't ship (normal maps we drop anyway). */
const PLACEHOLDER_PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

/** Reads a .gltf even when some referenced images are missing, via a temp copy with placeholders. */
async function readTolerant(gltfPath) {
  const dir = path.dirname(gltfPath);
  const json = JSON.parse(fs.readFileSync(gltfPath, 'utf8'));
  const missing = (json.images ?? []).filter((im) => im.uri && !fs.existsSync(path.join(dir, decodeURIComponent(im.uri))));
  if (!missing.length) return io.read(gltfPath);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'chars-'));
  for (const f of fs.readdirSync(dir)) fs.copyFileSync(path.join(dir, f), path.join(tmp, f));
  for (const im of missing) fs.writeFileSync(path.join(tmp, decodeURIComponent(im.uri)), PLACEHOLDER_PNG);
  console.log(`  (${path.basename(gltfPath)}: ${missing.length} missing image(s) replaced by placeholders)`);
  const doc = await io.read(path.join(tmp, path.basename(gltfPath)));
  fs.rmSync(tmp, { recursive: true, force: true });
  return doc;
}

/** Drop everything the toon renderer ignores: extra UV sets, vertex colors, normal/roughness maps. */
function slimMaterialsAndAttributes(doc) {
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      for (const sem of prim.listSemantics()) {
        if (/^(TEXCOORD_[1-9]|COLOR_\d)$/.test(sem)) prim.setAttribute(sem, null);
      }
    }
  }
  for (const mat of doc.getRoot().listMaterials()) {
    mat.setNormalTexture(null);
    mat.setMetallicRoughnessTexture(null);
    mat.setOcclusionTexture(null);
  }
}

function isConstant(acc) {
  const n = acc.getCount();
  const a = acc.getElement(0, []);
  for (let i = 1; i < n; i++) {
    const b = acc.getElement(i, []);
    if (b.some((v, k) => Math.abs(v - a[k]) > 1e-5)) return false;
  }
  return true;
}

async function finish(doc, file, { textures = true } = {}) {
  await doc.transform(
    prune(),
    prune(), // second pass: disposing clips orphans their samplers' accessors, which one pass leaves behind
    dedup(),
    ...(textures ? [textureCompress({ encoder: sharp, targetFormat: 'jpeg', resize: [512, 512], quality: 82 })] : []),
    weld(),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
  );
  await io.write(path.join(OUT, file), doc);
  // Some intermediate steps keep stale accessors referenced until write; a read-back prune drops them for real.
  const back = await io.read(path.join(OUT, file));
  await back.transform(prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(path.join(OUT, file), back);
  console.log(`${file}: ${(fs.statSync(path.join(OUT, file)).size / 1024).toFixed(0)} KB`);
}

// ── bodies ───────────────────────────────────────────────
for (const [sex, name] of [['m', 'Superhero_Male_FullBody'], ['f', 'Superhero_Female_FullBody']]) {
  const doc = await readTolerant(path.join(ubcDir, 'Base Characters', 'Godot - UE', `${name}.gltf`));
  slimMaterialsAndAttributes(doc);
  await finish(doc, `athlete_${sex}.glb`);
}

// ── alternate skin tones (the free pack ships Light + Dark base colors; bodies embed Dark) ──
for (const [sex, file] of [['m', 'T_Superhero_Male_Ligh.png'], ['f', 'T_Superhero_Female_Light_BaseColor.png']]) {
  const src = path.join(ubcDir, 'Base Characters', 'Textures', file);
  await sharp(src).resize(512, 512).jpeg({ quality: 82 }).toFile(path.join(OUT, `skin_${sex}_light.jpg`));
  console.log(`skin_${sex}_light.jpg: ${(fs.statSync(path.join(OUT, `skin_${sex}_light.jpg`)).size / 1024).toFixed(0)} KB`);
}

// ── hair (rigged to the head bone of the same skeleton) ──
for (const h of HAIR) {
  const doc = await readTolerant(path.join(ubcDir, 'Hairstyles', 'Rigged to Head Bone', 'glTF (Godot -Unreal)', `${h}.gltf`));
  slimMaterialsAndAttributes(doc);
  await finish(doc, `${h.toLowerCase()}.glb`);
}

// ── animations: keep only the clips we use, drop the demo mannequin ──
for (const [file, src] of [['anims_1', ual1], ['anims_2', ual2]]) {
  const doc = await io.read(src);
  const keep = new Set(CLIPS[file]);
  for (const a of doc.getRoot().listAnimations()) if (!keep.has(a.getName())) a.dispose();
  const missing = CLIPS[file].filter((n) => !doc.getRoot().listAnimations().some((a) => a.getName() === n));
  if (missing.length) throw new Error(`${file}: missing clips ${missing.join(', ')}`);
  // Fingers are invisible at phone size and are ~60% of the keyframes: drop their tracks, plus constant scale tracks.
  for (const anim of doc.getRoot().listAnimations()) {
    for (const ch of anim.listChannels()) {
      const name = ch.getTargetNode()?.getName() ?? '';
      const out = ch.getSampler()?.getOutput();
      const constantScale = ch.getTargetPath() === 'scale' && out && isConstant(out);
      if (/^(index|middle|pinky|ring|thumb)_/.test(name) || constantScale) {
        const sampler = ch.getSampler();
        ch.dispose();
        sampler?.dispose();
      }
    }
  }
  for (const node of doc.getRoot().listNodes()) node.setMesh(null).setSkin(null);
  for (const m of doc.getRoot().listMeshes()) m.dispose();
  for (const s of doc.getRoot().listSkins()) s.dispose();
  await doc.transform(resample({ tolerance: 5e-4 }));
  await finish(doc, `${file}.glb`, { textures: false });
}

const total = fs.readdirSync(OUT).filter((f) => f.endsWith('.glb')).reduce((a, f) => a + fs.statSync(path.join(OUT, f)).size, 0);
console.log(`total ${(total / 1024).toFixed(0)} KB`);
