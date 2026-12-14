# TITAN CLIMBER · 거인의 정복자

PC 브라우저용 Three.js, TypeScript, Vite 게임입니다. 외부 모델 없이 절차적으로 생성한 약 30m의 STONE GUARDIAN을 등반합니다.

Node.js 22.12 이상과 WebGL 2 브라우저를 준비하세요. 저장소 루트에서 `npm ci`, `npm run dev` 순으로 실행하고 Vite가 출력하는 로컬 주소를 엽니다. `npm run build`로 타입 검사와 배포용 빌드를 수행하고 `npm run preview`로 결과를 확인합니다.

## 조작

게임 시작 후 W로 전진해 금빛 발목 손잡이 앞에서 E를 누릅니다. WASD로 이동 및 등반, Shift로 가속, Space로 점프 또는 이탈합니다. 마우스로 시점을 바꾸고 ESC로 일시 정지합니다. 포인터 잠금이 제한되면 드래그로 회전합니다. 개발 서버에서 F3으로 디버그 표시를 전환합니다.

## 검증

`npm test`로 시뮬레이션 테스트를 실행합니다. Chrome 설치 후 `npm run test:browser`를 실행하면 전용 Vite 서버를 열고 헤드리스 Chrome에서 실제 WebGL 화면, 플레이 및 재시작을 확인합니다. 캡처는 .test 폴더에 생성됩니다.

고정 120Hz 물리 단계에서 거인 관절 → 로컬 부착점 → 플레이어 → 카메라 순으로 갱신합니다. 체력, 악력, 이동 설정은 src/GameConfig.ts에서 조정합니다. 약점, 그래플링 장치와 에너지 무기는 시각 효과만 제공합니다.
