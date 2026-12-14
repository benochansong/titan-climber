export type SurvivalEvent =
  | 'ON_DETACH'
  | 'ON_SLIP'
  | 'ON_GRIP_FAILURE'
  | 'ON_FALL_START'
  | 'ON_FALLING'
  | 'ON_EMERGENCY_RECOVERY'
  | 'ON_GROUND_IMPACT'
  | 'ON_DEATH'
  | 'GRAPPLE_AVAILABLE'
  | 'GRAPPLE_ATTACH'
  | 'GRAPPLE_RELEASE'
  | 'HIT'
  | 'HOLD'
  | 'USE'
  | 'ROAR'
  | 'ON_GRAPPLE_FIRE'
  | 'ON_GRAPPLE_HIT'
  | 'ON_GRAPPLE_ATTACH'
  | 'ON_GRAPPLE_MISS'
  | 'ON_GRAPPLE_RELEASE'
  | 'ON_ROPE_OVERLOAD'
  | 'ON_ROPE_BREAK'
  | 'ON_EMERGENCY_GRAPPLE'
  | 'ON_RESCUE_SUCCESS'
  | 'ON_AIR_BOOST'
  | 'ON_CHAIN_GRAPPLE'
  | 'ON_CLIMB_REATTACH'
  | 'ON_ANCHOR_DESTROYED'
  | 'ROPE_TAUT'
export class SurvivalEvents {
  private listeners = new Set<(e: SurvivalEvent) => void>()
  subscribe(f: (e: SurvivalEvent) => void) {
    this.listeners.add(f)
    return () => this.listeners.delete(f)
  }
  emit(e: SurvivalEvent) {
    for (const f of this.listeners) f(e)
  }
}
