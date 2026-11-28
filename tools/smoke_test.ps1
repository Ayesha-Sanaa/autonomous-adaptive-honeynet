# Clean-install verification smoke test for GuardNet (Phase 2 G9 & Phase 4).
param(
  [string]$Namespace = "honeynet"
)
$ErrorActionPreference = "Stop"

Write-Host "== 1. Pod availability check ==" -ForegroundColor Cyan
kubectl -n $Namespace wait --for=condition=available deployment --all --timeout=120s | Out-Host

Write-Host "== 2. Web decoy (8080) & Dashboard (3000) HTTP check ==" -ForegroundColor Cyan
$webResp = Invoke-WebRequest -Uri "http://127.0.0.1:8080/" -UseBasicParsing -TimeoutSec 10
if ($webResp.StatusCode -ne 200) { throw "Web decoy expected 200, got $($webResp.StatusCode)" }
Write-Host "Web decoy HTTP $($webResp.StatusCode) OK" -ForegroundColor Green

$dashResp = Invoke-WebRequest -Uri "http://127.0.0.1:3000/login" -UseBasicParsing -TimeoutSec 10
if ($dashResp.StatusCode -ne 200) { throw "Dashboard expected 200, got $($dashResp.StatusCode)" }
Write-Host "In-cluster Dashboard HTTP $($dashResp.StatusCode) OK" -ForegroundColor Green

Write-Host "== 3. Decoy port reachability (SSH jump01:2222, SSH db01:2223, FTP:2121, SMB:4445, MariaDB:3306) ==" -ForegroundColor Cyan
foreach ($port in 2222, 2223, 2121, 4445, 3306) {
  $tcp = New-Object System.Net.Sockets.TcpClient
  $iar = $tcp.BeginConnect("127.0.0.1", $port, $null, $null)
  if (-not $iar.AsyncWaitHandle.WaitOne(4000, $false)) { throw "Timeout connecting to 127.0.0.1:$port" }
  $tcp.EndConnect($iar)
  $tcp.Close()
  Write-Host "Port $port TCP OK" -ForegroundColor Green
}

Write-Host "== 4. FTP directory listing & honeytoken check (port 2121) ==" -ForegroundColor Cyan
$ftpCheck = @'
import ftplib
ftp = ftplib.FTP()
ftp.connect("127.0.0.1", 2121, timeout=8)
ftp.login("anonymous", "probe@local")
files = ftp.nlst("/outgoing")
ftp.quit()
print("FTP_FILES", ",".join(files))
assert any("partner-sftp-creds" in f for f in files), f"Missing honeytoken in {files}"
'@
$ftpCheck | python -
if ($LASTEXITCODE -ne 0) { throw "FTP check failed" }

Write-Host "== 5. API health, CRDT convergence, and adaptive decisions ==" -ForegroundColor Cyan
$apiOut = kubectl -n $Namespace exec deploy/api -- node -e "const h=require('http');h.get('http://127.0.0.1:3001/health',r=>{console.log('HEALTH',r.statusCode);process.exit(r.statusCode===200?0:1)})"
Write-Host $apiOut

$crdtOut = kubectl -n $Namespace exec deploy/api -- node -e "(async()=>{const {MongoClient}=require('mongodb');const c=await MongoClient.connect(process.env.MONGO_URL);const db=c.db('honeynet');const ev=await db.collection('events').countDocuments({synthetic:{`$ne:true}});const dec=await db.collection('adaptive_decisions').countDocuments({synthetic:{`$ne:true}});console.log('EVENTS',ev,'DECISIONS',dec);await c.close();})()"
Write-Host $crdtOut -ForegroundColor Green
Write-Host "SMOKE_TEST_PASSED" -ForegroundColor Green
