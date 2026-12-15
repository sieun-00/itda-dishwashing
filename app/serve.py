# 설거지 데모용 작은 웹 서버 (Mac · Linux · Windows 공통, Python 3만 있으면 됨)
# - 학습자 화면: 이 컴퓨터에서 http://localhost:5174 (카메라는 localhost에서만 켜져요)
# - 선생님 화면: 같은 와이파이의 휴대폰 · 노트북에서 http://<이 컴퓨터 주소>:5174/teacher.html + 연결 번호
#   학습자 화면이 보내는 진행 상황 · 화면 · 카메라 그림(마지막 한 장)을 메모리에만 두고 선생님 화면에 전해 준다.
import http.server
import ipaddress
import json
import os
import secrets
import socket
import socketserver
import subprocess
import sys
import threading
import time
import webbrowser
from urllib.parse import parse_qs, unquote, urlparse

ROOT = os.path.dirname(os.path.abspath(__file__))
os.chdir(ROOT)
CODE = f'{secrets.randbelow(10000):04d}'
LOCK = threading.Lock()
HUB = {'state': None, 'state_at': 0.0, 'frames': {}, 'commands': [], 'next_id': 1, 'teacher_at': 0.0}
FAILS = {}  # 선생님 연결 번호를 틀린 횟수(주소별)
# v8(12-15): 설정 파일(../app-settings.json)과 학습자별 기록(../learner-records/<번호>.json) — serve.ps1과 같게
SETTINGS_FILE = os.path.normpath(os.path.join(ROOT, '..', 'app-settings.json'))
RECORDS_DIR = os.path.normpath(os.path.join(ROOT, '..', 'learner-records'))
COMMANDS = ('skip', 'skipTo', 'confirm', 'ack', 'say', 'memo', 'learner', 'runEdit')
PORT = 5174


def lan_addresses():
    found = []
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(('10.255.255.255', 1))  # 실제로 보내지는 않고, 바깥으로 나가는 주소만 알아낸다
        found.append(s.getsockname()[0])
        s.close()
    except OSError:
        pass
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ip = info[4][0]
            if ip not in found and not ip.startswith('127.'):
                found.append(ip)
    except OSError:
        pass
    return [ip for ip in found if ipaddress.ip_address(ip).is_private]


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.webp': 'image/webp',
        '.task': 'application/octet-stream', '.tflite': 'application/octet-stream',
        '.md': 'text/plain; charset=utf-8', '.json': 'application/json', '.mp4': 'video/mp4',
    }

    # v6: 동기부여 영상을 앞뒤로 옮겨 볼 수 있게 Range 요청(일부만 보내기)을 받는다
    def send_head(self):
        self._range_left = None
        rng = self.headers.get('Range', '')
        path = self.translate_path(self.path)
        if not rng.startswith('bytes=') or not os.path.isfile(path):
            return super().send_head()
        size = os.path.getsize(path)
        try:
            a, b = rng[6:].split(',')[0].split('-')
            start = int(a) if a else max(0, size - int(b))
            end = min(int(b), size - 1) if a and b else size - 1
        except ValueError:
            return super().send_head()
        if start >= size or start > end:
            self.send_response(416)
            self.send_header('Content-Range', f'bytes */{size}')
            self.end_headers()
            return None
        f = open(path, 'rb')
        f.seek(start)
        self.send_response(206)
        self.send_header('Content-Type', self.guess_type(path))
        self.send_header('Accept-Ranges', 'bytes')
        self.send_header('Content-Range', f'bytes {start}-{end}/{size}')
        self.send_header('Content-Length', str(end - start + 1))
        self.end_headers()
        self._range_left = end - start + 1
        return f

    def copyfile(self, source, outputfile):
        left = getattr(self, '_range_left', None)
        if left is None:
            return super().copyfile(source, outputfile)
        while left > 0:
            chunk = source.read(min(65536, left))
            if not chunk:
                break
            outputfile.write(chunk)
            left -= len(chunk)
        self._range_left = None

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def log_message(self, *args):
        pass

    # ---------- 도구 ----------
    def local(self):
        return ipaddress.ip_address(self.client_address[0].split('%')[0]).is_loopback

    def reply(self, code, body=b'', ctype='application/json; charset=utf-8'):
        if isinstance(body, (dict, list)):
            body = json.dumps(body, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(body)

    def body(self, limit):
        n = int(self.headers.get('Content-Length') or 0)
        if n <= 0 or n > limit:
            return None
        return self.rfile.read(n)

    def hidden_path(self, path):
        # 숨김 파일(.으로 시작)은 내주지 않는다
        parts = [p for p in unquote(path).replace('\\', '/').split('/') if p]
        return any(p.startswith('.') for p in parts)

    def teacher_ok(self, query):
        ip = self.client_address[0]
        now = time.time()
        fail = FAILS.get(ip, (0, 0))
        if fail[0] >= 8 and now - fail[1] < 60:
            return False
        given = self.headers.get('X-Code') or (query.get('code') or [''])[0]
        if secrets.compare_digest(given, CODE):
            FAILS.pop(ip, None)
            return True
        FAILS[ip] = (fail[0] + 1, now)
        return False

    # ---------- 요청 ----------
    def do_GET(self):
        url = urlparse(self.path)
        path, query = url.path, parse_qs(url.query)
        if path.startswith('/api/'):
            return self.api_get(path, query)
        # .으로 시작하는 경로(숨김 파일)는 내주지 않는다
        if self.hidden_path(path):
            return self.reply(404, b'')
        return super().do_GET()

    def do_HEAD(self):
        url = urlparse(self.path)
        if url.path.startswith('/api/') or self.hidden_path(url.path):
            return self.reply(404, b'')
        return super().do_HEAD()

    def record_file(self, query):
        rid = (query.get('id') or [''])[0]
        if not (4 <= len(rid) <= 24 and rid.isascii() and rid.isalnum() and rid == rid.lower()):
            return None
        return os.path.join(RECORDS_DIR, rid + '.json')

    def write_atomic(self, file, data):
        os.makedirs(os.path.dirname(file), exist_ok=True)
        tmp = file + '.tmp'
        with open(tmp, 'wb') as f:
            f.write(data)
        os.replace(tmp, file)

    def do_POST(self):
        url = urlparse(self.path)
        path, query = url.path, parse_qs(url.query)
        # v8: 설정 · 학습 기록 저장(이 컴퓨터에서만)
        if path == '/api/settings' and self.local():
            data = self.body(1_900_000)
            if data is None or data[:1] != b'{':
                return self.reply(400, {'ok': False})
            with LOCK:
                self.write_atomic(SETTINGS_FILE, data)
            return self.reply(200, {'ok': True})
        if path == '/api/records' and self.local():
            file = self.record_file(query)
            if not file:
                return self.reply(400, {'ok': False})
            if (query.get('delete') or [''])[0] == '1':
                with LOCK:
                    if os.path.isfile(file):
                        os.remove(file)
                return self.reply(200, {'ok': True})
            data = self.body(1_900_000)
            if data is None or data[:1] != b'{':
                return self.reply(400, {'ok': False})
            with LOCK:
                self.write_atomic(file, data)
            return self.reply(200, {'ok': True})
        if path == '/api/learner/state' and self.local():
            data = self.body(256_000)
            if data is None:
                return self.reply(400, {'ok': False})
            with LOCK:
                HUB['state'] = data
                HUB['state_at'] = time.time()
                cmds, HUB['commands'] = HUB['commands'], []
                watching = time.time() - HUB['teacher_at'] < 4
            return self.reply(200, {'ok': True, 'commands': cmds, 'watching': watching})
        if path == '/api/learner/frame' and self.local():
            kind = (query.get('kind') or [''])[0]
            data = self.body(1_500_000)
            if kind not in ('screen', 'camera') or data is None:
                return self.reply(400, {'ok': False})
            with LOCK:
                HUB['frames'][kind] = (data, time.time())
            return self.reply(200, {'ok': True})
        if path == '/api/teacher/command':
            if not self.teacher_ok(query):
                return self.reply(403, {'ok': False, 'message': '연결 번호가 맞지 않아요'})
            data = self.body(8_000)
            try:
                cmd = json.loads(data or b'')
                assert isinstance(cmd, dict) and cmd.get('type') in COMMANDS
            except Exception:
                return self.reply(400, {'ok': False})
            with LOCK:
                cmd['id'] = HUB['next_id']
                HUB['next_id'] += 1
                HUB['commands'] = (HUB['commands'] + [cmd])[-20:]
            return self.reply(200, {'ok': True, 'id': cmd['id']})
        return self.reply(404, {'ok': False})

    def api_get(self, path, query):
        # v8: 설정 · 학습 기록 읽기(이 컴퓨터에서만)
        if path == '/api/settings' and self.local():
            if not os.path.isfile(SETTINGS_FILE):
                return self.reply(200, b'{"v":1,"keys":{}}')
            with open(SETTINGS_FILE, 'rb') as f:
                return self.reply(200, f.read())
        if path == '/api/records' and self.local():
            file = self.record_file(query)
            if not file:
                return self.reply(400, {'ok': False})
            if not os.path.isfile(file):
                return self.reply(200, b'{"v":1,"list":[]}')
            with open(file, 'rb') as f:
                return self.reply(200, f.read())
        # v8: 선생님 화면(같은 와이파이의 다른 기기)에서 학습자 기록 읽기 — 연결 번호가 맞아야 한다
        if path == '/api/teacher/records':
            if not self.teacher_ok(query):
                time.sleep(0.4)
                return self.reply(403, {'ok': False, 'message': '연결 번호가 맞지 않아요'})
            file = self.record_file(query)
            if not file:
                return self.reply(400, {'ok': False})
            if not os.path.isfile(file):
                return self.reply(200, b'{"v":1,"list":[]}')
            with open(file, 'rb') as f:
                return self.reply(200, f.read())
        if path == '/api/session':
            if not self.local():
                return self.reply(403, {'ok': False})
            urls = [f'http://{ip}:{PORT}/teacher.html' for ip in lan_addresses()]
            return self.reply(200, {'ok': True, 'code': CODE, 'teacherUrls': urls, 'localUrl': f'http://localhost:{PORT}/teacher.html'})
        if path in ('/api/teacher/state', '/api/teacher/frame'):
            if not self.teacher_ok(query):
                time.sleep(0.4)
                return self.reply(403, {'ok': False, 'message': '연결 번호가 맞지 않아요'})
            with LOCK:
                HUB['teacher_at'] = time.time()
                if path == '/api/teacher/state':
                    state, at = HUB['state'], HUB['state_at']
                else:
                    kind = (query.get('kind') or [''])[0]
                    frame = HUB['frames'].get(kind)
            if path == '/api/teacher/state':
                age = time.time() - at if at else None
                body = b'{"ok":true,"age":' + json.dumps(age).encode() + b',"state":' + (state or b'null') + b'}'
                return self.reply(200, body)
            if not frame or time.time() - frame[1] > 10:
                return self.reply(204, b'')
            return self.reply(200, frame[0], 'image/jpeg')
        return self.reply(404, {'ok': False})


def open_browser(url):
    time.sleep(0.8)
    if sys.platform == 'darwin':
        # Chrome이 있으면 Chrome으로, 없으면 기본 브라우저로
        if subprocess.call(['open', '-a', 'Google Chrome', url], stderr=subprocess.DEVNULL) == 0:
            return
    webbrowser.open(url)


def main():
    global PORT
    socketserver.TCPServer.allow_reuse_address = True
    # --port 5176: 시작 포트, --local: 이 컴퓨터에서만 열기(개발용 미리보기)
    first = int(sys.argv[sys.argv.index('--port') + 1]) if '--port' in sys.argv else 5174
    host = '127.0.0.1' if '--local' in sys.argv else '0.0.0.0'
    for port in range(first, first + 16):
        try:
            httpd = socketserver.ThreadingTCPServer((host, port), Handler)
            break
        except OSError:
            continue
    else:
        print('빈 포트를 찾지 못했어요. 다른 데모 창을 닫고 다시 실행해 주세요.')
        return
    httpd.daemon_threads = True
    PORT = port
    url = f'http://localhost:{port}/'
    print()
    print(f'  설거지 데모(학습자): {url}')
    print(f'  시작 이야기 네 가지 · 동기부여 영상(발표용): {url}v6.html')
    ips = lan_addresses()
    if ips:
        for ip in ips:
            print(f'  선생님 화면(같은 와이파이): http://{ip}:{port}/teacher.html')
    else:
        print('  선생님 화면: 와이파이 주소를 찾지 못했어요. 같은 컴퓨터에서는', f'http://localhost:{port}/teacher.html')
    print(f'  연결 번호: {CODE}')
    print('  데모를 쓰는 동안 이 창을 닫지 마세요. 다 쓰면 이 창을 닫으면 돼요.')
    print()
    if '--no-browser' not in sys.argv:
        threading.Thread(target=open_browser, args=(url,), daemon=True).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()
