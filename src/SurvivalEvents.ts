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
