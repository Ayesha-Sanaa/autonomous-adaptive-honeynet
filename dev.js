const { spawn } = require('child_process');
const path = require('path');

console.log('[AI Studio] Starting Honeynet Backend (port 3001) & Frontend (port 3000)...');

const backend = spawn('node', ['src/api.js'], {
  cwd: path.join(__dirname, 'backend'),
  stdio: 'inherit',
  env: { ...process.env, PORT: '3001' }
});

const frontend = spawn('npx', ['next', 'dev', '-p', '3000', '-H', '0.0.0.0'], {
  cwd: path.join(__dirname, 'frontend'),
  stdio: 'inherit',
  env: { ...process.env, HONEYNET_API_URL: 'http://localhost:3001' }
});

process.on('SIGINT', () => {
  backend.kill();
  frontend.kill();
  process.exit(0);
});
