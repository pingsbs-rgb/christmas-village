/* 새해 마을 · 화면 진행 (S01 → S02 → S03 → S04 → S05)과 익명 채팅

   지금은 혼자 + 봇 3명이다. 실시간으로 바꿀 때는 봇 대신
   다른 사람의 위치, 선물, 말을 받아 actors에 넣으면 된다.            */

(() => {
  const $ = id => document.getElementById(id);
  const { hypot, atan2, sin, cos, min, max, PI, random } = Math;

  /* ---------- 규칙 ---------- */
  // 친구가 적으면 봇이 FILL명까지 채운다. 주소 뒤에 ?people=14 를 붙이면 봇을 늘려볼 수 있다. ?room=이름 은 우리끼리만 쓰는 마을, ?solo=1 은 연결 없이 혼자
  const ask = new URLSearchParams(location.search), ROOM = 14, FILL = min(ROOM, max(1, +ask.get('people') || 6));
  let CROWD = 1;                                           // 사람이 많을수록 봇이 덜 떠들고 덜 던지게
  const RULE = {
    pickRange: 1.15,      // 선물이 집히는 거리 (칸)
    speed: 6.4,
    startIn: 5,          // 시작 버튼을 누른 뒤 기다리는 시간 (초)
    cardTime: 4,         // 선물 카드가 저절로 닫히는 시간
    chatMax: 40, bubbleTime: 5, emojiTime: 2, logLines: 5,
    spam: { count: 4, within: 5, rest: 5 },   // 5초에 4번 넘게 말하면 5초 쉬기
  };
  /* 선물
     slot  set 온몸 · head 머리 · face 얼굴 · eye 눈 · ring 얼굴 둘레 · mask 탈 · body 몸 · hand 손 · foot 발 · back 등
     입는 법은 둘 중 하나다: 온몸 옷 한 벌만, 또는 옷 하나(body, foot, back) + 머리 하나(head, face, ring, mask). 손에 드는 것(hand)은 어느 쪽이든 하나 더
     안경(eye)은 눈에 쓰는 거라 어느 쪽이든 같이 쓸 수 있다. 얼굴을 덮거나 이미 안경이 달린 옷(BLIND)만 빼고
     fx    slow 느려짐 · slide 미끄러짐 · dark 가장자리 어두움 · pass 한 번 봐주기 · auto 저절로 움직임 · float 떠다님
     tall, high  머리 위로 올라오는 높이. 이름표 자리와 사진 줄 세우기에 쓴다 */
  /* S04 무궁화꽃: 전구 원 안에 모두 모이면 성공 */
  const GAME = {
    time: 90,
    speed: 2,                 // 마을에서보다 천천히 걷는다 (칸/초)
    chant: [1.6, 4],            // 구호 한 번에 걸리는 시간. 매번 다르다
    watch: [1.3, 2.4],          // 술래가 보고 있는 시간
    mercy: 0.3,                 // 돌아본 뒤 봐주는 시간
    slip: 0.13,                 // 봇이 실수할 확률
    away: 10, awayWarn: 7,      // 이만큼 아무것도 안 하면 구경으로 바뀐다, 그 전에 알려주는 때 (초)
    awayStart: 20,              // 시작할 때 이미 이만큼 비어 있었으면 바로 구경
    starts: [[12.8, 11], [-11, 12.8], [-12.6, -11], [12.8, -9.6], [10.6, 13.2], [-13.2, 11], [-10.6, -13], [10.2, -12.2]],   // 네 귀퉁이. 8명이 넘으면 옆에 자리를 더 만든다
  };
  const CHANT = '무궁화꽃이 피었습니다';
  /* 세복많게임: 큰절을 하면 앞사람에게서 1장을 뺏는다. 0장이면 파산(거지 옷), 마지막 한 명이 전부 가진다. team 1 노는 중, 2 파산 */
  const LUCK = {
    time: 60, late: 20, money: 3,        // 한 판 길이, 끝나기 이만큼 전부터 전구 원이 좁아진다 (초), 처음 가진 장수 (1장 = 1만 원)
    speed: 4.6,                 // 옷과 상관없이 모두 같은 빠르기
    bow: { kneel: 0.18, down: 0.27, hold: 0.32, up: 0.42 },     // 무릎 꿇기, 엎드리기, 머리 대고 있기, 일어나기 (초)
    cool: 0.25,                 // 다시 절하기까지
    range: 3, cone: 0.95,       // 닿는 거리, 앞쪽 각도
    tie: 0.4,                   // 이 안에 서로 절하면 맞절이라 무효
    guard: 3, guardLate: 1.2,   // 뜯긴 뒤 안 뜯기는 시간, 원이 좁아질 때
    dizzy: 1,                   // 간식에 맞으면 어지러운 시간
    ringFrom: 15, ringTo: 4.6, shrink: 13, leak: 3, rush: 14,
  };
  /* 눈싸움: 딸기팀(1) 대 귤팀(2). 하트가 0이 되면 얼고, 그 판은 끝. 언 친구는 방패가 된다 */
  const SNOW = {
    time: 120, hearts: 10,
    speed: 4.4,                 // 옷과 상관없이 모두 같은 빠르기 (칸/초)
    cool: 0.7,                  // 다시 던지기까지 (초)
    guard: 0.5,                 // 맞은 뒤 다시 안 맞는 시간
    range: 10, fly: 14,         // 닿는 거리, 날아가는 빠르기
    push: 4.5,                  // 맞으면 밀리는 세기
    special: 5, dizzy: 1,       // 다섯 번째마다 오너먼트가 나간다. 맞으면 하트 1개 + 1초 어질어질
    ice: 1.15,                  // 얼음 덩어리의 반지름 (칸)
    rush: 10,                   // 사람이 모두 얼고 봇만 남으면 이만큼만 더 (초)
  };
  /* 얼음땡: 개인전. 술래(team 1)에게 닿으면 술래가 바뀐다. 도망(team 3)은 얼음이 되면 못 잡고, 친구가 닿으면 땡 */
  const TAG = {
    time: 60,
    run: 4.4, chase: 5.3,       // 도망 빠르기, 술래 빠르기
    touch: 1.25, help: 1.95,    // 잡히는 거리, 땡 해주는 거리
    melt: 10, wait: 1,          // 얼음은 10초 뒤 저절로 녹는다. 얼고 1초 뒤부터 땡 할 수 있다
    again: 3,                   // 풀린 뒤 다시 얼음 하기까지
    blind: 2, calm: 2.5,        // 새 술래가 못 움직이는 시간, 방금 술래였던 사람이 안 잡히는 시간
    dizzy: 1,                   // 오너먼트에 맞으면 어지러운 시간
    many: [7, 14],              // 이 인원부터 술래가 2명, 3명
  };
  /* 얼음썰매: 규칙과 저수지는 sled.js. team 1 달리는 중, 2 도착. 도착한 사람의 hp는 등수, pot은 장애물 자리를 정하는 번호 */
  const SLED = window.Sled.RULE;
  /* 썰매 축구: 규칙과 빙판, 공은 goal.js. 딸기팀(1) 대 귤팀(2). 썰매 움직임은 얼음썰매와 같다 */
  const GOAL = window.Goal.RULE;
  const TEAMS = ['', '딸기팀', '귤팀'];
  const GAMES = {
    luck: { name: '세복많게임', rule: '앞사람에게 큰절(Space)하면 세뱃돈 1장! 3장을 다 잃으면 파산!' },
    rose: { name: '무궁화꽃', rule: '"멈춰!"에 움직이지 말고 전구 원 안으로 모이세요' },
    snow: { name: '눈싸움', rule: '상대 팀에게 눈을 던지세요. 하트가 다 떨어지면 꽁꽁 얼어요' },
    tag: { name: '얼음땡', rule: '술래를 피해 도망쳐요. F로 얼음, 친구가 닿으면 땡!' },
    sled: { name: '얼음썰매', rule: '제일 먼저 도착하세요!' },
    goal: { name: '썰매 축구', rule: '공을 밀어서 상대 골대에 넣으세요!' },
    home: { name: '집으로', rule: '할머니 댁까지 뛰어요! Space로 점프, F로 던져서 개와 호랑이를 기절시키세요' },
  };
  /* 새해 간식 던지기: 약과, 옥춘당(저승캔디), 떡국, 귤 */
  const TOSS = {
    range: 9, speed: 11,        // 닿는 거리(칸), 날아가는 빠르기
    cool: 1.3,                  // 다시 던지기까지 (초)
    dizzy: 2,                   // 어지러운 시간
    guard: 2.5,                 // 깨어난 뒤 다시 안 맞는 시간. 계속 맞아 못 움직이는 일을 막는다
    hit: 0.95,                  // 맞은 것으로 치는 거리
  };
  /* S05 단체사진 */
  const PHOTO = { angle: 0.35, near: 1.85, tilt: 0.36, target: [3.6, 2.75], wide: { angle: 0, near: 1.36, target: [5.4, 4.3] }, ready: 1.8, count: 3, sled: { near: 1.62, target: [4, 3.1] } };
  const OUCH = ['으악 어지러워', '별이 보인다…', '누구야!', '세상이 돈다', '어질어질'];
  const GIFTS = {
    hanbokM: { name: '파란 누빔 한복', slot: 'body', high: 0.2, text: '아무 효과 없지만 귀가 따뜻해요', say: '귀도리까지 했어요' },
    hanbokF: { name: '하얀 누빔 한복', slot: 'body', fx: 'slide', high: 0.2, text: '치마가 사르르 미끄러져요', say: '세배하러 왔어요' },
    beggar:  { name: '거지 옷', slot: 'set', off: true, tall: 0.3, text: '세뱃돈을 다 잃었어요', say: '한 푼만 줍쇼…' },
    gat:     { name: '갓', slot: 'head', tall: 1.4, text: '아무 효과 없지만 점잖아요', say: '에헴' },
    tteokguk: { name: '떡국 한 그릇', slot: 'head', tall: 1.2, fx: 'slow', text: '국물 쏟을까 봐 천천히 걸어요', say: '한 살 더 먹었어요' },
    okchun:  { name: '저승캔디', slot: 'head', tall: 1.2, text: '아무 효과 없지만 할머니 댁 맛이에요', say: '이거 진짜 먹는 거야?' },
    yakgwa:  { name: '약과 몸통', slot: 'body', fx: 'pass', text: '달콤해서 한 번은 봐줘요', say: '겉은 바삭 속은 촉촉' },
    tiger:   { name: '호랑이 옷', slot: 'set', high: 0.6, text: '아무 효과 없지만 용맹해요', say: '떡 하나 주면 안 잡아먹지' },
    magpie:  { name: '까치 옷', slot: 'set', fx: 'auto', high: 0.4, text: '설날이라 꽁지가 들썩여요', say: '까치 까치 왔어요' },
    longBlack: { name: '롱패딩', slot: 'body', fx: 'slow', high: 0.35, text: '김밥처럼 말려서 느려져요', say: '단체로 맞췄어요' },
    shortPad: { name: '크림색 숏패딩', slot: 'body', of: 'short', text: '아무 효과 없지만 빵빵해요', say: '얼어 죽어도 숏패딩' },
    shortBlue: { name: '파란 숏패딩', slot: 'body', of: 'short', text: '아무 효과 없지만 빵빵해요', say: '빨간 지퍼가 포인트' },
    shortOrange: { name: '주황 숏패딩', slot: 'body', of: 'short', text: '아무 효과 없지만 멀리서도 보여요', say: '나 귤 아니야' },
    tracksuit: { name: '파란 츄리닝', slot: 'body', text: '아무 효과 없지만 집에서 바로 나왔어요', say: '취업은 언제 하냐고 묻지 마' },
    gimbap:  { name: '김밥 한 조각', slot: 'head', tall: 1.1, text: '아무 효과 없지만 속이 꽉 찼어요', say: '꼬다리는 내 거야' },
    bungeo:  { name: '붕어빵 탈', slot: 'mask', fx: 'slide', high: 1.2, text: '꼬리부터 미끄러져요', say: '머리부터 먹어, 꼬리부터 먹어?' },
    bear:    { name: '곰 옷', slot: 'set', high: 0.7, text: '아무 효과 없지만 겨울잠이 와요', say: '사람 아니고 곰이에요' },
    rabbit:  { name: '왕토끼 인형 옷', slot: 'set', fx: 'slow', high: 1.9, text: '너무 통통해서 뒤뚱뒤뚱 느려져요', say: '안에 사람 있어요' },
    pajamaPink: { name: '분홍 체크 파자마', slot: 'body', high: 0.1, text: '아무 효과 없지만 잠이 솔솔 와요', say: '오늘은 파자마 파티' },
    pajamaYellow: { name: '노란 체크 파자마', slot: 'body', text: '아무 효과 없지만 이 날씨에 반팔이에요', say: '누가 겨울에 반팔 입혔어' },
    cabbage: { name: '생배추 탈', slot: 'mask', high: 1.4, text: '아무 효과 없지만 아삭아삭해요', say: '아직 안 절여졌어요' },
    jar:     { name: '김장독 옷', slot: 'set', fx: 'slow', high: 1, text: '항아리가 무거워서 느려져요', say: '뚜껑 열지 마, 익는 중이야' },
    sirutteok: { name: '시루떡', slot: 'head', fx: 'slow', tall: 1.7, text: '팥 떨어질까 봐 천천히 걸어요', say: '이사 왔어요, 떡 드세요' },
    yakgwaTop: { name: '약과 하나', slot: 'head', tall: 1, text: '아무 효과 없지만 끈적해요', say: '하나만 먹으면 섭섭해' },
    persimmon: { name: '단감', slot: 'head', tall: 1.7, text: '아무 효과 없지만 아삭해요', say: '감 떨어질까 봐 조심조심' },
    persimmonMask: { name: '단감 탈', slot: 'mask', high: 1.1, text: '아무 효과 없지만 감이 와요', say: '감 잡았어!' },
    chestnutMask: { name: '알밤 탈', slot: 'mask', fx: 'slide', high: 1.3, text: '반질반질해서 미끄러져요', say: '꿀밤 아니고 알밤' },
    acornMask: { name: '도토리 탈', slot: 'mask', high: 1.6, text: '아무 효과 없지만 다람쥐가 쫓아와요', say: '묵이 되긴 싫어' },
    apple:   { name: '한입 먹은 사과', slot: 'mask', high: 1.4, fx: 'pass', text: '이미 먹혀서 한 번은 봐줘요', say: '누가 나 먹었어' },
    cherry:  { name: '체리 한 쌍', slot: 'mask', high: 2, text: '짝을 만나면 딱 붙어 다녀요', say: '내 짝은 어디에' },
    duvet:   { name: '두꺼운 솜이불', slot: 'set', fx: 'slow', high: 0.7, text: '이불 밖은 위험해서 천천히 걸어요', say: '5분만 더…' },
    jjinppang: { name: '찐빵 탈', slot: 'mask', fx: 'pass', high: 1.4, text: '이미 한 입 먹혀서 한 번은 봐줘요', say: '호호 불어 먹어요' },
    pom1: { name: '파란 지그재그 방울모자', slot: 'head', of: 'pom', tall: 1.4, text: '아무 효과 없지만 방울이 달랑거려요', say: '할머니가 떠주셨어' },
    pom2: { name: '노란 눈송이 방울모자', slot: 'head', of: 'pom', tall: 1.4, text: '아무 효과 없지만 방울이 달랑거려요', say: '할머니가 떠주셨어' },
    pom3: { name: '분홍 줄무늬 방울모자', slot: 'head', of: 'pom', tall: 1.4, text: '아무 효과 없지만 방울이 달랑거려요', say: '할머니가 떠주셨어' },
    pom4: { name: '주황 단풍 방울모자', slot: 'head', of: 'pom', tall: 1.4, text: '아무 효과 없지만 방울이 달랑거려요', say: '할머니가 떠주셨어' },
    pom5: { name: '빨간 땡땡이 방울모자', slot: 'head', of: 'pom', tall: 1.4, text: '아무 효과 없지만 방울이 달랑거려요', say: '할머니가 떠주셨어' },
    pom6: { name: '초록 체크 방울모자', slot: 'head', of: 'pom', tall: 1.4, text: '아무 효과 없지만 방울이 달랑거려요', say: '할머니가 떠주셨어' },
    pom7: { name: '노을 줄무늬 방울모자', slot: 'head', of: 'pom', tall: 1.4, text: '아무 효과 없지만 방울이 달랑거려요', say: '할머니가 떠주셨어' },
    pom8: { name: '민트 땡땡이 방울모자', slot: 'head', of: 'pom', tall: 1.4, text: '아무 효과 없지만 방울이 달랑거려요', say: '할머니가 떠주셨어' },
    pom9: { name: '청록 지그재그 방울모자', slot: 'head', of: 'pom', tall: 1.4, text: '아무 효과 없지만 방울이 달랑거려요', say: '할머니가 떠주셨어' },
    pom10: { name: '분홍 뜨개 방울모자', slot: 'head', of: 'pom', tall: 1.4, text: '아무 효과 없지만 방울이 달랑거려요', say: '할머니가 떠주셨어' },
    pom11: { name: '하늘 줄무늬 방울모자', slot: 'head', of: 'pom', tall: 1.4, text: '아무 효과 없지만 방울이 달랑거려요', say: '할머니가 떠주셨어' },
    pom12: { name: '회색 줄무늬 방울모자', slot: 'head', of: 'pom', tall: 1.4, text: '아무 효과 없지만 방울이 달랑거려요', say: '할머니가 떠주셨어' },
    pom13: { name: '초록 땡땡이 방울모자', slot: 'head', of: 'pom', tall: 1.4, text: '아무 효과 없지만 방울이 달랑거려요', say: '할머니가 떠주셨어' },
    pom14: { name: '파란 체크 방울모자', slot: 'head', of: 'pom', tall: 1.4, text: '아무 효과 없지만 방울이 달랑거려요', say: '할머니가 떠주셨어' },
    pom15: { name: '바다 줄무늬 방울모자', slot: 'head', of: 'pom', tall: 1.4, text: '아무 효과 없지만 방울이 달랑거려요', say: '할머니가 떠주셨어' },
    pom16: { name: '보라 땡땡이 방울모자', slot: 'head', of: 'pom', tall: 1.4, text: '아무 효과 없지만 방울이 달랑거려요', say: '할머니가 떠주셨어' },
    earmuffs: { name: '분홍 귀마개', slot: 'head', tall: 0.3, text: '아무 효과 없지만 귀가 포근해요', say: '뭐라고? 안 들려' },
    mug:     { name: '코코아 컵', slot: 'head', tall: 1.05, text: '아무 효과 없지만 따뜻해요', say: '마시멜로 하나만 먹어도 돼?' },
    galbi:   { name: '갈비찜', slot: 'head', fx: 'slow', tall: 1.5, text: '양념 흘릴까 봐 천천히 걸어요', say: '뼈에 붙은 게 제일 맛있어' },
    fish:    { name: '생선구이', slot: 'head', fx: 'slide', tall: 0.9, text: '기름이 흘러서 미끄러져요', say: '가시 조심하세요' },
    tangerines: { name: '귤 바구니', slot: 'head', tall: 2, text: '아무 효과 없지만 손이 노래져요', say: '하나만 먹으려고 했는데' },
    books:   { name: '책더미', slot: 'head', fx: 'slow', tall: 2, text: '쓰러질까 봐 조심조심 걸어요', say: '올해는 꼭 읽을 거야' },
    samgyetang: { name: '삼계탕', slot: 'head', fx: 'slow', tall: 1.7, text: '뜨거워서 조심조심 걸어요', say: '이열치열? 지금 겨울인데' },
    swirl:   { name: '뱅글뱅글 안경', slot: 'eye', text: '아무 효과 없지만 공부 잘해 보여요', say: '세상이 빙글빙글' },
    cleaner: { name: '앞치마와 고무장갑', slot: 'body', text: '아무 효과 없지만 뽀득뽀득해요', say: '설거지는 내가 할게!' },
    swatter: { name: '파리채', slot: 'hand', spot: 'R', text: '아무 효과 없지만 겨울이라 파리가 없어요', say: '거기 가만히 있어 봐' },
    scratcher: { name: '효자손', slot: 'hand', spot: 'R', text: '아무 효과 없지만 등이 시원해요', say: '거기, 조금만 위로' },
    pillowRed: { name: '빨간 체크 베개', slot: 'hand', of: 'pillow', spot: 'L', text: '아무 효과 없지만 폭신해요', say: '베개 싸움 할 사람?' },
    pillowYellow: { name: '노란 체크 베개', slot: 'hand', of: 'pillow', spot: 'L', text: '아무 효과 없지만 폭신해요', say: '이거 없으면 잠 못 자' },
    crawl:   { name: '기는 애기', slot: 'set', fx: 'slow', text: '진짜로 네 발로 기어다녀요', say: '쪽쪽… 응애' },
    toddle:  { name: '걸음마 애기', slot: 'set', fx: 'slow', text: '만세하고 뒤뚱뒤뚱 걸음마해요', say: '쪽쪽… 까까!' },
    eunuch:  { name: '내시 옷', slot: 'set', fx: 'slide', high: 1, text: '종종걸음이라 미끄러져요', say: '주상 전하 납시오~' },
    lady:    { name: '당의와 가체', slot: 'set', fx: 'slow', high: 0.6, text: '머리가 무거워서 천천히 걸어요', say: '목이… 목이 무겁구나' },
    cat:     { name: '머리 위 고양이', slot: 'head', fx: 'auto', tall: 1.7, text: '가만히 있어도 꼬리가 살랑거려요', say: '얘가 안 내려가요' },
    bin:     { name: '쓰레기통 모자', slot: 'head', fx: 'dark', tall: 1.9, text: '화면 가장자리가 어두워져요', say: '아니 왜 하필 쓰레기통…' },
    fedora:  { name: '중절모', slot: 'head', tall: 0.8, text: '아무 효과 없지만 멋있어요', say: '훗' },
    perm:    { name: '뽀글 파마', slot: 'head', tall: 0.45, text: '아무 효과 없지만 풍성해요', say: '미용실 어디냐고 묻지 마' },
    toilet:  { name: '변기', slot: 'head', tall: 1.35, high: 2.6, fx: 'slide', text: '물이 출렁여서 미끄러져요', say: '깨끗한 물이에요, 진짜로' },
    vest:    { name: '할매 조끼', slot: 'body', fx: 'slow', text: '느리지만 바로 멈춰요', say: '아이고 뜨시다' },
    dress:   { name: '공주 옷', slot: 'body', fx: 'slide', tall: 0.75, text: '멈출 때 살짝 미끄러져요', say: '짐을 공주라 부르거라' },
    snowman: { name: '눈사람 옷', slot: 'set', fx: 'slow', tall: 1, text: '뒤뚱뒤뚱 느려져요', say: '난로 근처엔 안 갈래' },
    bald:    { name: '가운데만 빈 머리', slot: 'head', base: true, tall: 0, fx: 'pass', text: '눈부셔서 한 번은 봐줘요', say: '바람이 시원하네' },
    ribbon:  { name: '왕리본', slot: 'head', tall: 1.2, text: '아무 효과 없지만 아주 커요', say: '내가 선물이야' },
    nest:    { name: '새 둥지', slot: 'head', tall: 0.75, high: 1.3, fx: 'auto', text: '새가 자꾸 두리번거려요', say: '쉿, 알 품는 중' },
    plant:   { name: '화분', slot: 'head', tall: 1.1, high: 2.5, fx: 'slow', text: '흙이 쏟아질까 봐 천천히 걸어요', say: '물은 일주일에 한 번' },
    popcorn: { name: '팝콘통', slot: 'body', fx: 'auto', text: '걸을 때마다 팝콘이 튀어요. 3D 안경은 덤!', say: '팝콘 먹을 사람?' },
    rice:    { name: '고봉밥', slot: 'head', tall: 1.2, high: 1.9, fx: 'slow', text: '밥 흘릴까 봐 천천히 걸어요', say: '밥은 먹고 다니냐' },
    egg:     { name: '계란후라이', slot: 'head', tall: 0.45, fx: 'slide', text: '기름이 많아 미끄러져요', say: '반숙이에요' },
    noodle:  { name: '컵라면', slot: 'hand', spot: 'F', fx: 'slow', text: '국물 때문에 천천히 걸어요', say: '3분만 기다려' },
    files:   { name: '서류박스', slot: 'hand', spot: 'F', fx: 'slow', text: '무거워서 느려져요', say: '저 오늘 퇴사해요' },
    socks:   { name: '짝짝이 양말', slot: 'foot', fx: 'slide', text: '양말이라 미끄러져요', say: '한 짝은 어디 갔지' },
    blanket: { name: '체크무늬 담요', slot: 'back', text: '아무 효과 없지만 포근해요', say: '여기서 안 나갈래' },
    skeleton: { name: '해골 옷', slot: 'set', fx: 'auto', tall: 0.2, text: '가끔 저절로 감전돼요', say: '찌릿찌릿' },
    sheep:   { name: '양 옷', slot: 'set', fx: 'slide', tall: 0.4, text: '털이 복슬복슬 미끄러져요', say: '메에에' },
    glasses: { name: '3D 안경', slot: 'eye', text: '아무 효과 없지만 다 튀어나와 보여요', say: '우와 나무가 튀어나와!' },
    shades:  { name: '외계인 안경', slot: 'eye', text: '아무 효과 없지만 정체를 숨겨줘요', say: '나 지구인 맞아' },
  };
  const BOT_TALK = ['이거 벗는 법 아는 사람?', '다들 진짜 웃기다 ㅋㅋㅋ', '떡국 먹었어?', '한복 예쁘다', '나 오늘 이러고 집 가?', '누가 사진 좀 찍어줘'];
  const BOT_REPLY = ['ㅋㅋㅋㅋㅋ', '인정', '본인 옷부터 보세요', '오 좋아요', '헐', '그건 좀 웃기다'];

  /* ---------- 욕설 가리기 ----------
     글자 사이에 숫자나 기호를 끼운 것도 잡는다. 완벽하지 않으니 '이 사람 말 안 보기'와 함께 쓴다. */
  const BAD = ['시발(?!점|역|택시)', '씨발', '씨빨', '시빨', '쓰발', '병신', '븅신', '개새끼', '개색기', '새끼야', '좆', '지랄', '미친놈', '미친년', '썅', 'ㅅㅂ', 'ㅆㅂ', 'ㅂㅅ', 'ㅈㄹ', 'fuck', 'shit', 'bitch']
    .map(w => new RegExp(w.replace(/^([^(]+)/, s => [...s].join('[0-9.,~!@*_^-]*')), 'gi'));
  const clean = s => BAD.reduce((t, re) => t.replace(re, m => '♥'.repeat(min([...m].length, 4))), s);
  const tidy = s => s.normalize('NFC').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim();

  /* ---------- S01 ---------- */
  const nick = $('nick'), enter = $('enter');
  const updateForm = () => { $('count').textContent = `${nick.value.length}/8`; enter.disabled = tidy(nick.value) === '' || listed && !making && !chosen(); };
  nick.addEventListener('input', updateForm);

  /* 채널: 공개 3개 고정 + 비공개 목록 (탭). 주소에 ?room=코드&name=이름 이 있으면 초대받은 그 방만 보여준다
     우리끼리 방의 코드는 추측할 수 없게 만들고, 목록에는 비밀번호로 잠근 채로만 올린다 */
  const CHANNELS = ['1번 마을', '2번 마을', '3번 마을'].map(n => Travel.tag + n), secret = tidy(ask.get('room') || '').slice(0, 20);
  let room = secret, picked = false, counts = {}; const entryUrl = location.pathname + location.search;
  const listed = !secret && !ask.get('solo'), MINE = 'village-room', PLAIN = '우리끼리 마을', isPublic = () => listed && CHANNELS.includes(room);
  const roomName = s => clean(tidy(String(s ?? ''))).slice(0, 12), LOCK = '<svg class="icon icon--sm channel__lock" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.500" width="14" height="10" rx="3"/><path d="M8 10.500V7.500a4 4 0 0 1 8 0v3"/></svg>';
  // 방 번호: 코드로 만든 네 자리. 저장하는 서버가 없어도 모두에게 같은 번호가 보이고, 링크의 이름을 고쳐도 안 바뀐다
  const roomNo = code => { let h = 2166136261; for (const c of code) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0; return `${1000 + h % 9000}번`; }, noTag = code => { const b = document.createElement('b'); b.className = 'room-no'; b.textContent = roomNo(code); return b; };
  const REST = 864e5;       // 마지막으로 있던 비공개 방(myRoom)은 이만큼(24시간) 기억한다. 그 방은 다시 들어갈 때 비밀번호를 묻지 않는다
  let myRoom = null; try { const m = JSON.parse(localStorage.getItem(MINE)); if (/^[a-z0-9]{12}$/.test(m?.code)) { if (Date.now() - (m.at ?? Date.now()) < REST) myRoom = { code: m.code, name: roomName(m.name) || PLAIN, lock: typeof m.lock === 'string' ? m.lock : '', at: m.at ?? Date.now() }; else localStorage.removeItem(MINE); } } catch { /* 저장소가 막힌 곳 */ }
  const keepMine = () => { try { if (myRoom) localStorage.setItem(MINE, JSON.stringify(myRoom)); else localStorage.removeItem(MINE); } catch { /* 저장소가 막힌 곳 */ } };
  const invited = secret ? { code: secret, name: roomName(ask.get('name')) || roomName(secret), lock: myRoom?.code === secret ? myRoom.lock : '' } : null, watched = new Map(), secrets = new Map(), privateRoom = () => invited ?? (entered && room === entered.code ? entered : null);        // watched: 운영자에게만 보이는 방들, secrets: 비공개 목록 (lock → 줄)
  let entered = null, tab = 'open';       // entered: 들어간 비공개 방
  const remember = () => { const r = privateRoom(); if (r && !Travel.testing) { myRoom = { code: r.code, name: r.name, lock: r.lock, at: Date.now() }; keepMine(); } };
  const openList = Object.assign(document.createElement('div'), { id: 'list-open', className: 'channels__list' }), secretList = Object.assign(document.createElement('div'), { id: 'list-secret', className: 'channels__list channels__list--secret', hidden: true }), DOING = { play: '무궁화꽃 중', snow: '눈싸움 중', tag: '얼음땡 중', sled: '얼음썰매 중', goal: '썰매 축구 중', home: '집으로 중', luck: '세복많게임 중' };
  function inviteUrl(r) { const u = new URL(location.href); u.search = u.hash = ''; u.searchParams.set('room', r.code); if (r.name !== r.code) u.searchParams.set('name', r.name); return u.href; }
  async function copyInvite(r) {
    const url = inviteUrl(r); try { await navigator.clipboard.writeText(url); return true; } catch { /* 아래 방법으로 한 번 더 */ }
    const t = document.createElement('textarea'); t.value = url; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { /* 막힌 곳 */ } t.remove();
    if (!ok) prompt('이 주소를 복사해서 친구에게 보내주세요', url); return ok;
  }
  const rows = CHANNELS.map((name, i) => {
    const label = document.createElement('label'), radio = document.createElement('input'), title = document.createElement('span'), count = document.createElement('span'), what = document.createElement('span'), where = document.createElement('span');
    label.className = 'channel'; radio.type = 'radio'; radio.name = 'channel'; radio.className = 'sr-only'; radio.checked = !i; what.className = 'channel__state'; title.textContent = name; where.className = 'channel__where'; what.textContent = '확인 중…';
    radio.addEventListener('change', () => { picked = true; updateForm(); });
    const wrap = document.createElement('span'); wrap.append(radio, title, where); label.append(wrap, count, what); openList.append(label);
    return { name, radio, count, what, where };
  });
  function showChannels(map, list) {
    counts = map;
    for (const r of rows) {
      const c = map?.[r.name], n = c ? min(ROOM, max(0, c.n)) : 0, full = n >= ROOM; r.n = n; r.radio.disabled = full;
      r.count.textContent = map ? `${n}/${ROOM}명` : ''; r.what.textContent = !map ? '확인 안 됨' : full ? '꽉 참' : !n ? '비어 있음' : DOING[c.st] ?? '노는 중';
      r.v = n && Travel.known(c.v) ? c.v : ''; r.where.textContent = r.v && (Travel.canGo || r.v !== Travel.HERE) ? Travel.short(r.v) : '';
    }
    // 직접 고르기 전에는 자리가 남은 곳 중 사람이 가장 많은 채널을 골라둔다
    if (tab === 'open' && !picked && !making) rows.forEach(r => { r.radio.checked = false; }); showSecret(list);
    if (enter.textContent === '입장하기') updateForm();
  }
  /* ---------- 공개 / 비공개 탭 ----------
     비공개 마을은 이름, 인원, 놀이만 목록에 보인다. 방 코드는 비밀번호로 잠근 상자(lock) 안에 있어서, 맞는 비밀번호를 써야 꺼낼 수 있다 (office.js) */
  const button = (cls, text, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = text; b.addEventListener('click', e => { e.preventDefault(); fn(b); }); return b; };
  const headcount = (el, n) => { el.textContent = n ? `${min(ROOM, n)}명` : ''; el.title = n ? '지금 들어와 있는 사람' : ''; };
  const everyRow = () => [...rows, ...secrets.values(), ...watched.values()], chosen = () => everyRow().find(r => r.radio.checked && !r.radio.disabled), known = r => !!myRoom?.lock && myRoom.lock === r.lock;
  // 고른 것이 없으면 채운다. 공개 탭은 사람이 가장 많은 곳, 비공개 탭은 방금 있던 마을
  function fallback() {
    if (making || chosen()) return; picked = false; const open = rows.filter(r => !r.radio.disabled), r = tab === 'open' ? open.length && open.reduce((a, b) => (b.n || 0) > (a.n || 0) ? b : a) : [...secrets.values()].find(r => known(r) && !r.radio.disabled); if (r) r.radio.checked = true;
  }
  const tabBtn = {}, tabs = document.createElement('div'); tabs.className = 'channels__tabs'; tabs.setAttribute('role', 'tablist');
  for (const [k, text, box] of [['open', '공개 채널', openList], ['secret', '비공개 채널', secretList]]) {
    const b = tabBtn[k] = button('channels__tab', text, () => setTab(k)); b.id = `tab-${k}`; b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', box.id); box.setAttribute('role', 'tabpanel'); box.setAttribute('aria-labelledby', b.id); tabs.append(b);
    b.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); const o = k === 'open' ? 'secret' : 'open'; setTab(o); tabBtn[o].focus(); } });
  }
  function setTab(k) {
    const moved = tab !== k; tab = k; openList.hidden = k !== 'open'; secretList.hidden = k !== 'secret'; desk.hidden = !deskKey || k !== 'secret';
    for (const [n, b] of Object.entries(tabBtn)) { b.setAttribute('aria-selected', n === k); b.tabIndex = n === k ? 0 : -1; }
    if (moved && !making) everyRow().forEach(r => { r.radio.checked = false; }); fallback(); showPin(); updateForm();
  }
  const none = document.createElement('p'); none.className = 'channels__none'; none.textContent = '확인 중…'; secretList.append(none);
  function showSecret(list) {
    const now = new Map(); for (const e of list ?? []) if (e.lock.length < 300 && !!e.d === Travel.local && !(now.get(e.lock)?.at > e.at)) now.set(e.lock, e);
    for (const [lock, r] of secrets) if (!now.has(lock)) { r.label.remove(); secrets.delete(lock); }
    for (const [lock, e] of now) {
      let r = secrets.get(lock);
      if (!r) {
        if (secrets.size >= 50) continue; const label = document.createElement('label'), radio = document.createElement('input'), title = document.createElement('span'), name = document.createElement('span'), count = document.createElement('span'), what = document.createElement('span');
        label.className = 'channel channel--secret'; radio.type = 'radio'; radio.name = 'channel'; radio.className = 'sr-only'; radio.addEventListener('change', () => { picked = true; showPin(); updateForm(); }); title.className = 'channel__title'; title.innerHTML = LOCK; title.prepend(radio); title.append(name); what.className = 'channel__state';
        label.append(title, count, what); r = { lock, label, radio, nameEl: name, count, what }; secrets.set(lock, r); if (known(r)) secretList.prepend(label); else secretList.append(label);
      }
      r.name = roomName(e.name) || PLAIN; r.nameEl.textContent = r.name; r.n = min(ROOM, max(1, e.n)); r.radio.disabled = r.n >= ROOM; r.count.textContent = `${r.n}명`; r.what.textContent = r.radio.disabled ? '꽉 참' : DOING[e.st] ?? '노는 중';
    }
    none.hidden = secrets.size > 0; none.textContent = list ? '아직 열린 비공개 마을이 없어요' : '비공개 마을을 확인하지 못했어요';
    tabBtn.secret.textContent = secrets.size ? `비공개 채널 ${secrets.size}` : '비공개 채널'; fallback(); showPin();
  }
  /* 비밀번호 칸: 숫자 4자리. 고른 비공개 마을 바로 아래에 나온다. 방금 있던 마을은 묻지 않는다 */
  function pinInput(cls, text) {
    const i = document.createElement('input'), check = () => { i.value = i.value.replace(/[^0-9]/g, '').slice(0, 4); i.setCustomValidity(i.value.length === 4 ? '' : '숫자 4자리를 써주세요'); };
    i.className = cls; i.type = 'text'; i.inputMode = 'numeric'; i.maxLength = 4; i.placeholder = text; i.setAttribute('aria-label', text); i.autocomplete = 'off'; i.addEventListener('input', check); i.clear = () => { i.value = ''; check(); }; check(); return i;
  }
  const pin = pinInput('channel__input channel__pin', '비밀번호 숫자 4자리'); let pinFor = null;
  function showPin() {
    const r = [...secrets.values()].find(r => r.radio.checked && !known(r)); if (!r) { pin.remove(); pinFor = null; return; } if (pinFor === r.lock && pin.isConnected) return;
    pinFor = r.lock; pin.clear(); r.label.after(pin); if (!r.radio.matches(':focus-visible')) pin.focus({ preventScroll: true }); pin.scrollIntoView({ block: 'nearest' });
  }
  /* 우리끼리 마을 만들기. 이름과 비밀번호를 정하고 바로 들어간다 */
  const make = document.createElement('div');
  // 만드는 동안(making)은 이 칸만 골라진 것으로 친다. 다른 채널을 고르면 접히고 쓰던 글은 남는다. ×나 Esc는 지우고 전에 고른 채널로 돌아간다
  let making = null, draft = ['', ''], fresh = '';       // fresh: 방금 만든 방. 들어간 뒤 공유 버튼을 알려준다
  $('channels').addEventListener('change', e => { if (making && e.target.name === 'channel') { draft = [making.name.value, making.code.value]; makeIdle(); } });
  function makeCancel() { const { before } = making; draft = ['', '']; makeIdle(); if (before?.isConnected && !before.disabled && !before.closest('[hidden]')) { before.checked = true; picked = true; } fallback(); showPin(); updateForm(); }
  function makeIdle() { making = null; make.className = 'channel channel--make'; const b = button('channel__new', '', makeForm); b.innerHTML = '<span>+ 우리끼리 마을 만들기</span>'; make.replaceChildren(b); showHint(); }
  function makeForm() {
    const input = document.createElement('input'), code = pinInput('channel__input', '비밀번호 숫자 4자리'), n = tidy(nick.value), end = n.charCodeAt(n.length - 1) - 0xAC00, base = n ? roomName(`${n}${end >= 0 && end < 11172 && end % 28 ? '이' : ''}네 마을`) : PLAIN;
    const done = async () => {
      const r = { code: Array.from(crypto.getRandomValues(new Uint8Array(12)), b => 'abcdefghjkmnpqrstuvwxyz23456789a'[b % 32]).join(''), name: roomName(input.value) || base }; r.lock = await Office.makeLock(r.code, code.value) ?? ''; draft = ['', '']; makeIdle(); fresh = r.code; return r;
    };
    // 만들기와 입장은 한 번에 한다. 만들어만 두고 비어 있는 방이 생기지 않게
    const go = () => { if (!tidy(nick.value)) { nick.value = ''; updateForm(); nick.focus(); nick.reportValidity(); return; } updateForm(); $('entry-form').requestSubmit(); };
    input.className = 'channel__input'; input.type = 'text'; input.maxLength = 12; input.placeholder = base; input.value = draft[0]; input.setAttribute('aria-label', '마을 이름'); input.autocomplete = 'off'; if (draft[1]) { code.value = draft[1]; code.dispatchEvent(new Event('input')); }
    for (const i of [input, code]) i.addEventListener('keydown', e => { if (e.isComposing) return; if (e.key === 'Enter') { e.preventDefault(); if (i === input && !code.value) code.focus(); else go(); } else if (e.key === 'Escape') { makeCancel(); make.firstChild.focus(); } });
    const no = button('channel__bye', '×', () => { makeCancel(); make.firstChild.focus({ focusVisible: false }); }); no.title = '취소'; no.setAttribute('aria-label', '마을 만들기 취소');
    const now = $('channels').querySelector('[name="channel"]:checked'); make.className = 'channel channel--make is-open'; make.replaceChildren(input, no, code, button('channel__copy', '바로 입장', go)); making = { name: input, code, done, before: now }; if (now) now.checked = false; picked = true; showPin();
    input.focus(); showHint(); updateForm();
  }
  // 입장할 비공개 마을. 공개 채널이면 undefined, 비밀번호가 틀렸으면 null
  async function target() {
    if (making) return making.done();
    const s = [...secrets.values()].find(r => r.radio.checked); if (s) { if (known(s)) return { ...myRoom, name: s.name }; const code = await Office.openLock(s.lock, pin.value); return code ? { code, name: s.name, lock: s.lock } : null; }
    const w = [...watched.values()].find(r => r.radio.checked); return w ? { code: w.code, name: w.name, lock: '' } : undefined;
  }
  // 링크를 받은 사람과 만드는 사람 모두에게 보이는 설명. 운영자가 볼 수 있다는 것도 알린다
  const hint = document.createElement('p'); hint.className = 'channel__hint'; hint.textContent = '이름은 목록에 보여요. 비밀번호나 링크로 들어와요.\n모두 나가면 마을이 사라집니다.\n안전을 위해 운영자가 마을을 확인하고 닫을 수 있어요.'; $('channels').append(hint);
  const showHint = () => { hint.hidden = !(invited || make.classList.contains('is-open')); };
  /* 운영자: 열쇠가 있는 브라우저에서만 지금 열려 있는 우리끼리 방을 모두 본다. 들어가면 다른 사람처럼 인원과 캐릭터로 보인다 */
  const desk = document.createElement('div'); desk.className = 'office'; desk.hidden = true; let deskKey = null, deskTurn = 0;
  async function showOffice(list) {
    const my = ++deskTurn, open = (await Promise.all(list.map(e => Office.unseal(e, deskKey)))).filter(i => typeof i?.r === 'string' && i.r && i.r.length <= 20); if (my !== deskTurn) return;
    const on = [...watched.values()].find(r => r.radio.checked)?.code; watched.clear(); desk.replaceChildren(Object.assign(document.createElement('p'), { className: 'office__title', textContent: `운영자 · 열린 우리끼리 마을 ${new Set(open.map(i => i.r)).size}개` }));
    for (const i of open) {
      if (watched.has(i.r)) continue; const label = document.createElement('label'), radio = document.createElement('input'), title = document.createElement('span'), name = document.createElement('span'), count = document.createElement('span');
      label.className = 'channel channel--invited channel--watched'; radio.type = 'radio'; radio.name = 'channel'; radio.className = 'sr-only'; radio.checked = i.r === on; radio.addEventListener('change', () => { picked = true; showPin(); updateForm(); });
      title.className = 'channel__title'; title.innerHTML = LOCK; name.textContent = roomName(i.n) || PLAIN; title.prepend(radio); title.append(noTag(i.r), name); count.className = 'channel__state'; count.textContent = `${min(ROOM, max(0, i.c | 0))}명 · ${{ play: '무궁화꽃 중', snow: '눈싸움 중', tag: '얼음땡 중', sled: '얼음썰매 중', goal: '썰매 축구 중', home: '집으로 중', luck: '세복많게임 중' }[i.s] ?? '노는 중'}`;
      // 두 번 눌러야 닫힌다
      const shut = button('channel__copy channel__shut', '마을 닫기', async b => { if (!b.sure) { b.sure = true; b.textContent = '정말 닫기'; b.t = setTimeout(() => { b.sure = false; b.textContent = '마을 닫기'; }, 3000); return; } clearTimeout(b.t); b.disabled = true; b.textContent = '닫는 중…'; Net.sendClose(await Office.closeOrder(i.r)); });
      label.append(title, count, shut); desk.append(label); watched.set(i.r, { code: i.r, name: name.textContent, radio });
    }
    fallback(); updateForm();
  }
  if (listed) Office.admin.then(k => { if (!k) return; deskKey = k; $('channels').append(desk); setTab(tab); showOffice([]); if (state === 'entry') Net.watchOffice(showOffice); });
  // 운영자가 닫은 방: 모두 입장 화면으로 나가고, 이 브라우저에서는 그 방에 다시 못 들어간다
  const CLOSED = 'village-closed', SHUT = '운영자가 닫은 마을이에요', closed = () => { try { const l = JSON.parse(localStorage.getItem(CLOSED)); return Array.isArray(l) ? l : []; } catch { return []; } };
  async function shutRoom(order) {
    const r = privateRoom(); if (!r || state === 'entry' || !await Office.isClosed(order, r.code)) return;
    if (host) { tellAll({ t: 'closed', o: order }); await new Promise(ok => setTimeout(ok, 500)); if (state === 'entry') return; }
    try { localStorage.setItem(CLOSED, JSON.stringify([...closed(), r.code].slice(-50))); } catch { /* 저장소가 막힌 곳 */ }
    if (myRoom?.code === r.code) { myRoom = null; keepMine(); } entryError(SHUT); showHint(); updateForm(); enter.disabled = true;
  }
  // 우리끼리 방의 방장이 부른다. 바뀐 게 있을 때만 잠가서 보낸다
  let reported = '';
  async function report() { if (Travel.testing) return; const r = privateRoom(), s = state === 'free' || state === 'ready' ? 'free' : mode === 'rose' ? 'play' : mode, k = [r.code, friends(), s].join(); if (k === reported) return; reported = k; const e = await Office.seal({ r: r.code, n: r.name, c: friends(), s, v: Travel.HERE }); if (e && reported === k && host && state !== 'entry') Net.office(e); }
  $('channels').hidden = !!ask.get('solo');
  if (invited) {
    $('channels').querySelector('legend').textContent = Travel.testing ? '테스트 서버' : '초대받은 마을';
    const row = document.createElement('div'), title = document.createElement('span'), name = document.createElement('span'), count = document.createElement('span'); row.className = 'channel channel--invited'; title.className = 'channel__title'; title.innerHTML = LOCK; name.textContent = invited.name; title.append(noTag(invited.code), name); count.className = 'channel__state'; row.append(title, count); hint.before(row); showHint();
    enter.after(button('channel__other', '다른 채널 보기', () => { location.href = location.pathname; }));
  } else if (listed) { hint.before(tabs, openList, secretList, make); makeIdle(); setTab('open'); }
  const openLobby = () => { reported = ''; showHint(); if (deskKey) Net.watchOffice(showOffice); if (listed) { fallback(); showPin(); Net.lobby(showChannels); } else if (invited) Net.lobby(() => {}); if (invited) Net.peek(invited.code, n => headcount($('channels').querySelector('.channel__state'), n)); };       // 초대받은 방도 안내소 연결을 열어 둬야 입장이 빠르다
  openLobby(); updateForm();
  // 마을 안: 우리끼리 방이면 소리와 나가기 사이에 방 링크 공유 버튼
  const invite = button('icon-button', '', async () => { invite.blur(); const r = privateRoom(); if (r && await copyInvite(r)) toast('마을 링크를 복사했어요!'); }); invite.hidden = true; invite.id = 'share'; invite.innerHTML = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="17.500" cy="5.500" r="2.750"/><circle cx="6.500" cy="12" r="2.750"/><circle cx="17.500" cy="18.500" r="2.750"/><path d="m8.900 10.600 6.200-3.700M8.900 13.400l6.200 3.700"/></svg>'; invite.setAttribute('aria-label', '마을 링크 공유'); $('exit').before(invite);
  // 마을 안 왼쪽 위: 지금 어느 방인지. 놀이 중에도 계속 보인다
  const where = document.createElement('span'); where.className = 'topbar__item topbar__room'; where.hidden = true; $('people').parentElement.before(where);
  function showRoom() { const r = privateRoom(), name = document.createElement('span'); where.hidden = !online || !room; name.textContent = r ? r.name : room; where.replaceChildren(...(r ? [noTag(r.code)] : []), name); where.classList.toggle('is-private', !!r); }
  setInterval(() => { if (state !== 'entry') remember(); }, 60000);

  const gifts = () => V.pickups;
  let V = null, actors = [], me = null, myName = '', host = true, online = false, viewing = false, state = 'entry', clock = 0, startIn = 0, mode = 'luck', winner = 0;       // mode: 지금 하는(고른) 놀이
  const playing = m => mode === m && (state === 'play' || state === 'over'), lucky = () => playing('luck'), snowing = () => playing('snow'), tagging = () => playing('tag'), soccer = () => playing('goal'), riding = () => playing('sled') || soccer(), racer = a => mode === 'goal' ? a.team > 0 : a.team === 1, arena = () => snowing() || tagging(), broke = a => mode === 'luck' && a.team === 2;
  $('entry-form').addEventListener('submit', async e => {
    e.preventDefault();
    if (enter.disabled) return;
    enter.disabled = true; enter.textContent = '마을로 가는 중…';
    V = await window.villageReady; if (!V) { enter.textContent = '입장하기'; enter.disabled = false; return; } V.hats(k => ({ head: 1, ring: 2, mask: 2 })[GIFTS[k]?.slot] ?? 0);       // 이런 걸 쓰면 옷에 달린 왕관, 귀도리, 머리띠를 숨긴다
    if (!slots.length) setup();
    myName = clean(tidy(nick.value)); $('channels').inert = true;
    if (listed) { const open = rows.find(r => r.radio.checked)?.name, r = await target(); if (r === null || !r && !open) { entryReady(); if (r === null) { pin.value = ''; pin.setCustomValidity('비밀번호가 달라요'); pin.focus(); pin.reportValidity(); } return; } entered = r ?? null; room = r ? r.code : open; } remember(); { const r = privateRoom(); invite.hidden = !r; invite.title = '마을 링크 공유'; if (r && !invited) history.replaceState(null, '', inviteUrl(r)); }
    const there = listed && rows.find(r => r.name === room)?.v; if (there === Travel.OTHER && !carried && await Travel.ready) { goOther({ items: [], cast: [{ n: myName }] }); return; }      // 그 채널은 지금 다른 마을에 있다
    if (privateRoom() && closed().includes(room)) return entryError(SHUT);
    Travel.say('친구들과 만나는 중…');
    let why = '';
    // 한 번 실패하면 저절로 한 번 더 해본다. 그래도 안 되면 혼자 놀기
    if (!ask.get('solo')) for (let i = 0; i < 2; i++) {
      try { await Net.join(room, ROOM, link); why = ''; if (!Net.host) Net.lobby(null); Net.watchOffice(null); break; } catch (err) { why = err.message; if (why === 'full' || why === 'left' || i) break; enter.textContent = '다시 연결하고 있어요…'; Travel.say('다시 연결하고 있어요…'); await new Promise(ok => setTimeout(ok, 1200)); }
    }
    else why = 'solo';
    if (why === 'full') return entryError('자리가 꽉 찼어요');
    if (why) { host = true; online = false; enterAsHost(); if (why !== 'solo') toast('친구들과 연결하지 못해서 혼자 놀아요'); }
  });

  function entryReady() { enter.textContent = '입장하기'; $('channels').inert = false; updateForm(); }
  function entryError(s) { Travel.done(); if (state !== 'entry') leaveVillage(); enter.textContent = s; enter.disabled = true; setTimeout(entryReady, 2500); }

  /* ---------- S02: 사람들 ---------- */
  // 자리는 20개. 자리마다 얼굴과 옷 색이 정해져 있어서 모두의 화면에서 같은 모습이다
  const slots = [], looks = [], byId = id => actors.find(a => a.id === id) ?? null, friends = () => actors.filter(a => !a.bot).length;
  function setup() {
    const C = V.COLOR;
    looks.push(
      { shirt: C.white, hair: C.hairBrown, face: 'flat' },
      { shirt: C.door, hair: C.hairDark, face: 'dot' },
      { shirt: C.gold, hair: C.goldDeep, face: 'flat' },
      { shirt: C.dress, hair: C.hairDark, face: 'smile' },
      { shirt: C.house2, hair: C.hairBrown, face: 'dot' },
      { shirt: C.mint, hair: C.trunk, face: 'smile' },
      { shirt: C.vest, hair: C.goldDeep, face: 'dot' },
      { shirt: C.navyLight, hair: C.hairDark, face: 'flat' },
    );
    const shirts = [C.gold, C.white, C.house2, C.navyLight, C.door, C.dress, C.vest, C.mint], hairs = [C.hairDark, C.trunk, C.goldDeep, C.hairBrown, C.navy];
    for (let i = 0; looks.length < ROOM; i++) looks.push({ shirt: shirts[i % 8], hair: hairs[i % 5], face: ['smile', 'flat', 'dot'][i % 3] });
    fill(SPOTS, 5.5, 12.5, 1.9); fill(BOXES, 4.6, 10.5, 1.8, SPOTS); fill(GAME.starts, 14.8, 18.5, 1.6);
    slots.length = ROOM; V.tick(tick);
  }
  function makeSlot(i) {
    const tag = document.createElement('div'), emoji = document.createElement('span'), bubble = document.createElement('span'), name = document.createElement('span'), hp = document.createElement('span');
    tag.className = 'tag'; emoji.className = 'tag__emoji'; bubble.className = 'tag__bubble'; name.className = 'tag__name'; hp.className = 'tag__hp'; hp.hidden = true;
    tag.append(emoji, bubble, name, hp); $('tags').append(tag);
    return { ...V.makeActor(looks[i]), id: i, tag, emoji, bubble, nameEl: name, hpEl: hp };
  }
  // uid: 친구의 연결 번호. 봇은 비어 있다
  function addActor(id, name, uid = '') {
    const a = slots[id] ||= makeSlot(id), i = id;
    a.undress(); a.spin(false); a.see(false); a.tag.classList.remove('is-watching'); a.mark(0); a.hpEl.hidden = true; a.freeze(false); a.bend(0, 0); a.seize(false); a.rich(false); a.sit(false); a.sat = false; a.award(0); Object.assign(a, { won: 0, run: 0, aim: PI / 2, pushAt: 0, pokeT: 9, combo: 0, seenN: 0, rival: null, bumps: null }); a.body.position.z = 0; Object.assign(a, { iceT: 0, iceCool: 0, calmT: 0, blindT: 0, caughtN: 0, helpN: 0, ice: false, shots: 0, team: 0, hp: 0, bowT: 0, bowAt: 0, bowCool: 0, bowWait: 0, bowed: false, name, uid, bot: !uid, x: SPOTS[i][0], z: SPOTS[i][1], box: null, vx: 0, vz: 0, dir: PI / 4, face: PI / 4, still: 1, walk: 0, step: 0, spot: null, gift: null, items: [], extra: 0, safe: false, eye: 0, goal: null, muted: false, bubbleT: 0, emojiT: 0, wait: 2 + i * 1.5, cool: 0, sway: 0, dizzyT: 0, guardT: 0, loose: 0, wantPair: 0, cornT: 0, toss: (9 + random() * 16) * CROWD, wantGift: 4 + i * 2.6 / CROWD + random() * 5, zapT: 3 + random() * 4, zapOn: 0, held: false, up: 0, ufoT: 4 + random() * 4, talk: (12 + random() * 45) * CROWD, shake: 0, trying: false, caught: false, pass: false, stopAt: 0, busy: false, warp: 0, said: 0, net: null, lost: 0 });
    a.nameEl.textContent = name; a.bubble.textContent = a.emoji.textContent = ''; a.root.visible = true; a.tag.style.display = '';
    actors.push(a); actors.sort((p, q) => p.id - q.id); crowd(); return a;
  }
  function removeActor(a) {
    if (pair?.includes(a)) unpair(0);
    if (job?.a === a) endUfo();
    if (host) { if (a.box === 'any') { const p = gifts().find(p => p.visible && p.userData.owner === null); if (p) p.visible = false; } else if (a.box) a.box.visible = false; }
    actors = actors.filter(o => o !== a); a.undress(); a.items = []; if (a.ice) setIce(a, false); a.team = 0; a.root.visible = false; a.tag.style.display = 'none'; crowd();
  }
  function crowd() { CROWD = max(1, actors.length / 6); if (state !== 'play' && host) V.setRing(actors.length > 10 ? 7.4 : 6.2); showCount(); }
  function setMe(a) { me = a; actors.forEach(o => o.tag.classList.toggle('tag--me', o === a)); }
  // 처음 온 사람 몫의 선물 상자를 마당에 놓는다
  function firstBox(a) {
    a.box = 'any'; const p = gifts().find(p => !p.visible), b = BOXES.find(([x, z]) => gifts().every(q => !q.visible || hypot(q.userData.x - x, q.userData.z - z) > 1));
    if (p && b) Object.assign(p, { visible: state === 'free' || state === 'ready', userData: { x: b[0], z: b[1], owner: null, t: random() * 5, drop: 0 } });
  }
  // 친구 수에 맞춰 봇을 채우거나 뺀다
  function refill() {
    if (!host || state !== 'free' && state !== 'ready') return;
    const bots = actors.filter(a => a.bot); let over = actors.length - max(FILL, friends());
    while (over-- > 0 && bots.length) removeActor(bots.pop());
    for (let i = 0; actors.length < FILL && i < ROOM; i++) if (!byId(i)) { const used = actors.map(a => a.name), n = NAMES.map(n => '봇 ' + n).find(n => !used.includes(n)); firstBox(addActor(i, n ?? '봇')); }
    shareCast();
  }
  // 사람이 많을 때 빈자리를 찾아 채운다. 집과 소품을 피하고, 서로 gap칸 이상 띄운다
  const SPOTS = [[7, 5.6], [10.2, 3], [3.4, 9.6], [9.8, 9.6], [5.2, 12], [12, 6], [-3.4, 9.4], [9.8, -3]];
  const BOXES = [[4.6, 1.2], [1.2, 5.2], [-5.2, 0.6], [0.4, -4.8], [3.9, 4.1], [-4.3, 4.2], [4.5, -4], [-3.6, -4.8]];
  const NAMES = ['눈송이', '귤', '호빵', '군밤', '붕어빵', '호떡', '어묵', '코코아', '벙어리장갑', '고구마', '눈사람', '목도리', '루돌프', '쿠키', '솔방울', '양말', '방울', '난로', '썰매'];
  const roomy = (x, z, near = 0.7) => x > V.area.min + 0.3 && x < V.area.max - 0.3 && z > V.area.min + 0.3 && z < V.area.max - 0.3 && V.blocks.every(([bx, bz, r]) => hypot(x - bx, z - bz) > r + near);
  function fill(list, from, to, gap, others = []) {
    for (let i = 0; list.length < ROOM && i < 4000; i++) {
      const t = i * 2.39996, r = from + (to - from) * (i * 0.137 % 1), x = cos(t) * r, z = sin(t) * r;
      if (roomy(x, z, 0.5) && [...list, ...others].every(o => hypot(o[0] - x, o[1] - z) > gap * (i < 2000 ? 1 : 0.75))) list.push([x, z]);
    }
  }
  function enterAsHost() {
    clearCast(); state = 'free'; const a = addActor(0, myName, Net.id); setMe(a); firstBox(a); refill(); openVillage();
    if (fresh && fresh === room) toast('공유 버튼으로 친구를 불러보세요'); fresh = '';
    if (carried) { putOn(a, carried.items); if (carried.moved) mvCool = max(0, MOVE_RULE.cool - (Date.now() - carried.at) / 1000); arrived(); }
  }
  function clearCast() { [...actors].forEach(removeActor); V.pickups.forEach(p => p.visible = false); }
  function openVillage() {
    entryReady(); $('log').replaceChildren(); moved = 0; keys.clear(); sent = []; restUntil = 0;
    state = 'free'; clock = 0; $('timer-item').hidden = true; closePhoto();
    V.follow.set(me.x * 0.92, 1.6, me.z * 0.92); showRoom(); remember();
    document.body.dataset.screen = 's02'; $('entry').inert = true; $('hud').inert = false;
    if (document.activeElement) document.activeElement.blur();
    scrollTo(0, 0);
    resetPlay(); V.setHour(0); guide('복주머니에 다가가면 열려요'); $('actions').hidden = $('again').hidden = false;
    mv = null; mvCool = 0; V.enter(); Travel.done(); keepAlive();
  }
  function leaveVillage() {
    Net.leave(); state = 'entry'; if (V) unpair(0); resetPlay(); closePhoto(); clearCast(); host = true; $('reveal').close(); $('confirm').close();
    $('vignette').classList.remove('is-on'); toastT = 0; guide('');
    document.body.dataset.screen = 's01'; $('entry').inert = false; $('hud').inert = true;
    V.leave(); entryReady(); if (!invited) history.replaceState(null, '', entryUrl); openLobby(); nick.focus({ preventScroll: true });
  }

  /* ---------- 조작 ---------- */
  const MOVE = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
  const keys = new Set(), Touch = window.Touch; let moved = 0;
  // 키보드나 조이스틱으로 가는 방향 (화면 기준). 조이스틱은 touch.js
  const steering = () => keys.size > 0 || Touch.on;
  const heading = () => { if (Touch.on) return [Touch.x, Touch.y]; let x = 0, y = 0; for (const k of keys) { x += MOVE[k][0]; y += MOVE[k][1]; } return [x, y]; };
  const busy = () => $('reveal').open || $('confirm').open || $('sit').open || $('pick').open || viewing;
  const isBusy = a => a === me ? busy() : a.busy, mine = a => a === me || host && a.bot;       // mine: 이 화면이 직접 움직이는 사람
  const typing = () => document.activeElement === $('say');
  addEventListener('keydown', e => {
    if (state === 'entry' || busy() || e.isComposing) return;
    if (typing()) { if (e.key === 'Escape') { $('say').blur(); } return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (MOVE[e.code]) { keys.add(e.code); me.goal = null; e.preventDefault(); }
    else if (e.key === 'Enter' && !(document.activeElement instanceof HTMLButtonElement)) { $('say').focus(); keys.clear(); e.preventDefault(); }
    else if (e.code === 'KeyF') { e.preventDefault(); if (!e.repeat) (tagging() ? askIce : throwAt)(); }
    else if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) (homing() ? askJump : riding() ? askPush : arena() ? throwAt : askBow)(); }
    else if ((e.code === 'KeyQ' || e.code === 'KeyE') && state !== 'photo' && state !== 'result') V.look(e.code === 'KeyQ' ? -PI / 8 : PI / 8);
    else if (/^[1-4]$/.test(e.key) && !e.repeat) sendReact(e.key - 1);
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  // 자리에 있는지: 키보드, 마우스, 터치 중 무엇이든 하면 다시 0부터 잰다
  let idle = 0;
  for (const k of ['keydown', 'pointerdown', 'pointermove', 'wheel']) addEventListener(k, () => { idle = 0; }, { capture: true, passive: true });
  // 끌면 카메라가 돌고, 짧게 누르면 그 자리로 걸어간다. 두 손가락은 확대
  const stage = $('stage'), touch = new Map(); let drag = 0, pinch = 0;
  stage.addEventListener('pointerdown', e => {
    if (state === 'entry' || busy()) return;
    $('say').blur(); stage.setPointerCapture(e.pointerId);
    if (!touch.size && state !== 'photo' && state !== 'result' && Touch.grab(e)) return;
    const lent = Touch.lend(); if (lent) touch.set(...lent);
    touch.set(e.pointerId, [e.clientX, e.clientY]); if (touch.size === 1) drag = 0; pinch = 0;
  });
  stage.addEventListener('pointermove', e => {
    if (Touch.drag(e)) { if (Touch.on) me.goal = null; return; }
    const p = touch.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; drag += hypot(dx, dy);
    if (touch.size === 2) { const [a, b] = [...touch.values()], d = hypot(a[0] - b[0], a[1] - b[1]); if (pinch) V.zoom(d / pinch); pinch = d; }
    else if (drag > 6 && state !== 'photo' && state !== 'result') { V.look(-dx * 0.0065, dy * 0.004); stage.classList.add('is-turning'); }
  });
  const release = e => {
    const held = Touch.drop(e); if (held) { if (held === 'tap' && e.type === 'pointerup' && state !== 'entry' && !busy()) walkTo(e); return; }
    if (!touch.delete(e.pointerId)) return;
    stage.classList.remove('is-turning');
    if (e.type === 'pointerup' && drag <= 6 && !touch.size && state !== 'entry' && !busy()) walkTo(e);
  };
  stage.addEventListener('pointerup', release); stage.addEventListener('pointercancel', release);
  // 손을 다 뗐으면 남은 손가락이 없다. 하나라도 남으면 다음 터치를 두 손가락 확대로 착각한다
  for (const type of ['touchend', 'touchcancel']) addEventListener(type, e => { if (!e.touches.length) setTimeout(() => { touch.clear(); pinch = 0; stage.classList.remove('is-turning'); }); }, { capture: true, passive: true });
  stage.addEventListener('wheel', e => { if (state === 'entry' || state === 'photo' || state === 'result' || busy()) return; e.preventDefault(); V.zoom(Math.exp(-e.deltaY * 0.0012)); }, { passive: false });
  function walkTo(e) {
    const r = stage.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    const c = V.toScreen(me.x, 2.4 * V.size, me.z), top = V.toScreen(me.x, 5.4 * V.size, me.z), size = c.y - top.y;
    if (me.gift && hypot(x - c.x, (y - c.y) * 0.8) < size) { me.shake = 0.7; toast('안 벗겨져요!'); beep(180, 0.12); return; }
    const aim = actorAt(e.clientX, e.clientY); if (aim && aim !== me) { throwAt(aim); return; }                  // 다른 캐릭터를 누르면 던진다
    if (state === 'play' && mode === 'rose' && !me.safe && !me.eye && me.goal) { me.goal = null; return; }        // 놀이 중에는 한 번 더 누르면 멈춘다
    if (state === 'photo' || state === 'result') return;
    const p = V.toGround(x, y); if (p && !Touch.on) me.goal = [p.x, p.z];
  }

  /* ---------- 움직임 ---------- */
  // 집, 초롱, 평상 등을 지나가지 못하게. 자리는 scene.js의 blocks
  function collide(a) {
    if (soccer()) { const q = window.Goal.shore(a.x, a.z) || 0.01, k = min(1.3, max(1.06, q)) / q; if (q < 0.05) a.x = GOAL.W * 1.1; else { a.x *= k; a.z = GOAL.cz + (a.z - GOAL.cz) * k; } return; }            // 구경하는 사람은 빙판 둘레에서 논다
    if (riding()) { const q = window.Sled.shore(a.x, a.z); if (q > 0.93) { a.x *= 0.93 / q; a.z = SLED.cz + (a.z - SLED.cz) * 0.93 / q; } a.x = max(SLED.finish + 2, a.x); return; }            // 구경하는 사람은 도착선 뒤에서 논다
    for (const [x, z, r] of V.blocks) { const dx = a.x - x, dz = a.z - z, d = hypot(dx, dz) || 0.01; if (d < r) { a.x = x + dx / d * r; a.z = z + dz / d * r; } }
    const out = state === 'play' || state === 'over', snow = lucky(), cold = arena(); if (a.ice) return;
    for (const o of actors) if (o !== a && !(out && (a.eye || o.eye))) { const dx = a.x - o.x, dz = a.z - o.z, d = hypot(dx, dz) || 0.01, g = o.ice && cold ? SNOW.ice + 0.45 : mateOf(a) === o ? ROPE.gap : 1, k = o.ice && cold ? 1 : 0.5; if (d < g) { a.x += dx / d * (g - d) * k; a.z += dz / d * (g - d) * k; } }
    if (a.safe) { const d = hypot(a.x, a.z), R = V.RING - 0.45; if (d > R) { a.x *= R / d; a.z *= R / d; } }   // 모인 사람은 원 밖으로 못 나간다
    if (out && !snow && !cold && a.eye) { const d = hypot(a.x, a.z) || 0.01, R = V.RING + 0.7; if (d < R) { a.x *= R / d; a.z *= R / d; } }          // 구경하는 사람은 전구 원 안에 못 들어간다
    if (out && !snow && !cold && V.tagger.visible) { const d = hypot(a.x, a.z) || 0.01; if (d < 1.9) { a.x *= 1.9 / d; a.z *= 1.9 / d; } }                         // 술래 눈사람
    if (snow && a.team === 1 && V.ring.visible) { const d = hypot(a.x, a.z), R = V.RING - 0.5; if (d > R) { a.x *= R / d; a.z *= R / d; } }          // 좁아지는 원 안에 머문다
    a.x = min(V.area.max, max(V.area.min, a.x)); a.z = min(V.area.max, max(V.area.min, a.z));
  }
  function turnTo(from, to) { let d = (to - from) % (PI * 2); if (d > PI) d -= PI * 2; if (d < -PI) d += PI * 2; return d; }
  function move(a, dt) {
    if (riding() && !a.eye) { ride(a, dt); return; }
    if (homing()) { homeRun(a, dt); return; }
    let ix = 0, iz = 0; const posed = state === 'photo' || state === 'result';
    if (posed) { if (a.dizzyT > 0) a.sway += dt; }
    else if (a.ice) { a.vx = a.vz = 0; if (a === me && steering() && !busy() || a.goal) a.shake = 0.15; a.goal = null; }       // 얼음 속에서는 덜덜 떨기만
    else if (bowing(a)) { a.goal = null; }                                    // 절하는 동안은 못 움직인다
    else if (a.held) { a.vx = a.vz = 0; }                   // UFO에 들려 있는 동안은 뜻대로 못 움직인다
    else if (a.dizzyT > 0) { a.goal = null; a.sway += dt; ix = cos(a.sway * 2.3); iz = sin(a.sway * 3.1); }       // 내 뜻과 상관없이 비틀비틀
    else if (a === me && steering() && !busy()) {
      const [sx, sy] = heading();
      const c = cos(V.facing), s = sin(V.facing);
      ix = sx * c + sy * s; iz = sy * c - sx * s;          // 화면 방향 → 마을 방향
    } else if (a.goal && !(a === me && busy())) {
      ix = a.goal[0] - a.x; iz = a.goal[1] - a.z;
      if (hypot(ix, iz) < 0.3 || (a.stuck = hypot(a.vx, a.vz) < 0.6 ? (a.stuck || 0) + dt : 0) > 1) { a.goal = null; a.stuck = 0; ix = iz = 0; }
    }
    const d = hypot(ix, iz), snow = (lucky() || arena()) && !a.eye, ghost = !snow && has(a, 'float'), slow = ghost ? 0.62 : has(a, 'slow') ? 0.72 : 1, run = state === 'play' && !a.safe && !a.eye, sp = a.dizzyT > 0 ? 0.9 : snow ? (mode === 'tag' ? a.blindT > 0 || phase !== 'fight' && a.team === 1 ? 0 : (a.team === 1 ? TAG.chase : TAG.run) * (a.bot ? a.team === 1 ? 0.95 : 0.86 : 1) : mode === 'snow' ? SNOW.speed * (a.bot ? 0.78 : 1) : phase !== 'fight' ? 0 : LUCK.speed * (a.bot ? 0.78 : 1)) : run ? GAME.speed * slow * (a.bot ? 0.88 : 1) : RULE.speed * slow * (a.bot ? 0.62 : 1);
    a.trying = d > 0 || a.held || bowing(a);                                      // 간식에 맞아 휘청거리는 것도, UFO에 들려 둥둥 뜨는 것도 움직인 것으로 친다. 체리 짝에게 끌려가는 건 아니다
    const grip = snow ? 11 : ghost ? (d ? 4 : 2.6) : d ? 10 : has(a, 'slide') ? 2.2 : has(a, 'slow') ? 30 : 12, k = min(1, dt * grip);
    a.vx += ((d ? ix / d * sp : 0) - a.vx) * k; a.vz += ((d ? iz / d * sp : 0) - a.vz) * k;
    const ox = a.x, oz = a.z; a.x += a.vx * dt; a.z += a.vz * dt;
    if (posed && a.spot) { const s = a.dizzyT > 0 ? 0.16 : 0; a.x = a.spot[0] + cos(a.sway * 2.3) * s; a.z = a.spot[1] + sin(a.sway * 3.1) * s; a.vx = a.vz = 0; } else collide(a);
    if (dt > 0 && a.goal) { a.vx = (a.x - ox) / dt; a.vz = (a.z - oz) / dt; }
    pose(a, dt, d, atan2(ix, iz), ghost);
  }
  // 다른 컴퓨터에서 움직이는 사람: 받은 자리로 부드럽게 따라간다
  function drift(a, dt) {
    if (state === 'photo' || state === 'result') return move(a, dt);
    if (homing()) { a.h = (a.h ?? 0) + ((a.net?.h ?? a.netH ?? 0) - (a.h ?? 0)) * min(1, dt * 12); a.step = a.h; }
    if (a.dizzyT > 0) a.sway += dt;
    const n = a.net, ox = a.x, oz = a.z;
    if (n) {
      // 새 위치가 오면, 다음 위치가 올 때까지 걸리는 시간에 맞춰 같은 빠르기로 간다. 그래야 움찔거리지 않는다
      if (n !== a.seen) { const wait = clock - (a.seenAt ?? clock); a.seen = n; a.seenAt = clock; a.every ??= 0.1; if (wait > 0.02 && wait < 0.7) a.every += (wait - a.every) * 0.25; a.fromX = a.x; a.fromZ = a.z; a.glide = 0; }
      const far = hypot(n.x - a.x, n.z - a.z) > 4; a.glide = far ? 1 : min(1, a.glide + dt / min(0.55, a.every * 1.2 + 0.01)); a.x = a.fromX + (n.x - a.fromX) * a.glide; a.z = a.fromZ + (n.z - a.fromZ) * a.glide;
      if (dt > 0 && !far) { const k = min(1, dt * 14); a.vx += ((a.x - ox) / dt - a.vx) * k; a.vz += ((a.z - oz) / dt - a.vz) * k; } else a.vx = a.vz = 0; a.trying = n.go;
    }
    if (riding() && !a.eye) { if (n && a.dizzyT <= 0) a.aim = (a.aim ?? n.dir) + turnTo(a.aim ?? n.dir, n.dir) * min(1, dt * 12); a.run = hypot(a.vx, a.vz); sitView(a, dt); return; }
    const go = n?.go && a.dizzyT <= 0; if (n && !go && !bowing(a) && a.dizzyT <= 0) a.face = n.dir; pose(a, dt, go ? 1 : 0, n?.dir ?? a.dir, !lucky() && !arena() && has(a, 'float'));
  }
  const babyOf = a => a.items.find(k => k === 'crawl' || k === 'toddle');
  function pose(a, dt, d, way, ghost) {
    const posed = state === 'photo' || state === 'result', v = hypot(a.vx, a.vz);
    if (a.dizzyT > 0) a.face = V.facing + sin(a.sway * 1.7) * 0.7;           // 뱅글뱅글 도는 눈이 보이게
    else if (d) { a.still = 0; a.face = way; if (a === me) moved += dt; } else a.still += dt;                    // 멈추면 마지막으로 보던 방향 그대로 서 있는다
    a.dir += turnTo(a.dir, a.face ?? PI / 4) * min(1, dt * 10);
    tickBow(a, dt); const creep = state === 'play' && mode === 'rose' && !a.safe && !a.eye; a.walk += dt * v * (creep ? 4.4 : 2.6); a.shake = max(0, a.shake - dt);
    const go = ghost ? 0 : min(1, v / (creep ? 1.2 : 3)), waddle = has(a, 'slow') ? 0.17 : creep ? 0.14 : 0.09;        // 무궁화에서는 천천히 걸어서, 걷는 티가 나게 크게 움직인다
    if (!a.held) a.up += ((ghost ? 0.5 + (V.calm.matches ? 0 : sin(clock * 1.9 + a.id) * 0.17) : 0) - a.up) * min(1, dt * 5);
    a.root.position.set(a.x, 0.05 + (a.step || 0) + a.up, a.z); a.root.rotation.y = a.dir;
    a.body.position.y = posed && a.won && a.dizzyT <= 0 ? (V.calm.matches ? 0 : leap(a, clock)) : Math.abs(sin(a.walk)) * 0.3 * go;
    if (a.ice) a.up = 0;
    a.body.rotation.set(0.06 * go - 0.13 * max(0, cos(a.dir - V.facing)) * (1 - go) * (bowing(a) ? 0 : 1), 0, sin(a.walk) * waddle * go + sin(a.shake * 40) * 0.18 * (a.shake > 0 ? 1 : 0));
    const baby = babyOf(a); if (baby) { a.body.position.y = 0; a.body.rotation.z = sin(a.shake * 40) * 0.18 * (a.shake > 0 ? 1 : 0); if (baby === 'crawl') a.body.rotation.x = 0; a.crawl(a.walk, posed ? 0 : go, clock + a.id); }      // 애기는 몸이 아니라 팔다리가 움직인다
    if (a.items.includes('popcorn') && go > 0.25 && !posed && (a.cornT -= dt) < 0) { a.cornT = 0.22 + random() * 0.3; V.crumbs(a.x, 1.35, a.z, 1); }
    if (ghost && !posed) { a.body.rotation.x += min(0.24, v * 0.05); a.body.rotation.z += sin(clock * 1.3 + a.id) * 0.05; }
    if (a.held && !V.calm.matches) { a.body.rotation.z += sin(clock * 9) * 0.2; a.body.rotation.x += sin(clock * 6.3) * 0.13; }      // 버둥버둥
    reel(a, dt); a.grow(dt); if (a.items.includes('skeleton')) shock(a, dt);
  }
  function reel(a, dt) {
    a.cool = max(0, a.cool - dt); a.guardT = max(0, a.guardT - dt);
    if (a.dizzyT <= 0) return;
    a.dizzyT -= dt; const on = a.dizzyT > 0, soft = V.calm.matches ? 0.25 : 1, k = min(1, a.dizzyT * 2) * soft, t = a.sway;
    a.spin(on, dt, a.extra, ['skeleton', 'ghost', 'glasses', 'shades', 'swirl'].some(k => a.items.includes(k)));
    if (on) { a.body.rotation.z += sin(t * 5.2) * 0.3 * k; a.body.rotation.x += cos(t * 3.7) * 0.2 * k; }
    else { a.guardT = riding() ? SLED.guard : snowing() ? SNOW.guard : max(a.guardT, lucky() ? 0 : TOSS.guard); a.tossSafe = clock + TOSS.guard; a.face = a.dir; if (a === me) $('hud').classList.remove('is-dizzy'); }
  }

  /* ---------- 오너먼트 던지기 ---------- */
  const shots = [];
  const canToss = a => !(homing() && (a.fl || a.swim)) && !(a.eye && state === 'play') && !bowing(a) && !a.ice && !((lucky() || arena() || riding() || homing()) && phase !== 'fight') && !((riding() || homing()) && !racer(a)) && a.cool <= 0 && a.dizzyT <= 0 && state !== 'entry' && state !== 'over' && state !== 'result' && !isBusy(a);
  // 내가 던진다. 친구 쪽 화면에서는 방장에게 부탁한다
  function throwAt(to) { if (me.eye && state === 'play') { toast('구경 중에는 던질 수 없어요'); return; } if (me.ice) { me.shake = 0.3; toast('꽁꽁 얼어서 못 던져요. 채팅은 할 수 있어요'); return; } if (!canToss(me)) return; if (host) toss(me, to); else { me.cool = riding() ? SLED.toss : homing() ? HOME.toss : snowing() ? SNOW.cool : TOSS.cool; Net.toHost({ t: 'toss', to: to ? to.id : -1, d: +me.dir.toFixed(2) }); } }
  // 단체사진에서는 모두 카메라를 보고 서니까 바로 옆사람을 노린다. 양옆이 비슷하면 아무나, 이미 어지러운 사람은 나중에
  function beside(a) {
    const far = o => hypot(o.x - a.x, o.z - a.z) + (o.dizzyT > 0 ? 99 : 0), list = actors.filter(o => o !== a && !o.ice && !o.held).sort((p, q) => far(p) - far(q)), near = list.filter(o => far(o) < far(list[0]) + 0.1);
    return near[random() * near.length | 0];
  }
  function toss(a, to) {
    if (!canToss(a)) return;
    // 상대를 정하지 않았으면 바라보는 쪽에서 가장 가까운 사람, 없으면 앞으로 던진다
    const snow = snowing(), RANGE = snow ? SNOW.range : TOSS.range;
    if (homing() && !to) { const b = beastAt(a); if (b) to = { x: b.x, z: b.z, vx: 0, vz: 0, beast: true }; }
    to ||= state === 'photo' ? beside(a) : actors.filter(o => o !== a && !(o.eye && state === 'play') && !o.ice && (!snow || o.team !== a.team) && hypot(o.x - a.x, o.z - a.z) < RANGE && Math.abs(turnTo(a.dir, atan2(o.x - a.x, o.z - a.z))) < 0.9).sort((p, q) => hypot(p.x - a.x, p.z - a.z) - hypot(q.x - a.x, q.z - a.z))[0];
    let dx = to ? to.x + to.vx * 0.3 - a.x : sin(a.dir) * 6, dz = to ? to.z + to.vz * 0.3 - a.z : cos(a.dir) * 6; const d = hypot(dx, dz) || 1, far = snow ? RANGE : min(d, RANGE); dx *= far / d; dz *= far / d;
    if (riding()) { const v = to ?? { x: a.x + sin(a.aim) * 9, z: a.z + cos(a.aim) * 9, vx: a.vx, vz: a.vz }, t = 0.3 + hypot(v.x - a.x, v.z - a.z) / SLED.throwSpeed; dx = max(-30, min(30, v.x + v.vx * t - a.x)); dz = max(-30, min(30, v.z + v.vz * t - a.z)); }      // 달리는 사람의 앞을 겨눈다
    if (snow && a.bot) { const t = (random() - 0.5) * 0.3, c = cos(t), s = sin(t); [dx, dz] = [dx * c - dz * s, dx * s + dz * c]; }      // 봇은 조금씩 빗나간다
    const kind = snow && ++a.shots % SNOW.special ? 5 : [0, 1, 3, 4][random() * 4 | 0]; if (to?.beast) to = undefined; tellAll({ t: 'toss', i: a.id, to: to ? to.id : -1, x: dx, z: dz, k: kind }); fly(a, to, dx, dz, kind);
    if (state === 'play' && mode === 'rose' && phase === 'watch' && phaseT > GAME.mercy + (mine(a) ? 0 : 0.25) && !a.safe && !a.caught) catchOne(a);   // 술래가 볼 때 던지면 걸린다
  }
  function fly(a, to, dx, dz, kind) {
    const g = V.flying.find(g => !g.visible); if (!g) return; const far = hypot(dx, dz);
    const snow = snowing(); a.cool = riding() ? SLED.toss : homing() ? HOME.toss : snow ? SNOW.cool : TOSS.cool; a.face = atan2(dx, dz); if (state === 'photo') a.face = PHOTO.angle + max(-0.7, min(0.7, turnTo(PHOTO.angle, a.face))); a.dir = a.face; a.still = 0;      // 사진에서는 얼굴이 보이게 살짝만 돈다
    a.shake = 0.15;
    g.children.forEach((c, i) => c.visible = i === kind); g.visible = true;
    shots.push(snow ? { g, a, to, kind, x: a.x, z: a.z, dx, dz, t: 0, len: far / SNOW.fly, high: 0.35, snow } : { g, a, to, x: a.x, z: a.z, dx, dz, t: 0, len: riding() ? 0.3 + far / (SLED.throwSpeed * 1.6) : 0.28 + far / TOSS.speed, high: 1.3 + far * 0.2 });
    beep(340, 0.08); beep(520, 0.08, 0.05);
  }
  function moveShots(dt) {
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i]; s.t = min(1, s.t + dt / s.len); const x = s.x + s.dx * s.t, z = s.z + s.dz * s.t, y = 1.5 + (s.a.step || 0) * (1 - s.t) + (s.to?.step || 0) * s.t - s.t * 0.7 + sin(s.t * PI) * s.high;
      s.g.position.set(x, y, z); s.g.rotation.set(s.t * 9, s.t * 5, s.t * 7);
      if (s.snow) {                                          // 눈싸움: 우리 팀은 통과하고, 상대 팀의 얼음과 집, 트리에는 막힌다
        const foe = actors.find(o => o !== s.a && !o.eye && o.team !== s.a.team && hypot(o.x - x, o.z - z) < (o.ice ? SNOW.ice : TOSS.hit - 0.15)), wall = V.blocks.some(([bx, bz, r]) => r >= 1 && hypot(bx - x, bz - z) < r * 0.8);
        if (foe || wall || s.t >= 1) { shots.splice(i, 1); s.g.visible = false; V.puff(x, max(0.4, y), z, s.kind !== 5); beep(520, 0.05); beep(300, 0.08, 0.03); if (foe && host) snowHit(foe, s); }
        continue;
      }
      if (homing() && y < 3 && s.t > 0.25 && pelt(x, z, s.a)) { shots.splice(i, 1); s.g.visible = false; V.pop(x, max(0.6, y), z); beep(1400, 0.07); beep(500, 0.12, 0.05); continue; }
      const who = (s.to?.step ? s.t > 0.85 : y < 2.5) && actors.find(o => o !== s.a && !o.held && !(o.eye && state === 'play') && hypot(o.x - x, o.z - z) < TOSS.hit);
      if (who || s.t >= 1) { shots.splice(i, 1); s.g.visible = false; V.pop(x, max(0.5, y), z); beep(1400, 0.07); beep(1900, 0.12, 0.05); beep(2500, 0.22, 0.1); if (who && host) hit(who, s.a); }
    }
  }
  function hit(a, by = null) {
    if (snowing() || a.ice || a.held || a.eye && state === 'play' || a.dizzyT > 0 || clock < (a.tossSafe || 0) || state === 'over' || state === 'result' || isBusy(a)) return;
    if (homing()) { if (a.fl || a.swim || a.guardT > 0 || a.team !== 1) return; homeHit(a); return; }
    a.by = by; stagger(a); tellAll({ t: 'hit', i: a.id }); if (a.bot && random() < 0.7) speak(a, OUCH[random() * OUCH.length | 0]);
  }
  function stagger(a) {
    if (riding()) { a.vx *= 0.3; a.vz *= 0.3; a.combo = 0; }
    endBow(a); a.dizzyT = riding() ? SLED.dizzy : homing() ? HOME.dizzy : lucky() ? LUCK.dizzy : tagging() ? TAG.dizzy : TOSS.dizzy; a.sway = random() * 6; a.goal = null; if (a.items.includes('popcorn')) V.crumbs(a.x, 1.5, a.z, 16, 1.7);
    if (a === me) { $('hud').classList.add('is-dizzy'); }
  }
  /* 눈싸움: 맞기와 얼기. 방장이 정하고 모두에게 알린다 */
  function snowHit(a, s) {
    if (state !== 'play' || !a.team || a.ice || a.guardT > 0) return;
    a.hp = max(0, a.hp - 1); const d = hypot(s.dx, s.dz) || 1, m = { t: 'snow', i: a.id, h: a.hp, x: r2(s.dx / d), z: r2(s.dz / d), b: s.a.id, o: s.kind !== 5 ? 1 : 0 };
    tellAll(m); viewSnow(a, m); if (a.bot && a.hp && random() < 0.12) speak(a, ['앗 차거!', '두고 보자', '으악', '너무해!'][random() * 4 | 0]);
    if (!a.hp) { tell(a, `${s.a.name}에게 맞아 꽁꽁 얼었어요`); if (s.a !== a) tell(s.a, `명중! ${a.name}, 꽁꽁`); if (a.bot) speak(a, '꽁꽁…'); }
  }
  function viewSnow(a, m) {
    a.hp = m.h; a.shake = 0.35; a.guardT = SNOW.guard; beep(180, 0.1);
    if (mine(a)) { a.vx += m.x * SNOW.push; a.vz += m.z * SNOW.push; }
    if (a.items.includes('popcorn')) V.crumbs(a.x, 1.5, a.z, 8, 1.4);
    if (!a.hp) setIce(a, true); else if (m.o) { a.dizzyT = SNOW.dizzy; a.sway = random() * 6; a.goal = null; if (a === me) $('hud').classList.add('is-dizzy'); }
    showBoard(); if (a === me) { $('hearts').classList.remove('is-hit'); void $('hearts').offsetWidth; $('hearts').classList.add('is-hit'); }
  }
  function setIce(a, on) {
    if (a.ice === on) return; a.ice = on; if (on) endBow(a); a.freeze(on, a.extra, !['skeleton', 'ghost', 'glasses', 'shades', 'swirl'].some(k => a.items.includes(k)));
    if (state === 'play' && mode === 'tag') { a.bubble.textContent = on ? '얼음!' : '땡!'; a.bubbleT = 1.5; }
    if (!on) { if (state === 'play') { V.puff(a.x, 1.2, a.z); beep(900, 0.08); beep(1350, 0.16, 0.07); if (a === me) { idle = 0; guide(''); } } return; }
    a.goal = null; a.vx = a.vz = 0; a.trying = false; if (a.dizzyT > 0) { a.dizzyT = 0; a.spin(false); }
    V.puff(a.x, 1.5, a.z); [1500, 1900, 2400].forEach((hz, i) => beep(hz, 0.12, i * 0.05));
    if (a === me) { keys.clear(); $('hud').classList.remove('is-dizzy'); $('sit').close(); guide(mode === 'tag' ? '얼음! 친구가 닿으면 땡 하고 풀려요' : '꽁꽁 얼었어요. 우리 팀의 방패가 되어주세요! 채팅은 할 수 있어요'); }
  }
  const alive = t => actors.filter(a => a.team === t && !a.ice), heartsOf = t => alive(t).reduce((n, a) => n + a.hp, 0);
  // 점수판, 내 하트, 머리 위 표시
  const hearts = Array.from({ length: SNOW.hearts }, () => { const s = $('heart').content.firstElementChild.cloneNode(true); $('hearts').append(s); return s; });
  function showSnow() {
    if (mode === 'tag') return showTag(); $('role').hidden = $('ice').hidden = true;
    const on = mode === 'snow' && state === 'play'; $('score').hidden = !on; $('hearts').hidden = !on || !me?.team || me.ice;
    for (const a of actors) {
      const t = snowing() ? a.team : 0; a.mark(t); a.hpEl.hidden = !(on && t); if (a.hpEl.hidden) continue;
      const text = a.ice ? '꽁꽁' : `♥ ${a.hp}`; if (a.hpEl.textContent !== text) a.hpEl.textContent = text; a.hpEl.dataset.team = t;
    }
    if (!on) return;
    for (const t of [1, 2]) $('team' + t).textContent = alive(t).length;
    $('hearts').dataset.team = me.team; $('hearts').setAttribute('aria-label', `내 하트 ${me.hp}개`); hearts.forEach((h, i) => h.classList.toggle('is-off', i >= me.hp)); showCount();
  }

  /* ---------- 큰절 ----------
     bowT는 절을 시작하고 지난 시간. 머리가 땅에 닿는 순간(touch)에 방장이 돈을 옮긴다 */
  const bowing = a => a.bowT > 0, gap = (a, b) => hypot(a.x - b.x, a.z - b.z), inFront = (a, b, cone = LUCK.cone) => Math.abs(turnTo(a.dir, atan2(b.x - a.x, b.z - a.z))) < cone;
  const rich = () => actors.filter(a => a.team === 1 && !a.eye);                                     // 아직 돈이 남은 사람
  const canBow = a => !bowing(a) && !a.ice && !arena() && !riding() && !homing() && a.bowCool <= 0 && a.dizzyT <= 0 && !a.held && !(a.eye && state === 'play') && state !== 'entry' && state !== 'over' && state !== 'result' && !(lucky() && phase !== 'fight') && !isBusy(a);
  function askBow() {
    if (!me) return; if (me.eye && state === 'play') { toast('구경 중에는 절할 수 없어요'); return; } if (!canBow(me)) return;
    if (host) bow(me); else { startBow(me); Net.toHost({ t: 'bow', d: r2(me.dir % (PI * 2)) }); }
  }
  function bow(a) { if (!canBow(a)) return; startBow(a); tellAll({ t: 'bow', i: a.id, d: r2(a.dir % (PI * 2)) }); }
  function startBow(a) {
    // 앞에 있는 가장 가까운 사람 쪽으로 돌아서 절한다
    const to = actors.filter(o => o !== a && !(o.eye && state === 'play') && (!lucky() || o.team === 1) && gap(a, o) < LUCK.range && inFront(a, o, 1.7)).sort((p, q) => gap(p, a) - gap(q, a))[0];
    a.bowT = 0.001; a.bowAt = clock; a.bowed = false; a.goal = null; a.still = 0; if (to && state !== 'photo') a.dir = a.face = atan2(to.x - a.x, to.z - a.z);
    const broke = lucky() && a.team === 2; if (!lucky() || !a.bot || broke) { a.bubble.textContent = broke ? '한 푼만 줍쇼…' : '새해 복 많이 받으세요!'; a.bubbleT = 1.6; }        // 놀이 중에는 봇의 말풍선을 줄인다
    beep(420, 0.08); beep(330, 0.1, 0.1);
  }
  function endBow(a) { if (!a.bowT) return; a.bowT = 0; a.bend(0, 0); a.body.position.z = 0; }
  function tickBow(a, dt) {
    a.bowCool = max(0, a.bowCool - dt); if (!bowing(a)) return;
    if (a.dizzyT > 0) { endBow(a); return; }
    const B = LUCK.bow, was = a.bowT, t = a.bowT += dt, ease = v => { v = min(1, max(0, v)); return v * v * (3 - 2 * v); }, down = B.kneel + B.down, up = down + B.hold;
    if (t >= up + B.up) { endBow(a); a.bowCool = LUCK.cool; return; }
    const kneel = t < down ? ease(t / B.kneel) : 1 - ease((t - up - B.up * 0.5) / (B.up * 0.5)), head = t < down ? ease((t - B.kneel) / B.down) : 1 - ease((t - up) / (B.up * 0.6));
    a.bend(kneel * (1 - head), head); a.body.position.z = -1.1 * head;
    if (was < down && t >= down) { a.shake = 0; beep(120, 0.12); if (host && !a.bowed) { a.bowed = true; if (lucky() && state === 'play' && phase === 'fight') grab(a); } }
  }
  /* 세복많게임: 절을 받은 사람은 세뱃돈을 꼭 줘야 한다 */
  function grab(a) {
    if (a.team !== 1) return;
    const near = rich().filter(o => o !== a && gap(a, o) < LUCK.range && inFront(a, o)).sort((p, q) => gap(p, a) - gap(q, a)), v = near.find(o => o.guardT <= 0);
    if (!v) { if (near[0]) tell(a, `${near[0].name}, 방금 줘서 잠깐 쉬는 중이에요`); return; }
    if (bowing(v) && !v.bowed && Math.abs(v.bowAt - a.bowAt) < LUCK.tie && inFront(v, a)) { v.bowed = true; for (const [p, q] of [[a, v], [v, a]]) tell(p, `${q.name} 님과 맞절! 이번엔 무효`); tellAll({ t: 'tie', i: a.id, b: v.id }); viewTie(a, v); return; }
    pay(v, a);
  }
  function pay(v, a) {
    v.hp--; if (a) a.hp++; else leaked++;
    const m = { t: 'cash', i: v.id, b: a ? a.id : -1, h: v.hp, p: a ? a.hp : 0 }; tellAll(m); viewCash(v, a, m);
    if (a) { tell(a, `${v.name}에게 세뱃돈 1장 받았어요`); if (v.hp) tell(v, `${a.name}에게 1장 뜯겼어요`); }
    if (!v.hp) goBroke(v, a); else if (v.bot && a && random() < 0.25) speak(v, ['아이고 내 돈!', '또 와?', '절이 너무 빨라', '세뱃돈 거덜 나겠네'][random() * 4 | 0]);
  }
  function viewCash(v, a, m) {
    v.hp = m.h; if (a) a.hp = m.p; v.guardT = gameLeft > LUCK.late ? LUCK.guard : LUCK.guardLate; v.shake = 0.35; V.cash(v, a, a ? 3 : 1); beep(980, 0.07); beep(1320, 0.1, 0.06);
    if (v === me) { $('role').classList.remove('is-hit'); void $('role').offsetWidth; $('role').classList.add('is-hit'); } showBoard();
  }
  function viewTie(a, v) { V.pop((a.x + v.x) / 2, 1, (a.z + v.z) / 2); beep(700, 0.08); beep(700, 0.1, 0.12); }
  // 파산: 입던 옷은 그대로 두고 압류 딱지를 붙인다. 제일 먼저 파산한 한 명만 거지 옷으로 갈아입는다
  function goBroke(a, by) {
    const first = !actors.some(o => o.team === 2); a.team = 2; a.hp = 0; a.goal = null; if (first) { strip(a); give(a, 'beggar'); } else V.burst(a.x, 1.6, a.z); showBoard();
    tell(a, first ? '첫 번째로 파산! 거지 옷을 입었어요' : '파산! 압류 딱지가 붙었어요. 돌아다니며 구경해요'); const li = first ? `${a.name} 님이 제일 먼저 파산했어요` : `${a.name} 님이 파산했어요`; notice(li); tellAll({ t: 'note', s: li });
    if (a.bot) speak(a, ['한 푼만 줍쇼…', '떡국이라도 한 그릇…', '내 세뱃돈…'][random() * 3 | 0]); if (by?.bot && random() < 0.5) speak(by, '새해 복 많이 받으세요~');
  }
  function joinLuck(a) {
    Object.assign(a, { placed: false, team: 1, hp: LUCK.money, safe: false, wait: random(), bowWait: 0.6 + random() * 1.6, toss: 4 + random() * 6, vx: 0, vz: 0, goal: null, still: 0, net: null }); endBow(a); a.bowCool = a.guardT = 0;
    // 공터에 동그랗게 둘러선다
    const used = actors.filter(o => o !== a && o.placed); [a.x, a.z] = CIRCLE.find(([x, z]) => used.every(o => hypot(o.x - x, o.z - z) > 1.2)) ?? CIRCLE[a.id]; a.placed = true; a.dir = a.face = atan2(-a.x, -a.z); a.warp++;
  }
  const CIRCLE = [...Array(8)].map((_, i) => [sin(i * PI / 4 + 0.4) * 4, cos(i * PI / 4 + 0.4) * 4]).concat([...Array(12)].map((_, i) => [sin(i * PI / 6) * 6.6, cos(i * PI / 6) * 6.6]));
  let pot = 0, leaked = 0, leakT = 0, rushT = 0;
  function startLuck() {
    unpair(1e4); endUfo(); actors.forEach(a => { a.team = 0; a.placed = false; }); actors.forEach(a => { if (a.items.includes('beggar')) { strip(a); give(a, random() < 0.5 ? 'hanbokM' : 'hanbokF'); } joinLuck(a); });
    pot = actors.length * LUCK.money; leaked = 0; leakT = 0; rushT = 0; gameLeft = LUCK.time; winner = 0; viewPlay(); setPhase('intro', 3.2);
  }
  function viewLuckPlay() {
    V.ring.visible = V.tagger.visible = V.angry.visible = false; $('banner').hidden = $('timer-item').hidden = true;
    V.faceTo(atan2(me.x, me.z), 0.92); guide(me.eye ? EYE_GUIDE : GAMES.luck.rule); showBoard();
  }
  // 지금 놀이에 맞는 점수판과 버튼. 눈싸움과 얼음땡은 크리스마스 마을과 같은 키라 큰절 버튼을 감춘다
  function showBoard() {
    $('jump').hidden = true; showLuck(); const cold = arena(); $('bow').hidden = cold; $('toss').classList.toggle('toss--up', !cold); $('toss-key').textContent = cold ? 'Space' : 'F'; $('toss').setAttribute('aria-label', cold ? '던지기 (Space)' : '간식 던지기 (F)'); $('toss-icon').textContent = snowing() ? '☃️' : '🍪';
    if (mode === 'snow' || mode === 'tag') showSnow(); else $('score').hidden = $('hearts').hidden = $('ice').hidden = true;
    showSled();
  }
  function showLuck() {
    const on = mode === 'luck' && state === 'play'; $('role').hidden = !on;
    for (const a of actors) {
      a.rich(mode === 'luck' && a.id + 1 === winner && ['over', 'photo', 'result'].includes(state), min(1.25, 0.85 + pot * 0.007));
      a.seize(mode === 'luck' && a.team === 2 && !a.items.includes('beggar') && ['play', 'over', 'photo', 'result'].includes(state));
      const t = lucky() ? a.team : 0; a.mark(t === 1 && a === me ? 3 : 0); a.hpEl.hidden = !(on && t); if (a.hpEl.hidden) continue;
      const text = t === 2 ? '파산' : `💵 ${a.hp}`; if (a.hpEl.textContent !== text) a.hpEl.textContent = text; a.hpEl.dataset.team = t === 2 ? 'broke' : 'cash'; 
    }
    if (!on) return;
    $('role').dataset.role = me.team === 2 ? 'broke' : 'cash'; $('role-text').textContent = me.eye ? '구경 중' : me.team === 2 ? '파산했어요' : `💵 ${me.hp}장`; showCount();
  }
  // 봇: 돈이 있는 가까운 사람에게 다가가 절한다. 상대가 먼저 엎드리면 가끔 맞절한다
  function thinkLuck(a, dt) {
    if (a.eye || phase !== 'fight') { a.goal = null; return; }
    if (a.dizzyT > 0 || bowing(a)) return;
    if (a.team === 2) { if (!a.goal && (a.wait -= dt) < 0) { a.wait = 1.5 + random() * 3; a.goal = [-8 + random() * 16, -8 + random() * 16]; if (random() < 0.3) bow(a); } return; }
    a.bowWait -= dt; const list = rich().filter(o => o !== a && o.guardT <= 0.4).sort((p, q) => gap(p, a) - gap(q, a)), v = list[0];
    const foe = rich().find(o => o !== a && bowing(o) && !o.bowed && o.bowT < 0.3 && gap(a, o) < LUCK.range && inFront(o, a)); if (foe && foe !== a.seen) { a.seen = foe; if (a.guardT <= 0 && random() < 0.35) { a.dir = a.face = atan2(foe.x - a.x, foe.z - a.z); bow(a); return; } } else if (!foe) a.seen = null;
    if ((a.toss -= dt) < 0) { a.toss = 5 + random() * 8; const t = list[random() * min(3, list.length) | 0]; if (t && gap(t, a) > 3 && gap(t, a) < TOSS.range - 1) toss(a, t); }
    if (!v) { if (!a.goal) a.goal = [-4 + random() * 8, -4 + random() * 8]; return; }
    const d = gap(v, a); if (d < LUCK.range - 0.6 && a.bowWait <= 0) { a.bowWait = 0.7 + random() * 1.5; a.dir = a.face = atan2(v.x - a.x, v.z - a.z); bow(a); return; }
    if ((a.wait -= dt) < 0) { a.wait = 0.3 + random() * 0.4; const side = random() - 0.5; a.goal = a.bowWait > 0.5 && d < 4 ? [a.x - (v.x - a.x) / d * 2 + side * 3, a.z - (v.z - a.z) / d * 2 + side * 3] : [v.x + side, v.z - side]; }
  }
  function tickLuck(dt) {
    phaseT += dt; if (phase === 'fight') gameLeft = max(0, gameLeft - dt);
    const s = Math.ceil(gameLeft), late = phase === 'fight' && gameLeft <= LUCK.late, t = phase === 'intro' ? `${max(1, Math.ceil(phaseLen - phaseT))}` : `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; if ($('role-time').textContent !== t) $('role-time').textContent = t;
    if (late && !V.ring.visible) { V.ring.visible = true; guide(me.team === 1 && !me.eye ? '전구 원이 좁아져요! 시간이 끝나면 제일 부자가 이겨요' : guideText); }
    if (!host) return;
    if (phase === 'intro') { if (phaseT >= phaseLen) setPhase('fight', LUCK.time); return; }
    if (late) {
      const R = max(LUCK.ringTo, V.RING - dt * (LUCK.ringFrom - LUCK.ringTo) / LUCK.shrink); if (R !== V.RING) V.setRing(R);
      // 원이 다 좁아진 뒤에도 안 끝나면 모두의 돈이 1장씩 저절로 샌다
      else if ((leakT += dt) > LUCK.leak) { leakT = 0; for (const p of rich().sort(() => random() - 0.5)) if (rich().length > 1) { tell(p, '세뱃돈이 새고 있어요! 얼른 절하세요'); pay(p, null); } }
    } else if (V.RING !== LUCK.ringFrom) V.setRing(LUCK.ringFrom);
    if (!rich().some(a => !a.bot)) rushT += dt;                                                      // 봇만 남으면 조금만 더 보고 끝낸다
    if (rich().length <= 1 || rushT > LUCK.rush || gameLeft === 0) {          // 1분이 끝나면 돈이 제일 많은 사람이 전부 가진다
      const best = rich().sort((a, b) => b.hp - a.hp || random() - 0.5)[0]; winner = best ? best.id + 1 : 0; if (best) best.hp = pot;
      startIn = 4.5; viewLuckOver(); actors.forEach(a => { a.goal = null; if (a.bot) a.wait = 1; });
    }
  }
  function viewLuckOver() {
    const best = byId(winner - 1); state = 'over'; keys.clear(); $('bench').hidden = true; $('sit').close(); clearShots(); actors.forEach(endBow); showBoard(); V.ring.visible = false; V.setHour(2); document.body.dataset.hour = 2; $('timer-item').hidden = true;
    $('banner').hidden = false; $('banner').classList.remove('is-stop'); $('chip').hidden = $('chant').hidden = true; $('order-icon').toggleAttribute('hidden', true);
    $('order').textContent = best ? `${best.name}, ${pot}만 원 독식!` : '아무도 안 남았어요!'; guide(best === me ? '세뱃돈을 전부 쓸어 담았어요! 단체사진을 찍어요' : '다들 새해 복 많이 받으세요! 단체사진을 찍어요');
    if (best) { best.face = best.dir = V.facing; V.burst(best.x, 2.2, best.z); V.cash(best, null, 60); for (const a of actors) if (a !== best) V.cash(a, best, 4); } [523, 659, 784, 1047].forEach((hz, i) => beep(hz, 0.25, i * 0.13));
  }
  function clearShots() { shots.forEach(s => s.g.visible = false); shots.length = 0; actors.forEach(a => { a.dizzyT = a.guardT = a.cool = a.tossSafe = 0; if (a.bend) endBow(a); a.spin?.(false); }); $('hud').classList.remove('is-dizzy'); }
  $('toss').addEventListener('click', () => { throwAt(); $('toss').blur(); });
  $('bow').addEventListener('click', () => { askBow(); $('bow').blur(); });

  /* 외계인: UFO가 날아와 빛으로 들어 올렸다가 내려놓는다. 한 번에 한 명 */
  const UFO = { come: 1.2, lift: 0.8, hold: 2.2, drop: 0.55, leave: 1.1, high: 2.6, fly: 7.2, rest: [10, 22] };
  let job = null;
  function endUfo() { if (job) { job.a.held = false; job.a.ufoT = pick(UFO.rest); } job = null; V?.hideUfo(); }
  function callUfo(a) { job = { a, t: 0, x: a.x, z: a.z }; if (a === me) toast('어? 하늘에서 뭔가 와요'); [880, 740, 880, 740].forEach((hz, i) => beep(hz, 0.12, i * 0.13)); }
  function tickUfo(dt) {
    const open = state === 'free' || state === 'ready' || state === 'play' && mode === 'rose';
    if (!job && host) for (const a of actors) if (open && a.items.includes('alien') && !job && (a.ufoT -= dt) < 0 && a.dizzyT <= 0 && !isBusy(a)) { callUfo(a); tellAll({ t: 'ufo', i: a.id }); }
    if (!job) return;
    const { a } = job, t = job.t += dt, up = UFO.come + UFO.lift, down = up + UFO.hold, land = down + UFO.drop;
    if (t < land && (!open || !a.items.includes('alien'))) { a.held = false; job.t = land; }            // 옷이 바뀌었거나 놀이가 끝나면 그냥 간다
    if (t < UFO.come && a.dizzyT > 0) job.t -= dt;                                                // 어지러운 사람은 깰 때까지 기다린다
    const come = min(1, job.t / UFO.come), ease = 1 - (1 - come) ** 3, gone = max(0, (job.t - land) / UFO.leave); let power = 0;
    if (gone === 0) { job.x = a.x; job.z = a.z; }
    if (come === 1 && gone === 0) {
      if (!a.held) { a.held = true; a.goal = null; if (a === me) toast('으악, 끌려간다~'); else if (a.bot) speak(a, '살려줘!'); [500, 620, 760, 920].forEach((hz, i) => beep(hz, 0.14, i * 0.1)); }
      const k = min(1, (job.t - UFO.come) / UFO.lift), f = max(0, (job.t - down) / UFO.drop); a.up = UFO.high * (k * k * (3 - 2 * k)) * (1 - f * f) + (V.calm.matches ? 0 : sin(clock * 3) * 0.12 * k * (1 - f)); power = min(1, k * 3) * (1 - f);
    } else if (gone > 0 && a.held) { a.held = false; a.up = 0; a.shake = 0.35; V.pop(a.x, 0.5, a.z); beep(180, 0.14); }
    V.flyUfo(job.x + (1 - ease) * 16 - gone * gone * 18, UFO.fly + (1 - ease) * 5 + gone * gone * 7 + sin(clock * 2.4) * 0.15, job.z - (1 - ease) * 12, clock * 1.6, power);
    if (gone >= 1) endUfo();
  }

  // 해골 옷: 4~9초마다 0.9초 동안 감전된 시늉. 눈이 부시지 않게 두 번만 천천히 번쩍인다
  function shock(a, dt) {
    if (a.zapOn > 0) {
      a.zapOn -= dt; const t = 0.9 - a.zapOn, on = a.zapOn > 0 && (t < 0.32 || t > 0.5 && t < 0.82);
      if (on !== a.zapLit) { a.zapLit = on; a.zap(on); if (on && a === me) beep(95, 0.25); }
      if (a.zapOn > 0 && !V.calm.matches) { a.body.position.x = sin(t * 95) * 0.09; a.body.position.y += Math.abs(sin(t * 60)) * 0.12; a.body.rotation.z += sin(t * 80) * 0.1; } else a.body.position.x = 0;
    } else if ((a.zapT -= dt) < 0) { a.zapT = 4 + random() * 5; a.zapOn = 0.9; a.zapLit = false; }
  }
  function think(a, dt) {
    if (state === 'photo' || state === 'result' || state === 'over') return;
    if (a.wantPair > 0 && state === 'free' && (a.wantPair -= dt) <= 0) { if (actors.filter(o => o.items.includes('cherry')).length === 1 && !a.items.includes('cherry')) { callBox(a); a.wantGift = 0; } }
    if (state === 'free' && a.items.includes('cherry') && !pair && !a.loose) { const o = actors.find(o => o !== a && o.items.includes('cherry')); if (o) { a.goal = [o.x, o.z]; return; } }
    if (state === 'free' && mateOf(a) && !mateOf(a).bot) { a.goal = null; if ((a.talk -= dt) < 0) { a.talk = 14 + random() * 12; speak(a, ['같이 가!', '천천히 좀 가', '저쪽 가보자', '우리 언제 떨어져?'][random() * 4 | 0]); } return; }
    if (!(state === 'play' && mode !== 'rose') && (a.toss -= dt) < 0) {                              // 봇도 가끔 던진다. 놀이 중에는 드물게
      a.toss = (10 + random() * 18) * CROWD; const near = actors.filter(o => o !== a && !o.eye && o.guardT <= 0 && o.dizzyT <= 0 && hypot(o.x - a.x, o.z - a.z) < TOSS.range);
      if (near.length && (state !== 'play' || phase === 'chant' && random() < 0.35)) toss(a, near[random() * near.length | 0]);
    }
    if (state === 'play') return mode === 'home' ? thinkHome(a, dt) : mode === 'goal' ? thinkGoal(a, dt) : mode === 'sled' ? thinkSled(a, dt) : mode === 'luck' ? thinkLuck(a, dt) : mode === 'snow' ? thinkSnow(a, dt) : mode === 'tag' ? thinkTag(a, dt) : thinkPlay(a, dt);
    if ((a.bowWait -= dt) < 0) { a.bowWait = (9 + random() * 16) * CROWD; if (actors.some(o => o !== a && gap(a, o) < 4)) bow(a); }        // 마을에서도 가끔 세배한다
    if ((a.talk -= dt) < 0) { a.talk = (30 + random() * 35) * CROWD; speak(a, BOT_TALK[random() * BOT_TALK.length | 0]); }
    if ((a.box || state === 'free') && (a.wantGift -= dt) < 0) {
      if (!a.box) { callBox(a); a.wantGift = a.box ? 1 : 5; return; }                        // 봇도 가끔 새로 뽑는다
      const p = gifts().filter(p => canOpen(a, p)).sort((p, q) => hypot(p.userData.x - a.x, p.userData.z - a.z) - hypot(q.userData.x - a.x, q.userData.z - a.z))[0];
      if (p) a.goal = [p.userData.x, p.userData.z]; else a.wantGift = 5;
    } else if (!a.goal && (a.wait -= dt) < 0) { a.wait = 2 + random() * 4; a.goal = [-12 + random() * 24, -12 + random() * 24]; }
  }

  /* ---------- S03: 선물은 무조건 입는다 ---------- */
  // 무엇이 나올지는 집는 순간 정해진다. 온몸 옷이거나, 옷 하나 + 머리 하나까지만 입는다
  const PART = { set: 'all', head: 'head', face: 'head', ring: 'head', mask: 'head', body: 'body', hand: 'hold', foot: 'body', back: 'body', eye: 'eyes' }, BLIND = ['skeleton', 'ghost', 'vest', 'crawl', 'toddle'], partOf = k => PART[GIFTS[k].slot];
  // set은 머리까지 한 덩어리인 옷만. 왕관, 귀도리처럼 뗄 수 있는 장식이 달린 옷은 body로 두고 장면 쪽(topPart)에서 숨긴다
  // 손에 드는 것은 옷, 머리, 안경과 같이 쓴다. 손이 안 나오는 옷(NOHAND)과, 두 손으로 앞에 드는 것(spot F)은 배가 나온 옷(BULKY)과 같이 안 나온다
  const NOHAND = ['duvet', 'jar', 'magpie', 'crawl', 'toddle'], BULKY = ['rabbit', 'snowman', 'yakgwa', 'popcorn'], clash = (h, o) => partOf(h) === 'hold' && (NOHAND.includes(o) || GIFTS[h].spot === 'F' && BULKY.includes(o));
  const full = a => { const p = a.items.map(partOf); return p.includes('all') || p.includes('body') && p.includes('head'); };
  // 둘을 같이 입을 수 없으면 true: 부위가 겹치거나, 온몸 옷과 옷·머리, 서로 안 맞는 소품
  function bumps(k, o) {
    const p = partOf(k), q = partOf(o), wide = [p, q].includes('all') && [p, q].some(v => v === 'body' || v === 'head');
    return p === q || wide || clash(k, o) || clash(o, k) || p === 'eyes' && BLIND.includes(o) || q === 'eyes' && BLIND.includes(k);
  }
  // swap: 뽑기. 겹치는 부위는 바꿔 입을 거라 무엇이든 나온다. 다만 손 소품과 안경 때문에 옷이 벗겨지면 안 되니, 입은 옷과 안 맞는 것은 뺀다
  function draw(a, skip = [], only = null, swap = false) {
    const worn = a.items.map(partOf), blind = a.items.some(k => BLIND.includes(k));
    const fits = k => { const p = partOf(k); if (swap) return !GIFTS[k].off && !skip.includes(k) && !((p === 'hold' || p === 'eyes') && a.items.some(o => partOf(o) !== p && bumps(k, o))); return !GIFTS[k].off && !skip.includes(k) && !worn.includes(p) && (!only || p === only) && !a.items.some(o => clash(k, o) || clash(o, k)) && (p === 'eyes' ? !blind : p === 'hold' ? true : p === 'all' ? !worn.includes('body') && !worn.includes('head') : !worn.includes('all')) && !(BLIND.includes(k) && worn.includes('eyes')); };
    const cherries = actors.filter(o => o.items.includes('cherry'));
    if (cherries.length === 1 && cherries[0] !== a && !a.solo && fits('cherry')) return 'cherry';      // 체리는 꼭 둘이 된다
    const can = Object.keys(GIFTS).filter(k => fits(k) && !(k === 'cherry' && cherries.length));
    const taken = new Set(actors.flatMap(o => o.items)), fresh = can.filter(k => !taken.has(k)), list = fresh.length ? fresh : can, kinds = [...new Set(list.map(k => GIFTS[k].of ?? k))], one = kinds[random() * kinds.length | 0], same = list.filter(k => (GIFTS[k].of ?? k) === one);       // 색만 다른 것(of)은 한 종류로 쳐서 너무 자주 안 나오게 한다
    return same[random() * same.length | 0];
  }
  // 벌칙: 빈 데가 있으면 채우고, 다 입었으면 통째로 갈아입힌다 (온몸 옷 ↔ 옷 + 머리)
  // 무엇을 입었는지는 눈에 보이니 글로 알리지 않는다
  function punish(a) {
    const old = [...a.items];
    if (!full(a)) { give(a, draw(a)); return; }
    { const small = random() < 0.35 && draw(a, [], random() < 0.6 ? 'hold' : 'eyes'); if (small) { give(a, small); return; } }                 // 가끔은 안경만 얹어준다
    if (mateOf(a)) { old.filter(k => k !== 'cherry').forEach(a.takeOff); a.items = ['cherry']; give(a, draw(a, old, 'body')); return; }     // 이어진 체리는 벗기지 않는다
    strip(a);
    if (!old.some(k => partOf(k) === 'all')) give(a, draw(a, old, 'all')); else { give(a, draw(a, old, 'body')); give(a, draw(a, old, 'head')); }
  }
  function strip(a) { a.undress(); a.items = []; a.gift = null; a.extra = 0; a.zapOn = 0; if (a === me) $('vignette').classList.remove('is-on'); }
  /* 뽑기
     a.box  'any' 아직 한 번도 안 뽑음(마당의 아무 상자나) · 상자 = 내가 부른 상자 · null 이미 뽑음(버튼을 눌러야 새로 나온다) */
  const canOpen = (a, p) => p.visible && (a.box === p || a.box === 'any' && p.userData.owner === null);
  function callBox(a) {
    const say = t => tell(a, t);
    if (state !== 'free' && state !== 'ready' || a.dizzyT > 0) return;
    const m = mateOf(a); if (m) { unpair(); a.solo = m.solo = true; tell(m, '짝꿍이 선물을 뽑아서 체리가 떨어졌어요'); if (m.bot) m.wantGift = 3 + random() * 3; }          // 체리도 뽑기로 벗을 수 있다. 다음 뽑기에서 또 체리가 되지 않게 solo로 적어둔다
    if (a.box) return say(a.box === 'any' ? '마당의 복주머니부터 열어보세요' : '아까 나온 선물부터 열어보세요');
    const p = gifts().find(p => !p.visible); if (!p) return;
    // 보고 있는 쪽부터 빙 둘러 빈자리를 찾는다
    let x = a.x, z = a.z;
    for (let i = 0; i < 48; i++) { const t = a.dir + (i % 2 ? 1 : -1) * Math.ceil(i % 16 / 2) * PI / 8, r = 2.6 + (i / 16 | 0) * 0.7, nx = a.x + sin(t) * r, nz = a.z + cos(t) * r; if (roomy(nx, nz) && gifts().every(q => !q.visible || hypot(q.userData.x - nx, q.userData.z - nz) > 1.5)) { x = nx; z = nz; break; } }
    Object.assign(p, { visible: true, userData: { x, z, owner: a.id, t: 0, drop: V.calm.matches ? 0 : 1 } }); a.box = p;
    say('선물이 나왔어요! 다가가면 열려요'); if (a === me) { beep(1100, 0.08); beep(830, 0.1, 0.1); beep(620, 0.14, 0.22); }
  }
  // 상자를 열면 하나가 나온다. 입고 있던 것 중 같이 입을 수 없는 것만 벗고, 나머지는 그대로 둔다 (배추 탈 + 파자마 + 베개처럼 모아 입을 수 있다)
  function openBox(a, p) {
    p.visible = false; a.box = null; a.wantGift = (30 + random() * 50) * CROWD;
    const k = draw(a, a.items, null, true); if (!k) return;
    const off = a.items.filter(o => bumps(k, o) || o === 'cherry' && a.solo);           // 짝과 떨어지려고 뽑았으면 체리도 벗는다
    off.forEach(a.takeOff); a.items = a.items.filter(o => !off.includes(o)); a.extra = max(0, ...a.items.map(o => max(GIFTS[o].tall || 0, GIFTS[o].high || 0))); a.zapOn = 0; a.body.position.x = 0;
    give(a, k, true);
  }
  const has = (a, fx) => a.items.some(k => GIFTS[k].fx === fx);
  function give(a, kind = draw(a), card = false) {
    if (!kind) return;
    const G = GIFTS[kind], quiet = !card;                   // 카드를 안 보여주는 건 놀이 벌칙
    a.wear(kind); a.extra = max(a.extra, G.tall || 0, G.high || 0);
    a.items.push(kind); if (kind === 'popcorn' && !a.items.some(k => partOf(k) === 'eyes')) { a.wear('glasses'); a.items.push('glasses'); }     // 팝콘에는 3D 안경이 따라온다
    a.gift = kind; a.goal = null; a.shake = 0.35;
    V.burst(a.x, 1.6, a.z); beep(520, 0.09); beep(780, 0.16, 0.09);
    $('vignette').classList.toggle('is-on', has(me, 'dark'));
    if (a === me) { if (!quiet) showCard(kind); } else if (!a.bot) { if (!quiet) Net.send(a.uid, { t: 'card', k: kind }); } else if (!quiet || random() < 0.6) setTimeout(() => state !== 'entry' && actors.includes(a) && speak(a, G.say), 900);
    if (a === me) guide('');
    if (kind === 'cherry' && actors.filter(o => o.items.includes('cherry')).length === 1) { const b = actors.filter(o => o.bot && o !== a).sort((p, q) => p.items.length - q.items.length)[0]; if (b) b.wantPair = 2 + random() * 3; }   // 봇이 짝이 되어준다
  }

  /* ---------- 체리 한 쌍: 가까이 가면 붙어서 끝날 때까지 못 떨어진다 ---------- */
  const ROPE = { near: 2.3, long: 2.5, gap: 1.65 };       // 붙는 거리, 꼭지 길이, 최소 간격
  let pair = null;
  const mateOf = a => pair && (pair[0] === a ? pair[1] : pair[1] === a ? pair[0] : null);
  function unpair(rest = 8) { if (!pair) return; pair.forEach(a => { a.halfStem(true); a.loose = rest; }); pair = null; V.stem(null); }
  function link2(c) {
    pair = c; c.forEach(a => { a.halfStem(false); a.shake = 0.4; }); V.pop((c[0].x + c[1].x) / 2, 3.6, (c[0].z + c[1].z) / 2); beep(700, 0.1); beep(1050, 0.18, 0.08);
    if (c.includes(me)) toast(state === 'play' ? '체리가 붙었어요! 끝날 때까지 못 떨어져요' : '체리가 붙었어요! 뽑기를 누르면 떨어져요');
  }
  function tugCherries(dt) {
    const c = actors.filter(a => a.items.includes('cherry')); c.forEach(a => a.loose = max(0, a.loose - dt));
    if (host && pair && (c.length < 2 || !pair.every(a => c.includes(a)))) unpair();
    if (host && !pair && c.length === 2 && (state === 'free' || state === 'ready' || state === 'play' && mode === 'rose') && c.every(a => !a.loose && !a.safe && !a.eye && (state === 'play' || !a.box)) && hypot(c[0].x - c[1].x, c[0].z - c[1].z) < ROPE.near) {
      link2(c); if (c[0].bot && c[1].bot) speak(c[0], '우리 붙었어!');
    }
    if (!pair) return;
    const [a, b] = pair;
    if (!a.spot) {
      const dx = b.x - a.x, dz = b.z - a.z, d = hypot(dx, dz) || 0.01, over = d - ROPE.long;
      if (over > 0) {
        // 혼자 당기면 상대가 많이 끌려오고, 둘 다 당기면 팽팽하다
        const k = a.trying === b.trying ? 0.5 : a.trying ? 0.3 : 0.7; if (mine(a)) { a.x += dx / d * over * k; a.z += dz / d * over * k; } if (mine(b)) { b.x -= dx / d * over * (1 - k); b.z -= dz / d * over * (1 - k); }       // 각자 자기 쪽만 끌려간다
        if (a.trying && b.trying && over > dt * 1.5) a.shake = b.shake = 0.12;
        for (const o of pair) if (mine(o)) { collide(o); o.root.position.x = o.x; o.root.position.z = o.z; }
      }
    }
    V.stem(a, b);
  }
  let cardT = 0;
  function showCard(kind) {
    const g = GIFTS[kind];
    $('gift-photo').src = V.photo(kind); $('gift-photo').alt = `${g.name}을(를) 입은 모습`; $('gift-name').textContent = g.name; $('gift-text').textContent = g.text;
    $('confirm').close(); keys.clear(); $('say').blur(); $('reveal').showModal(); $('accept').focus(); cardT = RULE.cardTime;
  }
  $('accept').addEventListener('click', () => $('reveal').close());
  $('reveal').addEventListener('close', () => { cardT = 0; document.activeElement?.blur?.(); });

  /* ---------- S04: 무궁화꽃이 피었습니다 ---------- */
  const pick = ([a, b]) => a + random() * (b - a);
  const letters = [...CHANT].map(c => { const i = document.createElement('i'); i.textContent = i.dataset.c = c; return i; }); $('chant').append(...letters);
  let phase = '', phaseT = 0, phaseLen = 1, phaseN = 0, shown = 0, gameLeft = 0, tagFace = 0;
  const people = () => actors.filter(a => a.safe).length, players = () => actors.filter(a => !a.eye);      // players: 구경하지 않고 뛰는 사람
  function showCount() { if (arena() || riding() || homing()) { const n = actors.length - players().length; $('people').textContent = `${players().length}명${n ? ` · 구경 ${n}` : ''}`; return; } if (lucky()) { const n = actors.length - players().length; $('people').textContent = `남은 사람 ${rich().length}/${players().length}${n ? ` · 구경 ${n}` : ''}`; return; } $('people').textContent = state === 'play' || state === 'over' ? `모인 사람 ${people()}/${players().length}${players().length < actors.length ? ` · 구경 ${actors.length - players().length}` : ''}` : `${friends()}/${ROOM}명`; }
  function resetPlay() {
    endUfo(); if (V) backFromIce();
    phase = ''; $('banner').hidden = $('chip').hidden = $('actions').hidden = true; $('hud').classList.remove('is-stop'); document.body.dataset.hour = 0;
    actors.forEach(a => { a.safe = false; a.eye = 0; a.spot = null; a.step = 0; a.team = 0; a.hp = 0; a.loose = 0; award(a, 0); setIce(a, false); showEye(a); }); if (V) showBoard(); $('pick').close(); $('bench').hidden = true; $('sit').close(); V?.platform(0, 0, 0, 0); clearShots(); if (V) { V.ring.visible = V.tagger.visible = V.angry.visible = false; } showCount();
  }
  /* 구경: eye가 0이면 뛰는 사람, 1은 구경, 2는 자리를 비워서 구경. 방장이 정하고 다음 판에는 모두 0으로 돌아간다 */
  function showEye(a) { const on = !!a.eye && (state === 'play' || state === 'over'); a.see(on); a.tag.classList.toggle('is-watching', on); }
  const EYE_GUIDE = '구경 중이에요. 채팅과 이모지는 쓸 수 있어요. 다음 판에 같이해요';
  function setEye(a, eye, quiet = false) {
    if (a.eye === eye) return; a.eye = eye; showEye(a);
    if (state !== 'play') return; showCount();
    if (!eye) return;
    a.safe = a.trying = false; a.goal = null; a.team = 0; if (host && mode === 'sled') toPlaza(a); if (host && mode === 'home') toGranny(a); if (host && mode === 'goal') { a.x = (a.id % 2 ? 1 : -1) * GOAL.W * 1.15; a.z = GOAL.cz - 6 + a.id; a.vx = a.vz = a.run = 0; a.net = null; a.warp++; } if (mode !== 'rose') showBoard(); if (a.dizzyT > 0) { a.dizzyT = 0; a.spin(false); }
    if (a !== me) { if (!quiet) notice(`${a.name} 님은 ${eye === 2 ? '자리를 비워서 ' : ''}구경해요`); return; }
    keys.clear(); $('sit').close(); $('hud').classList.remove('is-stop', 'is-dizzy'); $('chip').hidden = true; guide(EYE_GUIDE);
    toast(eye === 2 ? `${GAME.away}초 동안 안 움직여서 구경으로 바뀌었어요` : '이번 판은 구경해요');
  }
  // 방장이 부른다. 놀던 사람을 구경으로 돌린다
  function sitOut(a, away) {
    if (state !== 'play' || a.eye || a.safe || broke(a) || a.ice || (mode === 'sled' || mode === 'home') && a.team === 2) return;
    const m = mateOf(a); if (m) { unpair(); tell(m, '짝꿍이 구경하러 가서 풀렸어요'); }
    if (job?.a === a) endUfo();
    setEye(a, away ? 2 : 1);
  }
  function askSit(away) { if (host) sitOut(me, away); else Net.toHost({ t: 'sit', w: away ? 1 : 0 }); }
  $('bench').addEventListener('click', () => { $('bench').blur(); keys.clear(); $('sit').showModal(); });
  $('sit-no').addEventListener('click', () => $('sit').close());
  $('sit-yes').addEventListener('click', () => { $('sit').close(); askSit(false); });
  // 자리비움 재기. 각자 자기 화면에서 재서 방장에게 알린다
  function tickIdle(dt) {
    const was = idle; idle = me.goal || Touch.on ? 0 : idle + dt;
    const on = state === 'play' && !me.safe && !me.eye && !broke(me) && !me.ice && !((mode === 'sled' || mode === 'home') && me.team === 2); $('bench').hidden = !on;
    if (!on) return;
    if (phase === 'intro' && idle < GAME.away) { idle = 0; return; }
    if (phase === 'intro' && mode !== 'rose') return;
    if (idle >= GAME.away) { idle = GAME.away - 1; askSit(true); }
    else if (was < GAME.awayWarn && idle >= GAME.awayWarn) { toast('거기 있어요? 안 움직이면 곧 구경으로 바뀌어요'); beep(620, 0.12); }
  }
  function toStart(a) { if (a.dizzyT > 0) { a.dizzyT = 0; a.guardT = TOSS.guard; a.spin(false); if (a === me) $('hud').classList.remove('is-dizzy'); }
    // 체리 짝은 같은 자리에서 나란히 출발한다
    const m = mateOf(a), lead = m && m.id < a.id ? m : a; [a.x, a.z] = GAME.starts[lead.id]; if (lead !== a) { const d = hypot(a.x, a.z); [a.x, a.z] = [a.x - a.z / d * 1.9, a.z + a.x / d * 1.9]; } a.vx = a.vz = 0; a.goal = null; a.dir = a.face = atan2(-a.x, -a.z); a.still = 0; a.warp++; a.net = null; }
  function startPlay() {
    state = 'play'; gameLeft = GAME.time; clearShots(); actors.filter(a => !a.items.length).forEach(a => give(a));
    gifts().forEach(p => p.visible = false); actors.forEach(a => a.box = null);
    if (mode === 'home') { startHome(); return; } if (mode === 'goal') { startGoal(); return; } if (mode === 'sled') { startSled(); return; } if (mode === 'luck') { startLuck(); return; } if (mode === 'snow') { startSnow(); return; } if (mode === 'tag') { startTag(); return; } V.setRing(actors.length > 10 ? 7.4 : 6.2);
    actors.forEach(a => { a.safe = false; a.pass = has(a, 'pass'); toStart(a); a.stopAt = 0; });
    viewPlay(); setPhase('intro', 3.2);
  }
  /* ---------- 눈싸움 ---------- */
  // 딸기팀은 왼쪽, 귤팀은 오른쪽에서 시작한다
  const sides = {};
  function sideSpot(team) {
    if (!sides[team]) { const s = team === 1 ? -1 : 1, list = []; for (let c = 0; c < 6; c++) for (let r = 0; r < 9; r++) { const x = s * (10.6 - c * 1.5), z = (r % 2 ? 1 : -1) * Math.ceil(r / 2) * 2.1 + (c % 2 ? 1 : 0); if (roomy(x, z, 0.6)) list.push([x, z]); } sides[team] = list; }
    const mates = actors.filter(a => a.team === team && a.placed); return sides[team].find(([x, z]) => mates.every(a => hypot(a.x - x, a.z - z) > 1.2)) ?? sides[team][0];
  }
  function joinTeam(a, team) {
    a.placed = false; a.team = team; a.hp = SNOW.hearts; a.shots = random() * SNOW.special | 0; a.toss = 0.4 + random() * 1.4; a.safe = false;
    [a.x, a.z] = sideSpot(team); a.placed = true; a.vx = a.vz = 0; a.goal = null; a.dir = a.face = team === 1 ? PI / 2 : -PI / 2; a.still = 0; a.warp++; a.net = null;
  }
  const smaller = () => { const n = t => actors.filter(a => a.team === t).length; return n(1) === n(2) ? 1 + (random() * 2 | 0) : n(1) < n(2) ? 1 : 2; };
  // 팀전은 정확히 반반이어야 해서, 홀수면 봇이 한 명 들어온다
  function evenOut() {
    if (actors.length % 2 === 0) return; const id = slots.findIndex((_, i) => !byId(i)); if (id < 0) return;
    const used = actors.map(a => a.name), n = NAMES.map(n => '봇 ' + n).find(n => !used.includes(n)), a = addActor(id, n ?? '봇'); give(a); a.box = null; shareCast();
  }
  function startSnow() {
    unpair(1e4); endUfo(); evenOut(); actors.forEach(a => { a.team = 0; a.placed = false; });
    const mixed = actors.map(a => [a, random()]).sort((p, q) => p[1] - q[1]).map(p => p[0]);                     // 사람을 먼저 반반 나누고 봇으로 채운다
    for (const a of [...mixed.filter(a => !a.bot), ...mixed.filter(a => a.bot)]) joinTeam(a, smaller());
    gameLeft = SNOW.time; winner = 0; viewPlay(); setPhase('intro', 3.2);
  }
  function viewSnowPlay() {
    V.ring.visible = V.tagger.visible = V.angry.visible = false; $('banner').hidden = $('timer-item').hidden = true;
    V.faceTo(me.team ? me.team === 1 ? -PI / 4 : PI / 4 : V.facing, 0.95); guide(me.eye ? EYE_GUIDE : `${TEAMS[me.team] || '우리 팀'}이에요! ${GAMES.snow.rule}`); showBoard();
  }
  function thinkSnow(a, dt) {
    if (a.ice || a.eye || phase !== 'fight') { a.goal = null; return; }
    if (a.dizzyT > 0) return;
    const foe = alive(3 - a.team).sort((p, q) => hypot(p.x - a.x, p.z - a.z) - hypot(q.x - a.x, q.z - a.z))[0]; if (!foe) return;
    const dx = foe.x - a.x, dz = foe.z - a.z, d = hypot(dx, dz) || 1;
    if ((a.toss -= dt) < 0) { a.toss = 0.9 + random() * 1.2; if (d < SNOW.range - 1) toss(a, foe); }
    if ((a.wait -= dt) < 0 || !a.goal) { a.wait = 0.7 + random() * 1.1; const go = d > 7.5 ? 3 : d < 4 ? -3 : 0, side = (random() < 0.5 ? -1 : 1) * (1.5 + random() * 2.5), lim = v => min(V.area.max - 0.5, max(V.area.min + 0.5, v)); a.goal = [lim(a.x + dx / d * go - dz / d * side), lim(a.z + dz / d * go + dx / d * side)]; }
  }
  function tickSnow(dt) {
    phaseT += dt; if (phase === 'fight') gameLeft = max(0, gameLeft - dt);
    const s = Math.ceil(gameLeft), t = phase === 'intro' ? `${max(1, Math.ceil(phaseLen - phaseT))}` : `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; if ($('score-time').textContent !== t) $('score-time').textContent = t;
    if (!host) return;
    if (phase === 'intro') { if (phaseT >= phaseLen) setPhase('fight', SNOW.time); return; }
    const folks = players().filter(a => !a.bot); if (folks.every(a => a.ice)) gameLeft = min(gameLeft, folks.length ? SNOW.rush : 0);
    if (!alive(1).length || !alive(2).length || gameLeft === 0) {
      const p = alive(1).length - alive(2).length || heartsOf(1) - heartsOf(2); winner = p > 0 ? 1 : p < 0 ? 2 : 0;           // 남은 사람 → 남은 하트 순서로 가린다
      startIn = 3.5; viewSnowOver(); actors.forEach(a => { a.goal = null; if (a.bot) a.wait = 1; });
    }
  }
  function viewSnowOver() {
    state = 'over'; keys.clear(); $('bench').hidden = true; $('sit').close(); clearShots(); showBoard(); V.setHour(2); document.body.dataset.hour = 2; $('timer-item').hidden = true;
    $('banner').hidden = false; $('banner').classList.remove('is-stop'); $('chip').hidden = $('chant').hidden = true; $('order-icon').toggleAttribute('hidden', true);
    $('order').textContent = winner ? `${TEAMS[winner]} 승리!` : '비겼어요!'; guide('언 친구도 그대로! 단체사진을 찍어요');
    actors.filter(a => winner && a.team === winner && !a.ice).forEach(a => V.burst(a.x, 2, a.z)); [523, 659, 784, 1047].forEach((hz, i) => beep(hz, 0.25, i * 0.13));
  }
  /* ---------- 얼음땡 ---------- */
  const taggers = () => actors.filter(a => a.team === 1), runners = () => actors.filter(a => a.team === 3), far = (a, b) => hypot(a.x - b.x, a.z - b.z);
  function joinTag(a, team = 3) {
    Object.assign(a, { placed: false, team, iceT: 0, iceCool: 0, calmT: 0, blindT: 0, caughtN: 0, helpN: 0, safe: false, toss: 3 + random() * 6, wait: 0, vx: 0, vz: 0, goal: null, still: 0, net: null });
    if (team === 1) { const i = taggers().indexOf(a), t = i * 2.1 + 0.8; [a.x, a.z] = [sin(t) * 3.4, cos(t) * 3.4]; collide(a); }                                        // 술래는 가운데, 나머지는 멀리서 시작한다
    else { const from = GAME.starts, used = actors.filter(o => o !== a && o.placed); [a.x, a.z] = from.find(([x, z]) => used.every(o => hypot(o.x - x, o.z - z) > 1.2)) ?? from[a.id]; }
    a.placed = true; a.dir = a.face = atan2(-a.x, -a.z); a.warp++;
  }
  function startTag() {
    unpair(1e4); endUfo(); actors.forEach(a => { a.team = 0; a.placed = false; });
    const n = 1 + TAG.many.filter(k => actors.length >= k).length, it = [...actors].map(a => [a, random()]).sort((p, q) => p[1] - q[1]).slice(0, n).map(p => p[0]);
    actors.forEach(a => joinTag(a, it.includes(a) ? 1 : 3)); gameLeft = TAG.time; winner = 0; viewPlay(); setPhase('intro', 3.2);
  }
  function viewTagPlay() {
    V.ring.visible = V.tagger.visible = V.angry.visible = false; $('banner').hidden = $('timer-item').hidden = true;
    V.faceTo(me.team === 3 ? atan2(me.x, me.z) : V.facing, 0.95); guide(me.eye ? EYE_GUIDE : me.team === 1 ? '술래예요! 도망치는 친구에게 닿으면 술래가 바뀌어요' : GAMES.tag.rule); showBoard();
  }
  // 술래가 바뀌는 모습. 모두의 화면에서 부른다
  function setRole(a, team) {
    if (a.team === team) return; const was = a.team; a.team = team;
    if (state !== 'play' || mode !== 'tag' || !was || !team) return;
    if (team === 1) { a.blindT = TAG.blind; a.goal = null; a.shake = 0.6; V.burst(a.x, 1.6, a.z); beep(220, 0.2); beep(140, 0.3, 0.12); if (a === me) { guide(''); toast('잡혔다! 이제 내가 술래예요. 2초 뒤 출발'); } }
    else { a.calmT = TAG.calm; if (a === me) toast('도망쳐요! 잠깐은 안 잡혀요'); }
    showBoard();
  }
  function askIce() {
    if (!me || state !== 'play' || mode !== 'tag' || me.team !== 3 || me.ice) return;
    if (phase !== 'fight' || me.dizzyT > 0) { me.shake = 0.2; return; }
    if (host) goIce(me); else Net.toHost({ t: 'ice' });
  }
  $('ice').addEventListener('click', () => { askIce(); $('ice').blur(); });
  function goIce(a) {
    if (state !== 'play' || mode !== 'tag' || phase !== 'fight' || a.team !== 3 || a.ice || a.dizzyT > 0) return;
    if (a.iceCool > 0) { tell(a, `아직 못 얼어요. ${Math.ceil(a.iceCool)}초 뒤에 다시!`); return; }
    a.iceT = TAG.melt; setIce(a, true); showBoard();
  }
  function thaw(a, by) { a.iceCool = TAG.again; a.calmT = 0.8; setIce(a, false); showBoard(); if (by) { by.helpN++; tell(by, `땡! ${a.name} 구출`); tell(a, `${by.name} 님이 땡 해줬어요!`); } else tell(a, '얼음이 녹았어요. 도망쳐요!'); }
  function catchTag(it, a) { a.caughtN++; setRole(a, 1); setRole(it, 3); tell(it, `${a.name}, 잡았다! 이제 도망쳐요`); if (a.bot) speak(a, ['으악 잡혔다', '내가 술래라니', '각오해!'][random() * 3 | 0]); }
  function showTag() {
    const on = mode === 'tag' && state === 'play'; $('score').hidden = $('hearts').hidden = true; $('role').hidden = !on; $('ice').hidden = !on || me?.team !== 3 || me.ice;
    for (const a of actors) {
      const t = tagging() ? a.team : 0; a.mark(t); const text = on ? t === 1 ? '😈 술래' : t && a.ice ? '얼음' : '' : ''; a.hpEl.hidden = !text; a.hpEl.textContent = text; a.hpEl.dataset.team = t;
    }
    if (!on) return;
    $('role').dataset.role = me.team === 1 ? 'it' : me.ice ? 'ice' : 'run'; $('role-text').textContent = me.eye ? '구경 중' : me.team === 1 ? '😈 내가 술래!' : me.ice ? '🧊 얼음!' : '도망쳐요!'; showCount();
  }
  function thinkTag(a, dt) {
    if (a.ice || a.eye || phase !== 'fight' || a.blindT > 0) { a.goal = null; return; }
    if (a.dizzyT > 0) return;
    const near = (list, o = a) => list.sort((p, q) => far(p, o) - far(q, o))[0], it = a.team === 1, foe = it ? near(runners().filter(o => !o.ice && o.calmT <= 0)) : near(taggers());
    if ((a.toss -= dt) < 0) { a.toss = 4 + random() * 6; if (foe && far(foe, a) < TOSS.range - 2 && far(foe, a) > 2 && foe.guardT <= 0) toss(a, foe); }
    if (it) { if (foe) a.goal = [foe.x + foe.vx * 0.25, foe.z + foe.vz * 0.25]; else if (!a.goal) a.goal = [-9 + random() * 18, -9 + random() * 18]; return; }
    const d = foe ? far(foe, a) : 99;
    if ((a.wait -= dt) > 0 && a.goal) return; a.wait = 0.25 + random() * 0.25;
    if (d < 2.6 && foe.blindT <= 0 && a.calmT <= 0 && a.iceCool <= 0 && random() < 0.16) { goIce(a); return; }
    const cold = near(actors.filter(o => o.team === 3 && o.ice && (!foe || far(foe, o) > 3)));
    if (d > 3.8 && cold) { a.goal = [cold.x, cold.z]; return; }                                                   // 술래가 멀면 언 친구를 구하러 간다
    if (d > 6.5) { if (random() < 0.3) a.goal = [-11 + random() * 22, -11 + random() * 22]; return; }
    let best = -1e9; for (let i = 0; i < 10; i++) { const t = i * PI / 5 + random() * 0.4, x = a.x + sin(t) * 3.5, z = a.z + cos(t) * 3.5, s = (roomy(x, z, 0.4) ? 0 : -6) + hypot(x - foe.x, z - foe.z) - hypot(x, z) * 0.12 + random(); if (s > best) { best = s; a.goal = [x, z]; } }
  }
  function tickTag(dt) {
    phaseT += dt; if (phase === 'fight') gameLeft = max(0, gameLeft - dt);
    const s = Math.ceil(gameLeft), t = phase === 'intro' ? `${max(1, Math.ceil(phaseLen - phaseT))}` : `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; if ($('role-time').textContent !== t) $('role-time').textContent = t;
    for (const a of actors) { a.blindT = max(0, a.blindT - dt); a.calmT = max(0, a.calmT - dt); a.iceCool = max(0, a.iceCool - dt); }
    if (!host) return;
    if (phase === 'intro') { if (phaseT >= phaseLen) setPhase('fight', TAG.time); return; }
    if (!taggers().length && runners().length) { const a = runners().sort(() => random() - 0.5)[0]; if (a.ice) setIce(a, false); setRole(a, 1); tell(a, '술래가 나가서 이제 내가 술래예요'); }          // 술래가 나가거나 구경으로 빠졌다
    for (const it of taggers()) { if (it.blindT > 0 || it.dizzyT > 0) continue; const a = runners().find(o => !o.ice && o.calmT <= 0 && far(o, it) < TAG.touch); if (a) catchTag(it, a); }
    for (const a of runners()) if (a.ice) { a.iceT -= dt; const by = a.iceT < TAG.melt - TAG.wait ? runners().find(o => o !== a && !o.ice && o.dizzyT <= 0 && far(o, a) < TAG.help) : null; if (by) thaw(a, by); else if (a.iceT <= 0) thaw(a); }
    const r = runners(), all = r.length > 1 && r.every(a => a.ice);
    if (all || gameLeft === 0 || players().every(a => a.bot) || !r.length) {
      // 모두 얼리면 술래가 1등, 아니면 끝까지 술래가 아닌 사람 중 가장 적게 잡히고 가장 많이 구한 사람
      const best = all ? taggers()[0] : [...r].sort((p, q) => p.caughtN - q.caughtN || q.helpN - p.helpN || random() - 0.5)[0], late = all || players().every(a => a.bot) ? [] : taggers();
      winner = best ? best.id + 1 : 0; startIn = 3.5; viewTagOver(); late.forEach(punish); actors.forEach(a => { a.goal = null; if (a.bot) a.wait = 1; });
    }
  }
  function viewTagOver() {
    const r = runners(), all = r.length > 1 && r.every(a => a.ice), best = byId(winner - 1), last = taggers().map(a => a.name).join(', ');
    state = 'over'; keys.clear(); $('bench').hidden = true; $('sit').close(); clearShots(); showBoard(); V.setHour(2); document.body.dataset.hour = 2; $('timer-item').hidden = true;
    $('banner').hidden = false; $('banner').classList.remove('is-stop'); $('chip').hidden = $('chant').hidden = true; $('order-icon').toggleAttribute('hidden', true);
    $('order').textContent = all ? '모두 얼음! 술래 승리' : best ? `1등 ${best.name}!` : '시간 끝!'; guide(all ? `${last}, 전부 얼렸어요!` : last ? `마지막 술래는 ${last}! 벌칙 선물을 받아요` : '단체사진을 찍어요');
    if (best) V.burst(best.x, 2.2, best.z); [523, 659, 784, 1047].forEach((hz, i) => beep(hz, 0.25, i * 0.13));
  }
  /* ---------- 얼음썰매 ----------
     규칙, 장애물 자리, 저수지는 sled.js. 길은 없고 A에서 B까지 아무 데로나 가며 서로 들이받는다. 각자 자기 썰매를 움직이고 부딪힌 것도 자기 화면에서 판정한다. 등수는 방장이 정한다
     aim 썰매가 보는 방향 · run 빠르기 · pushAt 마지막으로 민 때 · bumps 방금 부딪힌 사람 */
  const { abs } = Math; let course = [], paving = 0, raceT = 0;
  const ranking = () => players().filter(a => a.team).sort((p, q) => (q.team - p.team) || (p.team === 2 ? p.hp - q.hp : q.x - p.x));
  // 기다리는 5초 동안 저수지를 조금씩 만들어 둔다
  function paveSled() { clearTimeout(paving); const go = () => { if ((mode === 'home' ? V.home : mode === 'goal' ? V.rink : V.sled).step()) paving = setTimeout(go, 120); }; paving = setTimeout(go, 200); }
  function joinSled(a, i) {
    Object.assign(a, { team: 1, hp: 0, run: 0, pushAt: 0, pokeT: 9, combo: 0, vx: 0, vz: 0, goal: null, still: 0, net: null, safe: false, toss: 5 + random() * 8, wait: 0, beat: 0.2 + random() * 0.4, skill: random() });
    // A에 옹기종기 흩어져서 출발한다
    a.x = SLED.start + 1 - (i / 5 | 0) * 2.6 + (i * 0.37 % 1) * 1.2; a.z = SLED.cz + [0, -3.4, 3.4, -6.8, 6.8][i % 5] + (i / 5 | 0) % 2 * 1.6; a.aim = a.dir = a.face = PI / 2; a.warp++;
  }
  function toPlaza(a) { a.x = SLED.finish + 7 + a.id % 3 * 2; a.z = SLED.cz - 6 + a.id % 5 * 3; a.vx = a.vz = a.run = 0; a.goal = null; a.net = null; a.dir = a.face = -PI / 2; a.warp++; }
  function startSled() {
    unpair(1e4); endUfo(); pot = 1 + random() * 900 | 0;
    actors.map(a => [a, random()]).sort((p, q) => p[1] - q[1]).forEach(([a], i) => joinSled(a, i));
    gameLeft = SLED.time; winner = 0; viewPlay(); setPhase('intro', 3.6);
  }
  function viewSledPlay() {
    V.ring.visible = V.tagger.visible = V.angry.visible = false; $('timer-item').hidden = $('chant').hidden = $('chip').hidden = true;
    course = window.Sled.lay(pot); V.sled.show(course); V.frame(0, 0.74, 0.6); V.follow.set(me.x + 5, 1.2, me.z);
    $('flash').classList.remove('is-on'); void $('flash').offsetWidth; $('flash').classList.add('is-on');               // 저수지로 옮겨 가는 순간을 가린다
    $('banner').hidden = false; $('banner').classList.remove('is-stop'); $('order-icon').toggleAttribute('hidden', true); $('order').textContent = '준비…'; raceT = 0; lastCount = 0;
    actors.forEach(a => { if (a.bubbleT > 0) a.bubbleT = 0.01; }); guide(me.eye ? EYE_GUIDE : GAMES.sled.rule); showBoard();
  }
  // 저수지에서 마을로. 썰매를 치우고, 얼음판에 남아 있는 사람은 마을 자리로 옮긴다
  function backFromIce() {
    clearTimeout(paving); V.sled.hide(); V.rink.hide(); V.home.hide(); course = []; $('hud').classList.remove('is-flip');
    for (const a of actors) { a.h = a.vh = 0; a.fl = null; a.flip = 0; a.swim = false; holdBox(a, -1); if (a.sat) { a.sat = false; a.sit(false); } a.run = 0; if (abs(a.z) > 20) { [a.x, a.z] = SPOTS[a.id]; a.vx = a.vz = 0; a.goal = null; a.net = null; a.up = 0; V.follow.set(me.x * 0.92, 1.6, me.z * 0.92); } }
  }
  function showSled() {
    if (mode === 'home') { showHome(); return; } if (mode === 'goal') { showGoal(); return; }
    const on = mode === 'sled' && state === 'play', racing = on && phase === 'fight' && $('banner').hidden; $('race').hidden = !racing; $('push').hidden = !on; if (on) $('push').hidden = !!me.eye || me.team !== 1; if (riding()) $('bow').hidden = true;
    for (const a of actors) { const s = riding() && !a.eye; if (s !== a.sat) { a.sat = s; a.sit(s); } }
    if (!on) { document.querySelectorAll('.race__dot').forEach(d => d.remove()); return; }
    $('role').hidden = !racing; $('role').dataset.role = 'sled';
    const list = ranking(), i = list.indexOf(me); $('role-text').textContent = me.eye ? '구경 중' : me.team === 2 ? `${me.hp}등 도착!` : `${i + 1}등 / ${list.length}`; showCount();
    for (const a of actors) { if (a !== me || me.eye || me.team !== 1) a.mark(0); const text = a.team === 2 ? `${a.hp}등` : racing && a === list[0] && a.team ? '👑' : ''; a.hpEl.hidden = !text; if (a.hpEl.textContent !== text) a.hpEl.textContent = text; a.hpEl.dataset.team = 'cash'; }
    const dots = new Map([...document.querySelectorAll('.race__dot')].map(d => [+d.dataset.id, d]));
    for (const a of list) { let d = dots.get(a.id); dots.delete(a.id); if (!d) { d = document.createElement('i'); d.className = 'race__dot'; d.dataset.id = a.id; $('race').append(d); } d.classList.toggle('is-me', a === me); d.style.left = `${min(1, max(0, (a.x - SLED.start) / (SLED.finish - SLED.start))) * 100}%`; }
    dots.forEach(d => d.remove());
  }

  // 꼬챙이로 밀기. 박자가 맞으면 더 빨라지고, 마구 누르면 헛손질
  const ice = () => mode === 'goal' ? { ...SLED, ...GOAL.ride } : SLED;                                  // 축구는 덜 밀어도 멀리 간다 (goal.js의 ride)
  const canPush = a => state === 'play' && riding() && phase === 'fight' && racer(a) && !a.eye && a.dizzyT <= 0;
  function push(a) {
    const t = clock - a.pushAt; if (!canPush(a) || t < SLED.least) return;
    const good = t >= SLED.beat[0] && t <= SLED.beat[1], k = good ? SLED.good : t < SLED.beat[0] ? SLED.early : 1; a.combo = good ? a.combo + 1 : 0;
    { const I = ice(), behind = mode === 'goal' ? 0 : max(...players().map(o => o.x)) - a.x, top = I.top + min(3, max(0, behind - 4) * 0.16), p = I.push * k * (1 + min(0.4, max(0, behind - 4) * 0.02)) * max(0.1, 1 - a.run / top);        // 뒤처질수록 조금 더 힘이 붙어 다시 엉킨다
      a.vx += sin(a.aim) * p; a.vz += cos(a.aim) * p; } a.pushAt = clock; a.pokeT = 0; V.spray(a.x - sin(a.aim) * 0.7, a.z - cos(a.aim) * 0.7, good ? 7 : 2);
    if (mode === 'goal') kick(a);
    if (a === me) { if (good) { beep(520 + min(8, a.combo) * 45, 0.07); beep(780 + min(8, a.combo) * 60, 0.09, 0.04); } else beep(k < 1 ? 170 : 330, 0.06); }
  }
  function askPush() { if (me.eye && state === 'play') { toast('구경 중이에요'); return; } push(me); }
  $('push').addEventListener('pointerdown', e => { e.preventDefault(); askPush(); });
  $('push').addEventListener('click', e => { if (!e.detail) askPush(); $('push').blur(); });       // 키보드로 누를 때

  function crash(a) { if (host) { stagger(a); tellAll({ t: 'hit', i: a.id }); if (a.bot && random() < 0.4) speak(a, ['으악!', '누가 밀었어', '빙글빙글~'][random() * 3 | 0]); } else { stagger(a); Net.toHost({ t: 'crash' }); } }
  // 둘 중 하나라도 내 화면에서 움직이면 부딪힘을 계산한다. 세게 들이받힌 쪽은 빙글 돈다
  function bump(a, o) {
    const dx = a.x - o.x, dz = a.z - o.z, d = hypot(dx, dz) || 0.01; if (d >= SLED.size) return; const nx = dx / d, nz = dz / d, both = mine(o), gapIn = SLED.size - d;
    a.x += nx * gapIn * (both ? 0.5 : 0.6); a.z += nz * gapIn * (both ? 0.5 : 0.6); if (both) { o.x -= nx * gapIn * 0.5; o.z -= nz * gapIn * 0.5; }
    const rel = (a.vx - o.vx) * nx + (a.vz - o.vz) * nz; if (rel > -0.6 || clock - (a.bumps?.[o.id] ?? -9) < 0.35) return;
    (a.bumps ??= {})[o.id] = clock; (o.bumps ??= {})[a.id] = clock; const k = -rel * (1 + SLED.bounce) / 2, into = -(a.vx * nx + a.vz * nz), from = o.vx * nx + o.vz * nz, hard = -rel > ice().slam;       // into 내가 달려든 빠르기, from 상대가 달려든 빠르기
    a.vx += nx * k; a.vz += nz * k; if (both) { o.vx -= nx * k; o.vz -= nz * k; } const x = (a.x + o.x) / 2, z = (a.z + o.z) / 2; V.puff(x, 0.8, z, hard); a.shake = o.shake = 0.25; if (a === me || o === me || hard) { beep(hard ? 150 : 230, 0.12); beep(hard ? 110 : 190, 0.14, 0.05); }
    if (!hard) return; if (into < from - 1 && a.guardT <= 0 && a.dizzyT <= 0 && racer(a)) crash(a); else if (both && from < into - 1 && o.guardT <= 0 && o.dizzyT <= 0 && racer(o)) crash(o);
  }
  // 움직이지 않는 것에 부딪혀 튕긴다. 부딪힌 세기를 돌려준다
  function bounceOff(a, nx, nz, e) { const v = a.vx * nx + a.vz * nz; if (v >= 0) return 0; a.vx -= nx * v * (1 + e); a.vz -= nz * v * (1 + e); return -v; }
  function ride(a, dt) {
    const I = ice();
    const go = state === 'play' && phase === 'fight' && racer(a), bank = mode === 'goal' ? window.Goal.shore : window.Sled.shore, dizzy = a.dizzyT > 0; let ix = 0, iz = 0;
    if (go && !dizzy) {
      if (a === me && steering() && !busy()) { const [sx, sy] = heading(); const c = cos(V.facing), s = sin(V.facing); ix = sx * c + sy * s; iz = sy * c - sx * s; }
      else if (a.goal) { ix = a.goal[0] - a.x; iz = a.goal[1] - a.z; if (hypot(ix, iz) < 1) { a.goal = null; ix = iz = 0; } }
    } else if (a === me) a.goal = null;
    a.run = hypot(a.vx, a.vz); if (dizzy) a.sway += dt;
    if (ix || iz) { const r = (I.turn[0] + (I.turn[1] - I.turn[0]) * min(1, a.run / 9)) * dt; a.aim += max(-r, min(r, turnTo(a.aim, atan2(ix, iz)))); }
    // 앞으로는 잘 미끄러지고, 옆으로 미끄러지는 건 조금씩 잡힌다
    const fx = sin(a.aim), fz = cos(a.aim); let f = a.vx * fx + a.vz * fz, sx = a.vx - fx * f, sz = a.vz - fz * f; const slow = (go || dizzy ? I.drag + I.air * abs(f) : 5) * dt, k = Math.exp(-dt * (dizzy ? 0.5 : I.side)); f = Math.sign(f) * max(0, abs(f) - slow); a.vx = fx * f + sx * k; a.vz = fz * f + sz * k;
    a.x += a.vx * dt; a.z += a.vz * dt; a.run = hypot(a.vx, a.vz); a.trying = a.run > 0.4;
    for (const o of actors) if (o !== a && !o.eye) bump(a, o);
    // 물가의 눈둑
    const q = bank(a.x, a.z); if (q > 0.965) { const e = 0.05, gx = bank(a.x + e, a.z) - q, gz = bank(a.x, a.z + e) - q, l = hypot(gx, gz) || 1, over = (q - 0.965) * e / l; a.x -= gx / l * over; a.z -= gz / l * over; const hit = bounceOff(a, -gx / l, -gz / l, 0.55); if (hit > 3) { V.puff(a.x, 0.5, a.z); if (a === me) beep(200, 0.08); } }
    if (go) for (const i of course) {
      const dx = a.x - i.x, dz = a.z - i.z, d = hypot(dx, dz) || 0.01; if (d > i.r + 0.5) continue;
      if (i.k === 'mound') { if (a.hitZ !== i.z) { a.hitZ = i.z; a.vx *= 0.45; a.vz *= 0.45; a.shake = 0.25; V.puff(a.x, 0.5, a.z); if (a === me) beep(240, 0.09); } continue; }
      if (i.k === 'hole') { if (d < i.r && a.guardT <= 0 && !dizzy) { V.puff(a.x, 0.6, a.z, true); beep(300, 0.1); beep(150, 0.2, 0.06); crash(a); break; } continue; }
      a.x = i.x + dx / d * (i.r + 0.5); a.z = i.z + dz / d * (i.r + 0.5); const hit = bounceOff(a, dx / d, dz / d, i.k === 'straw' ? 1.1 : 0.5); if (hit < 1) continue;       // 볏짚은 통통 튕겨낸다
      V.puff(a.x, 0.9, a.z); a.shake = 0.25; if (a === me) beep(i.k === 'straw' ? 420 : 180, 0.12); if (i.k === 'gat' && hit > SLED.slam && a.guardT <= 0 && !dizzy) crash(a);
    }
    sitView(a, dt);
  }
  // 썰매에 앉은 모습
  function sitView(a, dt) {
    a.pokeT += dt; a.walk += dt * a.run; a.shake = max(0, a.shake - dt); a.still = 0;
    if (!mine(a) && a.run > 2 && a.pokeT > 0.6 && racer(a)) { a.pokeT = 0; V.spray(a.x, a.z, 3); }
    a.up = 0; const spin = a.dizzyT > 0 ? (1 - a.dizzyT / SLED.dizzy) * PI * 2 : 0; a.dir = a.dizzyT > 0 ? a.aim + spin : a.aim; a.face = a.dir;
    const k = min(1, a.pokeT / 0.16), back = a.pokeT < 0.16 ? k : max(0, 1 - (a.pokeT - 0.16) / 0.3);
    a.root.position.set(a.x, 0.05, a.z); a.root.rotation.y = a.dir; a.poke(back);
    a.body.position.set(0, 0.52, 0); a.body.rotation.set(0.05 + back * 0.2, 0, max(-0.2, min(0.2, (a.vx * cos(a.aim) - a.vz * sin(a.aim)) * 0.035)) + sin(a.shake * 40) * 0.16 * (a.shake > 0 ? 1 : 0));
    const baby = babyOf(a); if (baby) a.crawl(0, 0, clock + a.id);
    reel(a, dt); a.grow(dt); if (a.items.includes('skeleton')) shock(a, dt);
  }
  // 봇: 장애물을 비켜 B로 간다. 옆에 누가 있으면 가끔 일부러 들이받고, 사람보다 너무 앞서거나 뒤처지지 않게 민다
  function thinkSled(a, dt) {
    if (a.eye || phase !== 'fight' || a.team !== 1 || a.dizzyT > 0) return;
    if ((a.beat -= dt) < 0) { const folks = players().filter(o => !o.bot), lead = folks.length ? a.x - max(...folks.map(o => o.x)) : 0; push(a); a.beat = 0.5 + random() * (0.4 - a.skill * 0.2) + max(-0.05, min(0.4, lead * 0.025)); }
    if ((a.wait -= dt) < 0) {
      a.wait = 0.22 + random() * 0.22; if (a.rival && (a.rivalT -= 0.33) < 0) a.rival = null;
      if (!a.rival && random() < 0.3) { a.rival = players().filter(o => o !== a && o.team === 1 && o.dizzyT <= 0 && hypot(o.x - a.x, o.z - a.z) < 8 && o.x > a.x - 3).sort((p, q) => q.x - p.x)[random() < 0.6 ? 0 : 1] ?? null; a.rivalT = 1.6; }
      if (a.rival?.team === 1 && a.rival.dizzyT <= 0) { a.goal = [a.rival.x + a.rival.vx * 0.4, a.rival.z + a.rival.vz * 0.4]; return; }
      let best = -1e9; for (let i = -5; i <= 5; i++) { const t = i * 0.24, x = a.x + cos(t) * 7, z = a.z + sin(t) * 7; let s = cos(t) * 4 + random() * 0.5 - abs(turnTo(a.aim, atan2(cos(t), sin(t)))) * 0.8 - max(0, window.Sled.shore(x, z) - 0.86) * 60 - abs(z - SLED.cz - window.Sled.mid(x)) * 0.12; for (const c of course) { const u = max(0, min(7, (c.x - a.x) * cos(t) + (c.z - a.z) * sin(t))), d = hypot(a.x + cos(t) * u - c.x, a.z + sin(t) * u - c.z); if (d < c.r + 0.8) s -= (c.k === 'mound' ? 2 : 6) * (1.3 - u / 9); } if (s > best) { best = s; a.goal = [x, z]; } }
    }
    if ((a.toss -= dt) < 0) { a.toss = (7 + random() * 9) * CROWD; const t = players().filter(o => o !== a && o.team === 1 && o.guardT <= 0 && gap(o, a) > 2.5 && gap(o, a) < TOSS.range && o.x > a.x)[0]; if (t) toss(a, t); }
  }
  function tickSled(dt) {
    phaseT += dt; if (phase === 'fight') gameLeft = max(0, gameLeft - dt);
    if (phase === 'intro') { const n = Math.ceil(phaseLen - phaseT); if (n !== lastCount && n > 0 && n <= 3) { lastCount = n; $('order').textContent = n; beep(620, 0.12); } }
    else if (phaseT < 1) $('order').textContent = '출발!'; else if (!$('banner').hidden) { $('banner').hidden = true; raceT = 0; }
    const s = Math.ceil(gameLeft), t = phase === 'intro' ? `${max(1, Math.ceil(phaseLen - phaseT))}` : `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; if ($('role-time').textContent !== t) $('role-time').textContent = t;
    const b = clock - me.pushAt, now = canPush(me) && b >= SLED.beat[0] && b <= SLED.beat[1]; if (me.team === 1 && !me.eye) me.mark(now ? 3 : 2); $('push').classList.toggle('is-now', now);      // 발밑 동그라미도 박자에 맞춰 노랑 → 초록
    $('push').classList.toggle('is-cooling', !canPush(me)); $('push').style.setProperty('--beat', `${Math.round(min(1, b / SLED.beat[0]) * 100)}%`);
    if ((raceT -= dt) < 0) { raceT = 0.12; showSled(); }
    for (const a of actors) if (a.team === 2 && a.seenN !== phaseN) { a.seenN = phaseN; V.burst(a.x, 1.8, a.z); if (a === me) { toast(a.hp === 1 ? '1등으로 도착!' : `${a.hp}등으로 도착!`); [523, 659, 784].forEach((hz, i) => beep(hz, 0.2, i * 0.1)); guide('도착! 친구들을 기다려요'); keys.clear(); } else if (a.hp === 1) toast(`${a.name}, 1등 도착!`); }
    if (!host) return;
    if (phase === 'intro') { if (phaseT >= phaseLen) setPhase('fight', SLED.time); return; }
    for (const a of ranking()) if (a.team === 1 && a.x >= SLED.finish) { a.hp = players().filter(o => o.team === 2).length + 1; a.team = 2; a.goal = null; if (a.hp === 1) gameLeft = min(gameLeft, SLED.rush); showBoard(); }
    const run = players().filter(a => a.team), folks = run.filter(a => !a.bot); if (folks.every(a => a.team === 2)) gameLeft = min(gameLeft, folks.length ? SLED.lastRush : 0);
    if (!run.some(a => a.team === 1) || gameLeft === 0) {
      const list = ranking(); medals = list.slice(0, 3).map(a => a.id); const last = list.length > 1 && folks.length ? list.at(-1) : null; winner = list[0] ? list[0].id + 1 : 0; startIn = 3.8; viewSledOver();
      if (last) { punish(last); tell(last, '꼴찌! 벌칙 선물을 받았어요'); } actors.forEach(a => { a.goal = null; if (a.bot) a.wait = 1; });
    }
  }
  function viewSledOver() {
    const best = byId(winner - 1); state = 'over'; keys.clear(); $('bench').hidden = true; $('sit').close(); clearShots(); showBoard(); V.setHour(2); document.body.dataset.hour = 2; $('timer-item').hidden = true;
    $('banner').hidden = false; $('banner').classList.remove('is-stop'); $('chip').hidden = $('chant').hidden = true; $('order-icon').toggleAttribute('hidden', true);
    $('order').textContent = best ? `1등 ${best.name}!` : '시간 끝!'; guide('꼴찌는 벌칙 선물! 마을로 돌아가 시상식을 해요');
    if (best) V.burst(best.x, 2.2, best.z); [523, 659, 784, 1047].forEach((hz, i) => beep(hz, 0.25, i * 0.13));
  }
  // 카메라: 저수지를 앞에서 내려다보며 옆으로 따라간다. 구경할 때는 1등을, 끝났을 때는 B를 비춘다
  function lookSled(dt) {
    if (mode === 'goal') { lookGoal(dt); return; }
    const lead = me.eye && state === 'play' ? ranking().find(a => a.team === 1) : null, a = lead ?? me, home = state === 'over', x = home ? SLED.finish + 5 : min(SLED.finish + 8, max(SLED.start + 2, a.x + 4)), row = SLED.cz + window.Sled.mid(a.x), z = home ? SLED.cz - 1 : row + max(-11, min(11, (a.z - row) * 0.7)), f = abs(x - V.follow.x) > 45 ? 1 : 1 - Math.exp(-dt * (home ? 3 : 7));
    V.follow.x += (x - V.follow.x) * f; V.follow.z += (z - V.follow.z) * f; V.follow.y += (1.2 - V.follow.y) * f;
  }

  /* ---------- 썰매 축구 ----------
     둥근 빙판에서 공을 밀어 상대 골대에 넣는다. 공은 모두의 화면에서 똑같이 굴리고, 방장이 보낸 자리로 조금씩 맞춘다. 골은 방장이 정한다
     puck 공 (by 마지막으로 건드린 사람) · goals 점수 · scorer 골 넣은 사람 + 1 (자책골이면 음수) */
  const puck = { x: 0, z: GOAL.cz, vx: 0, vz: 0, by: null }; let goals = [0, 0], scorer = 0; const lastGoal = () => goals[0] === GOAL.win - 1 && goals[1] === GOAL.win - 1;
  const ahead = t => t === 1 ? -1 : 1;                      // 이 팀이 공격하는 쪽 (z)
  function joinGoal(a, team) {
    a.team = 0; const n = actors.filter(o => o.team === team).length;
    Object.assign(a, { team, hp: 0, pushAt: 0, pokeT: 9, combo: 0, safe: false, toss: 5 + random() * 8, beat: random() * 0.4, skill: random() }); kickoff(a, n);
  }
  // 우리 편 빙판에 세 명씩 줄지어 선다
  function kickoff(a, n) {
    const s = -ahead(a.team), row = n / 3 | 0; a.x = [0, -4.6, 4.6][n % 3] + (row % 2 ? 2.2 : 0); a.z = GOAL.cz + s * (7.5 + row * 3.6); a.aim = a.dir = a.face = s > 0 ? PI : 0; a.vx = a.vz = a.run = 0; a.goal = null; a.net = null; a.still = 0; a.wait = random() * 0.3; a.warp++;
    if (a.dizzyT > 0) { a.dizzyT = 0; a.spin(false); if (a === me) $('hud').classList.remove('is-dizzy'); }
  }
  function startGoal() {
    unpair(1e4); endUfo(); evenOut(); actors.forEach(a => { a.team = 0; });
    const mixed = actors.map(a => [a, random()]).sort((p, q) => p[1] - q[1]).map(p => p[0]); for (const a of [...mixed.filter(a => !a.bot), ...mixed.filter(a => a.bot)]) joinGoal(a, smaller());
    goals = [0, 0]; scorer = 0; gameLeft = 1; winner = 0; centerBall(); viewPlay(); setPhase('intro', 3.6);
  }
  function centerBall() { Object.assign(puck, { x: 0, z: GOAL.cz, vx: 0, vz: 0, by: null }); }
  function restart() { centerBall(); for (const t of [1, 2]) players().filter(a => a.team === t).sort(() => random() - 0.5).forEach(kickoff); setPhase('intro', GOAL.ready); }
  function viewGoalPlay() {
    V.ring.visible = V.tagger.visible = V.angry.visible = false; $('timer-item').hidden = $('chant').hidden = $('chip').hidden = true;
    course = window.Goal.posts; V.rink.show(); V.rink.place(puck.x, puck.z); V.frame(me.team === 2 ? PI : 0, 0.66, 0.66); V.follow.set(0, 1.2, GOAL.cz);       // 누구나 위쪽 골대로 공격하게 귤팀은 반대편에서 본다
    $('flash').classList.remove('is-on'); void $('flash').offsetWidth; $('flash').classList.add('is-on'); $('banner').classList.remove('is-stop'); $('order-icon').toggleAttribute('hidden', true); lastCount = 0;
    actors.forEach(a => { if (a.bubbleT > 0) a.bubbleT = 0.01; }); guide(me.eye ? EYE_GUIDE : `${TEAMS[me.team] || '우리 팀'}이에요! 위쪽 골대에 넣으세요`); showBoard();
  }
  // 단계가 바뀔 때: 준비(intro), 경기(fight), 골(cheer)
  function viewKick(p) {
    $('banner').hidden = false; lastCount = 0;
    if (p === 'intro') $('order').textContent = lastGoal() ? '마지막 골!' : '준비…';
    else if (p === 'fight') { $('order').textContent = '시작!'; beep(880, 0.3); if (!me.eye) guide(lastGoal() ? '먼저 넣는 팀이 이겨요!' : ''); }
    else {
      const by = byId(abs(scorer) - 1), s = puck.z < GOAL.cz ? -1 : 1; $('order').textContent = `${scorer < 0 ? '자책골!' : '골!'} ${goals[0]} : ${goals[1]}`; for (const x of [-2.4, 0, 2.4]) V.burst(x, 2.4, GOAL.cz + s * GOAL.line); [659, 784, 988, 1319].forEach((hz, i) => beep(hz, 0.22, i * 0.1));
      if (by) toast(scorer < 0 ? `앗, ${by.name}의 자책골…` : `${by.name} 골!`);
    }
    showGoal();
  }
  function showGoal() {
    const on = mode === 'goal' && state === 'play'; $('race').hidden = $('role').hidden = true; $('push').hidden = !on || !!me.eye || !me.team; $('score').hidden = !on || !$('banner').hidden; if (riding()) $('bow').hidden = true;
    for (const a of actors) { const s = riding() && !a.eye; if (s !== a.sat) { a.sat = s; a.sit(s); } a.mark(riding() ? a.team : 0); const tag = on && a === me && a.team > 0; a.hpEl.hidden = !tag; if (tag) { a.hpEl.textContent = '나'; a.hpEl.dataset.team = a.team; } }
    $('team1').textContent = goals[0]; $('team2').textContent = goals[1]; if (on) showCount();
  }
  // 공 차기: 밀기를 눌렀을 때 공이 앞에 있으면 보는 쪽으로 날아간다. 방장이 정하고 친구 화면에서도 먼저 움직인다
  function strike(a, aim) {
    const dx = puck.x - a.x, dz = puck.z - a.z, d = hypot(dx, dz) || 0.01; if (phase !== 'fight' || d > GOAL.reach || (dx * sin(aim) + dz * cos(aim)) / d < 0.25) return;
    // 상대 골대 쪽을 보고 차면 골대로 조금 휘어 준다
    let way = atan2(sin(aim) * 0.8 + dx / d * 0.2, cos(aim) * 0.8 + dz / d * 0.2); const off = turnTo(way, atan2(max(-3.4, min(3.4, puck.x)) - puck.x, GOAL.cz + ahead(a.team) * GOAL.line - puck.z)); if (abs(off) < 0.75) way += off * 0.6;
    puck.vx = puck.vx * 0.5 + sin(way) * GOAL.kick; puck.vz = puck.vz * 0.5 + cos(way) * GOAL.kick; puck.by = a; V.puff(puck.x, 0.9, puck.z); beep(300, 0.09); beep(190, 0.12, 0.03);
  }
  function kick(a) { strike(a, a.aim); if (!host && a === me) Net.toHost({ t: 'kick', d: r2(a.aim) }); }
  // 썰매에 밀리는 공
  function shove(a) {
    const dx = puck.x - a.x, dz = puck.z - a.z, d = hypot(dx, dz) || 0.01, r = GOAL.ball + 0.95; if (d >= r) return; const nx = dx / d, nz = dz / d, v = (a.vx - puck.vx) * nx + (a.vz - puck.vz) * nz;
    puck.x = a.x + nx * r; puck.z = a.z + nz * r; if (v <= 0) return;
    puck.vx += nx * v * GOAL.hit; puck.vz += nz * v * GOAL.hit; puck.by = a; if (mine(a)) { a.vx -= nx * v * 0.25; a.vz -= nz * v * 0.25; } if (v > 2.5) { V.puff(puck.x, 0.8, puck.z); beep(220 + v * 12, 0.08); }
  }
  // 봇: 공에 가까운 한두 명이 쫓고, 한 명은 골대 앞, 나머지는 받을 자리로 간다
  function thinkGoal(a, dt) {
    if (a.eye || phase !== 'fight' || !a.team || a.dizzyT > 0) { a.goal = null; return; }
    const w = ahead(a.team);
    if ((a.wait -= dt) < 0) {
      a.wait = 0.16 + random() * 0.16; const foe = GOAL.cz + w * GOAL.line, home = GOAL.cz - w * GOAL.line, bx = puck.x + puck.vx * 0.35, bz = puck.z + puck.vz * 0.35, mates = players().filter(o => o.team === a.team).sort((p, q) => gap(p, puck) - gap(q, puck)), i = mates.indexOf(a), last = mates.length > 2 ? mates.filter(o => o.bot).sort((p, q) => abs(p.z - home) - abs(q.z - home))[0] : null;
      if (a === last && i > 0) a.goal = [max(-3.4, min(3.4, bx * 0.3)), home + w * (abs(puck.z - home) < 12 ? 3 : 5.5)];
      else if (i < (mates.length > 4 ? 2 : 1) || a === last) {
        // 공 뒤로 돌아가 상대 골대 쪽으로 민다
        const tx = (random() - 0.5) * 4 - bx, tz = foe - bz, l = hypot(tx, tz) || 1, ux = tx / l, uz = tz / l, dx = bx - a.x, dz = bz - a.z, d = hypot(dx, dz) || 1;
        if ((dx * ux + dz * uz) / d > 0.72) a.goal = [bx + ux * 2, bz + uz * 2]; else { const side = dx * uz - dz * ux > 0 ? -1 : 1; a.goal = [bx - ux * 3 + uz * side * 1.9, bz - uz * 3 - ux * side * 1.9]; }
      } else a.goal = [max(-13, min(13, -bx * 0.5 + (i % 2 ? 6 : -6))), max(GOAL.cz - 15, min(GOAL.cz + 15, bz - w * (3 + i * 1.6)))];
    }
    if ((a.beat -= dt) < 0) { a.beat = 0.46 + random() * (0.5 - a.skill * 0.25); const near = gap(a, puck) < GOAL.reach, good = cos(a.aim) * w > -0.1; if (near ? good : a.goal && hypot(a.goal[0] - a.x, a.goal[1] - a.z) > 2.2) push(a); }
    if ((a.toss -= dt) < 0) { a.toss = (8 + random() * 10) * CROWD; const t = players().filter(o => o.team !== a.team && o.guardT <= 0 && gap(o, a) > 2.5 && gap(o, a) < TOSS.range)[0]; if (t) toss(a, t); }
  }
  function tickGoal(dt) {
    phaseT += dt;
    if (phase === 'intro') { const n = Math.ceil(phaseLen - phaseT); if (phaseT > 0.6 && n !== lastCount && n > 0 && n <= 3) { lastCount = n; $('order').textContent = n; beep(620, 0.12); } }
    else if (phase === 'fight' && phaseT > 0.9 && !$('banner').hidden) { $('banner').hidden = true; showGoal(); }
    if ($('score-time').textContent !== ':') $('score-time').textContent = ':';
    const b = clock - me.pushAt, now = canPush(me) && b >= SLED.beat[0] && b <= SLED.beat[1]; $('push').classList.toggle('is-now', now); $('push').classList.toggle('is-cooling', !canPush(me)); $('push').style.setProperty('--beat', `${Math.round(min(1, b / SLED.beat[0]) * 100)}%`);
    if (phase !== 'intro') { if (phase === 'fight') for (const a of actors) if (!a.eye && a.team) shove(a); for (let k = 0; k < 2; k++) if (window.Goal.roll(puck, dt / 2) > 4) beep(420, 0.05); }
    V.rink.place(puck.x, puck.z);
    if (!host) return;
    if (phase === 'intro') { if (phaseT >= phaseLen) setPhase('fight', 20); return; }
    if (phase === 'cheer') { if (phaseT >= phaseLen) { if (max(...goals) >= GOAL.win) endGoal(); else restart(); } return; }
    if (abs(puck.z - GOAL.cz) > GOAL.line + 0.45 && abs(puck.x) < GOAL.mouth) {
      const t = puck.z < GOAL.cz ? 1 : 2; goals[t - 1]++; scorer = puck.by ? (puck.by.team === t ? 1 : -1) * (puck.by.id + 1) : 0; actors.forEach(a => { a.goal = null; }); setPhase('cheer', GOAL.cheer); return;
    }
    const left = t => players().some(a => a.team === t); if (!players().some(a => !a.bot) || !left(1) || !left(2)) { endGoal(); return; }
  }
  function endGoal() {
    winner = goals[0] > goals[1] ? 1 : goals[1] > goals[0] ? 2 : 0; startIn = 3.8; viewGoalOver(); const lost = winner ? players().filter(a => a.team === 3 - winner) : [];
    lost.forEach(a => { punish(a); tell(a, '졌어요… 벌칙 선물을 받았어요'); }); actors.forEach(a => { a.goal = null; if (a.bot) a.wait = 1; });
  }
  function viewGoalOver() {
    state = 'over'; keys.clear(); $('bench').hidden = true; $('sit').close(); clearShots(); V.setHour(2); document.body.dataset.hour = 2; $('timer-item').hidden = true; $('banner').hidden = false; $('banner').classList.remove('is-stop'); $('chip').hidden = $('chant').hidden = true; $('order-icon').toggleAttribute('hidden', true); showBoard();
    $('order').textContent = winner ? `${goals[0]} : ${goals[1]} ${TEAMS[winner]} 승리!` : `${goals[0]} : ${goals[1]} 비겼어요!`; guide(winner ? '이긴 팀은 금 트로피, 진 팀은 벌칙 선물!' : '이제 단체사진을 찍어요');
    actors.filter(a => winner && a.team === winner).forEach(a => V.burst(a.x, 2, a.z)); [523, 659, 784, 1047].forEach((hz, i) => beep(hz, 0.25, i * 0.13));
  }
  // 친구 화면: 방장이 보낸 공과 점수
  function readGoal(s) {
    if (Array.isArray(s.gs)) { const [a, b, c] = s.gs.map(v => num(v, -99, 99) | 0); scorer = c; if (a !== goals[0] || b !== goals[1]) { goals = [a, b]; if (state === 'play') showGoal(); } }
    if (!Array.isArray(s.bl)) return; const [x, z, vx, vz] = s.bl.map((v, i) => num(v, i > 1 ? -60 : -300, i > 1 ? 60 : 300) ?? 0), ex = x + vx * 0.05 - puck.x, ez = z + vz * 0.05 - puck.z, far = hypot(ex, ez) > 4 || s.ph !== 'fight', k = far ? 1 : 0.35;
    puck.x += ex * k; puck.z += ez * k; puck.vx += (vx - puck.vx) * (far ? 1 : 0.6); puck.vz += (vz - puck.vz) * (far ? 1 : 0.6);
  }
  // 카메라: 나와 공 사이를 비춘다
  function lookGoal(dt) {
    const w = me.eye ? 0 : 0.5, x = max(-8, min(8, puck.x * (1 - w) + me.x * w)), z = GOAL.cz + max(-13, min(13, (puck.z - GOAL.cz) * (1 - w) + (me.z - GOAL.cz) * w)), f = abs(z - V.follow.z) > 60 ? 1 : 1 - Math.exp(-dt * 4);
    V.follow.x += (x - V.follow.x) * f; V.follow.z += (z - V.follow.z) * f; V.follow.y += (1.2 - V.follow.y) * f;
  }
  /* ---------- 집으로 ----------
     사과박스를 이고 할머니 댁까지 뛰는 S자 장애물 달리기. 코스는 home.js. 각자 자기 캐릭터를 움직이고 부딪힌 것도 자기 화면에서 판정한다. 사과, 개, 호랑이, 등수는 방장이 정한다
     team 1 뛰는 중, 2 도착 · hp 남은 사과 · h 발 높이, vh 위아래 빠르기 · fl 날아가는 중 · fin 도착한 시간
     s 출발해서 온 거리 · flip 귀신에게 홀려 거꾸로 가는 남은 시간 · swim 강에 떠내려가는 중
     road.t 달린 시간(신호, 차, 돌, 귀신, 눈덩이가 모두 이 시간을 따른다) · dog, tiger { x, z, dir, run, stun 기절해 있을 남은 시간, hits 맞은 횟수 } · drop 떨어진 사과 [x, z, 높이, 지난 시간] */
  const HOME = window.Home.RULE, H = window.Home, beast = (x, z) => ({ x, z, dir: 0, run: 0, stun: 0, hits: 0, cool: 0, side: 1 }), road = { t: 0, dog: beast(0, 0), tiger: beast(0, 0), drop: [] };
  const homing = () => playing('home'), result = a => a.fin - a.hp * HOME.bonus, homeRank = () => players().filter(a => a.team).sort((p, q) => (q.team - p.team) || (p.team === 2 ? result(p) - result(q) : (q.s ?? 0) - (p.s ?? 0)));
  function joinHome(a, i) { Object.assign(a, { team: 1, hp: HOME.apples, fin: 0, run: 0, vx: 0, vz: 0, goal: null, still: 0, net: null, safe: false, toss: 5 + random() * 8, wait: random() * 0.5, skill: random(), h: 0, vh: 0, fl: null, flip: 0, swim: false, lane: (random() * 2 - 1) * 2 }); const p = H.point(7 - (i / 3 | 0) * 1.6, [-2, 0, 2][i % 3]); a.x = p.x; a.z = p.z; a.s = 7; a.dir = a.face = PI / 2; a.warp++; }
  function toGranny(a) { const p = H.point(H.FINISH + 2 + a.id % 3 * 1.4, [-2, 0, 2][a.id % 3]); a.x = p.x; a.z = p.z; a.h = HOME.high; a.vx = a.vz = a.vh = 0; a.fl = null; a.goal = null; a.net = null; a.dir = a.face = PI / 2; a.warp++; }
  function startHome() {
    unpair(1e4); endUfo(); { const p = H.point(H.TIGER.s); Object.assign(road, { t: 0, drop: [], dog: beast(H.DOG.x, H.DOG.z), tiger: beast(p.x, p.z) }); }
    actors.map(a => [a, random()]).sort((p, q) => p[1] - q[1]).forEach(([a], i) => joinHome(a, i)); gameLeft = HOME.time; winner = 0; medals = []; viewPlay(); setPhase('intro', 3.6);
  }
  function viewHomePlay() {
    V.ring.visible = V.tagger.visible = V.angry.visible = false; $('timer-item').hidden = $('chant').hidden = $('chip').hidden = true; V.home.show(); V.setHour(2, true); document.body.dataset.hour = 2; V.frame(0, 0.8, 0.82); V.follow.set(me.x + 3, 1.2, me.z - 2); $('hud').classList.remove('is-flip');
    $('flash').classList.remove('is-on'); void $('flash').offsetWidth; $('flash').classList.add('is-on'); $('banner').hidden = false; $('banner').classList.remove('is-stop'); $('order-icon').toggleAttribute('hidden', true); $('order').textContent = '준비…'; raceT = 0; lastCount = 0;
    actors.forEach(a => { if (a.bubbleT > 0) a.bubbleT = 0.01; }); guide(me.eye ? EYE_GUIDE : GAMES.home.rule); showBoard();
  }
  // 머리에 인 사과박스
  function holdBox(a, n) { if (n < 0 && !a.crateG) return; if (!a.crateG) { a.crateG = V.home.crate(); a.body.add(a.crateG); } a.crateG.visible = n >= 0; if (n >= 0) { a.crateG.position.y = 4.42 + a.extra; a.crateG.userData.show(n); } }
  function showHome() {
    const on = mode === 'home' && state === 'play', racing = on && phase === 'fight' && $('banner').hidden; $('push').hidden = true; $('race').hidden = !racing; $('jump').hidden = !on || !!me.eye || me.team !== 1; if (homing()) $('bow').hidden = true;
    $('role').hidden = !racing; $('role').dataset.role = 'sled'; const list = homeRank(), i = list.indexOf(me);
    for (const a of actors) { holdBox(a, homing() && a.team ? a.hp : -1); a.mark(homing() && a === me && a.team === 1 ? 3 : 0); const text = homing() && a.team === 2 ? '도착' : racing && a === list[0] && a.team === 1 ? '👑' : ''; a.hpEl.hidden = !text; if (a.hpEl.textContent !== text) a.hpEl.textContent = text; a.hpEl.dataset.team = 'cash'; }
    if (!on) { document.querySelectorAll('.race__dot').forEach(d => d.remove()); return; }
    $('role-text').textContent = me.eye ? '구경 중' : `🍎 ${me.hp} · ${me.team === 2 ? '도착!' : `${i + 1}등`}`; showCount();
    const dots = new Map([...document.querySelectorAll('.race__dot')].map(d => [+d.dataset.id, d])); if (!racing) return;
    for (const a of list) { let d = dots.get(a.id); dots.delete(a.id); if (!d) { d = document.createElement('i'); d.className = 'race__dot'; d.dataset.id = a.id; $('race').append(d); } d.classList.toggle('is-me', a === me); d.style.left = `${min(1, max(0, (a.s ?? 0) / H.FINISH)) * 100}%`; } dots.forEach(d => d.remove());
  }
  const canJump = a => homing() && state === 'play' && phase === 'fight' && a.team === 1 && !a.eye && !a.fl && a.dizzyT <= 0;
  function jump(a) { if (!canJump(a) || a.swim || a.h > H.ground(a.x, a.z, road.t) + 0.12) return; a.vh = HOME.jump; a.h += 0.05; V.puff(a.x, max(0, a.h) + 0.1, a.z); if (a === me) { beep(420, 0.07); beep(640, 0.09, 0.05); } }
  function askJump() { if (me.eye && state === 'play') { toast('구경 중이에요'); return; } jump(me); }
  $('jump').addEventListener('pointerdown', e => { e.preventDefault(); askJump(); }); $('jump').addEventListener('click', e => { if (!e.detail) askJump(); $('jump').blur(); });
  // 날아가기: 차에 치이거나 물에 빠졌을 때 정해진 자리로 포물선을 그리며 간다
  function fling(a, x, z, high, len, spins = 2) { a.fl = { x0: a.x, z0: a.z, h0: a.h, x1: x, z1: z, h1: max(0, H.ground(x, z, road.t)), t: 0, len, high, spins }; a.vx = a.vz = a.vh = 0; a.goal = null; a.shake = 0.3; }
  // 다쳤다: 사과가 하나 떨어진다. 자기 화면에서 판정하고 방장에게 알린다
  function hurt(a, say) { a.guardT = HOME.guard; if (a === me) { beep(170, 0.2); beep(120, 0.25, 0.06); toast(a.hp > 0 ? `${say} 사과를 떨어뜨렸어요` : say); } if (host) loseApple(a); else Net.toHost({ t: 'ouch' }); }
  function loseApple(a) {
    if (a.hp <= 0 || a.team !== 1 || clock - (a.lostAt ?? -9) < 0.5) return; a.lostAt = clock; a.hp--; if (a.swim) { showBoard(); return; } const p = H.point(max(1, (a.s ?? 1) - 1.4 - random() * 1.4), (random() - 0.5) * 5), x = p.x, z = p.z, y = H.ground(x, z, road.t);
    if (y > -0.3) { road.drop.push([x, z, max(0, y), 0]); if (road.drop.length > 12) road.drop.shift(); } showBoard();
  }
  function homeRun(a, dt) {
    const run = state === 'play' && phase === 'fight' && a.team === 1, free = a.eye || a.team === 2, t = road.t; a.h ??= 0; a.vh ??= 0;
    if (a.flip > 0 && (a.flip = max(0, a.flip - dt)) === 0 && a === me) { $('hud').classList.remove('is-flip'); toast('정신이 돌아왔어요!'); }
    if (a.fl) {
      const f = a.fl; f.t = min(1, f.t + dt / f.len); a.x = f.x0 + (f.x1 - f.x0) * f.t; a.z = f.z0 + (f.z1 - f.z0) * f.t; a.h = f.h0 + (f.h1 - f.h0) * f.t + sin(f.t * PI) * f.high; a.trying = true; a.step = a.h; a.vx = a.vz = 0; pose(a, dt, 0, 0, false); if (f.spins) a.root.rotation.y = a.dir + f.t * PI * 2 * f.spins;
      if (f.t >= 1) { a.fl = null; a.vh = 0; V.puff(a.x, a.h + 0.2, a.z, true); if (a === me) beep(240, 0.1); } a.s = f.keep ?? H.near(a.x, a.z).s; return;
    }
    let ix = 0, iz = 0; const able = (run || free && state === 'play') && a.dizzyT <= 0; if (a.dizzyT > 0) { a.sway += dt; a.goal = null; }
    if (able) { if (a === me && steering() && !busy()) { const [sx, sy] = heading(), c = cos(V.facing), s = sin(V.facing); ix = sx * c + sy * s; iz = sy * c - sx * s; } else if (a.goal) { ix = a.goal[0] - a.x; iz = a.goal[1] - a.z; if (hypot(ix, iz) < 0.3) { a.goal = null; ix = iz = 0; } } if (a.flip > 0) { ix = -ix; iz = -iz; } }
    const d = hypot(ix, iz);
    if (a.swim) { swim(a, dt, d ? ix / d : 0, d ? iz / d : 0); return; }
    const g0 = H.ground(a.x, a.z, t), air = a.h > g0 + 0.15, up = a.z - HOME.cz < -16 && a.x < H.HILL[0] && a.x > H.HILL[1], sp = (HOME.speed - (run ? a.hp * HOME.heavy : 0)) * (up && ix < 0 ? HOME.slope : 1) * (a.bot ? 0.9 + a.skill * 0.1 : 1), k = min(1, dt * (air ? 5 : 11)); a.trying = d > 0;
    a.vx += ((d ? ix / d * sp : 0) - a.vx) * k; a.vz += ((d ? iz / d * sp : 0) - a.vz) * k; a.x += a.vx * dt; a.z += a.vz * dt;
    // 서로 밀치기
    for (const o of actors) if (o !== a && !o.eye && !o.fl && abs((o.h ?? 0) - a.h) < 2) { const dx = a.x - o.x, dz = a.z - o.z, q = hypot(dx, dz) || 0.01; if (q < 1.1) { const p = (1.1 - q) * (mine(o) ? 0.5 : 0.7); a.x += dx / q * p; a.z += dz / q * p; if (run) { a.vx += dx / q * 1.4; a.vz += dz / q * 1.4; } } }
    if (a.h < 1.7) for (const c of H.cars(t)) if (abs(c.v) < 1.5) { const dx = a.x - c.x, dz = a.z - c.z; if (abs(dx) < 1.55 && abs(dz) < 2.65) { if (1.55 - abs(dx) < 2.65 - abs(dz)) a.x = c.x + 1.55 * (dx < 0 ? -1 : 1); else a.z = c.z + 2.65 * (dz < 0 ? -1 : 1); } }
    // 길 밖은 풀밭이라 못 나간다. 강과 앞쪽 강둑만 열려 있다
    let n = H.near(a.x, a.z); const edge = HOME.W - 0.25; if (n.far > edge && !(run && H.inRiver(a.x, a.z))) { const p = H.point(n.s, max(-edge, min(edge, n.d))); a.x = p.x; a.z = p.z; n = H.near(a.x, a.z); }
    if (free) { if (n.s < H.FINISH + 1) { const p = H.point(H.FINISH + 1, n.d); a.x = p.x; a.z = p.z; } } else if (run) a.s = n.s;
    const g = H.ground(a.x, a.z, t); a.vh -= HOME.fall * dt; a.h += a.vh * dt; if (a.h <= g && a.h > g - 0.75) { if (a.vh < -9) V.puff(a.x, g + 0.1, a.z); a.h = g; a.vh = 0; } else if (up && !air && a.vh < 0) { a.h = g; a.vh = 0; }
    a.step = a.h; a.up = 0; pose(a, dt, d, atan2(ix, iz), false); a.root.position.y = 0.05 + a.h; if (run) snag(a, t);
  }
  // 강에 빠졌다: 물살에 떠내려간다. 앞쪽 강둑으로 헤엄쳐 나오거나, 판 끝까지 가면 징검다리 앞으로 돌아온다
  function swim(a, dt, ix, iz) {
    a.swimT = (a.swimT ?? 0) + dt; a.vx += (HOME.flow + ix * 1.2 - a.vx) * min(1, dt * 2.5); a.vz += (iz * HOME.swim - a.vz) * min(1, dt * 6); a.x += a.vx * dt; a.z = max(HOME.cz - 4.3, a.z + a.vz * dt); a.vh = 0; a.h += (-1.35 + sin(clock * 5 + a.id) * 0.12 - a.h) * min(1, dt * 8); a.step = a.h; a.trying = true;
    const bank = a.z - HOME.cz > H.RIVER - 0.35; if (bank && a.x < 18.5) { a.swim = false; a.vx *= 0.2; a.h = 0; a.z = HOME.cz + H.RIVER + 0.25; V.puff(a.x, 0.3, a.z); if (a === me) { beep(520, 0.1); toast('기어나왔어요! 징검다리로 돌아가세요'); } a.s = H.near(a.x, a.z).s; return; } if (bank) a.z = HOME.cz + H.RIVER - 0.35;
    pose(a, dt, 1, PI / 2, false); a.root.position.y = 0.05 + a.h; a.body.rotation.z = sin(clock * 4 + a.id) * 0.25; a.root.rotation.y = a.dir + a.swimT * 1.6; a.s = H.at(10, 0.2);
    if (a.x > HOME.X - 1.5) { a.swim = false; V.pop(a.x, 0.2, a.z); const p = H.point(H.at(9, 0.75), (random() - 0.5) * 3); a.x = p.x; a.z = p.z; a.h = 9; a.vh = 0; a.vx = a.vz = 0; a.fl = { x0: p.x, z0: p.z, h0: 9, x1: p.x, z1: p.z, h1: 0, t: 0, len: 0.7, high: 0, spins: 1 }; a.guardT = HOME.guard; if (a === me) toast('끝까지 떠내려가서 징검다리로 돌아왔어요'); }
  }
  // 부딪히고 빠지는 것들
  function snag(a, t) {
    const q = a.z - HOME.cz; if (a.h < -0.5 && abs(q) < H.RIVER + 0.3) { V.pop(a.x, 0.1, a.z); a.swimT = 0; hurt(a, '풍덩!'); a.swim = true; if (a === me) { beep(900, 0.08); toast(`풍덩! ${Touch.on !== undefined && document.documentElement.classList.contains('is-touch') ? '조이스틱' : '방향키'}로 앞쪽 강둑까지 헤엄치세요`); } return; }
    if (a.h < -2.6) { hurt(a, '으아악!'); const p = H.point(H.at(13, 0.6), 0); fling(a, p.x, p.z, 4.5, 1.1, 2); return; }
    const low = a.h - max(0, H.ground(a.x, a.z, t)) < 0.35, n = low ? H.near(a.x, a.z) : null;
    if (low && !a.bot && n.d > H.TRAP.from && abs(n.s - H.TRAP.s) < H.TRAP.long) { const p = H.point(H.TRAP.to, 0); fling(a, p.x, p.z, 7, 1.3, 3); a.guardT = 0.8; if (a === me) { toast('지름길인 줄 알았죠? 뒤로 돌아가요!'); beep(880, 0.1); beep(440, 0.2, 0.1); } return; }
    if (low && !(a.flip > 0)) for (const g of H.ghosts(t)) if (hypot(a.x - g.x, a.z - g.z) < 1.35) { a.flip = HOME.flip; a.shake = 0.4; if (a === me) { $('hud').classList.add('is-flip'); toast('귀신한테 홀렸어요! 방향이 거꾸로예요'); beep(1200, 0.3); beep(700, 0.4, 0.15); } else if (a.bot && host) speak(a, '으악 귀신이다!'); return; }
    if (a.guardT > 0) return;
    if (q > 16 && a.h < 1.8) for (const c of H.cars(t)) if (abs(c.v) >= 1.5 && abs(a.x - c.x) < 1.45 && abs(a.z - c.z) < 2.6) { V.pop(a.x, 1.4, a.z); hurt(a, '빵빵! 치였어요!'); const p = H.point(5, (random() - 0.5) * 4); fling(a, p.x, p.z, 6, 1.15, 3); return; }
    for (const b of H.balls(t)) if (b.r > 0.6 && hypot(a.x - b.x, a.z - b.z) < b.r + 0.4 && abs(a.h + 0.8 - b.y) < 1.5) { V.puff(a.x, a.h + 1, a.z, true); hurt(a, '짚더미에 깔렸어요!'); const p = H.point(H.at(17, 0.4), 0); fling(a, p.x, p.z, 3, 1, 3); return; }
    if (low) for (const b of H.BANANAS) if (hypot(a.x - b.x, a.z - b.z) < 0.75) { hurt(a, '바나나 껍질!'); const p = H.point(max(1, a.s - 5), n.d * 0.5); fling(a, p.x, p.z, 1.6, 0.8, 2); return; }
  }
  // 간식에 맞거나 개에게 물렸다 (방장)
  function homeHit(a, say) { stagger(a); tellAll({ t: 'hit', i: a.id }); a.guardT = HOME.guard; if (say) tell(a, say); loseApple(a); }
  function tickBeasts(dt) {
    const open = players().filter(a => a.team === 1 && !a.fl && !a.swim && a.guardT <= 0 && a.dizzyT <= 0 && (a.h ?? 0) < 1.5), step = (b, x, z, v) => { const dx = x - b.x, dz = z - b.z, n = hypot(dx, dz), s = min(n, v * dt); b.run = n > 0.08 ? 1 : 0; if (n > 0.02) { b.x += dx / n * s; b.z += dz / n * s; } if (n > 0.08) b.dir = atan2(dx, dz); return n; };
    for (const b of [road.dog, road.tiger]) { b.stun = max(0, b.stun - dt); b.cool = max(0, b.cool - dt); }
    // 개: 목줄이 닿는 데까지 쫓아온다
    const d = road.dog, D = H.DOG; if (d.stun <= 0) {
      const prey = d.cool > 0 ? null : open.filter(a => hypot(a.x - D.x, a.z - D.z) < D.leash + 0.6).sort((p, q) => gap(p, d) - gap(q, d))[0]; let x = prey?.x ?? D.x, z = prey?.z ?? D.z; const far = hypot(x - D.x, z - D.z); if (far > D.leash) { x = D.x + (x - D.x) / far * D.leash; z = D.z + (z - D.z) / far * D.leash; } step(d, x, z, prey ? 6.4 : 3); if (prey) d.dir = atan2(prey.x - d.x, prey.z - d.z);
      if (prey && gap(prey, d) < 1.35) { d.cool = 1.1; homeHit(prey, '왈왈! 물렸어요. 간식을 던져 기절시키세요'); shoveBack(prey, H.at(4, 0.7)); }
    }
    // 호랑이: 길을 막고 어슬렁거리다 가까이 오면 덤빈다
    const T = road.tiger, K = H.TIGER; if (T.stun <= 0) {
      const prey = open.filter(a => a.s > K.from - 1 && a.s < K.till).sort((p, q) => gap(p, T) - gap(q, T))[0]; if (prey) { const s = max(K.from, min(K.till, prey.s)), p = H.point(s, max(-2.4, min(2.4, H.near(prey.x, prey.z).d))); step(T, p.x, p.z, 6); T.dir = atan2(prey.x - T.x, prey.z - T.z); } else { const p = H.point(K.s, T.side * 2.2); if (step(T, p.x, p.z, 2.4) < 0.1) T.side *= -1; }
      if (prey && gap(prey, T) < 1.9) { homeHit(prey, '어흥! 멀리서 간식을 3번 맞히면 기절해요'); shoveBack(prey, H.at(15, 0.35)); }
    }
  }
  // 방장이 뒤로 내던진다. 친구 화면에도 똑같이 날아가게 알린다
  function shoveBack(a, s) { const p = H.point(s, (random() - 0.5) * 3); if (mine(a)) { a.dizzyT = 0; a.spin(false); if (a === me) $('hud').classList.remove('is-dizzy'); fling(a, p.x, p.z, 3.4, 0.9, 2); } else Net.send(a.uid, { t: 'hurl', x: r2(p.x), z: r2(p.z) }); }
  // 던진 간식이 개나 호랑이에 맞았다
  function pelt(x, z, by) {
    for (const [b, r, need, sec, name] of [[road.dog, 1.5, 1, HOME.dog, '개'], [road.tiger, 2, HOME.hits, HOME.tiger, '호랑이']]) if (b.stun <= 0 && hypot(b.x - x, b.z - z) < r) { if (host) { b.hits++; if (b.hits >= need) { b.hits = 0; b.stun = sec; for (const a of players()) if (a.team === 1 && hypot(a.x - b.x, a.z - b.z) < 14) tell(a, `${name} 기절! 지금이에요`); } else if (by) tell(by, `${name} ${b.hits}/${need}`); } return true; }
    return false;
  }
  const beastAt = a => [road.dog, road.tiger].filter(b => b.stun <= 0 && gap(a, b) < HOME.range).sort((p, q) => gap(a, p) - gap(a, q))[0];
  // 봇: 구간마다 다르게 움직인다
  function thinkHome(a, dt) {
    if (a.eye || phase !== 'fight' || a.team !== 1 || a.dizzyT > 0 || a.fl) { if (a.team === 2) a.goal = null; return; }
    if (a.swim) { a.goal = a.skill > 0.35 ? [a.x + 1, HOME.cz + 8] : null; return; }
    const t = road.t, s = a.s ?? 1; if ((a.toss -= dt) < 0) { a.toss = (8 + random() * 9) * CROWD; const v = players().filter(o => o !== a && o.team === 1 && o.guardT <= 0 && !o.swim && gap(o, a) > 2 && gap(o, a) < TOSS.range)[0]; if (v) toss(a, v); }
    if (abs(a.x + 24) < 3.6 && abs(a.z - HOME.cz) < H.RIVER + 0.9 && s > H.at(10, -0.05) && s < H.at(10, 0.93)) {       // 징검다리: 다음 줄에서 안 가라앉은 돌로 뛴다
      a.goal = null; if ((a.wait -= dt) > 0) return; const on = H.STONES.find(q => hypot(q.x - a.x, q.z - a.z) < q.r + 0.3), row = on ? on.row + 1 : 0; a.wait = 0.25 + random() * (0.8 - a.skill * 0.5);
      if (row > 2) { fling(a, max(-26.5, min(-21.5, a.x)), HOME.cz - H.RIVER - 1.7, 1.3, 0.6, 0); return; } const q = H.STONES.filter(q => q.row === row && H.stoneY(q, t + 0.6) > -0.1 && H.stoneY(q, t + 1.5) > -0.3).sort((p, q) => abs(p.x - a.x) - abs(q.x - a.x))[0]; if (!q) return; const miss = random() < 0.12; fling(a, q.x + (miss ? 1.35 : 0), q.z, 1.2, 0.6, 0); if (miss) a.fl.h1 = -0.7; return;
    }
    if (a.z > HOME.cz + 4.5 && a.z < HOME.cz + 7.6 && a.x > -20.5 && a.x < 20) { const p = H.point(H.at(9, 0.8)); a.goal = [p.x, p.z + 0.4]; return; }                     // 헤엄쳐 나온 강둑에서 징검다리로 돌아간다
    if ((a.wait -= dt) > 0) return; a.wait = 0.12 + random() * 0.1; const go = (to, d) => { const p = H.point(min(H.total, to), max(-2.8, min(2.8, d))); a.goal = [p.x, p.z]; }, hold = () => { a.goal = null; }, now = H.near(a.x, a.z).d;
    if (s > H.at(2, -0.12) && s < H.at(2, 0.05)) { const L = H.light(t); if (!(L.go && L.left > 2.3) && !(a.skill > 0.6 && [0.3, 0.6, 0.9, 1.2, 1.6].every(q => H.cars(t + q).every(c => abs(c.x - (a.x + q * 4.8)) > 2.2 || abs(c.z - a.z) > 3.8)))) return hold(); }
    for (const [b, stop, end] of [[road.dog, H.at(5) - 7.4, H.at(5) + 6.5], [road.tiger, H.TIGER.from - 2.6, H.TIGER.till + 0.5]]) if (s > stop && s < end && b.stun <= 0) { if (s < stop + 1.6) { hold(); if (a.cool <= 0 && gap(a, b) < HOME.range && random() < 0.3) toss(a); return; } return go(s < (stop + end) / 2 ? stop + 0.6 : end + 2, now); }
    let d = a.lane; if (s > H.EDGE[2] - 3 && s < H.EDGE[3]) { const b = H.BANANAS.map(p => H.near(p.x, p.z)).filter(p => p.s > s - 0.3 && p.s < s + 4)[0]; if (b && a.skill > 0.15) d = b.d > 0 ? b.d - 1.9 : b.d + 1.9; }
    if (s > H.EDGE[8]) d = a.lane * 0.8; if (s > H.EDGE[12] && s < H.EDGE[14]) { d = a.id % 2 ? 1.75 : -1.75; if (s > H.at(14, -0.15) && s < H.at(14, 0.1) && abs(now - d) > 0.3) return go(s, d); } if (s > H.EDGE[16] - 1 && s < H.EDGE[19]) d = 2.75;
    go(s + 2.4, d);
  }
  function tickHome(dt) {
    phaseT += dt; if (phase === 'fight') { gameLeft = max(0, gameLeft - dt); road.t += dt; }
    if (phase === 'intro') { const n = Math.ceil(phaseLen - phaseT); if (n !== lastCount && n > 0 && n <= 3) { lastCount = n; $('order').textContent = n; beep(620, 0.12); } } else if (phaseT < 1) $('order').textContent = '출발!'; else if (!$('banner').hidden) { $('banner').hidden = true; raceT = 0; showBoard(); }
    const s = Math.ceil(gameLeft), t = `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; if ($('role-time').textContent !== t) $('role-time').textContent = t; if ((raceT -= dt) < 0) { raceT = 0.15; showHome(); }
    for (const d of road.drop) d[3] += dt; road.glad = actors.some(a => hypot(a.x - H.PET.x, a.z - H.PET.z) < H.PET.near); V.home.update(road, clock);
    for (const a of actors) if (a.team === 2 && a.seenN !== phaseN) { a.seenN = phaseN; V.burst(a.x, a.h + 1.8, a.z); if (a === me) { toast(`도착! ${a.fin.toFixed(1)}초에서 사과 ${a.hp}개로 ${a.hp * HOME.bonus}초 깎았어요`); [523, 659, 784].forEach((hz, i) => beep(hz, 0.2, i * 0.1)); guide('할머니 댁에 도착! 친구들을 기다려요'); keys.clear(); a.flip = 0; $('hud').classList.remove('is-flip'); } }
    if (!host) return; if (phase === 'intro') { if (phaseT >= phaseLen) setPhase('fight', 20); return; }
    tickBeasts(dt); const run = players().filter(a => a.team), folks = run.filter(a => !a.bot);
    road.drop = road.drop.filter(d => { if (d[3] > 14) return false; const a = d[3] > 1 && run.find(a => a.team === 1 && !a.fl && !a.swim && a.dizzyT <= 0 && a.hp < HOME.most && abs((a.h ?? 0) - d[2]) < 1 && hypot(a.x - d[0], a.z - d[1]) < 1.15); if (!a) return true; a.hp++; tell(a, '사과를 주웠어요'); showBoard(); return false; });
    for (const a of run) if (a.team === 1 && (a.s ?? 0) >= H.FINISH && (a.h ?? 0) > HOME.high - 0.5) { a.team = 2; a.fin = road.t; a.goal = null; if (run.filter(o => o.team === 2).length === 1) gameLeft = min(gameLeft, HOME.rush); showBoard(); }
    if (folks.every(a => a.team === 2)) gameLeft = min(gameLeft, folks.length ? HOME.lastRush : 0);
    if (!run.some(a => a.team === 1) || gameLeft === 0) {
      const list = homeRank(); medals = list.slice(0, 3).map(a => a.id); const last = list.length > 1 && folks.length ? list.at(-1) : null; winner = list[0] ? list[0].id + 1 : 0; startIn = 3.8; viewHomeOver(); if (last) { punish(last); tell(last, '꼴찌! 벌칙 선물을 받았어요'); } actors.forEach(a => { a.goal = null; if (a.bot) a.wait = 1; });
    }
  }
  function viewHomeOver() {
    const best = byId(winner - 1); state = 'over'; keys.clear(); $('bench').hidden = true; $('sit').close(); clearShots(); showBoard(); V.setHour(2); document.body.dataset.hour = 2; $('timer-item').hidden = true; $('banner').hidden = false; $('banner').classList.remove('is-stop'); $('chip').hidden = $('chant').hidden = true; $('order-icon').toggleAttribute('hidden', true);
    $('order').textContent = best ? `1등 ${best.name}!` : '시간 끝!'; guide('사과가 많으면 순위가 뒤집혀요! 마을에서 시상식을 해요'); if (best) V.burst(best.x, (best.h ?? 0) + 2.2, best.z); [523, 659, 784, 1047].forEach((hz, i) => beep(hz, 0.25, i * 0.13));
  }
  const homeSnap = () => { const b = o => [r2(o.x), r2(o.z), r2(o.dir), o.run, r2(o.stun), o.hits]; return [r2(road.t), b(road.dog), b(road.tiger), road.drop.map(d => d.map(r2)), actors.map(a => [a.id, r2(a.h ?? 0), r2(a.fin ?? 0), r2(a.s ?? 0)])]; };
  function readHome(s) {
    const y = s.hm; if (!Array.isArray(y) || y.length < 5) return; const n = (v, lo, hi) => num(v, lo, hi) ?? 0, t = n(y[0], 0, 999); road.t = abs(t - road.t) > 0.3 ? t : road.t + (t - road.t) * 0.2;
    [road.dog, road.tiger].forEach((b, i) => { const v = y[i + 1]; if (!Array.isArray(v)) return; const x = n(v[0], -60, 60), z = n(v[1], 0, 400), k = hypot(x - b.x, z - b.z) > 6 ? 1 : 0.55; b.x += (x - b.x) * k; b.z += (z - b.z) * k; b.dir = n(v[2], -10, 10); b.run = v[3] ? 1 : 0; b.stun = n(v[4], 0, 9); b.hits = n(v[5], 0, 9); });
    if (Array.isArray(y[3])) road.drop = y[3].slice(0, 12).filter(Array.isArray).map(d => [n(d[0], -99, 99), n(d[1], 0, 400), n(d[2], 0, 9), n(d[3], 0, 99)]); if (Array.isArray(y[4])) for (const e of y[4].slice(0, ROOM)) { const a = Array.isArray(e) && byId(e[0]); if (!a) continue; a.netH = n(e[1], -12, 20); a.fin = n(e[2], 0, 999); if (a !== me) a.s = n(e[3], 0, 400); }
  }
  function lookHome(dt) {
    const lead = me.eye && state === 'play' ? homeRank().find(a => a.team === 1) : null, a = lead ?? me, x = max(-HOME.X + 11, min(HOME.X - 11, a.x)), z = HOME.cz + max(-HOME.Z + 9, min(HOME.Z - 9, a.z - HOME.cz - 2)), f = hypot(x - V.follow.x, z - V.follow.z) > 60 ? 1 : 1 - Math.exp(-dt * 5); V.follow.x += (x - V.follow.x) * f; V.follow.z += (z - V.follow.z) * f; V.follow.y += (1.2 + max(0, min(HOME.high, a.h ?? 0)) - V.follow.y) * f * 0.6;
  }
  // 놀이 화면으로 바꾸기. 모두의 화면에서 부른다
  function viewPlay() {
    state = 'play'; $('actions').hidden = true; keys.clear(); $('reveal').close(); idle = idle >= GAME.awayStart ? GAME.away : 0; actors.forEach(showEye); showCount();
    if (mode !== 'rose') { V.setHour(1); document.body.dataset.hour = 1; actors.forEach(endBow); (mode === 'home' ? viewHomePlay : mode === 'goal' ? viewGoalPlay : mode === 'sled' ? viewSledPlay : mode === 'tag' ? viewTagPlay : mode === 'snow' ? viewSnowPlay : viewLuckPlay)(); return; }
    V.ring.visible = V.tagger.visible = true; V.setHour(1); document.body.dataset.hour = 1; V.faceTo(atan2(me.x, me.z), 0.78);
    $('timer-item').hidden = false; $('banner').hidden = false;
    guide(me.eye ? EYE_GUIDE : '"멈춰!"에 움직이면 걸려요. 전구 원 안으로 모이세요'); showCount();
  }
  function setPhase(p, len) {
    phaseN++; phase = p; phaseT = 0; phaseLen = len; shown = 0;
    if (mode === 'goal') { viewKick(p); return; }
    if (mode !== 'rose') { if (p === 'fight') { beep(880, 0.3); if (!me.eye) guide(''); if (mode !== 'sled' && mode !== 'home') toast(mode === 'tag' ? me.team === 1 ? '시작! 친구를 잡으세요' : '도망쳐요! 잡힐 것 같으면 F로 얼음' : mode === 'snow' ? '시작! Space로 던지세요' : '시작! Space로 큰절하세요'); } return; }
    const stop = p === 'watch';
    $('banner').classList.toggle('is-stop', stop); $('hud').classList.toggle('is-stop', stop && !me.safe && !me.eye); $('chip').hidden = true;
    $('chant').hidden = p !== 'chant'; $('order').textContent = p === 'intro' ? '준비…' : stop ? '멈춰!' : ''; $('order-icon').toggleAttribute('hidden', !stop);
    letters.forEach(l => { l.className = ''; l.style.setProperty('--full', '0%'); });
    V.angry.visible = stop; tagFace = stop ? V.facing : V.facing + PI;       // 돌아볼 때는 내 카메라 쪽을 본다
    if (stop) { beep(150, 0.25); actors.forEach(a => { a.caught = false; a.slip = a.bot && random() < GAME.slip; a.react = a.bot ? 0.04 + random() * 0.18 : 0; }); }
    else if (p === 'chant') { const early = 0.1 + random() * 0.25; actors.forEach(a => a.stopAt = len - early * random() * 2); }
  }
  function thinkPlay(a, dt) {
    if ((a.talk -= dt) < 0) { a.talk = (25 + random() * 25) * CROWD; speak(a, a.safe ? '빨리 와!' : '살금살금…'); }
    if (a.dizzyT > 0) return;
    if (a.safe) { if (!a.goal && (a.wait -= dt) < 0) { a.wait = 2 + random() * 3; const t = random() * PI * 2; a.goal = [cos(t) * (V.RING - 0.9), sin(t) * (V.RING - 0.9)]; } return; }
    const go = phase === 'chant' ? phaseT > 0.12 && (phaseT < a.stopAt || a.slip) : phase === 'watch' && (phaseT < a.react || a.slip && phaseT < 0.7);
    if (!go) { a.goal = null; return; }
    const t = atan2(a.z, a.x), side = a.id % 2 ? 0.22 : -0.22;               // 가로등을 비켜 살짝 옆으로 돌아간다
    a.goal = hypot(a.x, a.z) > 9 ? [cos(t + side) * 7, sin(t + side) * 7] : [cos(t) * (V.RING - 1), sin(t) * (V.RING - 1)];
  }
  function tickPlay(dt) {
    phaseT += dt; gameLeft = max(0, gameLeft - dt);
    setTimer(gameLeft);
    if (phase === 'chant') {
      const full = min(1, phaseT / phaseLen) * letters.length, n = Math.ceil(full);
      letters.forEach((l, i) => l.style.setProperty('--full', `${max(0, min(1, full - i)) * 100}%`));       // 글자 안에서도 왼쪽부터 부드럽게 차오른다
      while (shown < n) { if (letters[shown].textContent.trim()) beep(400 + shown * 22, 0.07); letters[shown++].className = 'is-on'; }
      if (host && phaseT >= phaseLen + 0.12) setPhase('watch', pick(GAME.watch));
    } else if (phase === 'watch') {
      if (phaseT > GAME.mercy) for (const a of actors) if (mine(a) && a.trying && !a.safe && !a.eye && !a.caught) { if (host) catchOne(a); else { a.caught = true; Net.toHost({ t: 'caught' }); } }      // 친구는 자기 화면에서 본 대로 스스로 알린다
      if (host && phaseT >= phaseLen) setPhase('chant', pick(GAME.chant));
    } else if (host && phaseT >= phaseLen) setPhase('chant', pick(GAME.chant));
    if (!host) return;

    const inside = a => hypot(a.x, a.z) < V.RING - 0.35;
    for (const a of actors) if (!a.safe && !a.eye && inside(a) && (!mateOf(a) || mateOf(a).safe || inside(mateOf(a)))) {          // 체리는 둘 다 들어와야 한다
      a.goal = null; a.wait = 1; arrive(a); if (a.bot && random() < 1 / CROWD) speak(a, '도착!');
    }
    const p = players(); if (people() === p.length || gameLeft === 0 || p.every(a => a.bot)) finish();         // 봇만 남아도 끝낸다
  }
  function arrive(a) {
      a.safe = true; V.burst(a.x, 1.6, a.z); beep(880, 0.12); beep(1170, 0.2, 0.1); showCount();
      if (a === me) { $('hud').classList.remove('is-stop'); toast('도착!'); guide('친구들을 기다려요'); }
  }
  function catchOne(a) {
    const reeling = a.dizzyT > 0, floating = a.held, m = mateOf(a); a.caught = true; a.slip = false; a.goal = null;
    if (a.pass) { a.pass = false; a.shake = 0.5; tell(a, '선물이 한 번 봐줬어요!'); if (a.bot) speak(a, '휴, 살았다'); return; }
    V.burst(a.x, 1.6, a.z); beep(220, 0.2); beep(140, 0.3, 0.15);
    if (floating) endUfo();
    punish(a); tellAll({ t: 'catch', i: a.id }); tell(a, `${reeling ? '휘청거리다 ' : floating ? '둥둥 뜨다 ' : ''}걸렸다!`);
    if (reeling && a.by && a !== a.by) tell(a.by, `명중! ${a.name} 걸렸어요`);
    toStart(a); if (m) { m.caught = true; toStart(m); tell(m, '짝꿍이 걸려서 같이 돌아왔어요'); }          // 체리는 둘이 함께 돌아간다
  }
  function finish() {
    startIn = 3; const late = players().some(a => !a.bot) ? players().filter(a => !a.safe) : []; viewOver(); late.forEach(punish);
    actors.forEach(a => { a.goal = null; if (a.bot) a.wait = 1; });
  }
  function viewOver() {
    const n = people(), run = players(), none = run.every(a => a.bot), all = !none && n === run.length; state = 'over'; keys.clear(); $('bench').hidden = true; $('sit').close(); showCount();
    $('banner').classList.remove('is-stop'); $('hud').classList.remove('is-stop'); $('chip').hidden = $('chant').hidden = true; $('order-icon').toggleAttribute('hidden', true);
    $('order').textContent = all ? '모두 모였어요!' : none ? '구경꾼만 남았어요!' : '시간 끝!'; V.angry.visible = false; tagFace = V.facing;
    $('timer-item').hidden = true; V.setHour(2); document.body.dataset.hour = 2;
    if (all) { guide('축하해요! 이제 단체사진을 찍어요'); for (let i = 0; i < 3; i++) V.burst(cos(i * 2.1) * 4, 3, sin(i * 2.1) * 4); [523, 659, 784, 1047].forEach((hz, i) => beep(hz, 0.25, i * 0.13)); }
    else if (none) guide('이번 판은 여기까지! 단체사진을 찍어요');
    else guide(`${run.length - n}명이 못 모였어요. 벌칙 선물!`);
  }
  /* ---------- S05: 단체사진 ---------- */
  let photoT = 0, lastCount = 0, prankT = 0, resultT = 0, order = [], album = null, wide = false;
  function startPhoto() {
    if (busy() && friends() < 2) return;                    // 혼자일 때 나가기 확인을 보고 있으면 기다린다
    prankT = random() < 0.75 ? PHOTO.count - 0.55 - random() * 0.9 : 99;
    if (mode === 'sled' || mode === 'home') { order = podiumRows(); viewPhoto(); return; } if (mode === 'luck') { order = luckRows(); viewPhoto(); return; } if (mode === 'goal' && winner) { order = goalRows(); viewPhoto(); return; } if (mode === 'goal' || mode !== 'rose' && actors.some(a => a.ice)) { order = iceRows(); viewPhoto(); return; }
    // 방장은 앞줄 가운데, 머리에 높이 쌓은 사람은 뒷줄
    const rest = actors.filter(a => a !== me).sort((p, q) => p.extra - q.extra), rows = actors.length <= 3 ? 1 : actors.length <= 10 ? 2 : 3, n = Math.ceil(actors.length / rows), mine = mateOf(me);
    if (pair && !mine) { const others = rest.filter(a => !pair.includes(a)); rest.splice(0, rest.length, ...(n > 2 ? [...pair, ...others] : [...others, ...pair])); }     // 체리 짝은 같은 줄 옆자리
    if (mine) { rest.splice(rest.indexOf(mine), 1); rest.unshift(mine); }
    const front = rest.slice(0, n - 1), back = rest.slice(n - 1); if (mine) { front.shift(); front.splice(front.length >> 1, 0, me, mine); } else front.splice(pair && front.length === 2 && pair.includes(front[0]) && pair.includes(front[1]) ? 2 : front.length >> 1, 0, me);
    const m = Math.ceil(back.length / max(1, rows - 1)); order = [front, back.slice(0, m), back.slice(m)].filter(r => r.length).map(r => r.map(a => a.id)); viewPhoto();
  }
  // 눈싸움: 이긴 팀이 앞줄, 언 사람은 뒷줄. 얼음이 앞사람을 가리지 않게 한다
  function iceRows() {
    const rank = a => (a.ice ? 10 : 0) + (winner && (mode === 'tag' ? a.id + 1 : a.team) === winner ? 0 : 2) + (a === me ? 0 : 1), all = [...actors].sort((p, q) => rank(p) - rank(q) || p.extra - q.extra), free = all.filter(a => !a.ice), cold = all.filter(a => a.ice);
    const middle = r => r.reduce((o, a, i) => (i % 2 ? o.push(a.id) : o.unshift(a.id), o), []);                  // 먼저 온 사람이 가운데
    if (free.length <= 5 && cold.length <= 5) return [free, cold].filter(r => r.length).map(middle);
    const n = Math.ceil(all.length / 3); return [0, 1, 2].map(i => all.slice(i * n, i * n + n)).filter(r => r.length).map(middle);
  }
  // 썰매 축구: 이긴 팀만 단상 위에, 진 팀과 구경한 사람은 아래에 선다
  function goalRows() {
    const middle = r => r.reduce((o, a, i) => (i % 2 ? o.push(a.id) : o.unshift(a.id), o), []), row = up => middle(actors.filter(a => (a.team === winner) === up).sort((p, q) => (q === me) - (p === me) || p.extra - q.extra));
    return [row(false), row(true)].filter(r => r.length);
  }
  // 얼음썰매: 첫 줄은 1, 2, 3등 순서. 나머지는 시상대 뒤에서 축하한다
  let medals = [];
  function podiumRows() {
    const top = (medals.length ? medals.map(byId).filter(Boolean) : ranking()).slice(0, 3), rest = actors.filter(a => !top.includes(a)).sort((p, q) => p.extra - q.extra), n = rest.length > 5 ? Math.ceil(rest.length / 2) : 5;
    const middle = r => r.reduce((o, a, i) => (i % 2 ? o.push(a.id) : o.unshift(a.id), o), []); return [top.map(a => a.id), middle(rest.slice(0, n)), middle(rest.slice(n))].filter((r, i) => !i || r.length);
  }
  // 세복많게임: 부자가 앞줄 한가운데
  function luckRows() {
    const rank = a => (a.id + 1 === winner ? 0 : a === me ? 1 : 2), all = [...actors].sort((p, q) => rank(p) - rank(q) || p.extra - q.extra), rows = all.length <= 3 ? 1 : all.length <= 10 ? 2 : 3, n = Math.ceil(all.length / rows);
    const middle = r => r.reduce((o, a, i) => (i % 2 ? o.push(a.id) : o.unshift(a.id), o), []); return [0, 1, 2].map(i => all.slice(i * n, i * n + n)).filter(r => r.length).map(middle);
  }
  // 정해진 줄대로 세우고 카메라를 맞춘다. 모두의 화면에서 부른다
  function viewPhoto() {
    closePhoto(); $('reveal').close(); if (mode === 'sled' || mode === 'goal' || mode === 'home') backFromIce(); state = 'photo'; photoT = -PHOTO.ready; lastCount = 0; clearShots(); keys.clear(); $('actions').hidden = true; actors.forEach(showEye);       // 구경한 사람도 사진에는 또렷하게 나온다
    const lines = order.map(r => r.map(byId).filter(Boolean)), rows = lines.length;
    const most = max(...lines.map(r => r.length)), step = min(1.85, 11.2 / most); wide = rows === 3 || most > 5; PHOTO.angle = wide ? PHOTO.wide.angle : 0.35;       // 가로등이 얼굴을 가리지 않는 쪽에서 찍는다
    const s = sin(PHOTO.angle), c = cos(PHOTO.angle), line = (row, deep, up, shift) => row.forEach((a, i) => { const x = (i - (row.length - 1) / 2) * step + shift; a.spot = [x * c + deep * s, -x * s + deep * c]; a.step = up; });
    // 10명까지는 두 줄, 그보다 많으면 세 줄. 뒷줄일수록 높은 단상에 서고 앞사람 사이로 보이게 반 칸 비켜 선다
    const first = rows === 3 ? 9.4 : 7.3; let shift = 0;
    V.platform(0, 0, 0, 0); actors.forEach(a => award(a, 0)); const medal = (mode === 'sled' || mode === 'home') && rows > 0; if (mode === 'goal' && winner) actors.forEach(a => { if (a.team === winner) award(a, 1); });       // 이긴 팀은 모두 금 트로피
    if (medal) viewPodium(lines, line, first, s, c); else lines.forEach((row, i) => { if (i && row.length === lines[i - 1].length) shift = shift ? 0 : 0.92; const deep = first - i * 2.1; line(row, deep, i * V.STEP, shift); if (i) V.platform(shift * c + deep * s, -shift * s + deep * c, PHOTO.angle, row.length * step + 0.3, i); });
    endUfo(); actors.forEach(a => { a.spot ??= [0, 0]; [a.x, a.z] = a.spot; a.goal = null; a.vx = a.vz = 0; a.face = a.dir = PHOTO.angle; a.still = 1; });
    V.pickups.forEach(p => p.visible = false); V.frame(PHOTO.angle, wide ? PHOTO.wide.near : medal ? PHOTO.sled.near : PHOTO.near, PHOTO.tilt); $('vignette').classList.remove('is-on');
    tagFace = PHOTO.angle; $('banner').hidden = false; $('order').textContent = medal ? '시상식!' : '모두 모여요'; showBoard(); V.ring.visible = V.tagger.visible = false; actors.forEach(endBow); guide(mode === 'goal' && me.won ? '우리 팀이 이겼어요! 금 트로피를 받았어요' : medal && me.won ? `${me.won}등! ${['금', '은', '동'][me.won - 1]} 트로피를 받았어요` : medal ? '1, 2, 3등에게 트로피! 간식을 던지면 친구 표정을 망칠 수 있어요' : '지금 절하면 뒤통수만 나와요. 간식을 던지면 친구 표정도 망칠 수 있어요');
  }
  // 시상대 세우기: 가운데 1등, 왼쪽 2등, 오른쪽 3등
  function viewPodium(lines, line, first, s, c) {
    const [top, ...rest] = lines, w = V.PODIUM.wide; V.podium(first * s, first * c, PHOTO.angle);
    top.forEach((a, i) => { const x = [0, -w, w][i]; a.spot = [x * c + first * s, -x * s + first * c]; a.step = V.PODIUM.high[i]; award(a, i + 1); });
    rest.forEach((row, i) => { const deep = first - (i + 1) * 2.1, high = 1.5 + i, half = Math.ceil(row.length / 2); line(row, deep, high * V.STEP, 0); let wide = row.length * 1.85 + 0.3;
      // 바로 뒷줄은 가운데를 비우고 좌우로 벌려 서서 1등에게 가리지 않는다
      if (!i) { row.forEach((a, k) => { const x = k < half ? -1.65 - (half - 1 - k) * 1.85 : 1.65 + (k - half) * 1.85; a.spot = [x * c + deep * s, -x * s + deep * c]; }); wide = (1.65 + (half - 1) * 1.85 + 1.05) * 2; }
      V.platform(deep * s, deep * c, PHOTO.angle, wide, i + 1, high); });
  }
  // 오른손에 파리채나 효자손이 있으면 트로피는 왼손에
  function award(a, rank) { if (!rank && !a.won) return; a.won = rank; a.award(rank, a.items.some(k => GIFTS[k].spot === 'R')); }
  const leap = (a, t) => a.won === 1 ? Math.abs(sin(t * 4.6)) * 1.1 : Math.abs(sin(t * 3 + a.won)) * 0.16;
  function tickPhoto(dt) {
    photoT += dt; const left = Math.ceil(PHOTO.count - photoT);
    if (photoT > 0 && left > 0 && left !== lastCount) { lastCount = left; $('order').textContent = left; beep(620, 0.12); }
    if (host && photoT > prankT) { prankT = 99; const [a, b] = [...actors].filter(a => a.bot && !a.ice).sort(() => random() - 0.5); if (a) toss(a, random() < 0.4 || !b ? me : b); }   // 봇도 장난을 친다
    if (host && photoT >= PHOTO.count) shoot();
  }
  function shoot() {
    state = 'result'; resultT = 0; if (shop()?.on) shop().add(); window.OneStore?.played?.(); V.follow.set(...lens()); actors.forEach(a => { if (a.won === 1) a.body.position.y = 1; }); const shot = V.snap(1440, 1080); beep(1800, 0.05); beep(1200, 0.07, 0.06);
    // 흰 테두리와 날짜를 넣은 한 장으로 만든다
    const c = document.createElement('canvas'), g = c.getContext('2d'), d = new Date(), day = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
    c.width = 1536; c.height = 1296; g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, c.width, c.height); g.drawImage(shot, 48, 48);
    g.fillStyle = '#2B2F5A'; g.textBaseline = 'middle'; g.font = '500 46px SungkokSemiSerif, "Malgun Gothic", sans-serif'; g.fillText('프롭즈 · 새해 마을', 56, 1213); g.font = '500 38px SungkokSemiSerif, "Malgun Gothic", sans-serif'; g.textAlign = 'right'; g.fillText(day, 1480, 1213);
    album = { canvas: c, name: `프롭즈 새해 마을 ${day.replaceAll('.', '-')}.png` };
    $('shot').src = shot.toDataURL('image/jpeg', 0.92); $('shot-date').textContent = day; $('shot').alt = `마당에 모인 ${actors.length}명의 단체사진`;
    $('order').textContent = '찰칵!'; $('flash').classList.remove('is-on'); void $('flash').offsetWidth; $('flash').classList.add('is-on');
    setTimeout(() => { if (state !== 'result') return; $('banner').hidden = true; guide(''); toastT = 0; show(''); viewing = true; $('hud').classList.add('is-result'); $('result').hidden = false; $('result').focus({ preventScroll: true }); }, V.calm.matches ? 300 : 900);
  }
  const lens = () => { const [far, high] = wide ? PHOTO.wide.target : mode === 'sled' || mode === 'home' ? PHOTO.sled.target : PHOTO.target; return [sin(PHOTO.angle) * far, high, cos(PHOTO.angle) * far]; };
  $('save').addEventListener('click', () => album?.canvas.toBlob(b => {
    if (!b) { toast('저장하지 못했어요. 다시 눌러주세요'); return; }
    const a = document.createElement('a'), url = URL.createObjectURL(b); a.href = url; a.download = album.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000); toast('사진을 저장했어요');
  }, 'image/png'));
  function closePhoto() { viewing = false; $('result').hidden = true; $('hud').classList.remove('is-result'); }
  $('more').addEventListener('click', () => { closePhoto(); if (state === 'result') { if (host) backToVillage(); else Net.toHost({ t: 'more' }); } window.OneStore?.rest?.(); });

  function backToVillage() {
    state = 'free'; resetPlay(); $('timer-item').hidden = true; $('banner').hidden = true; V.setHour(0); V.faceTo(V.facing, 1); $('actions').hidden = $('again').hidden = false; guide(''); unpair();
    actors.forEach(a => { a.wantGift = (8 + random() * 25) * CROWD; a.wait = random() * 2; });
    if (host) { actors.filter(a => !a.items.length && !a.box).forEach(firstBox); refill(); }
  }
  function startSoon(kind = 'luck') { if (state !== 'free' || mv || !Object.hasOwn(GAMES, kind)) return; mode = kind; state = 'ready'; startIn = RULE.startIn; viewReady(); }
  function viewReady() { if (mode === 'sled' || mode === 'goal' || mode === 'home') paveSled(); state = 'ready'; lastCount = 0; $('again').hidden = true; $('pick').close(); beep(620, 0.12); }
  $('again').addEventListener('click', () => { $('again').blur(); keys.clear(); $('pick').showModal(); });
  // 게임 설명: 오른쪽 위 물음표로 여닫는다. 열려 있는 동안 아래 버튼은 '게임 고르기'로 돌아간다
  function helpPick(on) {
    $('pick-help').hidden = !on; document.querySelector('.pick__list').hidden = on; $('pick-title').textContent = on ? '게임 설명' : '무슨 게임 할까요?'; $('pick-no').textContent = on ? '게임 고르기' : '닫기';
    $('pick-ask').setAttribute('aria-expanded', on); $('pick-ask').setAttribute('aria-label', on ? '게임 설명 닫기' : '게임 설명 보기'); if (on) $('pick-help').scrollTop = 0;
  }
  $('pick-ask').addEventListener('click', () => helpPick($('pick-help').hidden));
  $('pick').addEventListener('close', () => helpPick(false));
  $('pick-no').addEventListener('click', () => { if ($('pick-help').hidden) $('pick').close(); else helpPick(false); });
  // 봄마을(집으로)은 아직 테스트 서버와 내 컴퓨터에서만 보인다. 공개할 때는 이 줄과 index.html의 data-spring hidden을 지운다
  document.querySelectorAll('[data-spring]').forEach(e => { if (Travel.testing || Travel.local) e.hidden = false; else e.remove(); });
  document.querySelectorAll('[data-game]').forEach(b => b.addEventListener('click', () => { $('pick').close(); if (host) startSoon(b.dataset.game); else Net.toHost({ t: 'start', g: b.dataset.game }); }));
  /* 선물 뽑기. 원스토어에서만 횟수가 있다: 다 쓰면 기다리거나, 한 판 끝내거나, 광고를 본다 (횟수는 onestore.js) */
  const shop = () => window.OneStore?.gift, canBox = () => (state === 'free' || state === 'ready') && me.dizzyT <= 0 && !me.box && gifts().some(p => !p.visible);
  let boxAt = -9; const askBox = () => { boxAt = clock; if (host) callBox(me); else Net.toHost({ t: 'box' }); };
  $('swap').addEventListener('click', async () => {
    $('swap').blur(); const s = shop(); if (!s?.on || !canBox()) { askBox(); return; }         // 지금 못 뽑는 때면 횟수를 쓰지 않고 이유만 알려준다
    if (s.busy || clock - boxAt < 1.5) return;
    if (s.use()) { askBox(); return; }
    const r = await s.ad(); if (r === 'busy' || state === 'entry' || !me) return;
    if (r === 'rewarded') { if (canBox() && s.use()) askBox(); else toast('뽑기 1번을 받았어요! 놀이가 끝나면 뽑아요'); }
    else toast(r === 'dismissed' ? '광고를 끝까지 보면 뽑을 수 있어요' : '지금은 볼 광고가 없어요. 조금 뒤에 다시 눌러주세요');
  });
  let swapText = '뽑기';
  function showSwap() {
    const s = shop(), w = s?.on ? s.wait : 0, t = !s?.on ? '뽑기' : s.busy ? '광고 여는 중…' : s.left ? `뽑기 ${s.left}/${s.most}` : `광고 보고 뽑기 · ${w / 60 | 0}:${String(w % 60).padStart(2, '0')}`;
    if (t === swapText) return; swapText = t; $('swap').lastChild.textContent = t; $('swap').setAttribute('aria-label', s.left ? `선물 뽑기, ${s.left}번 남음` : '광고 보고 선물 뽑기');
  }

  /* ---------- 채팅 (저장하지 않는다) ---------- */
  let sent = [], restUntil = 0;
  // 방장이 봇의 말을 모두에게 보낸다. 친구의 말은 받은 그대로 보여준다
  function speak(a, text) { if (!host) return; tellAll({ t: 'say', i: a.id, s: text }); showSay(a, text); }
  function showSay(a, text) {
    if (a.muted) return;
    a.bubble.textContent = text; a.bubbleT = RULE.bubbleTime;
    if (a.bot) return;                                                   // 봇은 말풍선만. 채팅창에는 사람 말만 남긴다
    const li = document.createElement('li'), who = document.createElement(a === me ? 'span' : 'button');
    who.className = 'chat__name' + (a === me ? ' chat__name--me' : ''); who.textContent = a.name; li.dataset.id = a.id;
    if (a !== me) { who.type = 'button'; who.title = '이 사람 말 안 보기'; who.setAttribute('aria-label', `${a.name}, 이 사람 말 안 보기`); who.onclick = () => mute(a); }
    li.append(who, document.createTextNode(text)); addLine(li);
  }
  function addLine(li) { $('log').append(li); while ($('log').children.length > RULE.logLines) $('log').firstChild.remove(); }
  function mute(a) {
    a.muted = true; a.bubble.textContent = ''; a.bubbleT = 0;
    document.querySelectorAll(`#log li[data-id="${a.id}"]`).forEach(li => li.remove());
    const li = document.createElement('li'), back = document.createElement('button');
    back.type = 'button'; back.className = 'chat__name chat__name--me'; back.style.cursor = 'pointer'; back.textContent = '되돌리기'; back.onclick = () => { a.muted = false; li.remove(); };
    li.append(document.createTextNode(`${a.name}의 말을 안 봐요 `), back); addLine(li);
  }
  $('chat-form').addEventListener('submit', e => {
    e.preventDefault();
    const text = tidy($('say').value).slice(0, RULE.chatMax);
    if (!text) { $('say').blur(); return; }                 // 빈 채로 Enter를 누르면 채팅을 닫는다
    if (clock < restUntil) { toast('조금만 천천히요!'); return; }
    sent = [...sent.filter(t => clock - t < RULE.spam.within), clock];
    if (sent.length > RULE.spam.count) { restUntil = clock + RULE.spam.rest; toast('조금만 천천히요!'); return; }
    $('say').value = ''; const said = clean(text); if (host) speak(me, said); else { showSay(me, said); Net.toHost({ t: 'say', s: said }); } beep(660, 0.05);
    const bots = actors.filter(a => a.bot), bot = bots[random() * bots.length | 0];
    if (host && bot && friends() < 2 && random() < 0.6) setTimeout(() => state !== 'entry' && actors.includes(bot) && speak(bot, BOT_REPLY[random() * BOT_REPLY.length | 0]), 1200 + random() * 1200);
  });

  /* ---------- 반응, 안내, 소리 ---------- */
  const emojis = [...document.querySelectorAll('.emoji button')];
  function react(a, e) { a.emoji.textContent = e; a.emojiT = RULE.emojiTime; }
  function sendReact(i) { react(me, emojis[i].textContent); const m = { t: 'emo', i: me.id, k: i }; if (host) tellAll(m); else Net.toHost(m); }
  emojis.forEach((b, i) => b.addEventListener('click', () => { sendReact(i); openEmoji(false); b.blur(); }));
  // 이모지 고르기: 채팅의 웃는 얼굴 버튼으로 여닫는다. 고르거나 다른 곳을 누르면 닫힌다
  $('keys-open').addEventListener('click', () => { const on = $('keys-list').hidden; $('keys-list').hidden = !on; $('keys-open').setAttribute('aria-expanded', on); $('keys-open').blur(); });
  function openEmoji(on) { $('emoji').hidden = !on; $('emoji-open').setAttribute('aria-expanded', on); }
  $('emoji-open').addEventListener('click', () => { openEmoji($('emoji').hidden); $('emoji-open').blur(); });
  document.addEventListener('pointerdown', e => { if (!e.target.closest('#emoji, #emoji-open')) openEmoji(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape') openEmoji(false); });

  let guideText = '', toastT = 0;
  // "7초 뒤 …"로 시작하면 숫자만 흰색으로 띄운다
  const show = s => { if ($('toast').textContent === s) return; $('toast').classList.toggle('is-gift', s.includes('다가가면 열려요')); const n = /^\d+(?=초 뒤)/.exec(s)?.[0]; if (!n) { $('toast').textContent = s; return; } const line = document.createElement('span'), b = document.createElement('b'); b.textContent = n; line.append(b, s.slice(n.length)); $('toast').replaceChildren(line); };
  function guide(s) { s = Touch.words(s); guideText = s; if (toastT <= 0) show(s); }
  function toast(s) { toastT = 2.5; show(Touch.words(s)); }

  let audio = null;
  $('sound').addEventListener('click', () => {
    const on = $('sound').getAttribute('aria-pressed') !== 'true';
    $('sound').setAttribute('aria-pressed', on); $('sound').setAttribute('aria-label', on ? '소리 끄기' : '소리 켜기');
    if (on) { audio ||= new AudioContext(); audio.resume(); beep(660, 0.1); }
    $('sound').blur();
  });
  function beep(hz, sec, after = 0) {
    if (!audio || $('sound').getAttribute('aria-pressed') !== 'true') return;
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + after;
    o.type = 'triangle'; o.frequency.setValueAtTime(hz, t); g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + sec);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + sec);
  }

  $('exit').addEventListener('click', () => { keys.clear(); $('confirm').showModal(); });
  $('stay').addEventListener('click', () => $('confirm').close());
  $('leave').addEventListener('click', () => { $('confirm').close(); leaveVillage(); });

  /* ---------- 친구들과 맞추기 ----------
     방장(host)의 화면에서 놀이가 진행되고, 0.1초마다 모두에게 지금 상태를 보낸다
     친구의 화면은 자기 캐릭터만 직접 움직이고, 나머지는 받은 대로 보여준다 */
  const SEND = 0.1; let sendT = 0, lastSent = '', helloT = 0, welcomed = false;
  const num = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) ? min(hi, max(lo, v)) : null, r2 = v => Math.round(v * 100) / 100;
  const tellAll = m => { if (host && Net.size) Net.all(m); };
  function tell(a, s) { if (a === me) toast(s); else if (host && a.uid) Net.send(a.uid, { t: 'toast', s }); }
  const castList = () => actors.map(a => [a.id, a.name, a.uid]), shareCast = () => tellAll({ t: 'cast', c: castList() });
  function notice(s) { if (state === 'entry') return; const li = document.createElement('li'); li.className = 'chat__note'; li.textContent = s; addLine(li); }

  /* ---------- 마을 바꾸기 ----------
     아무나 누를 수 있고, 10초 동안 모두에게 보인다. 그동안 아무나 취소할 수 있다. 시간은 방장이 재고 snap에 실어 보낸다
     mv { t 남은 시간, by 누른 사람 } · mvCool 다시 누를 수 있을 때까지 · carried 다른 마을에서 가져온 짐 (도착하면 비운다) */
  const MOVE_RULE = { wait: 10, cool: 60, stop: 20 };
  let mv = null, mvCool = 0, leaving = false, carried = Travel.arrival, mvText = '', mvTick = 0;
  const HAIR = a => looks[a.id];
  const castOf = () => [me, ...actors.filter(a => a !== me && !a.bot)].map(a => ({ n: a.name, s: HAIR(a)?.shirt, h: HAIR(a)?.hair }));
  function goOther(more = {}) {
    if (leaving) return; leaving = true; mv = null;
    Travel.go({ room, name: myName, items: me && actors.includes(me) ? me.items : [], cast: me && actors.includes(me) ? castOf() : [], sound: $('sound').getAttribute('aria-pressed') === 'true', hop: (carried?.hop ?? 0), ...more }, () => Net.leave());
  }
  function startMove(a) {
    if (!host || mv || leaving || state !== 'free') return;
    if (!Travel.canGo) return tell(a, `아직 ${Travel.name}로 갈 수 없어요`);
    if (mvCool > 0) return tell(a, `${Math.ceil(mvCool)}초 뒤에 바꿀 수 있어요`);
    mv = { t: MOVE_RULE.wait, by: a.name };
  }
  function stopMove(a) { if (!host || !mv || leaving) return; mv = null; mvCool = MOVE_RULE.stop; tellAll({ t: 'mvx', n: a.name }); stopped(a.name); }
  function stopped(name) { mv = null; notice(`${name} 님이 마을 바꾸기를 취소했어요`); toast(`${name} 님이 취소했어요`); }
  function tickMove(dt) {
    if (mvCool > 0) mvCool = max(0, mvCool - dt);
    if (mv) {
      mv.t -= dt; const n = Math.ceil(mv.t); if (n !== mvTick) { mvTick = n; if (n > 0 && n <= 3) beep(620, 0.12); }
      if (host && mv.t <= 0) { tellAll({ t: 'go' }); goOther({ moved: true }); return; }
      if (!host && mv.t < -3) { goOther({ moved: true }); return; }                         // 떠난다는 말을 못 들었어도 따라간다
    }
    // 화면은 글자가 바뀔 때만 고친다
    const show = Travel.canGo && state === 'free', cool = Math.ceil(mvCool), text = [show, mv ? max(1, Math.ceil(mv.t)) + mv.by : '', cool, state].join();
    if (text === mvText) return; mvText = text;
    const on = !!mv && state === 'free'; if (on) { $('moving-text').textContent = `${mv.by} 님이 ${Travel.name}로 바꿔요`; $('moving-time').textContent = `${max(1, Math.ceil(mv.t))}초`; if ($('pick').open) $('pick').close(); }
    $('moving').hidden = !on; $('again').disabled = on; $('move').hidden = !show || on; $('move').disabled = cool > 0; $('move').textContent = cool > 0 ? `${cool}초 뒤 바꾸기` : `${Travel.name}로 바꾸기`;
    document.querySelectorAll('[data-go]').forEach(b => { b.hidden = !Travel.canGo; b.disabled = cool > 0; });
  }
  const pressMove = () => { if (host) startMove(me); else Net.toHost({ t: 'move' }); };
  $('move').addEventListener('click', () => { $('move').blur(); pressMove(); });
  $('move-stop').addEventListener('click', () => { $('move-stop').blur(); if (host) stopMove(me); else Net.toHost({ t: 'stay' }); });
  document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { $('pick').close(); pressMove(); }));
  // 다른 마을에서 입고 온 옷. 여기에도 있는 것만 규칙에 맞게 다시 입힌다 (체리는 둘이 이어져 있어서 뺀다)
  function putOn(a, list) {
    if (!Array.isArray(list)) return;
    for (const k of list.slice(0, 4)) if (typeof k === 'string' && k !== 'cherry' && Object.hasOwn(GIFTS, k) && draw(a, Object.keys(GIFTS).filter(o => o !== k)) === k) give(a, k);
  }
  function arrived() { carried = null; toast(`${$('entry').querySelector('.title').textContent}에 도착했어요!`); }

  const link = {
    // 내가 방장이 됐다. 놀던 중이면 지금 모습 그대로 이어받는다
    host() {
      if (leaving) return;
      host = online = true; if (state === 'entry' || !welcomed) { welcomed = false; enterAsHost(); return; }
      actors.forEach(a => { if (a !== me && a.uid) a.lost = 30; a.goal = null; a.net = null; });
      if (state === 'result') resultT = 0; if (state === 'photo') prankT = 99;
      notice('방장이 나가서 이어서 진행해요');
    },
    guest() { if (leaving) return; host = false; online = true; helloT = 0; hello(); },
    lost(id) { if (leaving) return; if (mv && mv.t < 1.5) { goOther({ moved: true }); return; } const a = actors.find(a => a.uid === id); if (a && a !== me) removeActor(a); if (state !== 'entry') toast('다시 연결하고 있어요…'); },
    gone(id) { if (leaving) return; const a = actors.find(a => a.uid === id); if (a && a !== me) { notice(`${a.name} 님이 나갔어요`); removeActor(a); refill(); shareCast(); } },
    close(o) { if (host && !leaving) shutRoom(o); },
    message(id, m) { if (!leaving) (host ? fromGuest : fromHost)(id, m); },
  };
  function hello() { helloT = 2; Net.toHost({ t: 'hello', n: myName, i: welcomed && me ? me.id : -1, k: welcomed && me ? me.items : [], v: Travel.HERE, ar: !welcomed && carried ? { items: carried.items, moved: !!carried.moved } : 0 }); }

  /* 친구 → 방장 */
  function fromGuest(id, m) {
    let a = actors.find(a => a.uid === id);
    if (m.t === 'bye') { Net.gone(id); return; }
    if (m.t === 'hello') {
      // 서로 다른 마을에 있다. 다 같이 막 옮겨 온 친구인데 나 혼자 남아 있었으면 내가 따라가고, 아니면 친구를 이쪽으로 부른다
      if (!a && Travel.known(m.v) && m.v !== Travel.HERE) { if (m.ar?.moved && friends() === 1 && state === 'free' && Travel.canGo) goOther(); else Net.send(id, { t: 'where', v: Travel.HERE }); return; }
      if (!a) {
        if (state === 'over' || state === 'photo' || state === 'result') { Net.send(id, { t: 'busy' }); return; }        // 사진이 끝나면 들어온다
        const late = state === 'play' && phase !== 'intro';                                   // 구호가 시작된 뒤에 오면 이번 판은 구경
        if (actors.length >= ROOM || actors.length >= FILL && !late) { const b = actors.filter(a => a.bot).pop(); if (b) removeActor(b); }
        const want = num(m.i, 0, ROOM - 1), free = want !== null && !byId(want | 0) ? want | 0 : slots.findIndex((_, i) => !byId(i));
        const at = free >= 0 ? free : -1; if (at < 0) { Net.send(id, { t: 'full' }); return; }
        a = addActor(at, clean(tidy(String(m.n ?? '')).slice(0, 8)) || '손님', id); firstBox(a); if (m.ar) putOn(a, m.ar.items); notice(`${a.name} 님이 들어왔어요`);
        if (state === 'play') { a.box = null; give(a); if (late) { setEye(a, 1, true); collide(a); } else if (mode === 'sled') { joinSled(a, actors.length - 1); showBoard(); } else if (mode === 'goal') { joinGoal(a, smaller()); showBoard(); } else if (mode === 'luck') { joinLuck(a); pot += LUCK.money; showBoard(); } else if (mode === 'snow') { joinTeam(a, smaller()); showBoard(); } else if (mode === 'tag') { joinTag(a); showBoard(); } else toStart(a); showCount(); }
      }
      a.lost = 0; Net.send(id, { t: 'hi', i: a.id, c: castList(), s: snap(), l: privateRoom()?.lock || 0 }); shareCast(); return;
    }
    if (!a) return;
    if (m.t === 'p') {
      const L = riding() || homing() ? 600 : 20, x = num(m.x, -L, L), z = num(m.z, -L, L), dir = num(m.d, -1e4, 1e4); a.busy = !!m.b; a.lost = 0;
      if (x !== null && z !== null && dir !== null && m.w === a.warp) { a.net = { x, z, dir, go: !!m.g, h: num(m.h, -12, 20) ?? 0 }; if (homing()) a.netH = a.net.h; }
    } else if (m.t === 'toss') { const to = byId(m.to), d = num(m.d, -1e4, 1e4); if (d !== null) a.dir = d; toss(a, to && to !== a ? to : undefined); }
    else if (m.t === 'move') startMove(a);
    else if (m.t === 'stay') stopMove(a);
    else if (m.t === 'box') callBox(a);
    else if (m.t === 'bow') { const d = num(m.d, -10, 10); if (d !== null) a.dir = d; bow(a); }
    else if (m.t === 'ice') goIce(a);
    else if (m.t === 'crash') { if (riding() && racer(a) && a.dizzyT <= 0) { stagger(a); tellAll({ t: 'hit', i: a.id }); } }
    else if (m.t === 'kick') { const d = num(m.d, -1e4, 1e4); if (d !== null && soccer() && canPush(a) && clock - (a.kickAt ?? -9) > SLED.least) { a.kickAt = clock; strike(a, d); } }
    else if (m.t === 'ouch') { if (homing() && state === 'play' && phase === 'fight') { loseApple(a); a.guardT = HOME.guard; } }
    else if (m.t === 'start') startSoon(m.g === undefined ? 'luck' : String(m.g));
    else if (m.t === 'caught') { if (state === 'play' && phase !== 'intro' && !a.safe && !a.eye && !a.caught) catchOne(a); }
    else if (m.t === 'sit') sitOut(a, !!m.w);
    else if (m.t === 'say') { const s = clean(tidy(String(m.s ?? '')).slice(0, RULE.chatMax)); a.talks = (a.talks ?? []).filter(t => clock - t < RULE.spam.within); if (s && a.talks.length <= RULE.spam.count) { a.talks.push(clock); Net.all({ t: 'say', i: a.id, s }, id); showSay(a, s); } }
    else if (m.t === 'emo') { const e = emojis[m.k]; if (e) { Net.all({ t: 'emo', i: a.id, k: m.k }, id); react(a, e.textContent); } }
    else if (m.t === 'more') { if (state === 'result') backToVillage(); }
  }
  function snap() {
    return { t: 's', mv: mv ? [r2(mv.t), mv.by] : 0, mc: r2(mvCool), gm: mode, w: winner, po: pot, ...(mode === 'goal' ? { bl: [r2(puck.x), r2(puck.z), r2(puck.vx), r2(puck.vz)], gs: [...goals, scorer] } : {}), ...(mode === 'home' ? { hm: homeSnap() } : {}), st: state, n: phaseN, ph: phase, pt: r2(phaseT), pl: r2(phaseLen), gl: r2(gameLeft), si: r2(startIn), ct: r2(photoT), rg: V.RING, o: state === 'photo' || state === 'result' ? order : 0, pr: pair ? pair.map(a => a.id) : 0,
      g: gifts().flatMap((p, i) => p.visible ? [[i, r2(p.userData.x), r2(p.userData.z), p.userData.owner ?? -1]] : []),
      a: actors.map(a => [a.id, r2(a.x), r2(a.z), r2(a.dir % (PI * 2)), a.trying ? 1 : 0, a.safe ? 1 : 0, a.warp, a.box === 'any' ? -2 : a.box ? gifts().indexOf(a.box) : -1, a.items.join('.'), a.eye, a.team, a.hp, a.ice ? 1 : 0]) };
  }

  /* 방장 → 친구 */
  function fromHost(id, m) {
    if (m.t === 'busy') { helloT = 2; if (state === 'entry') enter.textContent = '사진 찍는 중이에요, 잠깐만요…'; return; }
    if (m.t === 'full') { Net.leave(); entryError('자리가 꽉 찼어요'); return; }
    if (m.t === 'bye') { Net.gone(id); return; }
    if (m.t === 'closed') { shutRoom(m.o); return; }
    if (m.t === 'where') {
      if (m.v === Travel.OTHER && Travel.canGo && (carried?.hop ?? 0) < 2) goOther({ items: carried?.items ?? [], cast: [{ n: myName }], hop: (carried?.hop ?? 0) + 1 }); else { Net.leave(); entryError('다른 마을에 있는 채널이에요'); }
      return;
    }
    if (m.t === 'hi') {
      const again = welcomed && state !== 'entry' && me?.id === m.i && actors.includes(me); welcomed = true; helloT = 0;
      { const r = privateRoom(); if (r && typeof m.l === 'string' && m.l.length < 300) { r.lock = m.l; remember(); } }       // 내가 방장을 이어받아도 목록에 올릴 수 있게 잠근 상자를 받아 둔다
      if (!again) { clearCast(); const was = state; readCast(m.c); const a = byId(m.i); if (!a) return; setMe(a); const s = m.s.a.find(o => o[0] === m.i); if (s) { a.x = num(s[1], -600, 600) ?? 0; a.z = num(s[2], -600, 600) ?? 0; a.warp = s[6]; } if (was === 'entry') openVillage(); else backToVillage(); if (carried) arrived(); }
      else { readCast(m.c); me.warp = -1; }
      readSnap(m.s); return;
    }
    if (!welcomed || state === 'entry') return;
    const a = byId(m.i);
    if (m.t === 'go') { if (Travel.canGo || mv) goOther({ moved: true }); }
    else if (m.t === 'mvx') stopped(clean(String(m.n)).slice(0, 12));
    else if (m.t === 's') readSnap(m);
    else if (m.t === 'cast') readCast(m.c);
    else if (m.t === 'say') { if (a) showSay(a, clean(String(m.s)).slice(0, RULE.chatMax)); }
    else if (m.t === 'emo') { if (a && emojis[m.k]) react(a, emojis[m.k].textContent); }
    else if (m.t === 'toast') toast(String(m.s).slice(0, 80));
    else if (m.t === 'card') { if (GIFTS[m.k]) showCard(m.k); }
    else if (m.t === 'toss') { const x = num(m.x, -30, 30), z = num(m.z, -30, 30); if (a && x !== null && z !== null) fly(a, byId(m.to), x, z, num(m.k, 0, 5) | 0); }
    else if (m.t === 'hurl') { const x = num(m.x, -40, 40), z = num(m.z, 100, 220); if (homing() && x !== null && z !== null && !me.fl) { me.dizzyT = 0; me.spin(false); $('hud').classList.remove('is-dizzy'); fling(me, x, z, 3.4, 0.9, 2); } }
    else if (m.t === 'hit') { if (a && !(riding() && a === me && a.dizzyT > 0)) stagger(a); }
    else if (m.t === 'bow') { if (a && a !== me) { const d = num(m.d, -10, 10); if (d !== null) a.dir = a.face = d; startBow(a); } }
    else if (m.t === 'snow') { const h = num(m.h, 0, SNOW.hearts), x = num(m.x, -1, 1), z = num(m.z, -1, 1); if (a && h !== null && x !== null && z !== null && !a.ice && state === 'play') viewSnow(a, { h, x, z, o: m.o === 1 }); }
    else if (m.t === 'cash') { const b = byId(m.b), h = num(m.h, 0, 400), p = num(m.p, 0, 400); if (a && h !== null && p !== null && state === 'play') viewCash(a, b, { h, p }); }
    else if (m.t === 'tie') { const b = byId(m.b); if (a && b) viewTie(a, b); }
    else if (m.t === 'note') notice(String(m.s).slice(0, 40));
    else if (m.t === 'ufo') { if (a) { endUfo(); callUfo(a); } }
    else if (m.t === 'catch') { if (a) { if (a.held) endUfo(); V.burst(a.x, 1.6, a.z); a.shake = 0.4; beep(220, 0.2); beep(140, 0.3, 0.15); } }
  }
  function readCast(list) {
    if (!Array.isArray(list)) return;
    const want = new Map(list.slice(0, ROOM).filter(c => Number.isInteger(c[0]) && c[0] >= 0 && c[0] < ROOM).map(c => [c[0], c]));
    for (const a of [...actors]) { const c = want.get(a.id); if (!c || c[2] !== a.uid) { if (a === me) continue; if (a.uid) notice(`${a.name} 님이 나갔어요`); removeActor(a); } }
    for (const [i, c] of want) if (!byId(i)) { const b = addActor(i, String(c[1]).slice(0, 12), String(c[2] ?? '')); if (b.uid && me && welcomed && state !== 'entry' && clock > 1) notice(`${b.name} 님이 들어왔어요`); }
    setMe(me);
  }
  // 받은 옷과 다르면 갈아입힌다
  function readItems(a, list) {
    const now = list.filter(k => Object.hasOwn(GIFTS, k)).slice(0, 4); if (now.join('.') === a.items.join('.')) return;
    const add = now.filter(k => !a.items.includes(k)); a.items.filter(k => !now.includes(k)).forEach(a.takeOff); add.forEach(k => a.wear(k)); if (a.eye) showEye(a);
    a.items = now; a.gift = now.at(-1) ?? null; a.extra = max(0, ...now.map(k => max(GIFTS[k].tall || 0, GIFTS[k].high || 0))); a.zapOn = 0; a.body.position.x = 0;
    if (pair?.includes(a) && add.includes('cherry')) a.halfStem(false);
    if (add.length && clock > 0.5) { a.shake = 0.35; V.burst(a.x, 1.6, a.z); beep(520, 0.09); beep(780, 0.16, 0.09); }
    if (mode === 'luck' && a.team === 2) showBoard();
    if (a === me) { $('vignette').classList.toggle('is-on', has(me, 'dark')); if (state === 'free') guide(''); }
  }
  function readSnap(s) {
    if (!s || !Array.isArray(s.a) || !Array.isArray(s.g)) return;
    { const t = Array.isArray(s.mv) ? num(s.mv[0], -5, 60) : null; mv = t === null ? null : { t, by: clean(String(s.mv[1])).slice(0, 12) }; mvCool = num(s.mc, 0, 60) ?? 0; }
    const L = (s.gm === 'sled' || s.gm === 'goal' || s.gm === 'home') && (s.st === 'play' || s.st === 'over') ? 600 : 20;                    // 얼음썰매 저수지는 마을 밖에 있다
    if (Object.hasOwn(GAMES, s.gm)) mode = s.gm; winner = num(s.w, 0, ROOM) | 0; pot = num(s.po, 0, 999) | 0; if (mode === 'goal') readGoal(s); if (mode === 'home') readHome(s);
    // 세복많게임: 남은 돈과 파산은 방장이 보낸 대로
    const teams = () => { if (mode === 'rose' || !['play', 'over', 'photo', 'result'].includes(s.st)) return; s.a.forEach(o => { const a = byId(o[0]); if (!a) return; const t = num(o[10], 0, 3) | 0, h = num(o[11], 0, 400) | 0, changed = t !== a.team || h !== a.hp || !!o[12] !== a.ice; if (mode === 'tag') setRole(a, t); else a.team = t; a.hp = h; setIce(a, !!o[12]); if (changed) showBoard(); }); }; if (s.st === state) teams();
    const eyes = () => s.a.forEach(o => { const a = byId(o[0]); if (a) setEye(a, o[9] === 1 || o[9] === 2 ? o[9] : 0); }); if (s.st === state) eyes();
    for (const [i, x, z, dir, go, safe, warp, box, items] of s.a) {
      const a = byId(i), px = num(x, -L, L), pz = num(z, -L, L), pd = num(dir, -10, 10); if (!a || px === null || pz === null || pd === null) continue;
      readItems(a, String(items || '').split('.').filter(Boolean));
      if (a !== me) a.net = { x: px, z: pz, dir: pd, go: !!go, h: a.netH ?? 0 };
      if (warp !== a.warp) {                                 // 방장이 자리를 옮겼다 (출발선 등)
        a.warp = warp; if (a.dizzyT > 0) { a.dizzyT = 0; a.guardT = TOSS.guard; a.spin(false); if (a === me) $('hud').classList.remove('is-dizzy'); }
        a.x = px; a.z = pz; if (homing() || s.gm === 'home') { a.h = a.netH ?? 0; a.vh = 0; a.fl = null; a.swim = false; a.flip = 0; } a.dir = a.face = pd; a.vx = a.vz = 0; a.goal = null; a.still = 0; if (a === me) lastSent = '';
      }
      a.box = box === -2 ? 'any' : box >= 0 ? gifts()[box] ?? null : null;
      if (s.st === 'play' || s.st === 'over') { if (safe && !a.safe) { if (state === 'play') arrive(a); else a.safe = true; } else if (!safe) a.safe = false; }
    }
    const seen = new Set();
    for (const [i, x, z, owner] of s.g) { const p = gifts()[i], bx = num(x, -20, 20), bz = num(z, -20, 20); if (!p || bx === null || bz === null) continue; seen.add(p); const o = owner < 0 ? null : owner; if (!p.visible || p.userData.x !== bx || p.userData.z !== bz) Object.assign(p, { visible: true, userData: { x: bx, z: bz, owner: o, t: i, drop: o !== null && !V.calm.matches ? 1 : 0 } }); }
    gifts().forEach(p => { if (!seen.has(p)) p.visible = false; });
    if (typeof s.rg === 'number' && s.rg !== V.RING) V.setRing(num(s.rg, 4, 16));
    const c = Array.isArray(s.pr) ? s.pr.map(byId) : null;
    if (!c && pair) unpair(); else if (c && c.every(Boolean) && (!pair || !c.every(a => pair.includes(a)))) { if (pair) unpair(); link2(c); }

    if (s.st !== state) {
      if (s.st === 'free') backToVillage();
      else if (s.st === 'ready') { if (state !== 'free') backToVillage(); viewReady(); }
      else if (s.st === 'play') { if (state !== 'free' && state !== 'ready') backToVillage(); eyes(); teams(); viewPlay(); phaseN = -1; }
      else if (s.st === 'over') { if (state !== 'play') { backToVillage(); viewPlay(); } eyes(); teams(); s.a.forEach(o => { const a = byId(o[0]); if (a) a.safe = !!o[5]; }); if (mode === 'home') viewHomeOver(); else if (mode === 'goal') viewGoalOver(); else if (mode === 'sled') viewSledOver(); else if (mode === 'luck') viewLuckOver(); else if (mode === 'snow') viewSnowOver(); else if (mode === 'tag') viewTagOver(); else viewOver(); }
      else if (s.st === 'photo' && Array.isArray(s.o)) { order = s.o.slice(0, 3).filter(Array.isArray); teams(); viewPhoto(); }
      else if (s.st === 'result') { if (state === 'photo') shoot(); else state = 'result'; }
    }
    startIn = num(s.si, -5, 60) ?? 0; gameLeft = num(s.gl, 0, 999) ?? 0;
    if (state === 'photo') photoT = max(photoT, num(s.ct, -9, 9) ?? 0);
    if (state === 'play' && s.n !== phaseN && ['intro', 'chant', 'watch', 'fight', 'cheer'].includes(s.ph)) { setPhase(s.ph, num(s.pl, 0.1, 20) ?? 1); phaseN = s.n; phaseT = num(s.pt, 0, 20) ?? 0; }
  }
  function netTick(dt) {
    if (host) for (const a of [...actors]) if (a.lost > 0 && (a.lost -= dt) <= 0) { notice(`${a.name} 님이 나갔어요`); removeActor(a); refill(); shareCast(); }
    if ((sendT += dt) < SEND) return; sendT = min(sendT - SEND, SEND / 2);
    if (!host) reported = ''; if (host) { if (online && privateRoom()) { const r = privateRoom(); report(); if (r.lock) Net.announceSecret({ lock: r.lock, name: r.name, n: friends(), st: state === 'free' || state === 'ready' ? 'free' : mode === 'rose' ? 'play' : mode, d: Travel.local ? 1 : 0 }); } if (isPublic() && online) Net.announce(room, friends(), state === 'free' || state === 'ready' ? 'free' : mode === 'rose' ? 'play' : mode, Travel.HERE); if (Net.size) Net.all(snap()); return; }
    if (!welcomed) return;
    const p = { t: 'p', x: r2(me.x), z: r2(me.z), d: r2(me.dir % (PI * 2)), g: me.trying ? 1 : 0, b: busy() ? 1 : 0, w: me.warp, ...(homing() ? { h: r2(me.h ?? 0) } : {}) }, text = JSON.stringify(p);
    if (text !== lastSent) { lastSent = text; Net.toHost(p); }
  }
  setInterval(() => { if (!host && helloT > 0 && (helloT -= 0.5) <= 0) hello(); }, 500);
  // 방장이 다른 탭을 봐도 놀이가 멈추지 않게, 화면이 가려지면 별도 시계로 계속 돌린다
  let engine = null, engineAt = 0;
  function keepAlive() {
    if (!document.hidden || state === 'entry') { engine?.terminate(); engine = null; return; }
    if (engine) return; engineAt = performance.now();
    try { engine = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 50)'], { type: 'text/javascript' }))); } catch { return; }
    engine.onmessage = () => { const now = performance.now(); let dt = min(1, (now - engineAt) / 1000); engineAt = now; for (; dt > 0; dt -= 0.05) tick(min(0.05, dt)); };
  }
  document.addEventListener('visibilitychange', keepAlive);          // 가려진 탭에서 도착해도 멈추지 않게 입장할 때도 부른다


  /* ---------- 매 순간 ---------- */
  function setTimer(sec) {
    const s = Math.ceil(sec), t = `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}` + (s <= 10 ? ' 곧 끝나요' : '');
    if ($('timer').textContent !== t) { $('timer').textContent = t; $('timer-item').classList.toggle('is-urgent', s <= 10); }
  }
  function tick(dt) {
    if (state === 'entry' || !me || leaving) return;
    clock += dt;
    netTick(dt); tickMove(dt); if (leaving) return; actors.forEach(a => { if (host && a.bot) think(a, dt); if (mine(a)) move(a, dt); else drift(a, dt); });

    moveShots(dt); $('toss').classList.toggle('is-cooling', !canToss(me)); $('bow').classList.toggle('is-cooling', !canBow(me)); if (lucky()) for (const a of actors) a.hpEl.classList.toggle('is-safe', a.team === 1 && a.guardT > 0);
    tickIdle(dt); tickUfo(dt); tugCherries(dt); $('swap').classList.toggle('is-off', !!me.box); showSwap();
    if (state === 'free' || state === 'ready') for (const p of gifts()) if (p.visible) {
      const u = p.userData; u.t += dt;
      if (u.drop > 0 && (u.drop = max(0, u.drop - dt * 1.5)) === 0) { V.pop(u.x, 0.6, u.z); if (u.owner === me.id) beep(300, 0.1); }     // 하늘에서 떨어진다
      p.position.set(u.x, u.drop > 0 ? 0.2 + u.drop * u.drop * 7 : V.calm.matches ? 0.1 : 0.2 + Math.abs(sin(u.t * 2.4)) * 0.4, u.z); p.rotation.y = V.calm.matches ? 0.5 : u.t * 0.9;
      if (u.drop > 0) continue;
      const near = actors.filter(a => hypot(a.x - u.x, a.z - u.z) < RULE.pickRange && !isBusy(a)), a = near.find(a => canOpen(a, p));
      if (a) { if (host) openBox(a, p); } else if (near.includes(me) && toastT <= 0) toast(u.owner !== null && u.owner !== me.id ? `${byId(u.owner)?.name ?? '친구'}의 선물이에요` : '선물은 하나씩! 뽑기를 누르면 새로 나와요');
    }
    if (state === 'ready') {
      startIn -= dt; const n = Math.ceil(startIn); if (n > 0 && n <= 3 && n !== lastCount) { lastCount = n; beep(620, 0.12); }
      guide(`${Math.max(1, Math.ceil(startIn))}초 뒤 ${GAMES[mode].name}! ${GAMES[mode].rule}`);
      if (host && startIn <= 0) startPlay();
    }
    if (state === 'play') (mode === 'home' ? tickHome : mode === 'goal' ? tickGoal : mode === 'sled' ? tickSled : mode === 'luck' ? tickLuck : mode === 'snow' ? tickSnow : mode === 'tag' ? tickTag : tickPlay)(dt);
    if (state === 'over' && (startIn -= dt) <= 0 && host) startPhoto();
    if (host && state === 'result' && friends() > 1 && (resultT += dt) > 25) backToVillage();          // 친구들이 있으면 사진을 보는 동안에도 마을은 다시 열린다
    if (state === 'photo') tickPhoto(dt);
    V.tagger.rotation.y += turnTo(V.tagger.rotation.y, tagFace) * min(1, dt * 14);
    if (cardT > 0 && $('reveal').open && (cardT -= dt) <= 0) $('reveal').close();
    if (toastT > 0 && (toastT -= dt) <= 0) show(guideText);

    // 카메라가 나를 따라온다
    const f = min(1, dt * 3); const near = (state === 'play' || state === 'over') && mode === 'rose' ? 0.62 : 0.92, high = near < 0.9 ? 6 : 1.6;
    if (state === 'photo' || state === 'result') { const p = lens(); V.follow.x += (p[0] - V.follow.x) * f; V.follow.y += (p[1] - V.follow.y) * f; V.follow.z += (p[2] - V.follow.z) * f; placeTags(dt); return; }
    if (homing()) { lookHome(dt); placeTags(dt); return; }
    if (riding()) { lookSled(dt); placeTags(dt); return; }
    V.follow.x += (me.x * near - V.follow.x) * f; V.follow.z += (me.z * near - V.follow.z) * f; V.follow.y += (high - V.follow.y) * f;
    placeTags(dt);
  }
  // 이름은 마우스를 올린 사람만. 터치에서는 누르면 2초 동안 보인다
  let over = null, overT = 0;
  stage.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') over = [e.clientX, e.clientY]; });
  stage.addEventListener('pointerleave', () => { over = null; });
  stage.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') { over = [e.clientX, e.clientY]; overT = 2; } });
  const topOf = a => V.toScreen(a.x, 0.05 + (a.step || 0) + (a.up || 0) + (5 + a.extra + (a.crateG?.visible ? 1.5 : 0) + a.body.position.y - (babyOf(a) === 'crawl' ? 0.7 : 0)) * V.size, a.z);
  function actorAt(cx, cy) {
    const r = stage.getBoundingClientRect(), x = cx - r.left, y = cy - r.top;
    return actors.map(a => ({ a, p: topOf(a) })).sort((m, n) => m.p.depth - n.p.depth).find(({ a, p }) => { const f = V.toScreen(a.x, (a.step || 0) + (a.up || 0), a.z), h = f.y - p.y; return Math.abs(x - f.x) < min(h * 0.28, 60) && y < f.y + 6 && y > p.y - 6; })?.a ?? null;
  }
  function placeTags(dt) {
    if (overT > 0 && (overT -= dt) <= 0) over = null;
    // 5는 맨머리 높이, extra는 머리에 쌓인 만큼 (캐릭터 크기를 곱하기 전)
    const list = actors.map(a => ({ a, p: topOf(a) })).sort((m, n) => m.p.depth - n.p.depth), who = over && !busy() && !stage.classList.contains('is-turning') ? actorAt(...over) : null;
    stage.classList.toggle('is-aiming', !!who && who !== me);
    list.forEach(({ a, p }, i) => {
      if (a.bubbleT > 0 && (a.bubbleT -= dt) <= 0) a.bubble.textContent = '';
      if (a.emojiT > 0 && (a.emojiT -= dt) <= 0) a.emoji.textContent = '';
      a.tag.style.transform = `translate(${p.x.toFixed(1)}px, ${(p.y - 8).toFixed(1)}px) translate(-50%, -100%)`;
      a.tag.style.zIndex = list.length - i;
      a.tag.classList.toggle('is-named', a === who);
    });
  }

  /* ---------- 다른 마을에서 옮겨 왔을 때 ---------- */
  if (carried) (async () => {
    nick.value = tidy(String(carried.name)).slice(0, 8);
    if (listed) { const r = rows.find(r => r.name === carried.room); if (r) { r.radio.checked = true; picked = true; } }
    if (carried.sound) $('sound').click();
    if (!await window.villageReady) { Travel.done(); return; }
    updateForm(); $('entry-form').requestSubmit(enter.disabled ? null : enter);
  })();
})();
