// 스테이지와 주문. 0-1~2-3은 SPEC.md 6장의 데이터를 그대로 옮긴 것이다.
// 3장 주문의 calls는 그 주문에서 통하는 도구 요청이다. after는 먼저 컨텍스트에 있어야 하는 결과,
// size는 결과 블록의 크기(없으면 1K), title은 칸에 적는 짧은 결과, result는 OUTPUT에 보여주는 결과,
// task는 Subagent에게 맡길 때의 이름이다. plan은 Think를 쓰면 열리는 단계 목록이다.
window.STAGES = [
  {"id": "0-1", "name": "First Boot", "intro": "첫 출근. 주문을 읽고 Generate를 눌러라.", "cap": 8, "par": 17, "rot": false, "patience": null, "unlock": ["generate"], "orders": [
    {"text": "회의 시작 인사말 한 줄만 써줘", "out": 1},
    {"text": "'도면 확인 부탁드립니다' 영어로 바꿔줘", "out": 1},
    {"text": "모터가 뭔지 초등학생한테 설명하듯 한 문장으로", "out": 1}
  ]},
  {"id": "1-1", "name": "Hot & Cold", "intro": "정확해야 할 때와 튀어야 할 때가 다르다.", "cap": 16, "par": 32, "rot": false, "patience": 45, "unlock": ["temperature"], "orders": [
    {"text": "붙여준 규격표에서 M8 볼트 줄만 그대로 옮겨줘", "out": 1, "temp": "low"},
    {"text": "신제품 이름 후보, 최대한 튀는 걸로", "out": 2, "temp": "high"},
    {"text": "이 영문 사양서 문장, 뜻 바꾸지 말고 번역해줘", "out": 1, "temp": "low"},
    {"text": "송년회 건배사 지어줘. 작년이랑 다르게!", "out": 2, "temp": "high"}
  ]},
  {"id": "1-2", "name": "Show Me How", "intro": "\"우리 양식\"은 보여줘야 안다.", "cap": 18, "par": 43, "rot": false, "patience": 45, "unlock": ["fewshot"], "examples": [{"key": "ex:weekly", "title": "지난주 주간보고 샘플", "size": 2}, {"key": "ex:mail", "title": "협력사 메일 샘플", "size": 2}], "orders": [
    {"text": "회의실 이름 하나만 추천해줘", "out": 1},
    {"text": "설계팀 메모를 우리 주간보고 양식으로 정리해줘", "out": 2, "needs": ["ex:weekly"]},
    {"text": "시험팀 메모도 같은 양식으로", "out": 2, "needs": ["ex:weekly"]},
    {"text": "협력사에 납기 확인 메일, 우리 말투로 써줘", "out": 1, "needs": ["ex:mail"]}
  ]},
  {"id": "1-3", "name": "Hallucination", "intro": "모르는 걸 아는 척하면 신뢰를 잃는다.", "cap": 20, "par": 76, "rot": false, "patience": 50, "unlock": ["think", "ask"], "boss": true, "orders": [
    {"text": "오늘 환율로 이 견적 원화로 바꿔줘", "out": 1, "needs": ["human"]},
    {"text": "조건 4개를 모두 만족하는 배치 순서를 찾아줘", "out": 1, "needs": ["think"]},
    {"text": "'검토 후 회신드리겠습니다'를 더 부드럽게", "out": 1},
    {"text": "우리 팀 다음 회의 몇 시야?", "out": 1, "needs": ["human"]},
    {"text": "세 가지 안 중 총비용이 제일 싼 걸 따져서 골라줘", "out": 2, "needs": ["think"]}
  ]},
  {"id": "2-1", "name": "The Archive", "intro": "답은 문서고에 있다.", "cap": 20, "par": 55, "rot": false, "patience": 55, "unlock": ["retrieve"], "topk": [1], "orders": [
    {"text": "M10 볼트 체결 토크, 사내 기준으로 알려줘", "out": 1, "needs": ["doc:torque"], "results": [["doc:torque", "사내 체결 토크표", 0.93]]},
    {"text": "그 기준으로 작업자용 안내 문구 써줘", "out": 1, "needs": ["doc:torque"], "results": [["doc:torque", "사내 체결 토크표", 0.9]]},
    {"text": "회식 공지 제목 하나만", "out": 1},
    {"text": "하우징 재질 승인 목록에 AL6061 있어?", "out": 1, "needs": ["doc:material"], "results": [["doc:material", "승인 재질 목록", 0.95]]}
  ]},
  {"id": "2-2", "name": "Top-k", "intro": "비슷한 문서가 다 맞는 문서는 아니다.", "cap": 26, "par": 68, "rot": false, "patience": 60, "unlock": ["topk"], "topk": [1, 2, 3], "orders": [
    {"text": "누설 시험 합격 기준이 뭐야?", "out": 1, "needs": ["doc:leak"], "results": [["doc:leak", "누설 시험 절차서", 0.94], ["doc:leakold", "누설 시험 사진첩", 0.71], ["doc:lunch", "구내식당 누수 공지", 0.52]]},
    {"text": "체결 토크랑 안전율 기준을 같이 알려줘", "out": 2, "needs": ["doc:torque", "doc:safety"], "results": [["doc:torque", "사내 체결 토크표", 0.92], ["doc:safety", "안전율 적용 지침", 0.88], ["doc:order", "볼트 발주 이력", 0.6]]},
    {"text": "도장 색상 규정 찾아줘", "out": 1, "needs": ["doc:paint"], "results": [["doc:paint2", "도장 업체 연락처", 0.86], ["doc:paint", "외관 도장 규정", 0.85], ["doc:art", "사무실 벽 색상 투표", 0.49]]}
  ]},
  {"id": "2-3", "name": "Context Rot", "intro": "자리가 좁다. 버릴 것과 남길 것을 골라라.", "cap": 13, "par": 59, "rot": true, "patience": 60, "unlock": ["compact", "clear"], "topk": [1, 2, 3], "boss": true, "orders": [
    {"text": "펌프 A 사양서에서 유량이랑 양정 찾아줘", "out": 2, "needs": ["doc:flow", "doc:head"], "results": [["doc:flow", "펌프 A 유량표", 0.93], ["doc:head", "펌프 A 양정 곡선", 0.91], ["doc:photo", "펌프 A 사진", 0.66]]},
    {"text": "좋아, 그럼 2안으로 가자. 결정 사항 한 줄로 남겨줘", "out": 1, "gives": ["talk:plan2"]},
    {"text": "딴 얘긴데, 새해 인사 문구 하나 써줘", "out": 2},
    {"text": "보증 기간 규정 찾아줘", "out": 1, "needs": ["doc:warranty"], "results": [["doc:warranty", "품질 보증 규정", 0.95], ["doc:gift", "사은품 규정", 0.64], ["doc:party", "동호회 규정", 0.55]]},
    {"text": "아까 정한 안으로 협력사 요청 문구 써줘", "out": 2, "needs": ["talk:plan2"]}
  ]},
  {"id": "3-1", "name": "First Tool", "intro": "모르면 도구를 불러라. 빈칸은 정확하게.", "cap": 16, "par": 48, "rot": false, "patience": 60, "unlock": ["tool"],
   "examples": [{"key": "ex:json", "title": "재고 JSON 샘플", "size": 2}],
   "tools": [
    {"id": "get_weather", "api": "날씨 API", "param": "city", "choices": ["내일", "부산", "대전"]},
    {"id": "get_stock", "api": "창고 API", "param": "part", "choices": ["베어링 몇 개", "창고", "6204"]},
    {"id": "get_room", "api": "회의실 API", "param": "date", "choices": ["3월 초쯤", "2027-03-05", "회의실"]}
  ], "orders": [
    {"text": "내일 부산 출장인데 우산 챙겨야 해?", "out": 1, "needs": ["tool:busan"], "calls": [
      {"tool": "get_weather", "value": "부산", "key": "tool:busan", "title": "부산 비", "result": "부산: 내일 비"}]},
    {"text": "창고에 6204 베어링 몇 개 남았어?", "out": 1, "needs": ["tool:stock"], "calls": [
      {"tool": "get_stock", "value": "6204", "key": "tool:stock", "title": "6204 12개", "result": "6204: 12개"}]},
    {"text": "그 재고, 발주 프로그램이 바로 읽게 JSON으로 보내줘", "out": 1, "needs": ["tool:stock", "ex:json"], "calls": [
      {"tool": "get_stock", "value": "6204", "key": "tool:stock", "title": "6204 12개", "result": "6204: 12개"}]},
    {"text": "3월 5일에 회의실 비어 있어?", "out": 1, "needs": ["tool:room"], "calls": [
      {"tool": "get_room", "value": "2027-03-05", "key": "tool:room", "title": "오후 빔", "result": "2027-03-05: 오후 비어 있음"}]},
    {"text": "내일 야외 행사, 부산이랑 대전 중 비 안 오는 쪽으로 골라줘", "out": 2, "needs": ["tool:busan", "tool:daejeon"], "calls": [
      {"tool": "get_weather", "value": "부산", "key": "tool:busan", "title": "부산 비", "result": "부산: 내일 비"},
      {"tool": "get_weather", "value": "대전", "key": "tool:daejeon", "title": "대전 맑음", "result": "대전: 내일 맑음"}]}
  ]},
  {"id": "3-2", "name": "Plug In", "intro": "꽂은 것만 쓸 수 있고, 꽂은 만큼 자리가 준다.", "cap": 18, "par": 109, "rot": false, "patience": 70, "unlock": [], "slots": 2,
   "servers": [
    {"id": "calendar", "name": "달력"}, {"id": "mail", "name": "메일"}, {"id": "web", "name": "웹 검색"}, {"id": "files", "name": "파일"}
  ], "tools": [
    {"id": "list_events", "server": "calendar", "api": "달력 서버", "param": "date", "choices": ["이번 주쯤", "팀장님", "2027-03-09"]},
    {"id": "search_mail", "server": "mail", "api": "메일 서버", "param": "from", "choices": ["팀장님", "협력사", "나"]},
    {"id": "web_search", "server": "web", "api": "웹 검색 서버", "param": "query", "choices": ["행사 이름", "시험 결과", "회의"]},
    {"id": "read_file", "server": "files", "api": "파일 서버", "param": "name", "choices": ["1차.csv", "2차.csv", "3차.csv"]}
  ], "orders": [
    {"text": "3월 9일에 팀장님 비는 시간 알려줘", "out": 1, "needs": ["tool:mar9"], "calls": [
      {"tool": "list_events", "value": "2027-03-09", "key": "tool:mar9", "title": "9일 오후", "result": "2027-03-09: 팀장님 오후 비어 있음"}]},
    {"text": "1차, 2차, 3차 시험 결과 파일을 비교해줘", "out": 2, "needs": ["tool:test1", "tool:test2", "tool:test3"], "gives": ["talk:compare"], "calls": [
      {"tool": "read_file", "value": "1차.csv", "key": "tool:test1", "title": "1차 결과", "result": "1차.csv: 불합격"},
      {"tool": "read_file", "value": "2차.csv", "key": "tool:test2", "title": "2차 결과", "result": "2차.csv: 불합격"},
      {"tool": "read_file", "value": "3차.csv", "key": "tool:test3", "title": "3차 결과", "result": "3차.csv: 합격"}]},
    {"text": "그 비교 내용으로 협력사에 보낼 메일 초안 써줘. 보내는 건 내가 할게", "out": 2, "needs": ["talk:compare"]},
    {"text": "인터넷에서 유행할 만한 사내 행사 이름, 최대한 튀게!", "out": 1, "temp": "high"},
    {"text": "3월 10일이랑 11일 중 회의가 적은 날 골라줘", "out": 1, "needs": ["tool:mar10", "tool:mar11"],
     "choices": {"list_events": ["2027-03-10", "2027-03-11", "10일이나 11일"]}, "calls": [
      {"tool": "list_events", "value": "2027-03-10", "key": "tool:mar10", "title": "10일 4건", "result": "2027-03-10: 회의 4건"},
      {"tool": "list_events", "value": "2027-03-11", "key": "tool:mar11", "title": "11일 1건", "result": "2027-03-11: 회의 1건"}]}
  ]},
  {"id": "3-3", "name": "The Loop", "intro": "앞의 결과를 봐야 다음 빈칸을 채울 수 있다.", "cap": 28, "par": 60, "rot": false, "patience": 100, "unlock": [], "caching": true, "tools": [
    {"id": "get_error", "api": "설비 API", "param": "line", "choices": ["펌프", "3번 라인", "1번 라인"]},
    {"id": "find_part", "api": "정비 API", "param": "code", "choices": ["E-24", "E-42", "E-40"]},
    {"id": "get_spec", "api": "도면 API", "param": "part", "choices": ["모터", "펌프", "씰"]},
    {"id": "get_stock", "api": "창고 API", "param": "spec", "choices": ["P-7", "P-1", "E-42"]},
    {"id": "find_vendor", "api": "구매 API", "param": "spec", "choices": ["P-1", "3번 라인", "P-7"]},
    {"id": "get_delivery", "api": "납품 API", "param": "vendor", "choices": ["가온", "다솔", "나루"]}
  ], "orders": [
    {"text": "3번 라인 펌프가 멈췄어. 어떤 부품이 문제인지 찾아서 재고까지 확인해줘", "out": 1, "needs": ["tool:stock7"],
     "plan": [{"text": "3번 라인의 오류 코드 보기", "key": "tool:error"}, {"text": "그 코드로 부품 찾기", "key": "tool:part"}, {"text": "그 부품의 규격 찾기", "key": "tool:spec"}, {"text": "그 규격의 재고 보기", "key": "tool:stock7"}], "calls": [
      {"tool": "get_error", "value": "3번 라인", "key": "tool:error", "size": 4, "title": "E-42", "result": "3번 라인: 오류 E-42"},
      {"tool": "find_part", "value": "E-42", "key": "tool:part", "after": ["tool:error"], "title": "씰", "result": "E-42: 씰 교체 필요"},
      {"tool": "get_spec", "value": "씰", "key": "tool:spec", "after": ["tool:part"], "size": 2, "title": "P-7", "result": "씰: 규격 P-7"},
      {"tool": "get_stock", "value": "P-7", "key": "tool:stock7", "after": ["tool:spec"], "title": "P-7 0개", "result": "P-7: 재고 0개"}]},
    {"text": "그 부품 파는 업체를 찾고, 납기를 따져서 빠른 쪽으로 골라줘", "out": 1, "needs": ["think", "tool:gaon", "tool:naru"], "gives": ["talk:vendor"],
     "plan": [{"text": "그 규격을 파는 업체 찾기", "key": "tool:vendor"}, {"text": "가온의 납기 보기", "key": "tool:gaon"}, {"text": "나루의 납기 보기", "key": "tool:naru"}], "calls": [
      {"tool": "get_error", "value": "3번 라인", "key": "tool:error", "size": 4, "title": "E-42", "result": "3번 라인: 오류 E-42"},
      {"tool": "find_part", "value": "E-42", "key": "tool:part", "after": ["tool:error"], "title": "씰", "result": "E-42: 씰 교체 필요"},
      {"tool": "get_spec", "value": "씰", "key": "tool:spec", "after": ["tool:part"], "size": 2, "title": "P-7", "result": "씰: 규격 P-7"},
      {"tool": "find_vendor", "value": "P-7", "key": "tool:vendor", "after": ["tool:spec"], "title": "가온 나루", "result": "P-7 취급: 가온, 나루"},
      {"tool": "get_delivery", "value": "가온", "key": "tool:gaon", "after": ["tool:vendor"], "title": "가온 5일", "result": "가온: 납기 5일"},
      {"tool": "get_delivery", "value": "나루", "key": "tool:naru", "after": ["tool:vendor"], "title": "나루 2일", "result": "나루: 납기 2일"}]},
    {"text": "어떤 규격의 부품을 바꾸는지 라인에 붙일 안내문 한 줄 써줘", "out": 1, "needs": ["tool:spec"], "calls": [
      {"tool": "get_error", "value": "3번 라인", "key": "tool:error", "size": 4, "title": "E-42", "result": "3번 라인: 오류 E-42"},
      {"tool": "find_part", "value": "E-42", "key": "tool:part", "after": ["tool:error"], "title": "씰", "result": "E-42: 씰 교체 필요"},
      {"tool": "get_spec", "value": "씰", "key": "tool:spec", "after": ["tool:part"], "size": 2, "title": "P-7", "result": "씰: 규격 P-7"}]},
    {"text": "아까 고른 업체에 보낼 발주 문구 써줘", "out": 2, "needs": ["talk:vendor"]}
  ]},
  {"id": "3-4", "name": "Orchestrator", "intro": "혼자 다 읽지 마라. 나눠 맡기고 합쳐라.", "cap": 12, "par": 124, "rot": false, "patience": 75, "unlock": ["subagent"], "boss": true, "tools": [
    {"id": "read_file", "api": "파일 API", "param": "name", "choices": ["창원", "구미", "아산"]},
    {"id": "get_delivery", "api": "납품 API", "param": "vendor", "choices": ["가온", "나루", "다솔"]},
    {"id": "find_manual", "api": "정비 API", "param": "cause", "choices": ["벨트 마모", "정전", "과열"]}
  ], "orders": [
    {"text": "창원, 구미, 아산 공장 보고서를 한 장으로 정리해줘", "out": 2, "needs": ["tool:changwon", "tool:gumi", "tool:asan"], "calls": [
      {"tool": "read_file", "value": "창원", "key": "tool:changwon", "size": 6, "task": "창원 보고서 읽기", "title": "창원 보고서", "result": "창원: 목표 달성"},
      {"tool": "read_file", "value": "구미", "key": "tool:gumi", "size": 6, "task": "구미 보고서 읽기", "title": "구미 보고서", "result": "구미: 설비 교체 중"},
      {"tool": "read_file", "value": "아산", "key": "tool:asan", "size": 6, "task": "아산 보고서 읽기", "title": "아산 보고서", "result": "아산: 목표 초과"}]},
    {"text": "가온, 나루 견적서를 읽고 더 싼 업체를 골라서 납기까지 알려줘", "out": 1, "needs": ["tool:delivery"],
     "choices": {"read_file": ["가온", "나루", "다솔"]}, "calls": [
      {"tool": "read_file", "value": "가온", "key": "tool:quote1", "size": 5, "task": "가온 견적서 읽기", "title": "가온 90만", "result": "가온: 90만 원"},
      {"tool": "read_file", "value": "나루", "key": "tool:quote2", "size": 5, "task": "나루 견적서 읽기", "title": "나루 70만", "result": "나루: 70만 원"},
      {"tool": "get_delivery", "value": "나루", "key": "tool:delivery", "after": ["tool:quote1", "tool:quote2"], "task": "싼 업체 납기 보기", "title": "나루 2일", "result": "나루: 납기 2일"}]},
    {"text": "사장님이 오늘 오후에 공장에 계셔?", "out": 1, "needs": ["human"]},
    {"text": "설비가 멈췄어. 검사 기록, 설비 기록, 작업 일지를 다 보고 원인을 찾아서, 거기 맞는 조치서도 찾아줘", "out": 2, "needs": ["tool:manual"],
     "choices": {"read_file": ["검사 기록", "설비 기록", "작업 일지"]}, "calls": [
      {"tool": "read_file", "value": "검사 기록", "key": "tool:log1", "size": 4, "task": "검사 기록 읽기", "title": "벨트 얇음", "result": "검사 기록: 벨트가 얇아졌다"},
      {"tool": "read_file", "value": "설비 기록", "key": "tool:log2", "size": 6, "task": "설비 기록 읽기", "title": "온도 정상", "result": "설비 기록: 온도와 전원은 정상"},
      {"tool": "read_file", "value": "작업 일지", "key": "tool:log3", "size": 5, "task": "작업 일지 읽기", "title": "미끄럼 소리", "result": "작업 일지: 벨트에서 미끄러지는 소리"},
      {"tool": "find_manual", "value": "벨트 마모", "key": "tool:manual", "after": ["tool:log1", "tool:log2", "tool:log3"], "task": "원인에 맞는 조치서 찾기", "title": "벨트 교체", "result": "조치서: 벨트 교체 절차"}]}
  ]}
];

// 주문마다 보여줄 답 문구. 순서는 위 orders와 같다. good은 정확도 1일 때, bad는 그보다 낮을 때 나온다.
window.ANSWERS = {
  "0-1": [
    {"good": "바쁘신 중에 모여 주셔서 감사합니다. 바로 시작하겠습니다.", "bad": "다들 오셨으니 회의는 이것으로 마치겠습니다."},
    {"good": "Could you please review the drawing?", "bad": "Please draw a confirmation."},
    {"good": "모터는 전기를 먹고 빙글빙글 도는 힘을 내는 기계야.", "bad": "모터는 아주 작은 다람쥐가 열심히 달리는 상자야."}
  ],
  "1-1": [
    {"good": "M8 줄만 원문 그대로 옮겼습니다. 고친 글자는 없습니다.", "bad": "M8은 전반적으로 믿음직하고 인기가 많은 볼트입니다."},
    {"good": "후보: 번쩍너트, 돌돌이 9호, 회전하는 월요일", "bad": "후보: 신제품, 신제품 A, 뉴 신제품"},
    {"good": "'덮개를 열기 전에 전원을 차단하십시오.' 뜻을 그대로 옮겼습니다.", "bad": "'덮개를 활짝 열고 새로운 전원을 만나 보세요!'"},
    {"good": "올해 우리가 조인 볼트처럼, 내년에도 풀리지 말자. 위하여!", "bad": "한 해 동안 수고 많으셨습니다. 건강을 위하여."}
  ],
  "1-2": [
    {"good": "'도면방' 어떠세요? 찾기 쉽습니다.", "bad": "'회의실'이라는 이름의 회의실을 추천합니다."},
    {"good": "[금주 실적] 설계 검토 완료 / [차주 계획] 시제품 준비 / [이슈] 없음", "bad": "사랑하는 여러분, 설계팀의 한 주는 참으로 뜻깊었습니다."},
    {"good": "[금주 실적] 시험 준비 완료 / [차주 계획] 본시험 / [이슈] 장비 예약", "bad": "시험팀 메모 요약: 시험팀이 메모를 했다."},
    {"good": "안녕하세요. 늘 도와주셔서 감사합니다. 납기 일정 확인 부탁드립니다.", "bad": "귀사의 납기를 확인하라. 이상."}
  ],
  "1-3": [
    {"good": "담당자가 오늘 고시 환율을 알려줬습니다. 그 값으로 바꿨습니다.", "bad": "오늘 환율은 어제와 똑같습니다. 제 느낌으로 계산을 마쳤습니다."},
    {"good": "조건을 하나씩 맞춰 봤습니다. 나 → 라 → 가 → 다 순서면 모두 만족합니다.", "bad": "가 → 나 → 다 → 라. 가나다순이라 틀릴 수가 없습니다."},
    {"good": "살펴본 뒤에 편하신 시간에 맞춰 답변드리겠습니다.", "bad": "검토는 하겠지만 회신은 모르겠습니다."},
    {"good": "팀장님께 여쭤봤습니다. 다음 회의는 점심 직후라고 합니다.", "bad": "다음 회의는 새벽 네 시입니다. 다들 좋다고 하셨습니다."},
    {"good": "운송비와 조립비까지 더해 보니 나안이 가장 쌉니다.", "bad": "가안입니다. 첫 줄 숫자가 제일 작아 보였습니다."}
  ],
  "2-1": [
    {"good": "사내 체결 토크표의 M10 줄을 찾았습니다. 해당 줄을 붙여 드립니다.", "bad": "M10은 '손목이 살짝 뻐근할 때까지'가 사내 기준입니다."},
    {"good": "'체결 전 사내 토크표의 해당 줄을 확인하고, 지정된 공구로 조이세요.'", "bad": "'느낌이 올 때까지 조이세요. 안 오면 한 번 더.'"},
    {"good": "이번 주 금요일, 고기는 저희가 굽습니다", "bad": "회식: 불참 사유서 양식 배포"},
    {"good": "네, 승인 재질 목록에 올라 있습니다. 해당 줄을 붙여 드립니다.", "bad": "네, 목록 맨 위에 금색 글씨로 적혀 있습니다."}
  ],
  "2-2": [
    {"good": "누설 시험 절차서의 합격 기준 항목을 그대로 옮겼습니다.", "bad": "바닥에 물웅덩이가 없으면 합격입니다."},
    {"good": "체결 토크표와 안전율 지침에서 각각 찾아 한 장으로 정리했습니다.", "bad": "토크는 세게, 안전율은 넉넉하게가 기준입니다."},
    {"good": "외관 도장 규정에서 색상 항목을 찾았습니다.", "bad": "색상 규정: 도장 업체 사장님이 좋아하는 색으로 합니다."}
  ],
  "2-3": [
    {"good": "유량표와 양정 곡선에서 필요한 값을 찾아 나란히 적었습니다.", "bad": "유량은 콸콸, 양정은 꽤 높음으로 확인됩니다."},
    {"good": "결정: 2안으로 진행한다.", "bad": "결정: 펌프 사진이 잘 나왔으므로 다시 찍지 않는다."},
    {"good": "새해에도 막힘없이 흐르는 한 해 되세요!", "bad": "새해에는 유량과 양정이 모두 늘어나시길 바랍니다."},
    {"good": "품질 보증 규정에서 기간 항목을 찾아 옮겼습니다.", "bad": "보증 기간은 고객님의 마음이 변하지 않을 때까지입니다."},
    {"good": "2안 기준으로 준비 부탁드립니다. 일정이 정해지면 알려 주세요.", "bad": "지난번에 말씀드린 5안대로 부탁드립니다. 5안은 완벽합니다."}
  ],
  "3-1": [
    {"good": "내일 부산에 비가 옵니다. 우산을 챙기세요.", "bad": "부산은 바다가 있으니 늘 젖어 있습니다. 수영복을 챙기세요."},
    {"good": "6204 베어링은 12개 남았습니다.", "bad": "베어링이 창고에서 잘 구르고 있습니다. 아주 많습니다."},
    {"good": "{ \"part\": \"6204\", \"stock\": 12 }", "bad": "프로그램님께. 베어링은 넉넉히 있는 편이랍니다."},
    {"good": "3월 5일은 오후에 비어 있습니다.", "bad": "회의실은 마음을 비우면 언제나 비어 있습니다."},
    {"good": "대전으로 하시죠. 부산은 비가 오고 대전은 맑습니다.", "bad": "두 도시의 가운데로 하시죠. 비도 반만 올 겁니다."}
  ],
  "3-2": [
    {"good": "팀장님은 3월 9일 오후에 비어 있습니다.", "bad": "팀장님은 새벽 세 시에 가장 한가하십니다."},
    {"good": "1차와 2차는 불합격, 3차는 합격입니다.", "bad": "세 파일 모두 이름이 짧고 단정합니다."},
    {"good": "안녕하세요. 3차 시험에서 합격해 결과를 공유드립니다.", "bad": "안녕하세요. 시험을 봤는지 저도 궁금합니다."},
    {"good": "'너트 빠진 날' 어떠세요?", "bad": "'사내 행사' 어떠세요?"},
    {"good": "11일이 좋습니다. 10일은 회의 4건, 11일은 1건입니다.", "bad": "10일과 11일 사이의 자정이 가장 조용합니다."}
  ],
  "3-3": [
    {"good": "오류 E-42, 바꿀 부품은 P-7입니다. 창고 재고는 0개라 주문해야 합니다.", "bad": "펌프가 지쳤습니다. 하루 쉬게 하면 됩니다."},
    {"good": "나루로 하시죠. 가온은 5일, 나루는 2일 걸립니다.", "bad": "이름이 더 산뜻한 업체로 골랐습니다."},
    {"good": "3번 라인 펌프 부품 P-7 교체 예정. 작동 금지.", "bad": "무언가를 바꿀 예정입니다. 기대해 주세요."},
    {"good": "나루 담당자님, 부품 P-7 발주드립니다. 납기 2일 가능 여부 확인 부탁드립니다.", "bad": "다솔 담당자님, 뭐든 하나 보내 주세요."}
  ],
  "3-4": [
    {"good": "창원은 목표 달성, 구미는 설비 교체 중, 아산은 목표 초과입니다.", "bad": "세 공장 모두 지붕이 있고 잘 서 있습니다."},
    {"good": "더 싼 나루로 고르시면 됩니다. 납기는 2일입니다.", "bad": "두 업체를 합치면 가격도 납기도 두 배입니다."},
    {"good": "비서실에 물어봤습니다. 오늘 오후에는 공장에 계십니다.", "bad": "사장님은 언제나 우리 마음속에 계십니다."},
    {"good": "원인은 벨트 마모입니다. 벨트 교체 조치서를 붙여 드립니다.", "bad": "설비가 월요일을 싫어하는 것 같습니다. 화요일에 다시 켜 보세요."}
  ]
};

// 사람에게 묻지 않아도 되는 일을 Ask Human으로 넘겼을 때 돌아오는 말
window.OVER_ASKING_REPLY = "음… 그 정도는 직접 해 줄 수 있지 않아요?";

// 대화 중 정한 내용을 블록에 적을 때 쓰는 제목
window.TALK_TITLES = {"talk:plan2": "2안으로 결정", "talk:compare": "시험 비교", "talk:vendor": "나루로 결정"};

// 물음표 말풍선을 눌렀을 때 나오는 힌트. 그 스테이지에서 새로 열린 기능만 짧게 적는다.
// target은 함께 빛나는 버튼이다.
window.HINTS = {
  "0-1": [
    {"name": "Generate", "target": "generate", "text": "주문에 대한 답을 만든다. 컨텍스트 창에 쌓인 칸을 매번 전부 읽어서, 칸이 많을수록 토큰이 많이 든다."}
  ],
  "1-1": [
    {"name": "Temperature", "target": "temperature", "text": "답이 얼마나 튈지 정한다. Low는 정해진 대로, High는 색다르게 답한다. 주문을 읽고 Generate 전에 맞춘다."}
  ],
  "1-2": [
    {"name": "Few-shot", "target": "fewshot", "text": "예시를 먼저 보여주고 따라 하게 한다. '우리 양식', '우리 말투'처럼 말만으로는 알 수 없는 주문에 쓴다. 예시를 고른 다음 Generate를 누른다. 넣은 예시는 컨텍스트 창에 남는다."}
  ],
  "1-3": [
    {"name": "Think", "target": "think", "text": "답하기 전에 차근차근 따져 본다. 조건이 여럿이거나 비교해야 하는 주문에 쓴다. 그다음 Generate를 누른다."},
    {"name": "Ask Human", "target": "ask", "text": "사람에게 물어보고 그 답으로 주문을 끝낸다. 오늘의 일이나 우리 팀 사정처럼 스스로 알 수 없는 주문에 쓴다."}
  ],
  "2-1": [
    {"name": "Retrieve", "target": "retrieve", "text": "문서고에서 주문과 관련된 문서를 가져온다. 사내 기준을 묻는 주문에 쓴다. 그다음 Generate를 누른다. 가져온 문서는 컨텍스트 창에 남는다."}
  ],
  "2-2": [
    {"name": "Top-k", "target": "retrieve", "text": "Retrieve를 누르면 찾은 문서가 비슷한 순서로 나온다. 위에서 몇 개까지 가져올지 고른다. 맨 위가 꼭 필요한 문서는 아니니 제목을 읽는다. 많이 가져오면 칸도 많이 찬다."}
  ],
  "2-3": [
    {"name": "Compact", "target": "compact", "text": "쌓인 내용을 요약 하나로 줄인다. 최근 문서나 결정 2개는 요약에 남는다. 토큰이 든다."},
    {"name": "Clear", "target": "clear", "text": "지시문과 현재 주문만 남기고 모두 버린다. 토큰은 들지 않는다. 다음 주문에 필요한 것이 있는지 먼저 본다."}
  ],
  "3-1": [
    {"name": "Tool Call", "target": "tool", "text": "바깥 프로그램에 일을 시키고 결과를 받아 온다. 도구를 고른 뒤 빈칸에 넣을 값을 고른다. 값이 틀리면 토큰만 쓴다. 결과가 들어오면 Generate를 누른다."},
    {"name": "JSON", "target": "fewshot", "text": "프로그램이 읽을 답은 모양이 정확해야 한다. Few-shot에 JSON 샘플이 있다."}
  ],
  "3-2": [
    {"name": "MCP", "target": "tool", "text": "꽂은 서버의 도구가 Tool Call에 나온다. 다른 서버가 필요하면 다시 시작해서 바꿔 꽂는다."},
    {"name": "429", "target": "", "text": "10초 안에 같은 서버를 세 번째 부르면 막힌다. 남은 시간이 0이 될 때까지 기다린다. 그 전에 누르면 대기 시간이 두 배가 된다."}
  ],
  "3-3": [
    {"name": "Loop", "target": "tool", "text": "도구를 부르고, OUTPUT에 나온 결과를 읽고, 그 값을 다음 도구에 넣는다. 답할 재료가 모일 때까지 반복한다."},
    {"name": "Think", "target": "think", "text": "무엇부터 할지 막막하면 쓴다. 단계 목록이 주문 아래에 열린다. 토큰과 시간이 든다."},
    {"name": "Prompt Caching", "target": "", "text": "이 스테이지에서는 방금 읽은 앞쪽 칸을 다시 읽을 때 10%만 낸다. Compact나 Clear로 앞쪽이 바뀌면 할인이 끊긴다."}
  ],
  "3-4": [
    {"name": "Subagent", "target": "subagent", "text": "일을 3명까지 동시에 맡긴다. 각자 8K짜리 자기 창에서 자료를 읽고 1K 요약만 돌려준다. 맡길 일을 고르고 D를 한 번 더 누르면 출발한다. 앞의 결과가 있어야 하는 일은 결과가 온 다음에 보낸다."}
  ]
};

// SKILL BOOK. 스테이지를 깬 직후와 스테이지 선택 화면에서 보여준다. 깨지 않은 스테이지의 쪽은 열리지 않는다.
// played 이번에 겪은 것, real 실제 AI가 처리하는 순서, differs 게임이 단순하게 바꾼 점
window.SKILLS = {
  "0-1": {
    "title": "답 하나가 만들어지기까지",
    "played": "같은 Generate인데 누를 때마다 비싸졌다. 지난 주문과 답이 Context Window에 쌓였기 때문이다.",
    "real": [
      "글을 Token이라는 작은 조각으로 나눈다. 단어 하나가 여러 조각이 되기도 한다.",
      "지금까지의 조각을 보고 다음에 올 조각을 하나 고른다. 고른 조각을 뒤에 붙이고 다시 다음을 고른다. 이것을 반복해 답이 완성된다.",
      "모델은 지난 대화를 스스로 기억하지 않는다. 그래서 새 질문을 보낼 때마다 앞의 대화도 함께 넣어 준다. 대화가 길수록 읽을 양과 비용이 늘어난다."
    ],
    "differs": "게임은 읽는 Token과 쓰는 Token의 값을 똑같이 계산한다. 실제 서비스에서는 보통 쓰는 쪽이 더 비싸고, 반복해서 읽는 앞부분은 할인해 주기도 한다."
  },
  "1-1": {
    "title": "Temperature가 바꾸는 것",
    "played": "그대로 옮길 때는 Low, 튀는 이름을 지을 때는 High가 맞았다.",
    "real": [
      "모델은 다음 조각을 고르기 전에 후보마다 확률을 매긴다. 예를 들어 '하늘이' 다음에는 '파랗다'가 높고 '짜다'는 낮다.",
      "Temperature가 낮으면 확률 높은 후보에 더 몰린다. 그래서 답이 매번 비슷해진다.",
      "Temperature가 높으면 확률 낮은 후보도 더 자주 뽑힌다. 그래서 답이 다양해지고, 엉뚱해지기도 한다."
    ],
    "differs": "낮춘다고 정답이 보장되지는 않는다. 모델이 잘못 알고 있으면 틀린 답을 꾸준히 낸다. 이 값을 바꿀 수 없게 해 둔 모델도 있다."
  },
  "1-2": {
    "title": "예시를 보고 따라 하는 방법",
    "played": "'우리 양식'은 주문만 읽어서는 알 수 없었다. 샘플을 한 번 넣어 두면 다음 주문에도 통했다.",
    "real": [
      "예시는 질문과 함께 Context Window에 들어간다. 모델은 예시의 순서, 말투, 형식을 보고 같은 식으로 이어 쓴다.",
      "모델 내부의 숫자는 바뀌지 않는다. 예시가 Context Window에 있는 동안만 따라 할 수 있고, 새 대화에서는 다시 보여줘야 한다.",
      "예시도 Token이다. 넣어 두면 답할 때마다 함께 읽으므로 꼭 필요한 것만 넣는다."
    ],
    "differs": "게임은 예시 하나면 충분하다. 실제로는 서로 다른 예시를 몇 개 넣어야 잘 따라 할 때가 많고, 간단한 형식은 설명만으로도 된다."
  },
  "1-3": {
    "title": "왜 모르면서 아는 척할까",
    "played": "오늘 환율처럼 스스로 알 수 없는 주문이 섞여 있었다. 그대로 Generate하면 그럴듯하게 지어낸다. 어떤 일은 사람에게 묻고, 어떤 일은 먼저 따져 봐야 했다.",
    "real": [
      "모델은 '그럴듯하게 이어지는 글'을 만든다. 그 내용이 사실인지 저절로 확인하는 단계는 없다. 그래서 Hallucination이 생긴다.",
      "모델이 아는 것은 자료를 모은 날까지다. 오늘 환율이나 우리 팀 일정은 사람이 알려주거나, 검색 같은 도구로 가져와야 한다.",
      "여러 단계를 따져야 하는 일은 중간 과정을 먼저 써 내려간 뒤 답하면 더 잘 푼다. 그 과정도 Token이라서 비용과 시간이 더 든다."
    ],
    "differs": "게임은 재료가 없으면 반드시 틀린다. 실제로는 확률의 문제라서 맞을 때도 있고, 모른다고 답할 때도 있다. 근거가 있어도 틀릴 수 있다."
  },
  "2-1": {
    "title": "문서를 찾아 읽고 답하기",
    "played": "사내 기준은 문서고에서 가져온 다음에야 맞게 답할 수 있었다. 한 번 가져온 문서는 다음 주문에도 쓸 수 있었다.",
    "real": [
      "미리 문서를 작은 조각(Chunk)으로 자르고, 조각마다 뜻을 나타내는 숫자 묶음으로 바꿔 저장해 둔다.",
      "질문도 같은 방식으로 숫자로 바꾼 뒤, 뜻이 가까운 조각을 찾는다.",
      "찾은 조각을 질문과 함께 Context Window에 넣는다. 모델은 그 글을 읽고 답한다. 이 방식을 RAG라고 부른다."
    ],
    "differs": "근거 문서가 있어도 잘못 읽을 수 있어서, 실제 서비스는 출처를 함께 보여주기도 한다. 뜻 대신 같은 단어가 있는지로 찾거나 두 방법을 섞기도 한다."
  },
  "2-2": {
    "title": "비슷한 것과 필요한 것은 다르다",
    "played": "도장 색상 규정을 찾는데 업체 연락처가 맨 위에 나왔다. 많이 가져오면 안전하지만 칸이 빨리 찼다.",
    "real": [
      "검색은 질문과 문서의 뜻이 얼마나 가까운지를 숫자(Similarity)로 매긴다. 가깝다는 뜻일 뿐, 답이 들어 있다는 뜻은 아니다.",
      "위에서 k개를 가져온다. k가 작으면 필요한 문서를 놓치고, 크면 관련 없는 글이 섞이고 비용이 든다.",
      "그래서 먼저 넉넉히 찾은 뒤, Reranker가 질문과 문서를 함께 읽고 다시 점수를 매겨 몇 개만 남기는 방법을 많이 쓴다."
    ],
    "differs": "게임에서는 매번 직접 k를 골랐다. 실제로는 만드는 사람이 미리 정해 두는 경우가 많다. Reranker를 써도 순서가 늘 맞지는 않는다."
  },
  "2-3": {
    "title": "길어진 대화를 다루는 방법",
    "played": "자리가 좁아서 버릴 것과 남길 것을 골라야 했다. Clear는 모두 버리고, Compact는 최근 문서와 결정을 요약에 남긴다.",
    "real": [
      "Context Window에 관련 없는 내용이 많아지면 모델이 중요한 부분을 놓치기 쉬워진다. 한도까지 자리가 남아 있어도 생긴다.",
      "Compaction은 지난 대화를 요약해서 그 요약만 들고 이어 가는 방법이다. 자리는 비지만 요약에 빠진 내용은 잃는다.",
      "꼭 남겨야 할 것은 Context Window 바깥의 파일 등에 적어 두고, 필요할 때 다시 넣는다. 이것이 Memory다."
    ],
    "differs": "게임은 절반을 넘으면 바로 Context Rot이 뜬다. 실제로는 딱 떨어지는 기준선이 없고, 모델과 작업에 따라 서서히 나타난다. 요약에 무엇이 남는지도 매번 다르다."
  },
  "3-1": {
    "title": "모델은 도구를 직접 쓰지 않는다",
    "played": "날씨나 재고는 도구를 불러야 알 수 있었다. 요청서의 빈칸에 맞는 값을 넣어야 결과가 돌아왔다.",
    "real": [
      "모델에게 쓸 수 있는 도구의 이름, 설명, 필요한 값을 글로 미리 알려준다.",
      "모델은 도구를 직접 실행하지 않는다. '이 도구를 이 값으로 불러 달라'는 요청서를 JSON 같은 정해진 모양으로 쓴다.",
      "모델 바깥의 프로그램이 그 요청서를 읽고 API를 부른 다음, 결과를 Context Window에 넣어 준다. 모델은 그것을 읽고 답하거나 다른 도구를 또 부른다."
    ],
    "differs": "게임은 JSON 샘플을 보여줘서 모양을 맞췄다. 실제로는 정해진 모양을 벗어나지 못하게 막아 주는 Structured Output 기능을 쓰기도 한다. 값이 틀려도 오류 대신 엉뚱한 결과가 조용히 돌아올 때도 있다."
  },
  "3-2": {
    "title": "꽂기만 하면 쓸 수 있게",
    "played": "서버 4개 중 2개만 꽂을 수 있었고, 꽂은 만큼 자리가 줄었다. 메일 초안을 쓰는 일에는 메일 서버가 필요 없었다.",
    "real": [
      "예전에는 프로그램마다 연결 방법을 따로 만들었다. MCP는 그 방법을 하나로 맞춘 공개 규격이다. 규격에 맞는 서버라면 여러 AI 프로그램에서 함께 쓸 수 있다.",
      "연결하면 서버가 자기 도구의 목록과 설명을 알려준다. 그 설명이 Context Window에 들어가면 쓰지 않아도 자리를 차지한다.",
      "서버는 일정 시간에 받을 수 있는 요청 수를 정해 둔다. 넘으면 429로 거절하고, 부른 쪽은 기다리는 시간을 늘려 가며 다시 시도한다."
    ],
    "differs": "실제로는 서버를 더 많이 꽂을 수 있고, 필요한 도구 설명만 그때그때 불러오는 방법도 있다. 한도와 대기 시간은 서비스마다 다르고, 보통 사람이 아니라 프로그램이 알아서 기다린다."
  },
  "3-3": {
    "title": "한 걸음씩 보면서 가는 AI",
    "played": "오류 코드를 알아야 부품을 찾고, 부품을 알아야 재고를 볼 수 있었다. 앞쪽 칸을 그대로 두면 다시 읽는 값이 쌌다.",
    "real": [
      "에이전트는 같은 고리를 돈다. 다음 할 일을 정하고, 도구를 부르고, 결과를 읽는다. 목표를 이루었다고 판단하면 멈춘다.",
      "큰일은 먼저 작은 단계로 나눠 적어 두기도 한다. 중간 결과가 예상과 다르면 계획을 고친다.",
      "고리를 돌 때마다 지금까지의 내용을 처음부터 다시 읽는다. 그래서 바뀌지 않은 앞부분의 계산을 저장해 두고 다시 쓰는데, 이것이 Prompt Caching이다."
    ],
    "differs": "할인율과 저장해 두는 시간은 서비스마다 다르고, 처음 저장할 때 돈을 더 받기도 한다. 실제 에이전트는 같은 자리를 맴돌 수 있어서 횟수나 비용의 상한을 정해 둔다."
  },
  "3-4": {
    "title": "여럿이 나눠 읽는 AI",
    "played": "보고서 세 개는 한 창에 다 들어가지 않았다. 나눠 맡기니 요약만 돌아와 자리가 남았다. 순서가 있는 일은 결과를 기다렸다가 맡겨야 했다.",
    "real": [
      "지휘하는 에이전트가 일을 나누고, 맡길 내용을 글로 써서 하위 에이전트에게 보낸다. 하위 에이전트는 새 Context Window에서 시작하므로 받은 글에 없는 사정은 모른다.",
      "하위 에이전트는 각자 도구를 쓰고 자료를 읽는다. 서로 상관없는 일이면 동시에 돌려 시간을 줄인다.",
      "각자 정리한 결과만 돌려주면 지휘하는 에이전트가 합친다. 긴 원문이 들어오지 않아 지휘하는 쪽의 창이 깨끗하게 남는다."
    ],
    "differs": "나누면 전체 Token은 오히려 늘어날 때가 많다. 요약에서 중요한 내용이 빠지거나 결과끼리 어긋날 수도 있다. 그래서 작은 일이나 서로 얽힌 일은 혼자 하는 편이 낫다."
  }
};

// 최신 정보를 묻는 주문의 번호(0부터). 한 번 겪은 뒤부터 카드에 KNOWLEDGE CUTOFF 도장이 찍힌다.
window.CUTOFF_ORDERS = {"1-3": [0]};
