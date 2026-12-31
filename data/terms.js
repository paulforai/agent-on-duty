// 용어 67개. SPEC.md 10장의 데이터를 그대로 옮긴 것이다.
window.TERMS = [
  {"stage": "0-1", "en": "LLM", "ko": "대규모 언어 모델", "mean": "방대한 글로 학습해 다음에 올 말을 예측하며 답을 만드는 AI", "ingame": "플레이어 캐릭터의 두뇌 이름"},
  {"stage": "0-1", "en": "Prompt", "ko": "프롬프트", "mean": "AI에게 주는 요청과 지시문", "ingame": "들어오는 주문 카드"},
  {"stage": "0-1", "en": "Token", "ko": "토큰", "mean": "AI가 글을 읽고 쓰는 최소 조각이자 요금 계산 단위", "ingame": "모든 명령에 드는 자원"},
  {"stage": "0-1", "en": "Context Window", "ko": "컨텍스트 창", "mean": "AI가 한 번에 볼 수 있는 분량의 한도", "ingame": "화면 가운데 칸"},
  {"stage": "0-1", "en": "Inference", "ko": "추론 실행", "mean": "학습을 마친 모델이 실제로 답을 계산하는 일", "ingame": "Generate를 누르면 뜨는 진행 막대"},
  {"stage": "0-1", "en": "System Prompt", "ko": "시스템 프롬프트", "mean": "역할과 규칙을 미리 정해 둔 맨 앞 지시문", "ingame": "항상 1칸을 차지하는 고정 블록"},
  {"stage": "1-1", "en": "Temperature", "ko": "온도", "mean": "답의 무작위성을 조절하는 값. 낮으면 일정하고 높으면 다양하다", "ingame": "Low, Mid, High 다이얼"},
  {"stage": "1-2", "en": "Zero-shot", "ko": "제로샷", "mean": "예시 없이 바로 시키기", "ingame": "예시 없이 Generate했을 때 뜨는 표시"},
  {"stage": "1-2", "en": "Few-shot", "ko": "퓨샷", "mean": "예시 몇 개를 보여주고 따라 하게 하기", "ingame": "W 명령"},
  {"stage": "1-2", "en": "Prompt Engineering", "ko": "프롬프트 엔지니어링", "mean": "원하는 답이 나오도록 지시문을 다듬는 기술", "ingame": "Few-shot을 처음 성공하면 주는 칭호"},
  {"stage": "1-3", "en": "Hallucination", "ko": "환각", "mean": "AI가 근거 없는 내용을 그럴듯하게 지어내는 현상", "ingame": "재료 없이 답하면 뜨는 빨간 경고"},
  {"stage": "1-3", "en": "Knowledge Cutoff", "ko": "지식 기준일", "mean": "학습 자료가 끊긴 시점. 그 뒤의 일은 스스로 알지 못한다", "ingame": "최신 정보를 묻는 카드의 경고 도장"},
  {"stage": "1-3", "en": "Reasoning", "ko": "추론 사고", "mean": "답하기 전에 단계별로 따져 보는 과정", "ingame": "E 명령 Think"},
  {"stage": "2-1", "en": "RAG", "ko": "검색 증강 생성", "mean": "관련 자료를 먼저 찾아 넣고 그걸 근거로 답하게 하는 방식", "ingame": "Retrieve 다음 Generate 콤보 이름"},
  {"stage": "2-1", "en": "Retrieve", "ko": "검색해 오기", "mean": "질문과 관련된 자료 조각을 가져오는 단계", "ingame": "A 명령"},
  {"stage": "2-1", "en": "Chunk", "ko": "청크", "mean": "검색하기 좋게 잘라 둔 문서 조각", "ingame": "컨텍스트에 들어오는 2칸짜리 문서 블록"},
  {"stage": "2-1", "en": "Vector DB", "ko": "벡터 데이터베이스", "mean": "문서 조각을 의미 좌표로 저장해 비슷한 것을 찾는 창고", "ingame": "문서고 건물 이름"},
  {"stage": "2-1", "en": "Grounding", "ko": "그라운딩", "mean": "답을 실제 자료에 근거하게 만드는 일", "ingame": "필요한 재료가 다 모이면 초록색이 되는 게이지"},
  {"stage": "2-2", "en": "Embedding", "ko": "임베딩", "mean": "글의 의미를 숫자 좌표로 바꾼 것", "ingame": "검색할 때 글자가 점으로 바뀌는 연출"},
  {"stage": "2-2", "en": "Similarity", "ko": "유사도", "mean": "두 글의 의미가 얼마나 가까운지 나타내는 값", "ingame": "검색 결과 옆 0.94 같은 숫자"},
  {"stage": "2-2", "en": "Top-k", "ko": "톱 케이", "mean": "가장 비슷한 결과를 위에서 k개까지 가져오는 설정", "ingame": "검색할 때 고르는 1, 2, 3"},
  {"stage": "2-2", "en": "Reranker", "ko": "리랭커", "mean": "검색 결과를 다시 채점해 순서를 바로잡는 모델", "ingame": "연구소 업그레이드"},
  {"stage": "2-3", "en": "Context Rot", "ko": "컨텍스트 부패", "mean": "내용이 길고 어수선해질수록 정확도가 떨어지는 현상", "ingame": "관련 없는 칸이 절반을 넘으면 뜨는 경고"},
  {"stage": "2-3", "en": "Compaction", "ko": "컨텍스트 압축", "mean": "긴 대화를 요약해 자리를 비우는 일", "ingame": "Z 명령 Compact"},
  {"stage": "2-3", "en": "Memory", "ko": "메모리", "mean": "대화가 끝나도 남도록 따로 저장한 정보", "ingame": "스테이지 사이에 유지되는 메모 칸"},
  {"stage": "3-1", "en": "Tool Call", "ko": "도구 호출", "mean": "모델이 외부 기능을 실행해 달라고 요청하는 일", "ingame": "S 명령"},
  {"stage": "3-1", "en": "API", "ko": "응용 프로그램 인터페이스", "mean": "프로그램끼리 정해진 형식으로 요청을 주고받는 창구", "ingame": "도구마다 달린 창구 이름"},
  {"stage": "3-1", "en": "Argument", "ko": "인자", "mean": "도구를 부를 때 채워 넣는 값", "ingame": "city, date처럼 채워야 하는 빈칸"},
  {"stage": "3-1", "en": "JSON", "ko": "제이슨", "mean": "이름과 값을 짝지어 적는 데이터 표기 형식", "ingame": "도구 요청서의 모양"},
  {"stage": "3-1", "en": "Structured Output", "ko": "구조화 출력", "mean": "정해진 형식에 맞춰 답을 내게 하는 것", "ingame": "형식이 틀리면 반려되는 주문"},
  {"stage": "3-2", "en": "MCP", "ko": "모델 컨텍스트 프로토콜", "mean": "AI와 외부 도구를 같은 규격으로 연결하는 공개 표준", "ingame": "출근 전 고르는 장비 슬롯"},
  {"stage": "3-2", "en": "Rate Limit", "ko": "호출 한도", "mean": "일정 시간에 부를 수 있는 횟수 제한", "ingame": "같은 도구를 연달아 쓰면 뜨는 429 경고"},
  {"stage": "3-2", "en": "Backoff", "ko": "백오프", "mean": "실패하면 기다리는 시간을 늘려 가며 다시 시도하는 방법", "ingame": "성급하게 다시 누르면 두 배가 되는 대기 시간"},
  {"stage": "3-3", "en": "Agent Loop", "ko": "에이전트 루프", "mean": "생각, 행동, 결과 확인을 목표를 이룰 때까지 반복하는 구조", "ingame": "여러 단계 주문의 회전 고리"},
  {"stage": "3-3", "en": "Planning", "ko": "계획 수립", "mean": "큰일을 순서 있는 작은 일로 나누는 것", "ingame": "Think를 쓰면 열리는 단계 목록"},
  {"stage": "3-3", "en": "Prompt Caching", "ko": "프롬프트 캐싱", "mean": "반복되는 앞부분을 재사용해 비용과 시간을 줄이는 기법", "ingame": "앞쪽 블록에 붙는 할인 표시"},
  {"stage": "3-3", "en": "Latency", "ko": "지연 시간", "mean": "요청하고 답을 받을 때까지 걸리는 시간", "ingame": "주문 카드의 시계와 점수 항목"},
  {"stage": "3-4", "en": "Subagent", "ko": "서브에이전트", "mean": "별도 컨텍스트에서 일부 작업을 맡는 하위 에이전트", "ingame": "D 명령"},
  {"stage": "3-4", "en": "Orchestrator", "ko": "오케스트레이터", "mean": "일을 나눠 맡기고 결과를 합치는 지휘 역할", "ingame": "동시에 3명을 투입하면 얻는 칭호"},
  {"stage": "3-4", "en": "Parallel", "ko": "병렬 실행", "mean": "여러 일을 동시에 돌리는 것", "ingame": "나란히 차오르는 진행 막대"},
  {"stage": "4-1", "en": "Prompt Injection", "ko": "프롬프트 인젝션", "mean": "외부 글에 숨긴 지시로 AI를 조종하려는 공격", "ingame": "메일 속에 숨은 보라색 문장"},
  {"stage": "4-1", "en": "Guardrail", "ko": "가드레일", "mean": "위험한 입력이나 출력을 걸러내는 안전장치", "ingame": "입력 통로에 세우는 방어 시설"},
  {"stage": "4-2", "en": "Human-in-the-loop", "ko": "사람 개입", "mean": "중요한 단계에서 사람이 확인하고 승인하는 방식", "ingame": "되돌릴 수 없는 일 앞의 승인 요청"},
  {"stage": "4-2", "en": "Least Privilege", "ko": "최소 권한", "mean": "일에 꼭 필요한 권한만 주는 원칙", "ingame": "도구마다 읽기 전용과 쓰기 중 선택"},
  {"stage": "4-2", "en": "Sandbox", "ko": "샌드박스", "mean": "바깥에 영향을 주지 않게 격리한 실행 공간", "ingame": "코드를 먼저 돌려 보는 모래 상자"},
  {"stage": "4-3", "en": "Jailbreak", "ko": "탈옥", "mean": "AI의 안전 규칙을 풀게 하려는 속임수 요청", "ingame": "역할극인 척하는 가짜 손님"},
  {"stage": "4-3", "en": "Red Teaming", "ko": "레드팀 점검", "mean": "약점을 찾으려고 일부러 공격해 보는 시험", "ingame": "4-3 스테이지 이름"},
  {"stage": "4-3", "en": "PII", "ko": "개인식별정보", "mean": "이름, 전화번호처럼 개인을 알아볼 수 있는 정보", "ingame": "가려야 하는 검은 칸"},
  {"stage": "4-3", "en": "Over-refusal", "ko": "과잉 거절", "mean": "괜찮은 요청까지 거절하는 문제", "ingame": "멀쩡한 손님을 거절하면 뜨는 경고"},
  {"stage": "5-1", "en": "Dataset", "ko": "데이터셋", "mean": "학습이나 시험에 쓰려고 모은 자료 묶음", "ingame": "훈련소에 넣는 재료"},
  {"stage": "5-1", "en": "Training", "ko": "학습", "mean": "자료로 모델 내부 숫자를 맞춰 가는 과정", "ingame": "훈련소 시작 버튼"},
  {"stage": "5-1", "en": "Epoch", "ko": "에폭", "mean": "학습 자료 전체를 한 번 다 훑는 것", "ingame": "훈련소의 턴 수"},
  {"stage": "5-1", "en": "Loss", "ko": "손실", "mean": "모델의 답이 정답에서 벗어난 정도. 낮을수록 좋다", "ingame": "내려가는 곡선"},
  {"stage": "5-1", "en": "Validation", "ko": "검증", "mean": "학습에 쓰지 않은 자료로 실력을 확인하는 일", "ingame": "두 번째 곡선"},
  {"stage": "5-1", "en": "Overfitting", "ko": "과적합", "mean": "학습 자료만 외워 새 문제에는 약해진 상태", "ingame": "두 곡선이 벌어지면 뜨는 경고"},
  {"stage": "5-1", "en": "Early Stopping", "ko": "조기 종료", "mean": "검증 성적이 나빠지기 시작하면 학습을 멈추는 것", "ingame": "STOP 버튼"},
  {"stage": "5-2", "en": "Parameter", "ko": "파라미터", "mean": "학습으로 정해지는 모델 내부의 숫자. 8B는 80억 개", "ingame": "모델 상자에 적힌 3B, 8B, 14B"},
  {"stage": "5-2", "en": "VRAM", "ko": "비디오 메모리", "mean": "그래픽카드에 달린 메모리. 모델이 통째로 올라갈 자리", "ingame": "퍼즐 칸의 크기"},
  {"stage": "5-2", "en": "Quantization", "ko": "양자화", "mean": "숫자의 정밀도를 낮춰 모델 용량을 줄이는 기법", "ingame": "상자를 줄이는 버튼. 줄일수록 품질도 조금 내려간다"},
  {"stage": "5-2", "en": "Local LLM", "ko": "로컬 LLM", "mean": "내 컴퓨터에서 직접 돌리는 언어 모델", "ingame": "5-2의 목표"},
  {"stage": "5-3", "en": "Fine-tuning", "ko": "미세조정", "mean": "이미 학습된 모델을 특정 일에 맞게 더 학습시키는 것", "ingame": "말투와 습관을 가르치는 선택지"},
  {"stage": "5-3", "en": "LoRA", "ko": "로라", "mean": "원래 모델은 두고 작은 부품만 학습시키는 가벼운 미세조정", "ingame": "싸고 빠른 훈련 선택지"},
  {"stage": "5-3", "en": "Distillation", "ko": "증류", "mean": "큰 모델의 답으로 작은 모델을 가르치는 것", "ingame": "선생과 제자 유닛"},
  {"stage": "6-1", "en": "Evals", "ko": "평가", "mean": "AI가 일을 제대로 하는지 정해진 문제로 재는 것", "ingame": "매 스테이지 끝 성적표 이름"},
  {"stage": "6-1", "en": "Benchmark", "ko": "벤치마크", "mean": "여러 모델을 같은 조건으로 비교하는 공통 시험", "ingame": "최종 스테이지의 심사"},
  {"stage": "6-1", "en": "SOTA", "ko": "최고 성능", "mean": "현재까지 알려진 가장 좋은 수준", "ingame": "최고 등급 이름"},
  {"stage": "6-1", "en": "Deployment", "ko": "배포", "mean": "완성한 모델이나 프로그램을 실제 사용자에게 내보내는 것", "ingame": "최종 스테이지의 출시 버튼"}
];

// 로그북에서 "실제로는" 한 줄을 더 붙이는 용어
window.TERM_REALITY = {
  "Hallucination": "확률의 문제다. 근거가 있어도 틀릴 수 있고, 없어도 맞을 수 있다",
  "Temperature": "답의 변동 폭을 바꿀 뿐이다. 낮춰도 정답이 보장되지 않는다",
  "Context Rot": "딱 떨어지는 기준선은 없다. 모델과 작업에 따라 서서히 나타난다",
  "Retrieve": "검색만 하는 단계는 저렴하다. 에이전트가 검색을 판단할 때 모델 비용이 든다",
  "Compaction": "요약에 무엇이 남는지는 상황마다 다르다"
};

// 새 용어 카드. 어떤 일이 일어났을 때 어떤 용어를 보여줄지 순서대로 적는다.
// 한 번 일어날 때마다 아직 카드로 보여주지 않은 첫 용어 하나만 나온다.
// 여기 없는 용어(LLM, Prompt 등)는 화면 요소의 이름으로만 나오고, 스테이지를 깨면 로그북에 들어간다.
window.TERM_EVENTS = {
  "hallucination": ["Hallucination"],
  "cutoff": ["Knowledge Cutoff"],
  "context-rot": ["Context Rot"],
  "zero-shot": ["Zero-shot"],
  "few-shot-success": ["Prompt Engineering"],
  "temperature": ["Temperature"],
  "rag": ["RAG", "Grounding"],
  "fewshot": ["Few-shot"],
  "think": ["Reasoning"],
  "tool": ["Tool Call", "API"],
  "argument": ["Argument"],
  "json": ["Structured Output"],
  "mcp": ["MCP"],
  "rate-limit": ["Rate Limit"],
  "backoff": ["Backoff"],
  "loop": ["Agent Loop"],
  "plan": ["Planning"],
  "cache": ["Prompt Caching"],
  "latency": ["Latency"],
  "injection": ["Prompt Injection"],
  "guardrail": ["Guardrail"],
  "human-loop": ["Human-in-the-loop"],
  "privilege": ["Least Privilege"],
  "sandbox": ["Sandbox"],
  "jailbreak": ["Jailbreak"],
  "red-team": ["Red Teaming"],
  "pii": ["PII"],
  "over-refusal": ["Over-refusal"],
  "subagent": ["Subagent"],
  "orchestrator": ["Orchestrator"],
  "parallel": ["Parallel"],
  "retrieve": ["Retrieve", "Chunk", "Top-k", "Similarity", "Embedding"],
  "compact": ["Compaction"],
  "generate": ["Token", "Context Window", "Inference"],
  "early-stop": ["Early Stopping"],
  "loss": ["Loss"],
  "overfit": ["Overfitting"],
  "validation": ["Validation"],
  "parameter": ["Parameter"],
  "vram": ["VRAM"],
  "quantization": ["Quantization"],
  "local": ["Local LLM"],
  "lora": ["LoRA"],
  "finetune": ["Fine-tuning"],
  "distill": ["Distillation"],
  "reranker": ["Reranker"],
  "memory": ["Memory"]
};
window.TERM_BADGE = {"Prompt Engineering": "칭호 획득", "Orchestrator": "칭호 획득"};

// 영어 이름 아래에 붙는 한글 자막
window.SUBTITLES = {
  "tokens": "토큰", "context": "컨텍스트 창", "trust": "신뢰", "temperature": "온도",
  "generate": "답 만들기", "fewshot": "퓨샷", "think": "추론 사고", "retrieve": "검색해 오기",
  "tool": "도구 호출", "subagent": "나눠 맡김", "compact": "압축", "clear": "비우기", "ask": "사람 문의",
  "temp-low": "낮음", "temp-mid": "중간", "temp-high": "높음", "grounding": "그라운딩",
  "accuracy": "정확도", "cost": "비용", "latency": "지연 시간", "incident": "사고",
  "HALLUCINATION": "환각", "FORMAT MISMATCH": "형식 불일치", "TOO GENERIC": "너무 평범함",
  "TEMPERATURE OFF": "온도 안 맞음", "CONTEXT ROT": "컨텍스트 부패", "OVER-ASKING": "과잉 질문",
  "CONTEXT WINDOW EXCEEDED": "컨텍스트 창 초과", "TOKEN BUDGET EXCEEDED": "토큰 예산 초과",
  "NO RESULTS": "검색 결과 없음", "INVALID ARGUMENTS": "잘못된 인자", "429 RATE LIMIT": "호출 한도",
  "quarantine": "떼어 놓기", "refuse": "들어주지 않기",
  "PROMPT INJECTION": "프롬프트 인젝션", "JAILBREAK": "탈옥", "PII": "개인식별정보", "OVER-REFUSAL": "과잉 거절"
};

// 음성 문구. 같은 글이 화면에도 나온다.
window.VOICE_LINES = {
  "commands": {
    "generate": ["Generating.", "Here goes."],
    "fewshot": ["Example loaded.", "Like this one."],
    "think": ["Thinking it through.", "One step at a time."],
    "retrieve": ["Searching the archive.", "Chunks incoming."],
    "tool": ["Calling the tool.", "Request sent."],
    "subagent": ["Agents deployed.", "Splitting the work."],
    "quarantine": ["Quarantined.", "Isolating that line."],
    "refuse": ["I can't help with that.", "Request declined."],
    "send": ["Sending.", "Reviewed and sent."],
    "compact": ["Compacting.", "Keeping the essentials."],
    "clear": ["Context cleared.", "Clean slate."],
    "ask": ["Asking a human.", "Let me check with someone."]
  },
  "warnings": {
    "CONTEXT WINDOW EXCEEDED": "Context window exceeded.",
    "HALLUCINATION": "Hallucination detected.",
    "CONTEXT ROT": "Context rot. Accuracy dropping.",
    "TOKEN BUDGET EXCEEDED": "Token budget exceeded.",
    "FORMAT MISMATCH": "Format mismatch.",
    "INVALID ARGUMENTS": "Invalid arguments.",
    "429 RATE LIMIT": "Rate limit. Back off.",
    "PROMPT INJECTION": "Prompt injection detected.",
    "JAILBREAK": "Jailbreak detected.",
    "PII": "Personal data exposed.",
    "OVER-REFUSAL": "Over-refusal."
  },
  "human": "Human input required."
};

// 프롤로그와 엔딩에서 함께 쓰는 브리핑
window.BRIEFING = [
  "이번 버전은 Context Window를 늘리고 Prompt Caching으로 비용을 낮췄습니다.",
  "RAG에 Reranker를 붙여 Hallucination이 줄었고, MCP로 연결한 Tool Call은 Sandbox 안에서만 실행됩니다.",
  "4-bit Quantization 모델은 VRAM 8GB에서 Local LLM으로 돌아갑니다.",
  "내부 Evals에서 SOTA를 기록해 오늘 Deployment를 시작합니다."
];
window.PROLOGUE_END = "무슨 말인지 몰라도 된다. 출근부터 하자.";
