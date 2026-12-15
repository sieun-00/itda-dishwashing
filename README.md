# 설거지 훈련 (혜진원 · 테크포임팩트)

자립을 준비하는 혜진원 학습자가 스스로 설거지를 할 수 있도록 돕는 연습 프로그램이에요.
화면으로 연습(마우스 · 카메라 손 인식), 키트로 연습, 실전 연습(그릇 확인 모델)이 들어 있어요.

- 바로 열기: https://sieun-00.github.io/itda-dishwashing/
- 학습자 화면: `app/index.html` · 선생님 화면: `app/teacher.html`

## 수업에서 쓰는 법 (어디서든 연결)

같은 와이파이가 아니어도, **로그인한** 학습자 노트북과 선생님 화면이 인터넷으로 연결돼요.
계정은 관리자가 Supabase에서 직접 만든 것 하나만 쓰고, 아무나 가입할 수는 없어요.

1. **로그인**: 사이트를 처음 열면 로그인 화면이 나와요. 받은 이메일과 비밀번호를 넣어요. 한 번 로그인하면 그 브라우저에서는 계속 유지돼요. 학습자 노트북도 처음 한 번만 로그인해 두면 돼요.
2. **학습자 명단**: 선생님 화면 위쪽 **학습자 명단**에서 이름을 추가해요. 실명 대신 이름만 쓰거나 별명을 써 주세요.
3. **학습자**: 연습을 시작할 때 '누가 연습해요?'에서 자기 이름을 골라요. 이름 목록은 선생님이 만든 명단이에요.
4. **선생님**: '지금 연습'에서 학습자 화면 · 카메라 · 단계를 보고, 단계 건너뛰기 · 말 보내기를 할 수 있어요. '기록 보기'에서 연습 기록과 메모를 봐요. 학습자 노트북이 여러 대면 위쪽 이름표를 눌러 바꿔 봐요.
5. **로그아웃**: 선생님 화면 위쪽 **로그아웃**, 학습자 화면은 '선생님 화면 연결' 안내 옆 **로그아웃**. 그 브라우저만 로그아웃돼요.

### 어디에 저장되나요

- 명단 · 연습 기록 · 선생님 메모: Supabase(무료 데이터베이스)에 저장돼요. 로그인한 사람만 읽고 쓸 수 있어요.
- 화면 · 카메라 그림: 저장하지 않아요. 로그인한 사람만 들어오는 비공개 실시간 채널로 선생님 화면에만 보내요.
- 인터넷이 잠깐 끊겨도 기록은 노트북에 먼저 저장되고, 다시 연결되면 서버로 올라가요.
- 노트북을 잃어버리거나 비밀번호가 새면 Supabase에서 비밀번호를 바꾸세요. 모든 기기가 다시 로그인해야 해요.

### 무료 사용량

- Supabase 무료 플랜은 실시간 메시지가 한 달 200만 개예요. 선생님이 한 노트북을 지켜볼 때 대략 한 시간에 4만 개 정도 써요(화면 · 카메라 그림은 선생님이 보고 있는 노트북만 보내요).
- 1주일 넘게 안 쓰면 Supabase 프로젝트가 잠시 멈출 수 있어요. 대시보드에서 프로젝트를 열고 **Resume project**를 누르면 다시 켜져요.

## 같이 고치기

- 팀원 초대: 저장소 **Settings → Collaborators → Add people**
- 웹에서 바로 고치기: 파일을 열고 연필 버튼 → 고친 뒤 **Commit changes**
- 내 컴퓨터에서 고치기:
  ```
  git clone https://github.com/sieun-00/itda-dishwashing.git
  # app/ 안의 파일을 고치고, app/index.html을 더블클릭해서 확인
  git add . && git commit -m "무엇을 고쳤는지" && git push
  ```
- `main`에 올리면 1~2분 뒤 https://sieun-00.github.io/itda-dishwashing/ 에 반영돼요.
- `app/js/app.bundle.js`는 여러 파일을 하나로 합친 파일이에요. `// js/파일이름.js` 줄로 부분이 나뉘어 있어요.
- 다른 사람과 같은 파일을 동시에 고치면 부딪힐 수 있어요. 고치기 전에 `git pull`부터 해 주세요.

## 인터넷 없이 · 같은 와이파이로 쓰기

- `app/index.html` 더블클릭: 같은 컴퓨터에서 연습하고, 선생님 화면은 새 창으로 열어요.
- `app/실행하기(Mac).command` / `app/실행하기.bat`: 같은 와이파이의 다른 기기에서 선생님 화면을 볼 수 있어요(파이썬 필요). 연결 번호 4자리를 넣어요.

## 키트(하드웨어)

이 저장소에는 웹 앱만 있어요. 키트 문양 인식 실행 파일과 하드웨어 파일은 팀 공유 폴더의 v8 버전에 있어요.
인터넷 주소(github.io)로 연 화면에서 키트를 연결하면 Chrome이 '로컬 네트워크 접근'을 허용할지 물을 수 있어요. 허용을 눌러 주세요.

## 처음 한 번만 하는 설정 (이미 해 두었어요)

1. Supabase 프로젝트의 SQL Editor에서 `supabase/setup.sql` 실행
2. Supabase **Authentication → Sign In / Providers**에서 **Allow new users to sign up** 끄기(아무나 가입 못 하게)
3. Supabase **Authentication → Users → Add user → Create new user**로 함께 쓸 계정 만들기(Auto Confirm User 켜기)
4. Supabase **Realtime → Settings**에서 **Allow public access** 끄기(비공개 채널만)
5. `app/js/cloud-config.js`에 Project URL과 공개용(publishable) 키, 사이트 주소 넣기
   - **service_role / secret 키는 절대 넣지 마세요.** 이 저장소는 공개예요(코드만 있고 학습자 정보는 없어요).
6. 저장소 **Settings → Pages → Branch: `main` / `(root)`** → Save

## 폴더

```
index.html          첫 화면(연습하기 · 선생님 화면)
teacher.html        선생님 화면으로 이동
app/
  index.html        학습자 화면
  teacher.html      선생님 화면
  js/app.bundle.js  학습자 앱
  js/teacher.bundle.js  선생님 화면
  js/cloud.js       어디서든 연결(Supabase) · 로그인 화면
  js/cloud-config.js  Supabase 주소 · 공개용 키
  js/dishcheck.js   실전 연습 '그릇 확인' 모델
  vendor/           TensorFlow.js · MediaPipe · supabase-js · 그릇 확인 모델 가중치 (출처.txt 참고)
  assets/           그림 · 글꼴 · 동기부여 영상
supabase/setup.sql  데이터베이스 표 · 로그인한 사람만 쓰는 권한 설정
```
