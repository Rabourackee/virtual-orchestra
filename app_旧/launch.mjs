// 启动：开本地服务器，再用一个单独的窗口打开程序，并指定用独立显卡，不登录账号、不同步浏览数据；关掉窗口就一起退出
import { spawn } from 'child_process'; import { existsSync } from 'fs'; import { join } from 'path'; import { fileURLToPath } from 'url';
const ROOT = fileURLToPath(new URL('..', import.meta.url)), PORT = +process.env.PORT || 8640, url = 'http://localhost:' + PORT;
process.on('uncaughtException', e => { if (e.code !== 'EADDRINUSE') { console.error(e); process.exit(1); } });   // 已经开着一个时，直接再开一个窗口
await import('./server.mjs'); const E = process.env, B = [E['ProgramFiles(x86)'] + '/Microsoft/Edge/Application/msedge.exe', E.ProgramFiles + '/Microsoft/Edge/Application/msedge.exe', E.ProgramFiles + '/Google/Chrome/Application/chrome.exe', E.LOCALAPPDATA + '/Google/Chrome/Application/chrome.exe'].find(existsSync);
await new Promise(r => setTimeout(r, 400));
if (B) spawn(B, ['--app=' + url, '--force_high_performance_gpu', '--no-first-run', '--disable-sync', '--disable-features=msImplicitSignin,msEdgeImplicitSignin', '--no-default-browser-check', '--start-maximized', '--user-data-dir=' + join(ROOT, '窗口数据'), ...(E.ORCH_ARGS?.split(' ') || [])], { stdio: 'ignore' }).on('exit', () => process.exit(0)); else { console.log('没有找到 Edge 或 Chrome，请自己用浏览器打开 ' + url); }
