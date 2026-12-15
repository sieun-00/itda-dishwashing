#!/bin/bash
# 같이 해요, 설거지 — Mac에서 실행 (더블클릭)
# 처음 한 번은 "확인되지 않은 개발자" 창이 뜰 수 있어요: 이 파일을 오른쪽 클릭 → 열기 → 열기
cd "$(dirname "$0")"
if command -v python3 >/dev/null 2>&1; then
  python3 serve.py
else
  echo "python3가 없어요. 터미널에서 'xcode-select --install'을 실행한 뒤 다시 열어 주세요."
  read -n 1 -s -r -p "아무 키나 누르면 닫혀요"
fi
