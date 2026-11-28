// Lullock — the ring puzzle: one slow rotating ring of orbs.
// The player turns the ring until the pale moon orb rests in the
// crescent at the top. No score, no timer, no fail state.
//
// The moon orb always sits in slot 0 of the ring. The ring itself has a
// rotation; the moon's distance clockwise from the crescent, in steps, is
// that rotation divided by one step. Turning the ring moves every orb
// with it, and the moon settles when its distance reaches zero.

export const ORB_COUNT = 8;
export const STEP_ANGLE = (Math.PI * 2) / ORB_COUNT;

// The moon orb's starting distance from the crescent, one per stage.
// Fixed offsets keep a session gentle and predictable: a few soft turns
// per stage, never a hunt.
export const STAGE_MOON_OFFSETS = [3, 5, 2, 6];

export class RingPuzzle {
  constructor() {
    this.reset(0);
  }

  // Begin a stage: the moon orb sits `offset` steps clockwise from the
  // crescent, and the ring starts unturned.
  reset(stageIndex) {
    this.stageIndex = stageIndex;
    this.moonStep = STAGE_MOON_OFFSETS[stageIndex % STAGE_MOON_OFFSETS.length];
    this.turns = 0;
    this.settled = false;
  }

  // Turn the ring one step. dir is +1 (clockwise, the › button and the
  // right arrow) or -1 (counter-clockwise, the ‹ button and the left
  // arrow). Returns true when this turn settles the moon into the
  // crescent.
  turn(dir) {
    if (this.settled) return false;
    this.turns += 1;
    this.moonStep = (this.moonStep + dir + ORB_COUNT) % ORB_COUNT;
    if (this.moonStep === 0) {
      this.settled = true;
      return true;
    }
    return false;
  }

  // The ring's rotation, in radians. The renderer draws orb `i` at
  // orbAngle(i) + ringRotation().
  ringRotation() {
    return this.moonStep * STEP_ANGLE;
  }

  // Angle of the moon orb around the ring, in radians, 0 at the top.
  moonAngle() {
    return this.ringRotation() - Math.PI / 2;
  }

  // Base angle of slot `i` around the ring, before the ring's rotation.
  orbAngle(i) {
    return (i * STEP_ANGLE) - Math.PI / 2;
  }

  isMoon(i) {
    return i === 0;
  }
}
