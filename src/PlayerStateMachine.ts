export type State =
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
    return this.state === 'DETACHING' || this.state === 'FALLING' || this.state === 'JUMPING'
  }
}
