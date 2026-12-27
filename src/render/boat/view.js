// Affiche un bateau du simulateur. Lecture seule.
import * as THREE from 'three';
import { DEG } from '../../sim/util.js';
import { ORIGIN, approximate as A, verified as V } from './dimensions.js';
import { RUDDER_Z, j80Geometry } from './model.js';
import { Sails } from './sails.js';
import { SpiView, hatchOpening } from './spinnaker.js';
import { wires } from './wires.js';

export class BoatView {
  constructor() {
    const g = j80Geometry();
    this.group = new THREE.Group();
    this.group.rotation.order = 'YXZ';
    const body = new THREE.Group();
    body.position.z = -ORIGIN; // le bateau tourne autour de son centre de gravité
    this.group.add(body);
    const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.05, side: THREE.DoubleSide });
    const add = (geometry, parent = body) => {
      const m = new THREE.Mesh(geometry, paint);
      m.castShadow = m.receiveShadow = true;
      m.renderOrder = -2;
      parent.add(m);
      return m;
    };
    add(g.hull);
    add(g.deck);
    body.add(wires());
    this.rudder = add(g.rudder);
    this.rudder.position.z = RUDDER_Z;
    // Trappe avant : le couvercle pivote sur sa charnière, au bord arrière.
    const H = V.hatch;
    const half = (H.size + 0.02) / 2;
    this.hatch = add(g.hatch);
    this.hatch.position.set(0, H.y - Math.sin(H.slope) * half, H.z + Math.cos(H.slope) * half);
    const mast = add(g.mast);
    mast.position.set(0, V.mast.foot, V.mast.z);
    mast.rotation.x = V.mast.rake;
    this.boom = add(g.boom);
    this.boom.position.set(0, V.mast.foot + V.boom.height, V.mast.z + A.gooseneckBack);
    // Bouche le cockpit pour la mer seulement : dessiné après le bateau, avant l'eau, sans couleur.
    const lid = new THREE.Mesh(g.lid, new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }));
    lid.renderOrder = -1;
    body.add(lid);
    this.sails = new Sails();
    for (const m of [this.sails.main, this.sails.jib]) {
      m.castShadow = true; // sans ombre reçue : trop rasante, elle moire
      m.renderOrder = -2;
      body.add(m);
    }
    body.add(this.sails.gear.group);
    this.spi = new SpiView();
    body.add(this.spi.group);
  }

  /** @param lead temps écoulé depuis le dernier pas de calcul (s) */
  update(b, time, lead) {
    const vx = Math.sin(b.cog) * b.sog;
    const vz = -Math.cos(b.cog) * b.sog;
    this.group.position.set(b.x + vx * lead, b.heave, b.z + vz * lead);
    this.group.rotation.set(b.pitch, -(b.heading + b.r * lead), -(b.heel + b.p * lead));
    this.rudder.rotation.y = b.rudder;
    this.boom.rotation.y = b.boom;
    this.sails.update(b, time);
    this.spi.update(b, time, this.sails.jib.geometry.attributes.position.array, this.sails.lean);
    this.hatch.rotation.x = V.hatch.slope + hatchOpening(b) * A.hatchOpen * DEG;
  }
}
