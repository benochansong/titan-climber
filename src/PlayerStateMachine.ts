export type State =
  | 'GRAPPLE_ATTACHED'
  | 'GRAPPLE_SWINGING'
  | 'GRAPPLE_REELING'
  | 'GRAPPLE_EXTENDING'
  | 'GRAPPLE_EMERGENCY'
  | 'GRAPPLE_OVERLOAD'
  | 'GRAPPLE_RELEASE'
  | 'AIRBORNE'
  | 'AIR_BOOSTING'
  | 'CLIMB_REATTACHING'
  | 'CRITICAL_HANG'
  | 'UNSTABLE'
  | 'APPROACHING'
  | 'ATTACHING'
  | 'CLIMB_IDLE'
  | 'CLIMB_UP'
  | 'CLIMB_DOWN'
  | 'CLIMB_LEFT'
  | 'CLIMB_RIGHT'
  | 'CLIMB_TRANSITION'
  | 'CLIMB_JUMP'
  | 'ONE_HAND_HANG'
  | 'OVERHANG'
  | 'RESTING'
  | 'SLIPPING'
  | 'RECOVERING'
  | 'DETACHING'
  | 'IDLE'
  | 'WALKING'
  | 'RUNNING'
  | 'JUMPING'
  | 'CLIMBING'
  | 'HANGING'
  | 'FALLING'
  | 'LANDING'
  | 'DEAD'
export class PlayerStateMachine {
  state: State = 'IDLE'
  duration = 0
  enter(state: State) {
    if (state !== this.state) {
      this.state = state
      this.duration = 0
    }
  }
  get airborne() {
    return (
      this.state.startsWith('GRAPPLE_') ||
      this.state.startsWith('AIR') ||
      this.state === 'DETACHING' ||
      this.state === 'FALLING' ||
      this.state === 'JUMPING'
    )
  }
}
