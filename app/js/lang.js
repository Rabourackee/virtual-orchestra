// 界面语言。程序里照常写中文；放在网站上时，文字显示到页面的那一刻换成英文。
// 自己电脑上（localhost）是中文；网址加 ?lang=en 或 ?lang=zh 可以指定。
// 加了新的界面文字，就在 D 里补一条；tests/lang.test.mjs 会查有没有漏的。
(() => {
  const D = {
    // 页面
    虚拟管弦乐团: 'Virtual Orchestra', '选一首乐谱，或把 MusicXML、MIDI 文件拖进窗口': 'Choose a score, or drop a MusicXML or MIDI file here',
    乐谱: 'Scores', 演奏方案: 'Plan', 声部: 'Sections', 视角: 'Views', 设置: 'Settings', 打开自己的乐谱: 'Open your own score', 找作曲家或曲名: 'Search composer or title',
    '只看总谱定出来的。点一行可以跳到那里。': 'Worked out from the score alone. Click a line to jump there.', 全部恢复: 'Reset all', 音乐厅: 'Concert hall', 自己走进大厅: 'Walk around the hall',
    'W A S D 走路，拖动画面转头，按住 Shift 走快些。台阶可以走上舞台、楼座和每一块看台；手机上用左下角的圆盘走。': 'Walk with W A S D, drag to look around, hold Shift to go faster. The steps lead to the stage, the balconies and every block of seats. On a phone, use the pad at the lower left.',
    '自动运镜，谁是主角就拍谁': 'Automatic camera: follows whoever has the lead', '拖动画面就换成自己看：左键转动，滚轮远近，右键平移。点一位乐师可以靠近看。': 'Drag to take over the view: left button turns, wheel zooms, right button moves. Click a player to look closer.',
    声音跟着我走: 'Sound follows my position', '我戴着耳机（能听出前后）': 'I am wearing headphones (front and back can be told apart)', '自动运镜时，声音停在观众席前排，免得镜头一切就跳。': 'With the automatic camera, the sound stays in the front rows so it does not jump at every cut.',
    音量: 'Volume', 混响: 'Reverb', 画质: 'Quality', 自动: 'Automatic', 精细: 'High', 标准: 'Standard', 流畅: 'Light', 开演前乐手走进来入座: 'Players walk in before the piece', 有掌声: 'Applause', '把整首曲子存成 WAV': 'Save the piece as WAV',
    开始演奏: 'Start playing', 自己走进去: 'Walk in', 先看看舞台: 'Look at the stage', 只听这个声部: 'Solo this section', 走近看: 'Look closer', 关闭: 'Close', 播放: 'Play', 暂停: 'Pause', 回到开头: 'Back to the start', 开头: 'Restart', 播放位置: 'Position', 走路摇杆: 'Walking pad', '松开鼠标，打开这份乐谱': 'Drop to open this score',
    // 加载
    正在打开音乐厅: 'Opening the concert hall', '第一次打开要下载一些文件，请稍等……': 'The first visit downloads some files…', 加载进度: 'Loading progress', '没有打开，请检查网络后刷新页面。': 'This did not open. Check your connection and reload the page.',
    下载乐谱: 'Downloading the score', 通读总谱: 'Reading the score', 请乐手过来: 'Calling the players', 排练每个人的动作: 'Rehearsing every movement', '乐手入座，摆好乐器': 'Seating the players', 观众入场: 'Letting the audience in', 安排上场的路线: 'Planning the walk to the stage',
    // 提示和报错
    '这份乐谱没有下载下来，请检查网络后再试一次。': 'The score did not download. Check your connection and try again.', '这是 PDF，里面只有图像，读不出音符。请换成 MusicXML（.mxl 或 .musicxml）或 MIDI 文件。': 'This is a PDF, which holds only images, not notes. Please use a MusicXML (.mxl or .musicxml) or MIDI file.',
    '认不出这个文件。请用 MusicXML（.mxl 或 .musicxml）或 MIDI 文件。': 'This file was not recognised. Please use a MusicXML (.mxl or .musicxml) or MIDI file.', '这份乐谱里没有音符。': 'There are no notes in this score.', '没有找到。': 'Nothing found.',
    '读不到曲库。请用"启动.bat"（Mac 上用"启动.command"）打开程序。': 'The score library could not be loaded. Please reload the page.', 先选一首乐谱: 'Choose a score first', '左下角的圆盘走路，拖动画面转头': 'Walk with the pad at the lower left, drag to look around', 'W A S D 走路，拖动画面转头，按住 Shift 走快些': 'Walk with W A S D, drag to look around, hold Shift to go faster', '正在走，点这里停下': 'Walking. Click here to stop',
    '不是 MIDI 文件': 'Not a MIDI file', '不支持 SMPTE 计时的 MIDI': 'MIDI files with SMPTE timing are not supported', '这个 MIDI 里没有音符': 'There are no notes in this MIDI file', 压缩包里没有找到乐谱: 'There is no score inside the archive', '这个文件不是 MusicXML 总谱': 'This file is not a MusicXML score', 乐谱里没有任何声部: 'The score has no parts',
    '不是有效的 .mxl 压缩包': 'Not a valid .mxl archive', '.mxl 压缩包目录损坏': 'The .mxl archive is damaged', 'XML 不完整：CDATA 没有结束': 'The XML is incomplete: a CDATA block does not end', 'XML 不完整': 'The XML is incomplete', 'XML 不完整：文件可能被截断': 'The XML is incomplete: the file may be cut short', 舞台上放不下: 'There is not enough room on the stage', 掌声没有合成: 'The applause could not be made',
    // 入场和播放
    跳过入场: 'Skip', '跳过入场，直接开演': 'Skip the entrance and start', 收起: 'Hide', 到齐: 'all here', 独奏: 'Solo', 静音: 'Mute', 恢复全体: 'Hear everyone', 指挥: 'Conductor', 主角: 'Lead', 应和: 'Answered by', 弦乐用弓: 'String bowing', 没有存成: 'Could not save', 合成出错: 'Sound error', 换厅没有成功: 'Could not change the hall', 声部出错: 'Section error', 未命名: 'unnamed', 管弦乐: 'Orchestra', 自己放进来的: 'My own scores',
    // 视角
    观众席: 'Stalls', 楼上: 'Balcony', 楼厅后排: 'Back balcony', 管风琴: 'Organ', 乐队背后: 'Behind the orchestra', 高处看全厅: 'High view of the hall', 乐团中间: 'Inside the orchestra', 俯瞰: 'From above', 指挥正面: 'Facing the conductor', 独唱: 'Vocal soloists',
    // 音乐厅
    维也纳金色大厅: 'Golden Hall, Vienna', 柏林爱乐音乐厅: 'Philharmonie, Berlin', '维也纳音乐协会大厅，1870 年。窄长的鞋盒形，两边墙近，侧面反射来得早，声音厚而亮': 'Musikverein, Vienna, 1870. A long, narrow shoebox: the side walls are close and reflect early, so the sound is full and bright',
    '夏隆设计，1963 年。观众席像梯田一样围着乐队，顶棚高，近处的矮墙和吊着的反射板先把声音送回来，声音清楚开阔': 'Designed by Hans Scharoun, 1963. Terraced seats surround the orchestra under a high ceiling; low walls and hanging reflectors return the sound first, so it is clear and open',
    // 编制和演奏方案
    木管: 'Woodwind', 铜管: 'Brass', 打击乐: 'Percussion', 键盘和竖琴: 'Keyboards, harp', 弦乐: 'Strings', 独奏独唱: 'Soloists', 合唱: 'Choir', 很慢: 'very slow', 慢: 'slow', 中等: 'moderate', 快: 'fast', 很快: 'very fast', 歌唱: 'Singing', 高潮: 'Climax', 有力: 'Forceful', 安静: 'Quiet', 行进: 'Moving on',
    分弓: 'détaché', 连弓: 'legato', 顿弓: 'martelé', 跳弓: 'spiccato', 勾弓: 'hooked', 断连弓: 'portato', 保持弓: 'tenuto', 快跳弓: 'sautillé', 震弓: 'tremolo', 拨奏: 'pizzicato', 巴洛克: 'Baroque', 古典: 'Classical', 古典晚期: 'late Classical', 浪漫: 'Romantic', 印象: 'Impressionist', 二十世纪: '20th-century',
    // 作曲家和曲名
    巴赫: 'Johann Sebastian Bach', '艾米·比奇': 'Amy Beach', 贝多芬: 'Ludwig van Beethoven', '莉莉·布朗热': 'Lili Boulanger', 勃拉姆斯: 'Johannes Brahms', 布鲁克纳: 'Anton Bruckner', 德沃夏克: 'Antonín Dvořák', 海顿: 'Joseph Haydn', 舒伯特: 'Franz Schubert', 德意志安魂曲: 'Ein deutsches Requiem', 'b 小调弥撒': 'Mass in B minor', 盖尔人交响曲: 'Gaelic Symphony', '盖尔人交响曲 (Gaelic)': 'Gaelic Symphony',
    // 乐器
    短笛: 'Piccolo', 长笛: 'Flute', 双簧管: 'Oboe', 英国管: 'English horn', 单簧管: 'Clarinet', 低音单簧管: 'Bass clarinet', 大管: 'Bassoon', 低音大管: 'Contrabassoon', 萨克斯管: 'Saxophone', 圆号: 'Horn', 小号: 'Trumpet', 长号: 'Trombone', 大号: 'Tuba', 定音鼓: 'Timpani', 大鼓: 'Bass drum', 小军鼓: 'Snare drum', 镲: 'Cymbals', 三角铁: 'Triangle', 铃鼓: 'Tambourine', 大锣: 'Tam-tam', 钟琴: 'Glockenspiel', 木琴: 'Xylophone', 管钟: 'Tubular bells', 吊镲: 'Suspended cymbal', 中鼓: 'Tenor drum', 木鱼: 'Temple block', 响板: 'Castanets', 鞭板: 'Whip', 棘轮: 'Ratchet', 雪橇铃: 'Sleigh bells', 沙锤: 'Maracas', 牛铃: 'Cowbell', 铁砧: 'Anvil', 古钹: 'Crotales', 颤音琴: 'Vibraphone', 马林巴: 'Marimba', 竖琴: 'Harp', 钢片琴: 'Celesta', 羽管键琴: 'Harpsichord', 钢琴: 'Piano',
    第一小提琴: 'Violin I', 第二小提琴: 'Violin II', 中提琴: 'Viola', 大提琴: 'Cello', 低音提琴: 'Double bass', 独奏小提琴: 'Solo violin', 独奏大提琴: 'Solo cello', 女高音独唱: 'Soprano solo', 女中音独唱: 'Mezzo-soprano solo', 男高音独唱: 'Tenor solo', 男低音独唱: 'Bass solo', 合唱女高音: 'Choir sopranos', 合唱女低音: 'Choir altos', 合唱男高音: 'Choir tenors', 合唱男低音: 'Choir basses',
    萨吕斯管: 'Sarrusophone', 柔音双簧管: 'Oboe d’amore', 黑克尔管: 'Heckelphone', 巴塞特单簧管: 'Basset clarinet', 短号: 'Cornet', 富鲁格号: 'Flugelhorn', 瓦格纳大号: 'Wagner tuba', 次中音号: 'Euphonium', 古低音铜管: 'Ophicleide or serpent', 竖笛: 'Recorder', 维奥龙: 'Violone', 古大提琴: 'Viola da gamba', 猎号: 'Hunting horn', '手鼓、通通鼓': 'Hand drums, tom-toms', 木鱼组: 'Temple blocks', '刮瓜、摇响器': 'Guiro, shakers', '吉他、曼陀铃': 'Guitar, mandolin', 踩镲: 'Hi-hat',
  };
  // 带数字或名字的句子。$1、$2 里的中文会接着翻译
  const R = [
    [/^(.+) - 虚拟管弦乐团$/, '$1 - Virtual Orchestra'], [/^(.+?)( \d+\/\d+)?……$/, '$1$2…'], [/^第 (\d+) 乐章$/, 'Movement $1'], [/^第 (\d+) 交响曲$/, 'Symphony No. $1'], [/^勃兰登堡协奏曲第 (\d+) 号$/, 'Brandenburg Concerto No. $1'], [/^作品 ?(.+)$/, 'Op. $1'],
    [/^已打开。(.+)$/, 'Opened. $1'], [/^已打开。$/, 'Opened.'], [/^(\d+) 位乐手$/, '$1 players'], [/^(\d+) 位乐手和指挥就位$/, '$1 players and the conductor are in place'], [/^(?:这份乐谱)?打不开：(.+)$/, 'This score did not open: $1'],
    [/^读完总谱，需要 (\d+) 位乐手，已入座 (\d+) 位$/, 'The score calls for $1 players. Seated: $2'], [/^读完总谱，需要 (\d+) 位乐手$/, 'The score calls for $1 players'], [/^(\d+) 位乐手都到了，请指挥上场$/, 'All $1 players are here. Now the conductor'],
    [/^正在换到(.+)$/, 'Moving to: $1'], [/^按(.+?)(?:时期)?的风格演$/, 'played in $1 style'], [/^约 (\d+) 分 (\d+) 秒$/, 'about $1 min $2 s'], [/^第 (.+) 小节$/, 'Bar $1'], [/^(.+)（每分钟 (.+) 拍）$/, '$1 ($2 beats per minute)'],
    [/^正在合成 (\d+)%$/, 'Rendering $1%'], [/^已存到浏览器的下载文件夹，(\d+) MB。$/, 'Saved to your downloads folder, $1 MB.'], [/^这台电脑要先多算一会儿，免得中途断开：(\d+)%$/, 'This computer needs a head start so the music does not break off: $1%'], [/^正在准备声音 (\d+)%$/, 'Preparing the sound $1%'],
    [/^第 (\d+) 席$/, 'Chair $1'], [/^每秒 (\d+) 帧$/, '$1 frames per second'], [/^台上 (\d+) 人$/, '$1 on stage'], [/^声音已备好 (.+) 秒$/, 'sound ready for $1 s'], [/^认不出声部“(.+)”，按音域请(.+)来演$/, 'The part “$1” was not recognised; by its range it goes to: $2'], [/^打击乐声部“(.+)”里有认不出的乐器$/, 'The percussion part “$1” has an instrument that was not recognised'], [/^([^，；]+)由([^，；]+)代替$/, '$1: played on $2'],
    [/^XML 标签不匹配：(.+)$/, 'The XML tags do not match: $1'], [/^([^：，；　]+)：(.+)$/, '$1: $2'], [/^(.+)音量$/, '$1 volume'], [/^([^，、；：　]+?) (\d+)$/, '$1 ×$2'], [/^([^，、；：　]+?) (\d+%)$/, '$1 $2'], [/^(.+)。$/, '$1.'],
  ];
  const zh = /[\u4e00-\u9fff]/, SEP = [['；', '; '], ['　', ' · '], ['，', ', '], ['、', ', '], [', ', ', ']], miss = new Set();
  function one(s) {
    if (!zh.test(s)) return s; if (Object.hasOwn(D, s)) return D[s];
    for (const [re, to] of R) { const m = re.exec(s); if (m) return to.replace(/\$(\d)/g, (_, i) => m[i] === undefined ? '' : one(m[i])); }
    for (const [c, to] of SEP) if (s.includes(c)) return s.split(c).map(one).join(to);
    miss.add(s); return s;
  }
  const tr = s => { if (!zh.test(s) && !s.includes('　')) return s; const m = /^(\s*)([^]*?)(\s*)$/.exec(s.replace(/　/g, '\u0001')); return m[1] + one(m[2].replace(/\u0001/g, '　')).replace(/　/g, ' · ') + m[3]; };
  if (typeof document === 'undefined') { globalThis.LANG = { D, tr, miss }; return; }
  const want = new URLSearchParams(location.search).get('lang'), en = want ? want !== 'zh' : !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  window.LANG = { en, miss, tr: en ? tr : s => s }; if (!en) return;
  document.documentElement.lang = 'en'; const ATT = ['placeholder', 'aria-label', 'title'];
  const text = n => { const s = n.nodeValue, r = tr(s); if (r !== s) n.nodeValue = r; }, attr = (e, a) => { const s = e.getAttribute(a); if (s) { const r = tr(s); if (r !== s) e.setAttribute(a, r); } };
  const walk = n => { if (n.nodeType === 3) return text(n); if (n.nodeType !== 1 || /^(SCRIPT|STYLE)$/.test(n.tagName)) return; for (const a of ATT) attr(n, a); n.childNodes.forEach(walk); };
  new MutationObserver(L => { for (const m of L) m.type === 'characterData' ? text(m.target) : m.type === 'attributes' ? attr(m.target, m.attributeName) : m.addedNodes.forEach(walk); }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATT }); walk(document.documentElement);
})();
