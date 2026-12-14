# TITAN CLIMBER v1.0.0 · 전투 검증표

2026-12-14 · Windows · Chrome · 8종 × 4단계 × 3개 장비 구성

## 결과를 읽는 방법

- **자동 전투 PASS 96/96** · 최종 실행에서 93개는 첫 시도에 승리했습니다. 전체 재시도는 4회입니다. 최대 세 번까지 도전하며 실패한 경우 재시도 때 진입 시점을 바꿉니다. 이전 개발 중의 시행착오는 집계에서 제외했습니다.
- **수동 플레이 NOT TESTED 96/96** · 사람이 모든 조합을 직접 조작한 기록은 없습니다. 아래 시간은 입력 시점과 조준을 자동화한 게임 내 최종 타격 시간입니다. 사람의 전투 소요 시간이나 체감 난이도를 추정하는 데 사용할 수 없습니다.
- **상태 제어 검사 PASS 96/96** · 별도 `npm run test:matrix` 실행에서 사망, 재시도, 핵 잠금과 해제, 모의 전투 미지급을 검사했습니다. 무적 또는 직접 피해를 사용한 상태 검사는 아래 승리 집계에서 제외했습니다.

## 전투별 승리와 탈출

각 셀은 **최종 타격까지 걸린 초 / 시도 횟수 / 탈출 성공 여부**입니다. 탈출은 보너스 조건입니다. 승리 후 탈출에 성공한 조합은 55개입니다. 사냥 ID별 지급은 각 승리마다 한 건을 확인했습니다.

| 보스 | 난이도 | 기본 | 중급 | 신화 | 자동 | 수동 |
| --- | --- | ---: | ---: | ---: | --- | --- |
| STONE GUARDIAN | NOVICE | 39.1 / 1 / 성공 | 34.8 / 1 / 성공 | 35.8 / 1 / 성공 | PASS | NOT TESTED |
| STONE GUARDIAN | NORMAL | 57.6 / 1 / 성공 | 37.9 / 1 / 성공 | 40.8 / 1 / 성공 | PASS | NOT TESTED |
| STONE GUARDIAN | VETERAN | 58.4 / 1 / 성공 | 44.1 / 1 / 성공 | 48.1 / 1 / 성공 | PASS | NOT TESTED |
| STONE GUARDIAN | NIGHTMARE | 74.4 / 1 / 성공 | 55.9 / 1 / 미획득 | 66.2 / 1 / 성공 | PASS | NOT TESTED |
| IRON COLOSSUS | NOVICE | 52.7 / 1 / 미획득 | 45.5 / 1 / 성공 | 44.3 / 1 / 성공 | PASS | NOT TESTED |
| IRON COLOSSUS | NORMAL | 55.3 / 1 / 미획득 | 50.4 / 1 / 성공 | 50.8 / 1 / 성공 | PASS | NOT TESTED |
| IRON COLOSSUS | VETERAN | 49.2 / 3 / 미획득 | 78.1 / 1 / 성공 | 71.1 / 1 / 미획득 | PASS | NOT TESTED |
| IRON COLOSSUS | NIGHTMARE | 99.1 / 2 / 미획득 | 47.1 / 1 / 미획득 | 42.9 / 1 / 성공 | PASS | NOT TESTED |
| MAGMA TITAN | NOVICE | 53.8 / 1 / 미획득 | 49.0 / 1 / 미획득 | 49.1 / 1 / 미획득 | PASS | NOT TESTED |
| MAGMA TITAN | NORMAL | 54.6 / 1 / 미획득 | 51.0 / 1 / 미획득 | 49.5 / 1 / 미획득 | PASS | NOT TESTED |
| MAGMA TITAN | VETERAN | 118.5 / 1 / 성공 | 172.8 / 1 / 미획득 | 159.9 / 1 / 미획득 | PASS | NOT TESTED |
| MAGMA TITAN | NIGHTMARE | 179.3 / 1 / 성공 | 97.8 / 1 / 성공 | 142.0 / 1 / 성공 | PASS | NOT TESTED |
| STORM DRAGON | NOVICE | 56.0 / 1 / 미획득 | 45.3 / 1 / 미획득 | 39.2 / 1 / 미획득 | PASS | NOT TESTED |
| STORM DRAGON | NORMAL | 71.7 / 1 / 미획득 | 53.6 / 1 / 미획득 | 44.2 / 1 / 미획득 | PASS | NOT TESTED |
| STORM DRAGON | VETERAN | 97.4 / 1 / 미획득 | 67.6 / 1 / 미획득 | 52.2 / 1 / 미획득 | PASS | NOT TESTED |
| STORM DRAGON | NIGHTMARE | 156.7 / 1 / 미획득 | 92.1 / 1 / 미획득 | 60.8 / 1 / 미획득 | PASS | NOT TESTED |
| FROST BEHEMOTH | NOVICE | 57.8 / 1 / 성공 | 49.7 / 1 / 성공 | 43.5 / 1 / 성공 | PASS | NOT TESTED |
| FROST BEHEMOTH | NORMAL | 70.1 / 1 / 성공 | 68.3 / 1 / 성공 | 52.7 / 1 / 성공 | PASS | NOT TESTED |
| FROST BEHEMOTH | VETERAN | 106.1 / 1 / 성공 | 79.8 / 1 / 성공 | 57.7 / 1 / 성공 | PASS | NOT TESTED |
| FROST BEHEMOTH | NIGHTMARE | 152.9 / 1 / 성공 | 108.4 / 1 / 성공 | 64.9 / 1 / 성공 | PASS | NOT TESTED |
| DESERT REAPER | NOVICE | 61.9 / 1 / 미획득 | 41.2 / 1 / 미획득 | 38.4 / 1 / 미획득 | PASS | NOT TESTED |
| DESERT REAPER | NORMAL | 86.6 / 1 / 미획득 | 48.7 / 1 / 미획득 | 45.9 / 1 / 미획득 | PASS | NOT TESTED |
| DESERT REAPER | VETERAN | 101.9 / 1 / 미획득 | 69.9 / 1 / 미획득 | 53.9 / 2 / 미획득 | PASS | NOT TESTED |
| DESERT REAPER | NIGHTMARE | 151.5 / 1 / 미획득 | 93.5 / 1 / 미획득 | 60.8 / 1 / 미획득 | PASS | NOT TESTED |
| ABYSS LEVIATHAN | NOVICE | 86.3 / 1 / 성공 | 69.9 / 1 / 성공 | 64.1 / 1 / 성공 | PASS | NOT TESTED |
| ABYSS LEVIATHAN | NORMAL | 105.1 / 1 / 성공 | 91.8 / 1 / 성공 | 76.5 / 1 / 성공 | PASS | NOT TESTED |
| ABYSS LEVIATHAN | VETERAN | 122.9 / 1 / 성공 | 101.0 / 1 / 성공 | 92.9 / 1 / 성공 | PASS | NOT TESTED |
| ABYSS LEVIATHAN | NIGHTMARE | 146.9 / 1 / 성공 | 119.5 / 1 / 성공 | 97.8 / 1 / 성공 | PASS | NOT TESTED |
| GOD OF TITANS | NOVICE | 147.4 / 1 / 성공 | 120.9 / 1 / 성공 | 100.7 / 1 / 미획득 | PASS | NOT TESTED |
| GOD OF TITANS | NORMAL | 196.2 / 1 / 성공 | 154.5 / 1 / 성공 | 124.7 / 1 / 성공 | PASS | NOT TESTED |
| GOD OF TITANS | VETERAN | 216.8 / 1 / 성공 | 184.7 / 1 / 성공 | 135.5 / 1 / 성공 | PASS | NOT TESTED |
| GOD OF TITANS | NIGHTMARE | 253.2 / 1 / 성공 | 214.0 / 1 / 성공 | 174.4 / 1 / 미획득 | PASS | NOT TESTED |

## 검사 조건

1. `npm run test:battles`는 Chrome의 격리된 두 페이지에서 실행합니다. 전투마다 이전에 모든 보스를 이긴 임시 프로필로 시작합니다. 게임 최초 해금과 성장 과정은 [신규 캠페인](QA_REPORT.md)에서 따로 검사했습니다.
2. 기본은 STANDARD Lv.1, 중급은 OPEN Lv.20 기본 장비 +5, 신화는 OPEN Lv.50 신화 장비 6부위 +10입니다. 신화 세트에 포함되지 않은 무기까지 +10으로 올리지는 않습니다.
3. 메뉴를 통해 시작한 뒤 렌더링 반복을 멈추고 120Hz 고정 간격으로 게임을 진행합니다. 이동, 등반, 아이템 사용과 공격 입력을 보내며 좌표로 조준합니다. 적 AI, 소비품 한도, 피해량, 에너지 소모를 유지합니다. 이 테스트에서 키보드 및 마우스 실입력이나 실시간 FPS를 측정하지 않습니다.
4. 실제 페이즈 순서, 최종 타격, 결과 화면, 보상과 단일 지급 기록을 검사합니다. 승리 경로에서 필요한 부위를 공략합니다. 모든 선택 부위 조합과 각 위험에 대한 개별 회피는 검증 범위에 포함되지 않습니다.
5. 결과는 `.test/runs/<보스>-<난이도>-<장비>.json`에 저장합니다. 예를 들어 `npm run test:battles -- magma-NIGHTMARE-2`로 해당 조합만 재실행할 수 있습니다. 장비 번호는 기본 0, 중급 1, 신화 2입니다.

## 공격 선택

승리한 96개 전투에서 자동으로 발동한 공격은 **124/168**종입니다. 별도 `npm run test:selection`은 무적 표적을 지상, 공중, 등반 지점과 로프에 배치하고 페이즈를 바꿉니다. 0.1초 간격으로 AI를 진행해 공격 종류를 직접 지정하지 않고 **168/168**종의 예고, 발동, 종료를 확인했습니다. 개별 패턴의 회피 난이도와 빈도 평가는 이 수치에 포함되지 않습니다.

| 보스 | 승리 중 관측 | 위치 제어 시 선택 | 페이즈 |
| --- | ---: | ---: | ---: |
| STONE GUARDIAN | 11 | 20 | 5 |
| IRON COLOSSUS | 11 | 20 | 5 |
| MAGMA TITAN | 11 | 20 | 5 |
| STORM DRAGON | 15 | 20 | 5 |
| FROST BEHEMOTH | 18 | 20 | 5 |
| DESERT REAPER | 16 | 20 | 5 |
| ABYSS LEVIATHAN | 17 | 20 | 5 |
| GOD OF TITANS | 25 | 28 | 7 |
