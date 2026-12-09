@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"
for /f %%i in ('powershell -NoProfile -Command "[int][double]::Parse((Get-Date -UFormat %%s))"') do set T0=%%i

docker info >nul 2>&1 || (echo Docker Desktop is not running. Start it and try again. & exit /b 1)

echo [1/7] Preparing Cowrie patch and local log folders...
if not exist decoys\cowrie\honeypot.patched.py (
  docker run --rm --entrypoint cat docker.io/cowrie/cowrie@sha256:115ed9b682dce64a112d6185dcd64c94969599e5b63f13c3e85927a9b2f0292f /cowrie/cowrie-git/src/cowrie/shell/honeypot.py > decoys\cowrie\honeypot.patched.py || exit /b 1
  python tools\patch_cowrie_honeypot.py decoys\cowrie\honeypot.patched.py decoys\cowrie\honeypot.patched.py || exit /b 1
)
for %%d in (cowrie cowrie-db01 web-portal heralding dionaea\lib dionaea\log ftp smb mariadb crdt-state collector-state) do (
  if not exist "logs\%%d" mkdir "logs\%%d"
)

echo [2/7] Building images (backend, rl, ftp01, nas01, frontend)...
docker build -t honeynet-backend:dev -f backend/Dockerfile . || exit /b 1
docker build -t honeynet-rl:dev -f rl/sidecar/Dockerfile rl || exit /b 1
docker build -t honeynet-ftp:dev -f decoys/ftp/Dockerfile decoys/ftp || exit /b 1
docker build -t honeynet-smb:dev -f decoys/smb/Dockerfile decoys/smb || exit /b 1
docker build -t honeynet-frontend:dev -f frontend/Dockerfile frontend || exit /b 1

echo [3/7] Ensuring Kind cluster exists...
docker container inspect honeynet-control-plane >nul 2>&1
if errorlevel 1 (
  kind create cluster --name honeynet --config k8s\kind-config.yaml || exit /b 1
) else (
  docker start honeynet-control-plane >nul
  kind export kubeconfig --name honeynet >nul
)

echo [4/7] Creating namespace and cluster secrets if absent...
kubectl apply -f k8s\namespace.yaml || exit /b 1
kubectl -n honeynet get secret honeynet-secrets >nul 2>&1
if errorlevel 1 (
  for /f "delims=" %%a in ('powershell -NoProfile -Command "-join ((48..57 + 97..102) | Get-Random -Count 32 | ForEach-Object {[char]$_})"') do set CRDT_TOK=%%a
  for /f "delims=" %%a in ('powershell -NoProfile -Command "-join ((65..90 + 97..122 + 48..57) | Get-Random -Count 24 | ForEach-Object {[char]$_})"') do set MONGO_PW=%%a
  for /f "delims=" %%a in ('powershell -NoProfile -Command "-join ((65..90 + 97..122 + 48..57) | Get-Random -Count 24 | ForEach-Object {[char]$_})"') do set MARIA_PW=%%a
  kubectl -n honeynet create secret generic honeynet-secrets ^
    --from-literal=mongo-url="mongodb://honeynet_app:!MONGO_PW!@mongodb:27017/honeynet?authSource=admin" ^
    --from-literal=crdt-token="!CRDT_TOK!" ^
    --from-literal=mariadb-root-password="!MARIA_PW!" || exit /b 1
  echo Created randomized cluster secret honeynet-secrets.
)

echo [5/7] Loading images into Kind cluster...
for %%i in (honeynet-backend:dev honeynet-rl:dev honeynet-ftp:dev honeynet-smb:dev honeynet-frontend:dev) do (
  kind load docker-image %%i --name honeynet || exit /b 1
)

echo [6/7] Deploying manifests via Kustomize...
kubectl apply -k . || exit /b 1
kubectl rollout restart deployment/collector deployment/api deployment/rl-sidecar deployment/ftp01 deployment/nas01 deployment/frontend -n honeynet >nul 2>&1
kubectl wait --for=condition=available deployment --all -n honeynet --timeout=300s || exit /b 1

echo [7/7] Elapsed install time...
for /f %%i in ('powershell -NoProfile -Command "[int][double]::Parse((Get-Date -UFormat %%s))"') do set T1=%%i
set /a ELAPSED=T1-T0
echo GuardNet cluster ready in !ELAPSED!s. Dashboard: http://127.0.0.1:3000