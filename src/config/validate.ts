import { HIT_SOUNDS, JERSEY_PATTERNS, type ModelSpec, type SportConfig } from './types';

const SIZE_ARITY: Record<string, number> = {
  sphere: 1, capsule: 2, cone: 2, box: 3, cylinder: 3, torus: 2,
};
const HEX = /^#[0-9a-fA-F]{6}$/;

function checkModel(spec: ModelSpec, where: string, errors: string[]): void {
  if (!spec.parts.length) errors.push(`${where}: model has no parts`);
  spec.parts.forEach((p, i) => {
    const arity = SIZE_ARITY[p.shape];
    if (p.size.length !== arity) errors.push(`${where}.parts[${i}]: ${p.shape} needs ${arity} size values`);
    if (p.size.some((n) => !(n > 0))) errors.push(`${where}.parts[${i}]: sizes must be > 0`);
    if (!HEX.test(p.color)) errors.push(`${where}.parts[${i}]: bad color ${p.color}`);
  });
}

/** Returns a list of problems; empty list = valid. Used by tests for every sport. */
export function validateSport(s: SportConfig): string[] {
  const errors: string[] = [];
  if (!s.id || !s.name || !s.icon) errors.push('missing id/name/icon');
  if (!HIT_SOUNDS.includes(s.sound)) errors.push(`bad sound ${s.sound}`);
  const sc = s.scenery;
  if (!sc) errors.push('missing scenery');
  else {
    for (const c of [sc.ground, sc.patch, sc.skyTop, sc.bed, ...(sc.water ? [sc.water.color] : [])]) {
      if (!HEX.test(c)) errors.push(`scenery: bad color ${c}`);
    }
    if (!(sc.edge.spacing > 0.5)) errors.push('scenery: edge spacing too small');
    if (sc.edge.x < 4) errors.push('scenery: edge inside the track');
    checkModel(sc.edge.segment, 'scenery.edge', errors);
    if (sc.props.length < 3) errors.push('scenery: needs at least 3 prop kinds');
    sc.props.forEach((p, i) => {
      if (!(p.every >= 2)) errors.push(`scenery.props[${i}]: every must be ≥ 2 m`);
      if (!(p.xMin >= 5 && p.xMax >= p.xMin)) errors.push(`scenery.props[${i}]: x range must clear the track (≥ 5)`);
      checkModel(p.model, `scenery.props[${i}]`, errors);
    });
  }
  const k = s.kit;
  if (!k) errors.push('missing kit');
  else {
    if (!(k.build.width > 0.7 && k.build.width < 1.4 && k.build.height > 0.8 && k.build.height < 1.25)) errors.push('kit build out of range');
    if (!JERSEY_PATTERNS.includes(k.pattern)) errors.push(`kit: bad pattern ${k.pattern}`);
    if (!HEX.test(k.socks) || !HEX.test(k.shoes) || !HEX.test(k.hairColor)) errors.push('kit: bad socks/shoes/hair color');
    k.gear.forEach((g, i) => checkModel({ parts: g.parts }, `kit.gear[${i}] (${g.bone})`, errors));
    if (k.hold !== undefined && k.hold !== 'equipment' && k.hold !== 'ball') errors.push(`kit.hold must be 'equipment' or 'ball'`);
    if (k.hold === 'ball' && k.throwStyle === 'kick') errors.push(`kit.hold 'ball' needs a hand throw style, not 'kick'`);
    if (k.throwStyle === 'shot' && k.hold !== 'ball') errors.push(`kit.throwStyle 'shot' needs hold: 'ball'`);
    if (k.holdHand !== undefined && k.holdHand !== 'right' && k.holdHand !== 'left') errors.push('kit.holdHand must be right or left');
    if (k.holdHand !== undefined && k.hold !== 'ball') errors.push(`kit.holdHand needs hold: 'ball'`);
    if (k.arc !== undefined && !(k.arc >= 0 && k.arc <= 4)) errors.push('kit.arc must be 0..4 m');
  }
  for (const [k, v] of Object.entries(s.arena)) {
    if (!HEX.test(v)) errors.push(`arena.${k}: bad color ${v}`);
  }
  if (s.tiers.length !== 5) errors.push(`expected 5 tiers, got ${s.tiers.length}`);
  s.tiers.forEach((t, i) => {
    const w = `${s.id}.tiers[${i}]`;
    if (!t.projectileName || !t.equipmentName) errors.push(`${w}: missing names`);
    if (!(t.fireRate > 0 && t.damage > 0 && t.projectileSpeed > 0)) errors.push(`${w}: stats must be > 0`);
    if (i > 0) {
      const prev = s.tiers[i - 1];
      if (t.damage < prev.damage) errors.push(`${w}: damage must not drop between tiers`);
      if (t.fireRate < prev.fireRate) errors.push(`${w}: fireRate must not drop between tiers`);
    }
    checkModel(t.projectile, `${w}.projectile`, errors);
    checkModel(t.equipment, `${w}.equipment`, errors);
  });
  if (s.obstacles.length !== 3) errors.push('needs exactly 3 obstacles (light, small, heavy)');
  s.obstacles.forEach((o) => {
    if (!(o.hp > 0)) errors.push(`obstacle ${o.id}: hp must be > 0`);
    checkModel(o.model, `obstacle ${o.id}`, errors);
  });
  if (!(s.boss.hp > 0)) errors.push('boss hp must be > 0');
  checkModel(s.boss.model, 'boss', errors);
  return errors;
}
