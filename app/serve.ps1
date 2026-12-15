# Local web server for the dishwashing demo (Windows PowerShell, nothing to install).
# - Learner screen: http://localhost:5174 on this PC (the camera only works on localhost).
# - Teacher screen: http://<this PC's Wi-Fi address>:5174/teacher.html on a phone/laptop on the same Wi-Fi, with the 4-digit code.
#   The learner page sends progress, screen and camera pictures (only the latest one, kept in memory) and receives teacher commands.
# Uses a plain TCP listener so that other devices can connect without administrator rights.
# v7: -Kit also starts the hardware team's ITDA bowl monitor (../hardware, symbol camera v3) in its own
#   minimized window at http://127.0.0.1:8766/ (camera, sensor check, calibration, 3D view).
#   This server also answers /api/bowl-profile (../hardware/itda_ble/bowl-profile.json, the bowl's
#   calibration: inside-up direction of the tilt sensor and reed order) so the app reads the same bowl,
#   and passes /api/symbols (one camera picture, JPEG) to that monitor's symbol detector. The monitor only
#   accepts pictures from its own address, so this server sends them on its behalf (this PC only).
param([int]$Port = 5174, [switch]$NoBrowser, [switch]$Kit, [string]$Open = '', [int]$MonitorPort = 8766)

$root = [IO.Path]::GetFullPath((Split-Path -Parent $MyInvocation.MyCommand.Path))
$hwRoot = [IO.Path]::GetFullPath((Join-Path $root '..\hardware\itda_ble'))
$monitorProcess = $null
$monitorTried = [datetime]::MinValue
$monitorWhy = ''
$monitorLog = Join-Path $env:TEMP ('itda_monitor_' + $MonitorPort + '.log')
$types = @{
  '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.mjs' = 'text/javascript; charset=utf-8'
  '.css' = 'text/css; charset=utf-8'; '.json' = 'application/json'; '.wasm' = 'application/wasm'
  '.jpg' = 'image/jpeg'; '.png' = 'image/png'; '.webp' = 'image/webp'; '.svg' = 'image/svg+xml'; '.md' = 'text/plain; charset=utf-8'; '.mp4' = 'video/mp4'
  '.task' = 'application/octet-stream'; '.tflite' = 'application/octet-stream'; '.map' = 'application/json'
}
$reasons = @{ 200 = 'OK'; 204 = 'No Content'; 400 = 'Bad Request'; 403 = 'Forbidden'; 404 = 'Not Found'; 413 = 'Payload Too Large'; 429 = 'Too Many Requests'; 500 = 'Internal Server Error'; 502 = 'Bad Gateway'; 503 = 'Service Unavailable' }
$utf8 = New-Object System.Text.UTF8Encoding($false)

# ---------- start listening (IPv4 + IPv6) ----------
$listener = $null
for ($p = $Port; $p -lt $Port + 16; $p++) {
  try {
    $l = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::IPv6Any, $p)
    $l.Server.DualMode = $true
    $l.Start()
    $listener = $l; $Port = $p; break
  } catch {
    try {
      $l = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Any, $p)
      $l.Start()
      $listener = $l; $Port = $p; break
    } catch { }
  }
}
# The kit monitor below is a child process. Without this it would inherit the listening socket and keep this
# port taken after this window is closed (the next start then moved to 5175, 5176 ... = a new address each time).
try {
  Add-Type -Namespace DishDemo -Name Native -MemberDefinition '[DllImport("kernel32.dll", SetLastError = true)] public static extern bool SetHandleInformation(IntPtr h, uint mask, uint flags);' -ErrorAction Stop
  if ($listener) { [void][DishDemo.Native]::SetHandleInformation($listener.Server.Handle, 1, 0) }
} catch { }
if (-not $listener) {
  Write-Host 'No free port (5174-5189). Close the other demo window and try again.' -ForegroundColor Red
  Read-Host 'Press Enter to close'
  exit 1
}

$code = '{0:D4}' -f (Get-Random -Minimum 0 -Maximum 10000)
$ips = @()
try {
  $ips = @([System.Net.Dns]::GetHostAddresses([System.Net.Dns]::GetHostName()) |
    Where-Object { $_.AddressFamily -eq 'InterNetwork' } | ForEach-Object { $_.ToString() } |
    Where-Object { $_ -match '^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)' })
} catch { }

$hub = @{ state = $null; stateAt = [datetime]::MinValue; frames = @{}; commands = (New-Object System.Collections.ArrayList); nextId = 1; teacherAt = [datetime]::MinValue }
$fails = @{}

$url = "http://localhost:$Port/"
Write-Host ''
Write-Host "  Dishwashing demo (learner): $url" -ForegroundColor Green
Write-Host "  v6 overview + motivation video (for presenting): ${url}v6.html" -ForegroundColor Green
if ($ips.Count -gt 0) { foreach ($ip in $ips) { Write-Host "  Teacher screen (same Wi-Fi): http://${ip}:$Port/teacher.html" -ForegroundColor Cyan } }
else { Write-Host "  Teacher screen: no Wi-Fi address found. On this PC: http://localhost:$Port/teacher.html" -ForegroundColor Cyan }
Write-Host "  Connection code: $code" -ForegroundColor Yellow
Write-Host '  If Windows asks about the firewall, allow "Private networks" so the teacher phone can connect.'
Write-Host '  Keep this window open while using the demo. Close it to stop.'
Write-Host ''

# ---------- v7: hardware team's monitor (symbol camera + sensor setup) ----------
# Started with -Kit, and also on demand the first time the app asks for /api/symbols (so any way of opening the
# app over http can use the faucet camera). It runs without a window; its messages go to %TEMP%\itda_monitor_8766.log
# so the app can show why it did not start.
function Start-KitMonitor {
  $script:monitorTried = Get-Date
  $monitor = Join-Path $hwRoot 'Open_monitor.ps1'
  if (-not (Test-Path -LiteralPath $monitor)) { $script:monitorWhy = 'missing'; return }
  # A monitor left running by an earlier window: use it instead of starting a second one
  $probe = New-Object System.Net.Sockets.TcpClient
  try {
    $wait = $probe.BeginConnect('127.0.0.1', $MonitorPort, $null, $null)
    if ($wait.AsyncWaitHandle.WaitOne(400) -and $probe.Connected) {
      $script:monitorWhy = 'running'
      Write-Host "  Kit monitor already running: http://127.0.0.1:$MonitorPort/" -ForegroundColor Green
      return
    }
  } catch { } finally { $probe.Close() }
  try {
    Remove-Item -LiteralPath $monitorLog, ($monitorLog + '.err') -ErrorAction SilentlyContinue
    $script:monitorProcess = Start-Process -FilePath 'powershell.exe' -WindowStyle Hidden -PassThru `
      -RedirectStandardOutput $monitorLog -RedirectStandardError ($monitorLog + '.err') -ArgumentList @(
      '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ('"' + $monitor + '"'), '-NoBrowser', '-Port', [string]$MonitorPort)
    $script:monitorWhy = 'starting'
    Write-Host "  Kit monitor (hardware team symbol camera) starting: http://127.0.0.1:$MonitorPort/" -ForegroundColor Green
  } catch {
    $script:monitorWhy = 'failed'
    Set-Content -LiteralPath ($monitorLog + '.err') -Value $_.Exception.Message -ErrorAction SilentlyContinue
    Write-Host ('  Kit monitor could not start: ' + $_.Exception.Message) -ForegroundColor Yellow
  }
}
# Why the monitor does not answer, as JSON for the app: missing / starting / failed (+ last error lines)
function Monitor-Status {
  $p = $script:monitorProcess
  if ($script:monitorWhy -eq 'missing') { return '{"why":"missing"}' }
  if ($p -and -not $p.HasExited) {
    if (((Get-Date) - $script:monitorTried).TotalSeconds -lt 40) { return '{"why":"starting"}' }
    return '{"why":"noAnswer","port":' + $MonitorPort + '}'
  }
  $tail = ''
  foreach ($f in @(($monitorLog + '.err'), $monitorLog)) {
    if (Test-Path -LiteralPath $f) {
      $ln = @(Get-Content -LiteralPath $f -ErrorAction SilentlyContinue | Where-Object { $_.Trim() })
      if ($ln.Count -gt 4) { $ln = @($ln[0], $ln[1], $ln[-2], $ln[-1]) }
      $tail += ($ln -join ' ') + ' '
    }
  }
  $tail = ($tail -replace '[\x00-\x1f]', ' ' -replace '\\', '/' -replace '"', "'").Trim()
  if ($tail.Length -gt 400) { $tail = $tail.Substring($tail.Length - 400) }
  if ($p) { return '{"why":"failed","log":"' + $tail + '"}' }
  return '{"why":"off"}'
}
if ($Kit) {
  Start-KitMonitor
  Write-Host '    Bluetooth works in one page at a time: disconnect the kit in one page before using the other.'
  Write-Host ''
}

# Bluetooth needs Chrome or Edge, so open one of those when the kit is used.
if (-not $NoBrowser) {
  $target = $url + $Open
  $browser = $null
  if ($Kit) {
    $browser = @(
      "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
      "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
      "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe",
      "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
      "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
    ) | Where-Object { $_ -and (Test-Path -LiteralPath $_) } | Select-Object -First 1
  }
  if ($browser) { Start-Process -FilePath $browser -ArgumentList $target } else { Start-Process $target }
}

# ---------- helpers ----------
function Send-Response($stream, [int]$status, [string]$ctype, [byte[]]$body) {
  if ($null -eq $body) { $body = [byte[]]@() }
  $head = "HTTP/1.1 $status $($reasons[$status])`r`nContent-Type: $ctype`r`nContent-Length: $($body.Length)`r`nCache-Control: no-cache, no-store`r`nConnection: close`r`n`r`n"
  $hb = [Text.Encoding]::ASCII.GetBytes($head)
  $stream.Write($hb, 0, $hb.Length)
  if ($body.Length -gt 0) { $stream.Write($body, 0, $body.Length) }
  $stream.Flush()
}
function Send-Json($stream, [int]$status, [string]$json) { Send-Response $stream $status 'application/json; charset=utf-8' ($utf8.GetBytes($json)) }

function Parse-Query([string]$q) {
  $h = @{}
  foreach ($pair in $q.Split('&')) {
    if (-not $pair) { continue }
    $kv = $pair.Split('=', 2)
    $k = [Uri]::UnescapeDataString($kv[0])
    $v = if ($kv.Count -gt 1) { [Uri]::UnescapeDataString($kv[1].Replace('+', ' ')) } else { '' }
    $h[$k] = $v
  }
  return $h
}

function Test-Teacher($ip, $headers, $query) {
  $now = Get-Date
  if ($fails.ContainsKey($ip)) {
    $f = $fails[$ip]
    if ($f.n -ge 8 -and ($now - $f.t).TotalSeconds -lt 60) { return $false }
  }
  $given = if ($headers.ContainsKey('x-code')) { $headers['x-code'] } elseif ($query.ContainsKey('code')) { $query['code'] } else { '' }
  if ($given -eq $code) { $fails.Remove($ip); return $true }
  $n = if ($fails.ContainsKey($ip)) { $fails[$ip].n + 1 } else { 1 }
  $fails[$ip] = @{ n = $n; t = $now }
  return $false
}

function Read-Request($client) {
  $stream = $client.GetStream()
  # Browsers sometimes open a connection without sending anything; don't wait long for those.
  $sw = [Diagnostics.Stopwatch]::StartNew()
  while ($client.Available -eq 0 -and $sw.ElapsedMilliseconds -lt 1500) { Start-Sleep -Milliseconds 2 }
  if ($client.Available -eq 0) { return $null }
  $client.ReceiveTimeout = 3000
  $buf = New-Object byte[] 65536
  $ms = New-Object System.IO.MemoryStream
  $headerEnd = -1
  while ($headerEnd -lt 0) {
    $n = $stream.Read($buf, 0, $buf.Length)
    if ($n -le 0) { return $null }
    $ms.Write($buf, 0, $n)
    $text = [Text.Encoding]::ASCII.GetString($ms.GetBuffer(), 0, [int]$ms.Length)
    $headerEnd = $text.IndexOf("`r`n`r`n")
    if ($headerEnd -lt 0 -and $ms.Length -gt 65536) { return $null }
  }
  $lines = $text.Substring(0, $headerEnd).Split("`n")
  $first = $lines[0].Trim().Split(' ')
  $headers = @{}
  for ($i = 1; $i -lt $lines.Count; $i++) {
    $line = $lines[$i].Trim()
    $c = $line.IndexOf(':')
    if ($c -gt 0) { $headers[$line.Substring(0, $c).Trim().ToLower()] = $line.Substring($c + 1).Trim() }
  }
  $len = 0
  if ($headers.ContainsKey('content-length')) { $len = [int]$headers['content-length'] }
  if ($len -gt 2000000) { return $null }
  $need = $headerEnd + 4 + $len
  while ($ms.Length -lt $need) {
    $n = $stream.Read($buf, 0, $buf.Length)
    if ($n -le 0) { break }
    $ms.Write($buf, 0, $n)
  }
  $all = $ms.ToArray()
  $body = New-Object byte[] $len
  if ($len -gt 0) { [Array]::Copy($all, $headerEnd + 4, $body, 0, [Math]::Min($len, $all.Length - $headerEnd - 4)) }
  $target = $first[1]
  $q = ''
  $qi = $target.IndexOf('?')
  if ($qi -ge 0) { $q = $target.Substring($qi + 1); $target = $target.Substring(0, $qi) }
  return @{ method = $first[0]; path = [Uri]::UnescapeDataString($target); query = (Parse-Query $q); headers = $headers; body = $body; stream = $stream }
}

function Handle-Api($req, $ip, $local) {
  $s = $req.stream
  $path = $req.path
  # v7: settings file on this PC (../app-settings.json), so settings survive another port, browser or cleared storage.
  #   js/persist.js reads it before the app starts and sends the merged settings (newest value per key) after a change.
  if ($path -eq '/api/settings' -and $local) {
    $file = [IO.Path]::GetFullPath((Join-Path $root '..\app-settings.json'))
    if ($req.method -eq 'GET') {
      if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { return Send-Json $s 200 '{"v":1,"keys":{}}' }
      return Send-Response $s 200 'application/json; charset=utf-8' ([IO.File]::ReadAllBytes($file))
    }
    if ($req.method -eq 'POST') {
      $n = $req.body.Length
      if ($n -lt 2 -or $n -gt 1900000 -or $req.body[0] -ne 0x7B) { return Send-Json $s 400 '{"ok":false}' }
      $tmp = $file + '.tmp'
      [IO.File]::WriteAllBytes($tmp, $req.body)
      if (Test-Path -LiteralPath $file -PathType Leaf) { [IO.File]::Replace($tmp, $file, [NullString]::Value) } else { [IO.File]::Move($tmp, $file) }
      return Send-Json $s 200 '{"ok":true}'
    }
  }
  # v7: practice records, one file per learner (../learner-records/<id>.json). js/persist.js merges before it sends.
  if ($path -eq '/api/records' -and $local) {
    $id = [string]$req.query['id']
    if ($id -cnotmatch '\A[a-z0-9]{4,24}\z') { return Send-Json $s 400 '{"ok":false}' }
    $dir = [IO.Path]::GetFullPath((Join-Path $root '..\learner-records'))
    $file = Join-Path $dir ($id + '.json')
    if ($req.method -eq 'GET') {
      if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { return Send-Json $s 200 '{"v":1,"list":[]}' }
      return Send-Response $s 200 'application/json; charset=utf-8' ([IO.File]::ReadAllBytes($file))
    }
    if ($req.method -eq 'POST') {
      if ([string]$req.query['delete'] -eq '1') {
        if (Test-Path -LiteralPath $file -PathType Leaf) { [IO.File]::Delete($file) }
        return Send-Json $s 200 '{"ok":true}'
      }
      $n = $req.body.Length
      if ($n -lt 2 -or $n -gt 1900000 -or $req.body[0] -ne 0x7B) { return Send-Json $s 400 '{"ok":false}' }
      [void][IO.Directory]::CreateDirectory($dir)
      $tmp = $file + '.tmp'
      [IO.File]::WriteAllBytes($tmp, $req.body)
      if (Test-Path -LiteralPath $file -PathType Leaf) { [IO.File]::Replace($tmp, $file, [NullString]::Value) } else { [IO.File]::Move($tmp, $file) }
      return Send-Json $s 200 '{"ok":true}'
    }
  }
  # v7: calibration of the hardware team's bowl (inside-up direction of the tilt sensor, reed order)
  if ($path -eq '/api/bowl-profile' -and $req.method -eq 'GET') {
    $profile = Join-Path $hwRoot 'bowl-profile.json'
    if (-not (Test-Path -LiteralPath $profile -PathType Leaf) -or (Get-Item -LiteralPath $profile).Length -gt 65536) { return Send-Json $s 404 'null' }
    return Send-Response $s 200 'application/json; charset=utf-8' ([IO.File]::ReadAllBytes($profile))
  }
  # v7: symbol detection for the faucet camera (circle / square / cross / triangle stickers on the bowl)
  if ($path -eq '/api/symbols' -and $req.method -eq 'POST') {
    if (-not $local) { return Send-Json $s 403 'null' }
    $n = $req.body.Length
    if ($n -lt 3 -or $n -gt 450000 -or $req.body[0] -ne 0xFF -or $req.body[1] -ne 0xD8) { return Send-Json $s 400 'null' }
    $up = $null
    try {
      $up = New-Object System.Net.Sockets.TcpClient
      $wait = $up.BeginConnect('127.0.0.1', $MonitorPort, $null, $null)
      if (-not $wait.AsyncWaitHandle.WaitOne(500) -or -not $up.Connected) {
        # not running (or it stopped): start it, at most every 20 s
        $p = $script:monitorProcess
        if ((-not $p -or $p.HasExited) -and ((Get-Date) - $script:monitorTried).TotalSeconds -gt 20) { Start-KitMonitor }
        return Send-Json $s 503 (Monitor-Status)
      }
      $up.EndConnect($wait)
      $up.ReceiveTimeout = 2500; $up.SendTimeout = 2500
      $us = $up.GetStream()
      $head = "POST /api/symbols HTTP/1.1`r`nHost: 127.0.0.1:$MonitorPort`r`nOrigin: http://127.0.0.1:$MonitorPort`r`nContent-Type: image/jpeg`r`nContent-Length: $n`r`nConnection: close`r`n`r`n"
      $hb = [Text.Encoding]::ASCII.GetBytes($head)
      $us.Write($hb, 0, $hb.Length); $us.Write($req.body, 0, $n); $us.Flush()
      $ms = New-Object System.IO.MemoryStream
      $buf = New-Object byte[] 16384
      while (($k = $us.Read($buf, 0, $buf.Length)) -gt 0) { $ms.Write($buf, 0, $k); if ($ms.Length -gt 262144) { break } }
      $all = $ms.ToArray()
      $text = [Text.Encoding]::ASCII.GetString($all)
      $end = $text.IndexOf("`r`n`r`n")
      if ($end -lt 0 -or $text -notmatch '^HTTP/1\.[01] (\d{3})') { return Send-Json $s 502 'null' }
      $code = [int]$Matches[1]
      if ($code -ne 200) { return Send-Json $s $code 'null' }
      $out = New-Object byte[] ($all.Length - $end - 4)
      [Array]::Copy($all, $end + 4, $out, 0, $out.Length)
      return Send-Response $s 200 'application/json; charset=utf-8' $out
    } catch {
      return Send-Json $s 503 (Monitor-Status)
    } finally {
      if ($up) { $up.Close() }
    }
  }
  if ($path -eq '/api/session' -and $req.method -eq 'GET') {
    if (-not $local) { return Send-Json $s 403 '{"ok":false}' }
    $urls = @($ips | ForEach-Object { '"http://' + $_ + ':' + $Port + '/teacher.html"' }) -join ','
    return Send-Json $s 200 ('{"ok":true,"code":"' + $code + '","teacherUrls":[' + $urls + '],"localUrl":"http://localhost:' + $Port + '/teacher.html"}')
  }
  if ($path -eq '/api/learner/state' -and $req.method -eq 'POST' -and $local) {
    if ($req.body.Length -eq 0 -or $req.body.Length -gt 256000) { return Send-Json $s 400 '{"ok":false}' }
    $hub.state = $utf8.GetString($req.body)
    $hub.stateAt = Get-Date
    $cmds = @($hub.commands) -join ','
    $hub.commands.Clear()
    $watching = if (((Get-Date) - $hub.teacherAt).TotalSeconds -lt 4) { 'true' } else { 'false' }
    return Send-Json $s 200 ('{"ok":true,"watching":' + $watching + ',"commands":[' + $cmds + ']}')
  }
  if ($path -eq '/api/learner/frame' -and $req.method -eq 'POST' -and $local) {
    $kind = $req.query['kind']
    if (($kind -ne 'screen' -and $kind -ne 'camera') -or $req.body.Length -eq 0) { return Send-Json $s 400 '{"ok":false}' }
    $hub.frames[$kind] = @{ data = $req.body; at = Get-Date }
    return Send-Json $s 200 '{"ok":true}'
  }
  if ($path -eq '/api/teacher/command' -and $req.method -eq 'POST') {
    if (-not (Test-Teacher $ip $req.headers $req.query)) { return Send-Json $s 403 '{"ok":false}' }
    try {
      $cmd = $utf8.GetString($req.body) | ConvertFrom-Json
      if (@('skip', 'skipTo', 'confirm', 'ack', 'say', 'memo', 'learner', 'runEdit') -notcontains $cmd.type) { throw 'type' }
    } catch { return Send-Json $s 400 '{"ok":false}' }
    $cmd | Add-Member -NotePropertyName id -NotePropertyValue $hub.nextId -Force
    $hub.nextId = $hub.nextId + 1
    [void]$hub.commands.Add(($cmd | ConvertTo-Json -Compress -Depth 4))
    while ($hub.commands.Count -gt 20) { $hub.commands.RemoveAt(0) }
    return Send-Json $s 200 '{"ok":true}'
  }
  # v8(12-15): teacher screen (another device on the same Wi-Fi) reads one learner's records file. Needs the 4-digit code.
  if ($path -eq '/api/teacher/records' -and $req.method -eq 'GET') {
    if (-not (Test-Teacher $ip $req.headers $req.query)) { Start-Sleep -Milliseconds 400; return Send-Json $s 403 '{"ok":false}' }
    $id = [string]$req.query['id']
    if ($id -cnotmatch '\A[a-z0-9]{4,24}\z') { return Send-Json $s 400 '{"ok":false}' }
    $file = Join-Path ([IO.Path]::GetFullPath((Join-Path $root '..\learner-records'))) ($id + '.json')
    if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { return Send-Json $s 200 '{"v":1,"list":[]}' }
    return Send-Response $s 200 'application/json; charset=utf-8' ([IO.File]::ReadAllBytes($file))
  }
  if (($path -eq '/api/teacher/state' -or $path -eq '/api/teacher/frame') -and $req.method -eq 'GET') {
    if (-not (Test-Teacher $ip $req.headers $req.query)) { Start-Sleep -Milliseconds 400; return Send-Json $s 403 '{"ok":false}' }
    $hub.teacherAt = Get-Date
    if ($path -eq '/api/teacher/state') {
      if ($null -eq $hub.state) { return Send-Json $s 200 '{"ok":true,"age":null,"state":null}' }
      $age = [Math]::Round(((Get-Date) - $hub.stateAt).TotalSeconds, 2).ToString([Globalization.CultureInfo]::InvariantCulture)
      return Send-Json $s 200 ('{"ok":true,"age":' + $age + ',"state":' + $hub.state + '}')
    }
    $f = $hub.frames[$req.query['kind']]
    if ($null -eq $f -or ((Get-Date) - $f.at).TotalSeconds -gt 10) { return Send-Response $s 204 'image/jpeg' $null }
    return Send-Response $s 200 'image/jpeg' $f.data
  }
  return Send-Json $s 404 '{"ok":false}'
}

function Handle-File($req) {
  $s = $req.stream
  $rel = $req.path.TrimStart('/')
  if ($rel -eq '') { $rel = 'index.html' }
  # hidden (dot) files and folders are never served
  foreach ($part in $rel.Replace('\', '/').Split('/')) { if ($part.StartsWith('.')) { return Send-Response $s 404 'text/plain' $null } }
  $base = $root
  $full = [IO.Path]::GetFullPath((Join-Path $base $rel))
  if (-not $full.StartsWith($base) -or -not (Test-Path -LiteralPath $full -PathType Leaf)) { return Send-Response $s 404 'text/plain' $null }
  $ext = [IO.Path]::GetExtension($full).ToLower()
  $ctype = if ($types.ContainsKey($ext)) { $types[$ext] } else { 'application/octet-stream' }
  # v7: Range requests (send part of a file). Without this the motivation video cannot jump forward
  # (it fell back to 0:00 and kept replaying the first 4 seconds). At most 1 MB per answer so that a
  # paused video never holds this one-at-a-time server; the browser simply asks for the next part.
  $len = (Get-Item -LiteralPath $full).Length
  $range = $req.headers['range']
  if ($req.method -ne 'HEAD' -and $range -and $len -gt 0 -and $range -match '^bytes=(\d*)-(\d*)$') {
    $from = $Matches[1]; $to = $Matches[2]
    if ($from -eq '') { $start = [Math]::Max([int64]0, $len - [int64]$to); $end = $len - 1 }
    else { $start = [int64]$from; $end = if ($to -eq '') { $len - 1 } else { [Math]::Min([int64]$to, $len - 1) } }
    if ($start -ge $len -or $start -gt $end) {
      $head = "HTTP/1.1 416 Range Not Satisfiable`r`nContent-Range: bytes */$len`r`nContent-Length: 0`r`nConnection: close`r`n`r`n"
      $hb = [Text.Encoding]::ASCII.GetBytes($head); $s.Write($hb, 0, $hb.Length); $s.Flush()
      return
    }
    $end = [Math]::Min($end, $start + 1048575)
    $count = [int]($end - $start + 1)
    $part = New-Object byte[] $count
    $fs = [IO.File]::OpenRead($full)
    try {
      [void]$fs.Seek($start, [IO.SeekOrigin]::Begin)
      $got = 0
      while ($got -lt $count) { $k = $fs.Read($part, $got, $count - $got); if ($k -le 0) { break }; $got += $k }
    } finally { $fs.Dispose() }
    $head = "HTTP/1.1 206 Partial Content`r`nContent-Type: $ctype`r`nContent-Length: $count`r`nContent-Range: bytes $start-$end/$len`r`nAccept-Ranges: bytes`r`nCache-Control: no-cache`r`nConnection: close`r`n`r`n"
    $hb = [Text.Encoding]::ASCII.GetBytes($head)
    $s.Write($hb, 0, $hb.Length)
    $s.Write($part, 0, $count)
    $s.Flush()
    return
  }
  $bytes = if ($req.method -eq 'HEAD') { [byte[]]@() } else { [IO.File]::ReadAllBytes($full) }
  if ($req.method -eq 'HEAD') {
    $head = "HTTP/1.1 200 OK`r`nContent-Type: $ctype`r`nContent-Length: $len`r`nAccept-Ranges: bytes`r`nCache-Control: no-cache`r`nConnection: close`r`n`r`n"
    $hb = [Text.Encoding]::ASCII.GetBytes($head)
    $s.Write($hb, 0, $hb.Length); $s.Flush()
    return
  }
  Send-Response $s 200 $ctype $bytes
}

# ---------- main loop ----------
try {
while ($true) {
  $client = $listener.AcceptTcpClient()
  try {
    $req = Read-Request $client
    if ($null -ne $req) {
      $addr = $client.Client.RemoteEndPoint.Address
      if ($addr.IsIPv4MappedToIPv6) { $addr = $addr.MapToIPv4() }
      $local = [System.Net.IPAddress]::IsLoopback($addr)
      if ($req.path.StartsWith('/api/')) { Handle-Api $req $addr.ToString() $local }
      else { Handle-File $req }
    }
  } catch {
    # one bad request should not stop the server
  } finally {
    $client.Close()
  }
}
} finally {
  $listener.Stop()
  # stop the hardware team's monitor and its Python server together
  if ($script:monitorProcess -and -not $script:monitorProcess.HasExited) { & taskkill.exe /PID $script:monitorProcess.Id /T /F 2>&1 | Out-Null }
}
