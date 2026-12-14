export type State='IDLE'|'WALKING'|'RUNNING'|'JUMPING'|'CLIMBING'|'HANGING'|'FALLING'|'LANDING'|'DEAD'
export class PlayerStateMachine {
  state:State='IDLE'
  duration=0
  enter(state:State){
    if(state!==this.state){this.state=state;this.duration=0}
  }
  get airborne(){return this.state==='FALLING'||this.state==='JUMPING'}
}
