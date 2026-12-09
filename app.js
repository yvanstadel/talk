/* ==========================================================================
   app.js — 화면 동작 (채팅 · 편지 · 설정 · 설치 마법사)
   데이터는 항상 Core.readJSON / Core.modifyJSON 으로만 읽고 쓴다.
   콘솔에 대화 내용·토큰·열쇠를 찍지 않는다.
   ========================================================================== */
(function () {
    'use strict';

    // ---------------------------------------------------------------- 기본값
    var CHAT = 'data/chat.json', CONFIG = 'data/config.json';
    var FB = function () { return { chat: [], letters: {}, memory: { summary: '', upto: '' } }; };
    var DEF = {
        ai_name: 'Yvan', user_name: 'Aurélie', ai_photo: '', timezone: 'Asia/Seoul',
        prompt: { character: '', user: '', examples: '', rules: '', chat: '', letter: '', reply: '', photo: '' },
        models: { main: [], light: [] },
        think: { chat: 'high', letter: 'high' },
        temperature: 0.95, max_bubbles: 4, one_sentence: false,
        max_chat_replies_per_day: 60, max_letter_replies: 5,
        memory_every: 40, memory_chars: 600, history: 30, history_days: 3,
        theme: { bg: '', bgImg: '', dim: 0, me: '', meText: '', ai: '', aiText: '', radius: 15, font: 15, shape: 'round', pattern: '', face: '', kt: null }
    };
    var PHOTO_RULE = '- 아주 가끔(대화 여러 번에 한 번 정도), 상황에 어울릴 때만 사진을 보낼 수 있어. 그때는 말풍선 하나를 통째로 (사진: 무엇을 찍은 사진인지 짧은 설명) 형식으로 써. 괄호는 사진에만 써.';
    var PROMPTS = [
        ['character', '캐릭터 프롬프트', '성격·관계·말투·배경 등 캐릭터 설정을 통째로 붙여 넣어요.', '', true],
        ['user', '{user}에 대해', '캐릭터가 알아야 할 내 정보 (선택)', ''],
        ['examples', '말투 예시', '이런 식으로 말해요, 하는 예시 (선택)', ''],
        ['rules', '절대 규칙', '절대 하면 안 되는 것 (선택)', ''],
        ['chat', '메시지 쓰는 법', '메시지 답장을 쓰는 방식', '짧은 말풍선 1~3개. 메신저처럼 자연스럽게.'],
        ['letter', '편지 쓰는 법', '하루 한 통 편지를 쓰는 방식', '손편지. 500~900자. 오늘 나눈 이야기를 떠올리며.'],
        ['reply', '답글 쓰는 법', '편지에 단 내 답장에 다는 답글', '짧은 추신. 2~5문장.'],
        ['photo', '사진 규칙', '(사진: 설명) 카드를 보내는 규칙. 아예 안 보내게 하려면 "사진은 보내지 마."', PHOTO_RULE]
    ];
    var NUMS = [
        ['temperature', '창의성', '0~2 · 높을수록 엉뚱해요', 0, 2, 0.05],
        ['max_bubbles', '말풍선 최대 개수', '답장 한 번에 (1~8)', 1, 8, 1],
        ['max_chat_replies_per_day', '하루 답장 한도', '하루에 답장 몇 번까지', 1, 1000, 1],
        ['max_letter_replies', '편지 답글 한도', '편지 하나에 답글 몇 개까지', 0, 50, 1],
        ['memory_every', '기억 정리 주기', '메시지 N개마다', 5, 1000, 1],
        ['memory_chars', '기억 길이', '최대 글자 수', 100, 5000, 10],
        ['history', '읽을 대화 · 개수', '최근 N개', 4, 300, 1],
        ['history_days', '읽을 대화 · 기간', '최근 N일', 0.5, 60, 0.5]
    ];
    var THINK = [['off', '끄기'], ['low', '낮음'], ['medium', '보통'], ['high', '높음']];
    var PATHS = ['ai_name', 'user_name', 'ai_photo', 'timezone']
        .concat(PROMPTS.map(function (p) { return 'prompt.' + p[0]; }))
        .concat(['models.main', 'models.light', 'think.chat', 'think.letter', 'one_sentence'])
        .concat(NUMS.map(function (n) { return n[0]; }))
        .concat(['theme.bg', 'theme.bgImg', 'theme.dim', 'theme.me', 'theme.meText', 'theme.ai', 'theme.aiText', 'theme.radius', 'theme.font', 'theme.shape', 'theme.pattern', 'theme.face', 'theme.kt']);
    // 꾸미기 기본 모양 (빈 값이면 기본 카톡풍)
    var PRESETS = [
        ['카톡 기본', { bg: '', bgImg: '', dim: 0, me: '', meText: '', ai: '', aiText: '', radius: 15, font: 15 }],
        ['식빵', { bg: '#ffdfa6', bgImg: '', dim: 0, me: '#fdebcc', meText: '#5b4636', ai: '#fdebcc', aiText: '#5b4636', radius: 12, font: 15, shape: 'bread', pattern: 'dots', face: 'chosun' }],
        ['아이메시지', { bg: '#ffffff', bgImg: '', dim: 0, me: '#0a84ff', meText: '#ffffff', ai: '#e9e9eb', aiText: '#111111', radius: 18, font: 16 }],
        ['핑크', { bg: '#f9e3ea', bgImg: '', dim: 0, me: '#f4a7bb', meText: '#3d1f28', ai: '#ffffff', aiText: '#3d1f28', radius: 18, font: 15 }],
        ['와인', { bg: '#2a1a20', bgImg: '', dim: 0, me: '#8e2f4f', meText: '#ffffff', ai: '#3d2a31', aiText: '#f3e6ea', radius: 16, font: 15 }],
        ['아이보리', { bg: '#f4efe6', bgImg: '', dim: 0, me: '#e8dcc8', meText: '#3b342a', ai: '#ffffff', aiText: '#3b342a', radius: 14, font: 15 }]
    ];
    var COLORS = [['bg', '배경색', '#bacee0'], ['me', '내 말풍선', '#fee500'], ['meText', '내 글자', '#191919'], ['ai', '{ai} 말풍선', '#ffffff'], ['aiText', '{ai} 글자', '#191919']];


    var OOC_RE = /\*\s*OOC\s*[:：][\s\S]*?\*/gi;
    var PHOTO_RE = /^\(\s*사진\s*[:：]\s*([^()]+?)\s*\)$/;
    var WEEK = '일월화수목금토';
    var IS_PC = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    // ---------------------------------------------------------------- 작은 도구
    var $ = function (s, r) { return (r || document).querySelector(s); };
    var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
    var clone = function (o) { return o === undefined ? undefined : JSON.parse(JSON.stringify(o)); };
    var esc = function (s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    };
    function remove(arr, x) { var i = arr.indexOf(x); if (i >= 0) arr.splice(i, 1); }

    function stamp(d) {   // 2026-11-28T20:00:05+09:00
        d = d || new Date();
        var p = function (n) { return String(Math.abs(n)).padStart(2, '0'); }, o = -d.getTimezoneOffset();
        return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds())
            + (o >= 0 ? '+' : '-') + p(Math.trunc(o / 60)) + ':' + p(o % 60);
    }
    var uid = function (pre) { return pre + Date.now().toString(16) + Math.random().toString(16).slice(2, 6); };
    function ymd(d) { var p = function (n) { return String(n).padStart(2, '0'); }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
    function letterDay() { return ymd(new Date(Date.now() - 5 * 3600 * 1000)); }      // 새벽 5시 전은 어제
    function ymdParts(day) { var a = day.split('-').map(Number); return { y: a[0], m: a[1], d: a[2], w: WEEK[new Date(a[0], a[1] - 1, a[2]).getDay()] }; }
    function dayLabel(day) { var x = ymdParts(day); return x.y + '년 ' + x.m + '월 ' + x.d + '일 ' + x.w + '요일'; }
    function shortDay(day) { var x = ymdParts(day); return x.m + '월 ' + x.d + '일 (' + x.w + ')'; }
    function timeLabel(at) { var h = +at.slice(11, 13), mi = at.slice(14, 16); return (h < 12 ? '오전 ' : '오후 ') + (h % 12 || 12) + ':' + mi; }
    function visible(t) { return String(t || '').replace(OOC_RE, ' ').replace(/[ \t]{2,}/g, ' ').trim(); }
    function clip(s, n) { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n) + '…' : s; }
    function linkify(t) {
        return esc(t).replace(/https?:\/\/[^\s<]+/g, function (u) {
            var m = u.match(/(&quot;|&#39;|[.,!?)\]])+$/), tail = m ? m[0] : '', url = tail ? u.slice(0, -tail.length) : u;
            return '<a href="' + url + '" target="_blank" rel="noopener">' + url + '</a>' + tail;
        });
    }
    function highlight(text, q) {
        var low = text.toLowerCase(), out = '', i = 0, j;
        while (q && (j = low.indexOf(q, i)) >= 0) { out += esc(text.slice(i, j)) + '<mark>' + esc(text.slice(j, j + q.length)) + '</mark>'; i = j + q.length; }
        return out + esc(text.slice(i));
    }
    function autosize(t) {
        if (!t) return;
        t.style.height = 'auto';
        t.style.height = t.scrollHeight + 2 + 'px';
    }
    function getP(o, p) { return p.split('.').reduce(function (x, k) { return x == null ? undefined : x[k]; }, o); }
    function setP(o, p, v) {
        var ks = p.split('.'), x = o;
        ks.slice(0, -1).forEach(function (k) { if (!x[k] || typeof x[k] !== 'object' || Array.isArray(x[k])) x[k] = {}; x = x[k]; });
        x[ks[ks.length - 1]] = v;
    }
    function deepMerge(a, b) {
        Object.keys(b || {}).forEach(function (k) {
            var v = b[k];
            if (v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object' && !Array.isArray(a[k])) deepMerge(a[k], v);
            else if (v !== undefined && v !== null) a[k] = clone(v);
        });
        return a;
    }
    var C = function (k) { var v = cfg && cfg[k]; return (v === undefined || v === null || v === '') ? DEF[k] : v; };

    // ---------------------------------------------------------------- 토스트 · 모달
    var toastT;
    function toast(msg, ms) {
        var t = $('#toast');
        t.textContent = msg;
        t.classList.add('on');
        clearTimeout(toastT);
        toastT = setTimeout(function () { t.classList.remove('on'); }, ms || 2000);
    }

    // { title, html, sheet, menu, actions:[{label, cls, value}], onOpen(wrap, close) } → 누른 버튼의 value
    function modal(opt) {
        return new Promise(function (res) {
            var wrap = document.createElement('div');
            wrap.className = 'overlay' + (opt.sheet ? ' sheet' : '') + (opt.menu ? ' menu' : '');
            wrap.innerHTML = '<div class="dialog" role="dialog">' + (opt.title ? '<h3>' + esc(opt.title) + '</h3>' : '') +
                (opt.html ? '<div class="dbody"></div>' : '') + '<div class="dacts"></div></div>';
            if (opt.html) $('.dbody', wrap).innerHTML = opt.html;
            var done = false;
            var close = function (v) {
                if (done) return; done = true;
                wrap.classList.remove('on');
                setTimeout(function () { wrap.remove(); }, 180);
                res(v);
            };
            (opt.actions || [{ label: '닫기', value: null }]).forEach(function (a) {
                var b = document.createElement('button');
                b.type = 'button';
                b.className = 'btn ' + (a.cls || '');
                b.textContent = a.label;
                b.onclick = function () { close(typeof a.value === 'function' ? a.value(wrap) : a.value); };
                $('.dacts', wrap).appendChild(b);
            });
            wrap.addEventListener('click', function (e) { if (e.target === wrap) close(null); });
            document.body.appendChild(wrap);
            requestAnimationFrame(function () { wrap.classList.add('on'); });
            if (opt.onOpen) opt.onOpen(wrap, close);
        });
    }
    function confirmBox(msg, ok, danger) {
        return modal({ html: '<p>' + esc(msg) + '</p>', actions: [{ label: '취소', value: false }, { label: ok || '확인', cls: danger ? 'danger' : 'primary', value: true }] });
    }
    function menu(items) {
        return modal({ sheet: true, menu: true, actions: items.concat([{ label: '취소', value: null }]) });
    }
    function editBox(title, value, ph) {
        return modal({
            title: title, html: '<textarea class="field big" placeholder="' + esc(ph || '') + '"></textarea>',
            onOpen: function (w) {
                var t = $('textarea', w);
                t.value = value || '';
                autosize(t);
                t.addEventListener('input', function () { autosize(t); });
                setTimeout(function () { t.focus(); }, 60);
            },
            actions: [{ label: '취소', value: null }, { label: '저장', cls: 'primary', value: function (w) { return $('textarea', w).value; } }]
        });
    }
    function inputBox(title, desc, ph, secret) {
        return modal({
            title: title, html: (desc ? '<p class="hint">' + desc + '</p>' : '') +
                '<input class="field" type="' + (secret ? 'password' : 'text') + '" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="' + esc(ph || '') + '">',
            onOpen: function (w) { setTimeout(function () { $('input', w).focus(); }, 60); },
            actions: [{ label: '취소', value: null }, { label: '확인', cls: 'primary', value: function (w) { return $('input', w).value.trim(); } }]
        });
    }
    function copyText(s) {
        var ok = function () { toast('복사했어요'); };
        var old = function () {
            var t = document.createElement('textarea');
            t.value = s; t.style.position = 'fixed'; t.style.opacity = '0';
            document.body.appendChild(t); t.select();
            try { document.execCommand('copy'); } catch (e) { }
            t.remove(); ok();
        };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(s).then(ok, old);
        else old();
    }

    // 에러 → 알맞은 안내
    function fail(e, fallback) {
        var code = e && e.code;
        if (code === 'notoken' || code === 'nokey' || code === 'badkey') {
            if (code === 'badkey') Core.keyText('');
            toast(e.message, 3000);
            showSetup();
            return;
        }
        if (e && (e.status === 401 || e.status === 403)) { toast('토큰 권한(Contents·Actions 읽기/쓰기)을 확인해 주세요', 4000); return; }
        if (e && e.status === 404) { toast('저장소나 파일을 찾지 못했어요. 토큰 권한과 .github/workflows/ai.yml 파일을 확인해 주세요', 4500); return; }
        toast(fallback || (e && e.message) || '문제가 생겼어요', 3000);
    }

    // 꾹 누르기 (폰 500ms, PC 오른쪽 클릭)
    var suppressAt = 0;
    var clickOK = function () { return Date.now() - suppressAt > 600; };
    function longPress(root, selector, onLong) {
        var st = null;
        var cancel = function () { if (st) { clearTimeout(st.timer); st = null; } };
        root.addEventListener('pointerdown', function (e) {
            if (e.button > 0) return;
            var t = e.target.closest(selector);
            if (!t || !root.contains(t)) return;
            cancel();
            st = { x: e.clientX, y: e.clientY };
            st.timer = setTimeout(function () {
                st = null;
                suppressAt = Date.now();
                if (navigator.vibrate) navigator.vibrate(10);
                onLong(t);
            }, 500);
        });
        root.addEventListener('pointermove', function (e) { if (st && Math.hypot(e.clientX - st.x, e.clientY - st.y) > 10) cancel(); });
        root.addEventListener('pointerup', cancel);
        root.addEventListener('pointercancel', cancel);
        root.addEventListener('scroll', cancel, true);
        root.addEventListener('contextmenu', function (e) {
            var t = e.target.closest(selector);
            if (!t) return;
            e.preventDefault();
            if (Date.now() - suppressAt < 800) return;
            cancel();
            suppressAt = Date.now();
            onLong(t);
        });
    }

    // AI 실행은 한 줄로 차례차례 (채팅·편지가 서로 섞이지 않게)
    var aiChain = Promise.resolve();
    function ai(mode, inputs) {
        var job = aiChain.then(function () { return Core.runAI(mode, inputs); });
        aiChain = job.catch(function () { });
        return job;
    }

    // ---------------------------------------------------------------- 상태
    var store = FB(), cfg = null;
    var pending = [];               // 아직 저장 안 된 내 메시지
    var saving = new Set();         // 저장 · 사진 올리기 중인 작업
    var timer = null, running = false, again = false, failed = false;
    var limit = 200, tab = 'chat', avatarURL = '';
    var openDay = null, lbusy = null;   // 편지: 열어 둔 날짜, { kind: 'letter'|'reply', day, force }
    var draft = null, orig = null;      // 설정 고치는 중

    function norm(d) {
        d = d || FB();
        d.chat = d.chat || [];
        d.letters = d.letters || {};
        d.memory = d.memory || { summary: '', upto: '' };
        return d;
    }
    async function loadStore() { store = norm((await Core.readJSON(CHAT, FB())).data); }
    async function loadCfg() { cfg = (await Core.readJSON(CONFIG, null)).data; }
    async function loadAvatar(t) {
        t = t || (cfg && cfg.theme) || {};
        var p = (draft && tab === 'settings' ? draft.ai_photo : cfg && cfg.ai_photo) || (t.kt && t.kt.profile);
        avatarURL = '';
        if (p) { try { avatarURL = await Core.imageURL(p); } catch (e) { } }
        renderHeader();
        var pv = $('#themePrev .side'); if (pv) pv.innerHTML = avatarHTML();
        var ap = $('#avPrev'); if (ap && !(draft && draft.ai_photo && draft.ai_photo !== (cfg && cfg.ai_photo))) ap.innerHTML = avatarHTML();
        if (tab === 'chat') renderChat();
    }
    function avatarHTML(cls) {
        return '<span class="av ' + (cls || '') + '">' + (avatarURL ? '<img src="' + avatarURL + '" alt="">' : esc(String(C('ai_name')).slice(0, 1))) + '</span>';
    }
    // ---------------------------------------------------------------- 카톡 테마 파일(.ktheme) 불러오기
    // .ktheme = zip. 배경·말풍선 그림만 꺼내서 암호화해 저장 (공개 저장소라서 그림을 그대로 올리지 않음)
    async function zipEntries(buf) {
        var dv = new DataView(buf), e = buf.byteLength - 22;
        while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
        if (e < 0) throw new Error('테마 파일 모양이 아니에요');
        var n = dv.getUint16(e + 10, true), p = dv.getUint32(e + 16, true), out = {}, td = new TextDecoder();
        for (var i = 0; i < n; i++) {
            var nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
            out[td.decode(new Uint8Array(buf, p + 46, nlen))] = { method: dv.getUint16(p + 10, true), size: dv.getUint32(p + 20, true), off: dv.getUint32(p + 42, true) };
            p += 46 + nlen + xlen + clen;
        }
        return out;
    }
    async function zipRead(buf, f) {
        var dv = new DataView(buf);
        var start = f.off + 30 + dv.getUint16(f.off + 26, true) + dv.getUint16(f.off + 28, true);
        var data = new Uint8Array(buf, start, f.size);
        if (f.method === 0) return data.slice();
        if (f.method === 8 && window.DecompressionStream) {
            return new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
        }
        throw new Error('이 테마 파일은 열 수 없는 압축 방식이에요');
    }
    async function uploadRaw(bytes) {        // PNG 그대로 암호화해서 올림 (투명 배경 유지)
        var p = 'data/images/profile/' + Date.now() + '_' + Math.random().toString(36).slice(2, 7) + '.enc';
        await Core.api('/contents/' + p, { method: 'PUT', body: { message: '테마 그림', content: btoa(await Core.seal(bytes)), branch: 'main' } });
        return p;
    }
    async function importKtheme(file) {
        var buf = await file.arrayBuffer(), ents = await zipEntries(buf), td = new TextDecoder();
        var cssName = Object.keys(ents).find(function (k) { return /KakaoTalkTheme\.css$/i.test(k); });
        if (!cssName) throw new Error('테마 파일 안에 설정이 없어요');
        var css = td.decode(await zipRead(buf, ents[cssName]));
        var block = function (name) { var m = new RegExp(name + '\\s*\\{([\\s\\S]*?)\\}').exec(css); return m ? m[1].replace(/\/\*[\s\S]*?\*\//g, '') : ''; };
        var prop = function (b, k) { var m = new RegExp('(^|[;\\s])' + k + '\\s*:\\s*([^;]+);').exec(b); return m ? m[2].trim() : ''; };
        var findImg = function (name) {         // @3x → @2x → 그냥 이름
            var base = name.replace(/\.png$/i, '');
            var keys = Object.keys(ents);
            for (var sc of [3, 2, 1]) {
                var want = base + (sc > 1 ? '@' + sc + 'x' : '') + '.png';
                var k = keys.find(function (x) { return x.split('/').pop() === want; });
                if (k) return { key: k, scale: sc };
            }
            return null;
        };
        var cache = {};
        var getImg = async function (name) {
            var f = findImg(name);
            if (!f) return null;
            if (!cache[f.key]) {
                var bytes = await zipRead(buf, ents[f.key]);
                var bmp = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
                cache[f.key] = { bytes: bytes, w: bmp.width, h: bmp.height, scale: f.scale, path: null };
            }
            return cache[f.key];
        };
        var nums = function (v) { return (v.match(/-?\d+(\.\d+)?/g) || []).map(Number); };
        var bubble = async function (b, imgKey, insKey) {
            var v = prop(b, imgKey), m = /'([^']+)'\s*([\d.]+)px\s+([\d.]+)px/.exec(v);
            if (!m) return null;
            var img = await getImg(m[1]);
            if (!img) return null;
            if (!img.path) img.path = await uploadRaw(img.bytes);
            var ins = nums(prop(b, insKey));
            return { img: img.path, w: img.w, h: img.h, scale: img.scale, l: +m[2], t: +m[3], ins: ins.length === 4 ? ins : [10, 14, 10, 14] };
        };
        var bg = block('BackgroundStyle-ChatRoom'), sb = block('MessageCellStyle-Send'), rb = block('MessageCellStyle-Receive'), ib = block('InputBarStyle-Chat');
        toast('테마 그림 올리는 중…', 8000);
        var kt = {
            name: (/-kakaotalk-theme-name:\s*'([^']*)'/.exec(css) || [])[1] || '카톡 테마',
            send: await bubble(sb, '-ios-background-image', '-ios-title-edgeinsets'),
            sendG: await bubble(sb, '-ios-group-background-image', '-ios-group-title-edgeinsets'),
            recv: await bubble(rb, '-ios-background-image', '-ios-title-edgeinsets'),
            recvG: await bubble(rb, '-ios-group-background-image', '-ios-group-title-edgeinsets'),
            sendText: prop(sb, '-ios-text-color'), recvText: prop(rb, '-ios-text-color'),
            accent: prop(ib, '-ios-send-normal-background-color')
        };
        var prof = (/'([^']+)'/.exec(prop(css.replace(/\/\*[\s\S]*?\*\//g, ''), '-ios-profile-images')) || [])[1];
        if (prof) { var pi = await getImg(prof); if (pi) { pi.path = pi.path || await uploadRaw(pi.bytes); kt.profile = pi.path; } }
        var bgName = (/'([^']+)'/.exec(prop(bg, '-ios-background-image')) || [])[1], bgPath = '';
        if (bgName) { var bi = await getImg(bgName); if (bi) { bi.path = bi.path || await uploadRaw(bi.bytes); bgPath = bi.path; } }
        return { kt: kt, bg: (prop(bg, 'background-color').match(/#[0-9a-f]{6}/i) || [''])[0], bgImg: bgPath };
    }
    var ktURLs = {};
    async function ktStyle(kt) {
        var el = document.getElementById('ktStyle');
        if (!el) { el = document.createElement('style'); el.id = 'ktStyle'; document.head.appendChild(el); }
        if (!kt) { el.textContent = ''; return; }
        var rule = async function (sel, b, color) {
            if (!b) return '';
            if (!ktURLs[b.img]) { try { ktURLs[b.img] = await Core.imageURL(b.img); } catch (e) { return ''; } }
            var sc = b.scale || 1, L = b.l * sc, T = b.t * sc, R = Math.max(0, b.w - L - sc), B = Math.max(0, b.h - T - sc);
            var px = function (v) { return (v / sc) + 'px'; };
            return sel + '{border:0 solid transparent;border-radius:0;box-shadow:none;background:none;margin-right:0;' +
                'border-image-source:url("' + ktURLs[b.img] + '");border-image-slice:' + T + ' ' + R + ' ' + B + ' ' + L + ' fill;' +
                'border-image-width:' + px(T) + ' ' + px(R) + ' ' + px(B) + ' ' + px(L) + ';border-image-repeat:stretch;' +
                'padding:' + b.ins[0] + 'px ' + b.ins[3] + 'px ' + b.ins[2] + 'px ' + b.ins[1] + 'px;' +
                'min-width:' + px(L + R + sc) + ';min-height:' + px(T + B + sc) + ';box-sizing:border-box;' + (color ? 'color:' + color + ';' : '') + '}';
        };
        el.textContent =
            await rule('#app.kt .msg.ai.first .bubble', kt.recv, kt.recvText) +
            await rule('#app.kt .msg.ai:not(.first) .bubble', kt.recvG || kt.recv, kt.recvText) +
            await rule('#app.kt .msg.me.first .bubble', kt.send, kt.sendText) +
            await rule('#app.kt .msg.me:not(.first) .bubble', kt.sendG || kt.send, kt.sendText) +
            (kt.accent ? '#app.kt #btnSend.ready{background:' + kt.accent + ';color:#fff}' : '');
    }

    // 채팅방 꾸미기 적용 (#app 에 CSS 변수로)
    var themeImg = { path: '', url: '' };
    async function applyTheme(t) {
        t = t || (cfg && cfg.theme) || {};
        var st = $('#app').style;
        var setVar = function (k, v) { if (v) st.setProperty(k, v); else st.removeProperty(k); };
        setVar('--bg', t.bg);
        setVar('--head', t.bg ? t.bg + 'ee' : '');
        setVar('--me', t.me); setVar('--me-t', t.meText);
        setVar('--ai', t.ai); setVar('--ai-t', t.aiText);
        setVar('--bubble-r', t.radius ? t.radius + 'px' : '');
        setVar('--font', t.font ? t.font + 'px' : '');
        var url = '';
        if (t.bgImg) {
            if (themeImg.path !== t.bgImg) {
                try { themeImg = { path: t.bgImg, url: await Core.imageURL(t.bgImg) }; } catch (e) { themeImg = { path: '', url: '' }; }
            }
            url = themeImg.url;
        }
        var dim = Math.max(0, Math.min(80, +t.dim || 0)) / 100;
        setVar('--chat-img', url ? 'linear-gradient(rgba(0,0,0,' + dim + '),rgba(0,0,0,' + dim + ')), url("' + url + '")' : '');
        $('#app').classList.toggle('has-img', !!url);
        $('#app').classList.toggle('shape-bread', t.shape === 'bread' && !t.kt);
        $('#app').classList.toggle('kt', !!t.kt);
        ktStyle(t.kt).catch(function () { });
        $('#app').classList.toggle('pat-dots', t.pattern === 'dots' && !url);
        $('#app').classList.toggle('face-chosun', t.face === 'chosun');
        if (t.face === 'chosun' && !document.getElementById('fChosun')) {
            var st2 = document.createElement('style'); st2.id = 'fChosun';
            st2.textContent = "@font-face{font-family:'ChosunGu';src:url('https://fastly.jsdelivr.net/gh/projectnoonnu/noonfonts_20-04@1.0/ChosunGu.woff') format('woff');font-display:swap}";
            document.head.appendChild(st2);
        }
        var dark = false, m = /^#([0-9a-f]{6})$/i.exec(t.bg || '');
        if (m) {
            var n = parseInt(m[1], 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
            dark = (0.299 * r + 0.587 * g + 0.114 * b) < 140;
        }
        $('#app').classList.toggle('bg-dark', dark);
        loadAvatar(t);
        $('#app').classList.toggle('bg-light', !!m && !dark);
    }

    function renderHeader() {
        $('#chatHead .who').innerHTML = avatarHTML('sm') + '<b>' + esc(C('ai_name')) + '</b>';
        document.title = C('ai_name');
    }

    // ================================================================ 채팅
    function allMsgs() {
        var ids = {};
        store.chat.forEach(function (m) { ids[m.id] = 1; });
        return store.chat.concat(pending.filter(function (m) { return !ids[m.id]; }))
            .sort(function (a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : 0; });
    }
    function isOocOnly(m) { return m.from === 'me' && !visible(m.text) && !m.img && !m._url; }
    function hasUnanswered() {
        var upto = store.answered_upto || '';
        return store.chat.some(function (m) { return m.from === 'me' && m.at > upto && (visible(m.text) || m.img); });
    }
    function previewText(m) {
        if (m.img || m._url) return '📷 사진' + (visible(m.text) ? ' ' + visible(m.text) : '');
        return visible(m.text) || 'OOC';
    }

    function renderChat(opt) {
        opt = opt || {};
        var box = $('#msgs');
        var nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 140;
        var all = allMsgs(), start = Math.max(0, all.length - limit), h = '';
        var lastMine = null;
        for (var k = all.length - 1; k >= 0; k--) if (all[k].from === 'me') { lastMine = all[k]; break; }

        if (start > 0) h += '<div class="more">위로 올리면 이전 대화가 더 보여요</div>';
        if (!all.length && !running) {
            h += '<div class="chat-empty">' + avatarHTML() + '<p><b>' + esc(C('ai_name')) + '</b>에게 첫 메시지를 보내 보세요</p></div>';
        }
        for (var i = start; i < all.length; i++) {
            var m = all[i], prev = all[i - 1], next = all[i + 1];
            var day = m.at.slice(0, 10), mine = m.from === 'me';
            if (!prev || prev.at.slice(0, 10) !== day) h += '<div class="day"><span>' + dayLabel(day) + '</span></div>';
            var first = !prev || prev.from !== m.from || prev.at.slice(0, 10) !== day;
            var showTime = !next || next.from !== m.from || next.at.slice(0, 16) !== m.at.slice(0, 16);
            var isPend = pending.indexOf(m) >= 0;
            var vis = visible(m.text), body = '';

            if (m.img || m._url) {
                var src = m._url ? ' src="' + m._url + '"' : '';
                body += '<div class="photo ' + (m.land ? 'land' : 'port') + '"' + (m.img ? ' data-img="' + esc(m.img) + '"' : '') + '><img alt=""' + src + '></div>';
                if (vis) body += '<div class="bubble">' + linkify(vis) + '</div>';
            } else if (isOocOnly(m)) {
                body = '<span class="ooc">OOC</span>';
            } else if (!mine && PHOTO_RE.test(vis)) {
                body = '<div class="photo port card"><span class="cam">📷</span><p>' + esc(vis.match(PHOTO_RE)[1]) + '</p></div>';
            } else {
                body = '<div class="bubble">' + linkify(vis || m.text) + '</div>';
            }

            var meta = '<div class="meta">' + (m.fav ? '<span class="heart">♥</span>' : '') +
                (isPend ? '<span class="sending">전송 중</span>' : showTime ? '<span>' + timeLabel(m.at) + '</span>' : '') + '</div>';
            var retry = (failed && !running && m === lastMine && !isPend) ? '<button class="retry" data-retry aria-label="다시 요청">↻</button>' : '';
            var hasCol = (m.img || m._url) && vis;   // 사진 + 글이면 세로로 쌓음

            h += '<div class="msg ' + (mine ? 'me' : 'ai') + (first ? ' first' : '') + (isPend ? ' pend' : '') + '" data-id="' + esc(m.id) + '">' +
                (!mine ? '<div class="side">' + (first ? avatarHTML() : '') + '</div>' : '') +
                '<div class="col">' + (!mine && first ? '<div class="name">' + esc(C('ai_name')) + '</div>' : '') +
                '<div class="line">' + (hasCol ? '<div class="col">' + body + '</div>' : body) + meta + retry + '</div></div></div>';
        }
        if (running) {
            var lastAI = all.length && all[all.length - 1].from === 'ai';
            h += '<div class="msg ai typing' + (lastAI ? '' : ' first') + '"><div class="side">' + (lastAI ? '' : avatarHTML()) + '</div>' +
                '<div class="col">' + (lastAI ? '' : '<div class="name">' + esc(C('ai_name')) + '</div>') +
                '<div class="line"><div class="bubble"><i></i><i></i><i></i></div></div></div></div>';
        }
        box.innerHTML = h;

        $$('[data-img]', box).forEach(function (el) {
            Core.imageURL(el.dataset.img).then(function (u) { if (u) $('img', el).src = u; }).catch(function () { });
        });
        if (opt.keep != null) box.scrollTop = box.scrollHeight - opt.keep;
        else if (opt.bottom || nearBottom) box.scrollTop = box.scrollHeight;
    }

    function scheduleAI() {
        clearTimeout(timer);
        timer = setTimeout(triggerAI, 4000);
    }
    async function triggerAI() {
        timer = null;
        await Promise.allSettled(Array.from(saving));
        if (timer) return;                       // 그 사이에 또 보냄 → 그 타이머가 맡음
        if (!hasUnanswered()) return;
        if (running) { again = true; return; }
        runChat();
    }
    async function runChat() {
        running = true; failed = false;
        renderChat({ bottom: true });
        var old = store.updated_at, r;
        try { r = await ai('chat'); } catch (e) { r = 'error'; fail(e); }
        if (r === 'success') {
            try { store = norm(await Core.reloadUntilChanged(CHAT, FB(), old)); } catch (e) { fail(e); }
        } else {
            failed = true;
            if (r !== 'error') toast('답장을 못 받았어요. GitHub → Actions → ai 기록을 확인해 주세요', 4500);
        }
        running = false;
        renderChat({ bottom: true });
        if (again) {
            again = false;
            await Promise.allSettled(Array.from(saving));
            if (hasUnanswered()) runChat();
        }
    }

    // 내 메시지 저장 (화면엔 바로 보이고, 저장은 뒤에서)
    function saveMine(m, onFail) {
        pending.push(m);
        failed = false;
        renderChat({ bottom: true });
        var oocOnly = isOocOnly(m);
        var job = Core.modifyJSON(CHAT, FB(), function (d) {
            d.chat = d.chat || [];
            if (!d.chat.some(function (x) { return x.id === m.id; })) d.chat.push(m);
        }, '메시지').then(function (d) {
            store = norm(d);
            remove(pending, m);
            renderChat();
            if (oocOnly) toast('다음 답부터 반영돼요');
        }, function (e) {
            remove(pending, m);
            renderChat();
            if (onFail) onFail();
            fail(e, '메시지를 저장하지 못했어요');
        });
        saving.add(job);
        job.then(function () { saving.delete(job); });
        if (!oocOnly) scheduleAI();
        return job;
    }
    function sendText() {
        var input = $('#input');
        var text = input.value.replace(/\s+$/, '');
        if (!text.trim()) return;
        input.value = '';
        autosize(input);
        updateSendBtn();
        saveMine({ id: uid('m'), from: 'me', text: text, at: stamp() }, function () {
            input.value = text + (input.value ? '\n' + input.value : '');
            autosize(input);
            updateSendBtn();
        });
    }
    function sendPhoto(file) {
        var m = { id: uid('m'), from: 'me', text: '', _url: URL.createObjectURL(file), land: false, at: stamp() };
        pending.push(m);
        renderChat({ bottom: true });
        scheduleAI();
        var job = (async function () {
            var up;
            try { up = await Core.uploadImage(file, 'chat'); }
            catch (e) { remove(pending, m); renderChat(); fail(e, '사진을 올리지 못했어요'); return; }
            remove(pending, m);
            await saveMine({ id: m.id, from: 'me', text: '', img: up.path, land: up.land, at: m.at });
        })();
        saving.add(job);
        job.then(function () { saving.delete(job); });
    }
    function updateSendBtn() { $('#btnSend').classList.toggle('ready', !!$('#input').value.trim()); }

    // 말풍선 하나 고치기 (fn 이 null 이면 삭제)
    async function changeMsg(id, fn, message) {
        var apply = function (d) {
            d.chat = d.chat || [];
            if (!fn) { d.chat = d.chat.filter(function (x) { return x.id !== id; }); return; }
            var x = d.chat.find(function (x) { return x.id === id; });
            if (x) fn(x);
        };
        apply(store);
        renderChat();
        try { store = norm(await Core.modifyJSON(CHAT, FB(), apply, message)); }
        catch (e) { fail(e, '저장하지 못했어요'); try { await loadStore(); } catch (_) { } }
        renderChat();
    }
    async function msgMenu(id) {
        if (pending.some(function (m) { return m.id === id; })) { toast('아직 저장 중이에요'); return; }
        var m = store.chat.find(function (x) { return x.id === id; });
        if (!m) return;
        var v = await menu([
            { label: m.fav ? '♥ 하트 빼기' : '♡ 하트', value: 'fav' },
            { label: '수정', value: 'edit' },
            { label: '복사', value: 'copy' },
            { label: '삭제', value: 'del', cls: 'danger' }
        ]);
        if (v === 'fav') changeMsg(id, function (x) { if (x.fav) delete x.fav; else x.fav = true; }, '하트');
        if (v === 'edit') editMsg(m);
        if (v === 'copy') copyText(visible(m.text) || m.text || '');
        if (v === 'del' && await confirmBox('이 말풍선을 지울까요?', '삭제', true)) changeMsg(id, null, '삭제');
    }
    async function editMsg(m) {
        var t = await editBox('말풍선 수정', m.text);
        if (t !== null && t !== m.text) changeMsg(m.id, function (x) { x.text = t; }, '수정');
    }

    function goTo(id) {
        if (tab !== 'chat') switchTab('chat');
        var all = allMsgs(), i = all.findIndex(function (m) { return m.id === id; });
        if (i < 0) return;
        if (all.length - i > limit) { limit = all.length - i + 30; renderChat(); }
        var el = $('.msg[data-id="' + CSS.escape(id) + '"]');
        if (!el) return;
        el.scrollIntoView({ block: 'center' });
        el.classList.remove('flash');
        void el.offsetWidth;
        el.classList.add('flash');
    }
    function listItem(m, inner) {
        return '<button class="li" data-go="' + esc(m.id) + '"><span class="lh">' + esc(m.from === 'ai' ? C('ai_name') : C('user_name')) +
            ' · ' + shortDay(m.at.slice(0, 10)) + ' ' + timeLabel(m.at) + '</span><span class="lt">' + inner + '</span></button>';
    }
    function bindGo(w, close) {
        w.addEventListener('click', function (e) {
            var b = e.target.closest('[data-go]');
            if (b) { close(null); setTimeout(function () { goTo(b.dataset.go); }, 50); }
        });
    }
    function showFavs() {
        var favs = store.chat.filter(function (m) { return m.fav; }).reverse();
        modal({
            title: '♥ 하트 모아 보기', sheet: true,
            html: favs.length ? '<div class="list">' + favs.map(function (m) { return listItem(m, esc(clip(previewText(m), 160))); }).join('') + '</div>'
                : '<p class="empty">하트한 말풍선이 없어요.<br>말풍선을 꾹 눌러 ♡를 눌러 보세요.</p>',
            onOpen: bindGo
        });
    }
    function showSearch() {
        modal({
            title: '검색', sheet: true,
            html: '<input class="field" id="q" type="search" placeholder="찾을 글자" autocomplete="off"><div class="list" id="qr"></div>',
            onOpen: function (w, close) {
                var q = $('#q', w), r = $('#qr', w);
                setTimeout(function () { q.focus(); }, 80);
                q.addEventListener('input', function () {
                    var s = q.value.trim().toLowerCase();
                    if (!s) { r.innerHTML = ''; return; }
                    var hits = store.chat.filter(function (m) { return visible(m.text).toLowerCase().indexOf(s) >= 0; }).reverse().slice(0, 100);
                    r.innerHTML = hits.length ? hits.map(function (m) { return listItem(m, highlight(clip(visible(m.text), 200), s)); }).join('')
                        : '<p class="empty">찾는 글자가 없어요</p>';
                });
                bindGo(w, close);
            }
        });
    }

    // ================================================================ 편지
    function renderLetters() {
        var head = $('#lettersHead'), body = $('#lettersBody');
        if (openDay && store.letters[openDay]) return renderLetter(openDay);
        openDay = null;
        head.innerHTML = '<h1>편지</h1>';
        var today = letterDay(), days = Object.keys(store.letters).sort().reverse(), h = '';
        if (lbusy && lbusy.kind === 'letter' && !lbusy.force) h += '<div class="letter-wait"><span class="dots"><i></i><i></i><i></i></span>편지 쓰는 중… (1~2분)</div>';
        else if (!store.letters[today]) h += '<button class="btn primary wide" id="getLetter">✉️ 오늘 편지 받기</button>';
        if (!days.length) h += '<p class="empty">아직 받은 편지가 없어요.<br>버튼을 누르면 오늘 나눈 대화로 편지가 와요.</p>';
        h += days.map(function (d) {
            var lt = store.letters[d], n = (lt.replies || []).length;
            return '<button class="letter-item" data-day="' + d + '"><span class="ld">' + shortDay(d) + '</span><span class="lp">' + esc(clip(lt.body, 70)) + '</span>' +
                (n ? '<span class="lc">💬 답장 ' + n + '</span>' : '') + '</button>';
        }).join('');
        body.innerHTML = h;
    }
    function renderLetter(day) {
        var head = $('#lettersHead'), body = $('#lettersBody');
        var lt = store.letters[day], reps = lt.replies || [];
        var aiN = reps.filter(function (r) { return r.from === 'ai'; }).length, max = +C('max_letter_replies');
        var busyReply = lbusy && lbusy.kind === 'reply' && lbusy.day === day;
        var busyRewrite = lbusy && lbusy.kind === 'letter' && lbusy.force && lbusy.day === day;
        head.innerHTML = '<button class="icon back" id="lBack" aria-label="뒤로">‹</button><h1>' + shortDay(day) + '</h1>';
        var h = '<article class="paper' + (busyRewrite ? ' busy' : '') + '" data-day="' + day + '"><p class="pdate">' + dayLabel(day) + '</p>' +
            '<div class="pbody">' + linkify(lt.body) + '</div><p class="psign">— ' + esc(C('ai_name')) + '</p></article>';
        h += '<div class="thread">' + reps.map(function (r) {
            return '<div class="rep ' + (r.from === 'ai' ? 'ai' : 'me') + '"><span class="rwho">' + esc(r.from === 'ai' ? C('ai_name') : C('user_name')) + '</span>' +
                '<div class="rtext">' + linkify(r.text) + '</div><span class="rtime">' + shortDay(r.at.slice(0, 10)) + ' ' + timeLabel(r.at) + '</span></div>';
        }).join('');
        if (busyReply) h += '<div class="rep ai"><span class="rwho">' + esc(C('ai_name')) + '</span><span class="dots"><i></i><i></i><i></i></span></div>';
        h += '</div>';
        var last = reps[reps.length - 1];
        if (aiN >= max) h += '<p class="muted center small">이 편지에는 답글이 더 오지 않아요.</p>';
        else if (!busyReply && !busyRewrite) {
            if (last && last.from === 'me') h += '<button class="btn wide" id="repAgain" style="margin-bottom:10px">↻ 답글 다시 요청</button>';
            h += '<div class="reply-box"><textarea class="field" id="repIn" rows="1" placeholder="편지에 답장 쓰기"></textarea><button class="btn primary" id="repGo">보내기</button></div>';
        }
        body.innerHTML = h;
    }
    async function requestLetter(day, force) {
        if (lbusy) { toast('지금 쓰는 중이에요. 조금만 기다려 주세요'); return; }
        lbusy = { kind: 'letter', day: day || letterDay(), force: !!force };
        renderLetters();
        var old = store.updated_at, r;
        try { r = await ai('letter', force ? { date: day, force: 'true' } : {}); } catch (e) { r = 'error'; fail(e); }
        if (r === 'success') {
            try { store = norm(await Core.reloadUntilChanged(CHAT, FB(), old, 10)); } catch (e) { fail(e); }
            if (!store.letters[lbusy.day]) toast('편지가 아직 안 보여요. 잠시 뒤 새로 고침해 주세요', 3000);
        } else if (r !== 'error') toast('편지를 못 받았어요. GitHub → Actions → ai 기록을 확인해 주세요', 4500);
        var d = lbusy.day;
        lbusy = null;
        if (!force && store.letters[d]) openDay = d;
        if (tab === 'letters') renderLetters();
    }
    async function sendReply(day) {
        var ta = $('#repIn'), text = ta ? ta.value.trim() : '';
        if (!text || lbusy) return;
        var item = { id: uid('r'), from: 'me', text: text, at: stamp() };
        var lt = store.letters[day];
        lt.replies = (lt.replies || []).concat([item]);
        renderLetters();
        try {
            store = norm(await Core.modifyJSON(CHAT, FB(), function (d) {
                var L = d.letters && d.letters[day];
                if (!L) throw new Error('편지를 찾지 못했어요');
                L.replies = L.replies || [];
                if (!L.replies.some(function (x) { return x.id === item.id; })) L.replies.push(item);
            }, '편지 답장'));
        } catch (e) {
            lt.replies = lt.replies.filter(function (x) { return x.id !== item.id; });
            renderLetters();
            var t = $('#repIn'); if (t) { t.value = text; autosize(t); }
            fail(e, '답장을 저장하지 못했어요');
            return;
        }
        requestReply(day);
    }
    async function requestReply(day) {
        if (lbusy) return;
        lbusy = { kind: 'reply', day: day };
        renderLetters();
        var old = store.updated_at, r;
        try { r = await ai('reply', { date: day }); } catch (e) { r = 'error'; fail(e); }
        if (r === 'success') { try { store = norm(await Core.reloadUntilChanged(CHAT, FB(), old)); } catch (e) { fail(e); } }
        else if (r !== 'error') toast('답글을 못 받았어요. GitHub → Actions → ai 기록을 확인해 주세요', 4500);
        lbusy = null;
        if (tab === 'letters') renderLetters();
    }
    async function letterMenu(day) {
        var lt = store.letters[day];
        if (!lt) return;
        var v = await menu([{ label: '다시 쓰기', value: 're' }, { label: '복사', value: 'copy' }, { label: '삭제', value: 'del', cls: 'danger' }]);
        if (v === 're' && await confirmBox('이 편지를 새로 다시 쓸까요? 지금 편지와 답장은 사라져요.', '다시 쓰기')) { openDay = day; requestLetter(day, true); }
        if (v === 'copy') copyText(lt.body);
        if (v === 'del' && await confirmBox('이 편지를 지울까요? 답장도 같이 지워져요.', '삭제', true)) {
            delete store.letters[day];
            openDay = null;
            renderLetters();
            try { store = norm(await Core.modifyJSON(CHAT, FB(), function (d) { if (d.letters) delete d.letters[day]; }, '편지 삭제')); }
            catch (e) { fail(e, '지우지 못했어요'); try { await loadStore(); } catch (_) { } }
            renderLetters();
        }
    }

    // ================================================================ 설정
    function baseCfg() { var b = clone(DEF); if (cfg) deepMerge(b, cfg); return b; }
    function changed() {
        return PATHS.filter(function (p) { return JSON.stringify(getP(draft, p)) !== JSON.stringify(getP(orig, p)); });
    }
    function updateBar() { $('#saveBar').hidden = !(draft && changed().length); }

    function renderSettings(force) {
        if (draft && changed().length && !force) { updateBar(); renderMemory(); return; }
        draft = baseCfg();
        orig = cfg ? baseCfg() : {};        // 처음이면 전부 '고친 것'으로 → 바로 저장 가능
        var repo = Core.repo(), tz = '';
        try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { }
        var tk = Core.token();
        var h = '';
        if (!cfg) h += '<div class="warn">처음이에요! 이름·캐릭터 프롬프트·모델 이름을 채우고 아래 <b>저장</b>을 눌러 주세요.</div>';

        h += '<section class="card"><h2>프로필</h2><div class="profile-row">' +
            '<button class="avbtn" id="pickAv" type="button"><span id="avPrev">' + avatarHTML() + '</span><span>사진 바꾸기</span></button>' +
            '<div class="grow"><label>AI 이름<input class="field" data-p="ai_name"></label>' +
            '<label>나를 부를 이름<input class="field" data-p="user_name"></label></div></div>' +
            '<label>시간대<input class="field" data-p="timezone" placeholder="Asia/Seoul" autocapitalize="off"></label>' +
            '<p class="hint">이 기기의 시간대와 같아야 해요. 지금 이 기기: <b>' + esc(tz || '알 수 없음') + '</b></p></section>';

        h += '<section class="card"><h2>프롬프트</h2><p class="hint"><code>{ai}</code> <code>{user}</code>는 이름으로 바뀌어요. <code>{user}이(가)</code>처럼 쓰면 받침에 맞게 조사도 바뀌어요.</p>' +
            PROMPTS.map(function (p) {
                return '<div class="pf"><div class="pfh"><b>' + esc(p[1]) + '</b><span class="cnt" data-cnt="prompt.' + p[0] + '"></span></div>' +
                    '<p class="hint">' + esc(p[2]) + '</p><textarea class="field' + (p[4] ? ' xl' : '') + '" data-p="prompt.' + p[0] + '" placeholder="' + esc(p[3] ? '비우면: ' + p[3] : '') + '"></textarea></div>';
            }).join('') + '</section>';

        var thinkOpts = THINK.map(function (t) { return '<option value="' + t[0] + '">' + t[1] + '</option>'; }).join('');
        h += '<section class="card"><h2>AI</h2>' +
            '<label>편지용 모델<textarea class="field" data-p="models.main" data-kind="lines" placeholder="한 줄에 하나씩 · 위에서부터 시도"></textarea></label>' +
            '<label>메시지용 모델<textarea class="field" data-p="models.light" data-kind="lines" placeholder="한 줄에 하나씩 · 메시지·답글·기억 정리에 써요"></textarea></label>' +
            '<p class="hint">Google AI Studio의 모델 목록에서 이름을 복사해 넣으세요. 무료로 쓸 수 있는 모델인지도 확인해요.</p>' +
            '<div class="two"><label>생각 단계 · 메시지<select data-p="think.chat">' + thinkOpts + '</select></label>' +
            '<label>생각 단계 · 편지<select data-p="think.letter">' + thinkOpts + '</select></label></div>' +
            '<p class="hint">높을수록 깊지만 느리고 무료 한도를 빨리 써요.</p>' +
            '<label class="switch-row"><span>말풍선 하나에 한 문장씩<small>문장마다 말풍선을 나눠요</small></span><input type="checkbox" data-p="one_sentence" data-kind="bool"></label>' +
            '<div class="grid">' + NUMS.map(function (n) {
                return '<label>' + esc(n[1]) + '<input class="field" type="number" inputmode="decimal" data-p="' + n[0] + '" data-kind="num" min="' + n[3] + '" max="' + n[4] + '" step="' + n[5] + '" placeholder="' + DEF[n[0]] + '"><small>' + esc(n[2]) + '</small></label>';
            }).join('') + '</div></section>';

        h += '<section class="card" id="themeCard"><h2>채팅방 꾸미기</h2>' +
            '<div class="preview" id="themePrev"><div class="msg ai first"><div class="side">' + avatarHTML() + '</div><div class="col"><div class="name">' + esc(C('ai_name')) + '</div>' +
            '<div class="line"><div class="bubble">put the wool slippers on</div><div class="meta"><span>오후 2:15</span></div></div></div></div>' +
            '<div class="msg me first"><div class="col"><div class="line"><div class="bubble">im wearing socks!!</div><div class="meta"><span>오후 2:16</span></div></div></div></div></div>' +
            '<p class="hint">미리 만든 모양</p><div class="chips">' + PRESETS.map(function (p, i) { return '<button class="chip" type="button" data-preset="' + i + '">' + esc(p[0]) + '</button>'; }).join('') + '</div>' +
            '<p class="hint">카톡 테마 파일 (.ktheme)</p><div class="row"><button class="btn" id="ktPick" type="button">테마 파일 불러오기</button><button class="btn" id="ktDel" type="button">테마 빼기</button></div>' +
            '<p class="hint" id="ktName"></p>' +
            '<p class="hint">배경 사진</p><div class="row"><button class="btn" id="bgPick" type="button">사진 고르기</button><button class="btn" id="bgDel" type="button">사진 빼기</button></div>' +
            '<label>사진 어둡게 <span class="cnt" id="dimVal"></span><input type="range" min="0" max="70" step="5" data-p="theme.dim" data-kind="num"></label>' +
            '<div class="colors">' + COLORS.map(function (c) {
                return '<div class="color-row"><span>' + esc(c[1].replace('{ai}', C('ai_name'))) + '</span><input type="color" data-color="' + c[0] + '"><button class="mini" type="button" data-reset="' + c[0] + '">기본</button></div>';
            }).join('') + '</div>' +
            '<div class="two"><label>말풍선 모양<select data-p="theme.shape"><option value="round">둥근</option><option value="bread">식빵</option></select></label>' +
            '<label>배경 무늬<select data-p="theme.pattern"><option value="">없음</option><option value="dots">물방울</option></select></label></div>' +
            '<label>글꼴<select data-p="theme.face"><option value="">기본</option><option value="chosun">조선굴림체</option></select></label>' +
            '<label>말풍선 둥글기 <span class="cnt" id="radVal"></span><input type="range" min="4" max="24" step="1" data-p="theme.radius" data-kind="num"></label>' +
            '<label>글자 크기 <span class="cnt" id="fontVal"></span><input type="range" min="13" max="19" step="1" data-p="theme.font" data-kind="num"></label>' +
            '<p class="hint">고르는 대로 바로 보여요. 아래 <b>저장</b>을 눌러야 다른 기기에도 똑같이 적용돼요.</p></section>';

        h += '<section class="card" id="memCard"><h2>기억</h2><p class="hint" id="memInfo"></p>' +
            '<textarea class="field xl" id="memText" placeholder="아직 정리된 기억이 없어요"></textarea>' +
            '<div class="row"><button class="btn" id="memSave" type="button">기억 저장</button><button class="btn" id="memRun" type="button">지금 다시 정리</button></div>' +
            '<div id="memLog"></div></section>';

        h += '<section class="card"><h2>보관함</h2><p class="hint">지난달까지의 대화가 월별로 보관돼요. 채팅창에는 90일까지만 남아요.</p>' +
            '<div id="arcList"><button class="btn wide" id="arcLoad" type="button">보관함 열기</button></div></section>';

        h += '<section class="card"><h2>이 기기</h2>' +
            '<div class="kv"><span>저장소</span><span class="mono">' + esc(repo) + '</span></div>' +
            '<div class="kv"><span>GitHub 토큰</span><span class="mono">' + esc(tk ? tk.slice(0, 11) + '••••' + tk.slice(-4) : '없음') + '</span></div>' +
            '<div class="row"><button class="btn" id="tkChange" type="button">토큰 바꾸기</button><button class="btn danger" id="tkDel" type="button">토큰 지우기</button></div>' +
            '<div class="kv"><span>열쇠</span><span class="mono" id="keyShow">••••••••••••</span></div>' +
            '<div class="row"><button class="btn" id="keyToggle" type="button">보기</button><button class="btn" id="keyCopy" type="button">복사</button><button class="btn" id="keyChange" type="button">바꾸기</button></div>' +
            '<p class="hint">다른 기기에서 쓰려면 같은 토큰(또는 새 토큰)과 <b>같은 열쇠</b>를 넣으면 돼요.</p>' +
            '<div class="kv"><span>알림</span><span id="pushState">확인 중…</span></div>' +
            '<div class="row"><button class="btn primary" id="pushOn" type="button">🔔 이 기기 알림 켜기</button><button class="btn" id="pushOff" type="button">끄기</button></div>' +
            '<p class="hint">답장·편지·답글이 오면 알려 줘요. 아이폰은 Safari <b>공유 → 홈 화면에 추가</b>한 앱으로 열어서 켜야 해요 (iOS 16.4 이상). 기기마다 한 번씩 켜 주세요.</p>' +
            '<a class="btn wide" href="https://github.com/' + esc(repo) + '/actions" target="_blank" rel="noopener">Actions 기록 열기</a></section>' +
            '<div class="spacer"></div>';

        var box = $('#settingsBody');
        box.innerHTML = h;
        $$('[data-p]', box).forEach(function (el) {
            var v = getP(draft, el.dataset.p), kind = el.dataset.kind;
            if (kind === 'bool') el.checked = !!v;
            else if (kind === 'lines') el.value = (v || []).join('\n');
            else el.value = v == null ? '' : v;
            if (el.tagName === 'TEXTAREA') autosize(el);
            updateCount(el);
        });
        renderMemory(true);
        syncThemeUI();
        updatePushUI();
        updateBar();
    }
    function syncThemeUI() {
        if (!draft) return;
        var t = draft.theme || {};
        $$('[data-color]').forEach(function (el) {
            var k = el.dataset.color, def = COLORS.find(function (c) { return c[0] === k; })[2];
            el.value = /^#[0-9a-f]{6}$/i.test(t[k] || '') ? t[k] : def;
            el.parentNode.classList.toggle('custom', !!t[k]);
        });
        var set = function (id, v) { var e = $(id); if (e) e.textContent = v; };
        set('#ktName', t.kt ? '지금 적용: ' + t.kt.name + ' · 말풍선 그림은 테마 파일 것을 써요' : '');
        set('#dimVal', (t.dim || 0) + '%');
        set('#radVal', (t.radius || 15) + 'px');
        set('#fontVal', (t.font || 15) + 'px');
        $$('[data-p^="theme."]').forEach(function (el) { var v = getP(draft, el.dataset.p); if (v != null && v !== '') el.value = v; });
        applyTheme(t);
    }
    function updateCount(el) {
        var c = $('[data-cnt="' + el.dataset.p + '"]');
        if (c) c.textContent = el.value.length.toLocaleString() + '자';
    }
    function onField(e) {
        var el = e.target.closest('[data-p]');
        if (!el || !draft) return;
        var kind = el.dataset.kind, v;
        if (kind === 'bool') v = el.checked;
        else if (kind === 'lines') v = el.value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
        else if (kind === 'num') v = el.value === '' ? DEF[el.dataset.p] : Number(el.value);
        else v = el.value;
        setP(draft, el.dataset.p, v);
        if (el.tagName === 'TEXTAREA') autosize(el);
        updateCount(el);
        if (el.dataset.p.indexOf('theme.') === 0) syncThemeUI();
        updateBar();
    }
    async function saveSettings() {
        var ch = changed();
        if (!ch.length) return;
        var btn = $('#saveBtn');
        btn.disabled = true; btn.textContent = '저장 중…';
        try {
            var snap = clone(draft);
            cfg = await Core.modifyJSON(CONFIG, {}, function (d) { ch.forEach(function (p) { setP(d, p, clone(getP(snap, p))); }); }, '설정');
            draft = null;
            toast('저장했어요');
            var ms = (cfg.models || {});
            if (!(ms.main || []).length && !(ms.light || []).length) setTimeout(function () { toast('모델 이름을 한 줄 이상 넣어야 AI가 답할 수 있어요', 3500); }, 2100);
            renderSettings(true);
            loadAvatar();
        } catch (e) { fail(e, '설정을 저장하지 못했어요'); }
        btn.disabled = false; btn.textContent = '저장';
    }
    function memLeft() {
        var upto = store.memory.upto || '';
        var n = store.chat.filter(function (r) { return r.at > upto && !isOocOnly(r); }).length;
        return Math.max(0, +C('memory_every') - n);
    }
    function renderMemory(force) {
        var t = $('#memText');
        if (!t) return;
        $('#memInfo').textContent = '대화하면서 알게 된 것을 정리해 둔 기억이에요. 다음 정리까지 메시지 ' + memLeft() + '개 · 편지를 받을 때도 정리돼요.';
        if (force || (document.activeElement !== t && !t.dataset.dirty)) { t.value = store.memory.summary || ''; autosize(t); }
        var log = (store.memory_log || []).slice().reverse();
        $('#memLog').innerHTML = log.length ? '<details><summary>지난 기억 ' + log.length + '개</summary>' + log.map(function (x) {
            return '<div class="mem-old"><b>' + esc(x.at ? shortDay(x.at.slice(0, 10)) + ' ' + timeLabel(x.at) : '') + '</b>' + esc(x.summary) + '</div>';
        }).join('') + '</details>' : '';
    }
    async function saveMemory() {
        var t = $('#memText'), v = t.value;
        try {
            store = norm(await Core.modifyJSON(CHAT, FB(), function (d) {
                d.memory = Object.assign({}, d.memory || {}, { summary: v, edited: true, at: stamp() });
            }, '기억 수정'));
            delete t.dataset.dirty;
            toast('기억을 저장했어요');
            renderMemory(true);
        } catch (e) { fail(e, '기억을 저장하지 못했어요'); }
    }
    async function runMemory() {
        var b = $('#memRun');
        b.disabled = true; b.textContent = '정리 중… (1분쯤)';
        var old = store.updated_at, r;
        try { r = await ai('memory'); } catch (e) { r = 'error'; fail(e); }
        if (r === 'success') { try { store = norm(await Core.reloadUntilChanged(CHAT, FB(), old)); toast('기억을 다시 정리했어요'); } catch (e) { fail(e); } }
        else if (r !== 'error') toast('정리하지 못했어요. GitHub → Actions → ai 기록을 확인해 주세요', 4500);
        var nb = $('#memRun');
        if (nb) { nb.disabled = false; nb.textContent = '지금 다시 정리'; }
        renderMemory(true);
    }
    async function loadArchive() {
        var box = $('#arcList');
        box.innerHTML = '<p class="muted small">불러오는 중…</p>';
        try {
            var list = await Core.api('/contents/data/archive');
            var files = (list || []).filter(function (f) { return /^chat-\d{4}-\d{2}\.json$/.test(f.name); })
                .map(function (f) { return f.name; }).sort().reverse();
            box.innerHTML = files.length ? '<div class="list">' + files.map(function (f) {
                var ym = f.slice(5, 12).split('-');
                return '<button class="li" data-arc="' + f + '"><span class="lt">' + ym[0] + '년 ' + Number(ym[1]) + '월</span></button>';
            }).join('') + '</div>' : '<p class="muted small">아직 보관된 달이 없어요.</p>';
        } catch (e) {
            if (e.status === 404) box.innerHTML = '<p class="muted small">아직 보관된 달이 없어요.</p>';
            else { box.innerHTML = ''; fail(e); }
        }
    }
    async function openArchive(name) {
        toast('불러오는 중…');
        try {
            var d = (await Core.readJSON('data/archive/' + name, { chat: [] })).data;
            var rows = (d.chat || []), h = '', last = '';
            rows.forEach(function (m) {
                var day = m.at.slice(0, 10);
                if (day !== last) { h += '<div class="arc-day">' + dayLabel(day) + '</div>'; last = day; }
                var vis = visible(m.text);
                if (m.from === 'me' && !vis && !m.img) return;
                h += '<div class="arc-msg"><b>' + esc(m.from === 'ai' ? C('ai_name') : C('user_name')) + '</b><span class="t">' + timeLabel(m.at) + '</span><br>' +
                    (m.img ? '📷 사진 ' : '') + linkify(vis) + '</div>';
            });
            var ym = name.slice(5, 12).split('-');
            modal({ title: ym[0] + '년 ' + Number(ym[1]) + '월 대화', sheet: true, html: h || '<p class="empty">비어 있어요</p>' });
        } catch (e) { fail(e, '불러오지 못했어요'); }
    }

    // ================================================================ 알림 (웹 푸시)
    // 이 기기를 data/push.json 에 등록 → 답장이 저장되면 .github/scripts/notify.py 가 알림을 보냄
    var PUSH = 'data/push.json';
    var b64url = function (u8) { return Core.b64(u8).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
    var pushOK = function () { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; };
    var isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    var standalone = function () { return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; };
    async function pushSub() {
        if (!pushOK()) return null;
        var reg = await navigator.serviceWorker.getRegistration();
        return reg ? reg.pushManager.getSubscription() : null;
    }
    async function updatePushUI() {
        var el = $('#pushState');
        if (!el) return;
        if (!pushOK()) { el.textContent = isIOS && !standalone() ? '홈 화면 앱에서 켤 수 있어요' : '이 브라우저는 안 돼요'; return; }
        if (Notification.permission === 'denied') { el.textContent = '알림이 막혀 있어요'; return; }
        try { el.textContent = (await pushSub()) ? '켜짐 🔔' : '꺼짐'; } catch (e) { el.textContent = '꺼짐'; }
    }
    async function enablePush() {
        if (!pushOK()) {
            toast(isIOS ? 'Safari 공유 버튼 → 홈 화면에 추가 → 그 앱으로 열어서 켜 주세요' : '이 브라우저는 알림을 지원하지 않아요', 4500);
            return;
        }
        var perm = await Notification.requestPermission();        // 버튼 누르자마자 물어봐야 아이폰에서 뜸
        if (perm !== 'granted') {
            toast(isIOS ? '알림을 허용해야 해요. 설정 앱 → 알림 → Yvan 에서 켤 수 있어요' : '브라우저에서 알림을 허용해 주세요', 4500);
            return;
        }
        toast('알림 켜는 중…', 6000);
        try {
            var reg = await navigator.serviceWorker.register('sw.js');
            await navigator.serviceWorker.ready;
            var push = await Core.modifyJSON(PUSH, { subs: [] }, function (d) { d.subs = d.subs || []; }, '알림');
            if (!push.vapid) {                                       // 처음 한 번: 알림용 열쇠 만들기 (암호화돼서 저장)
                var kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
                var pub = b64url(new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey)));
                var jwk = await crypto.subtle.exportKey('jwk', kp.privateKey);
                push = await Core.modifyJSON(PUSH, { subs: [] }, function (d) { if (!d.vapid) d.vapid = { public: pub, private: jwk.d }; }, '알림 열쇠');
            }
            var old = await reg.pushManager.getSubscription();
            if (old) await old.unsubscribe();
            var sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Core.unb64(push.vapid.public) });
            var j = sub.toJSON();
            await Core.modifyJSON(PUSH, { subs: [] }, function (d) {
                d.subs = (d.subs || []).filter(function (x) { return x.endpoint !== j.endpoint; });
                d.subs.push({ endpoint: j.endpoint, keys: j.keys, device: (isIOS ? 'iPhone' : navigator.platform || 'PC'), at: stamp() });
            }, '알림 기기 등록');
            toast('알림을 켰어요! 앱을 닫아 두면 답장이 올 때 알려 줘요 🔔', 3500);
        } catch (e) { fail(e, '알림을 켜지 못했어요: ' + (e.message || '')); }
        updatePushUI();
    }
    async function disablePush() {
        try {
            var sub = await pushSub();
            if (sub) {
                var ep = sub.endpoint;
                await sub.unsubscribe();
                await Core.modifyJSON(PUSH, { subs: [] }, function (d) { d.subs = (d.subs || []).filter(function (x) { return x.endpoint !== ep; }); }, '알림 끄기');
            }
            toast('이 기기 알림을 껐어요');
        } catch (e) { fail(e, '알림을 끄지 못했어요'); }
        updatePushUI();
    }

    // ================================================================ 설치 마법사
    function showSetup() {
        $('#main').hidden = true;
        $('#setup').hidden = false;
        renderSetup();
    }
    async function renderSetup() {
        var box = $('#setup'), repo = Core.repo();
        if (!Core.token()) {
            box.innerHTML = '<div class="setup-card"><div class="logo">💬</div><h2>' + esc(DEF.ai_name) + ' 메신저 시작하기</h2><p class="step">1 / 2 · GitHub 토큰</p>' +
                '<p>이 기기에서 저장소에 대화를 저장하려면 GitHub 토큰이 필요해요.</p>' +
                '<input class="field" id="tk" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="github_pat_ 로 시작하는 토큰">' +
                '<p class="err" id="tkErr"></p><button class="btn primary wide" id="tkGo" type="button">확인</button>' +
                '<details class="help"><summary>토큰 만드는 법</summary><ol>' +
                '<li>GitHub 오른쪽 위 프사 → <b>Settings</b> → 왼쪽 맨 아래 <b>Developer settings</b></li>' +
                '<li><b>Personal access tokens → Fine-grained tokens → Generate new token</b></li>' +
                '<li>Expiration: 길게 · Repository access: <b>Only select repositories</b> → <code>' + esc(repo) + '</code></li>' +
                '<li>Permissions → <b>Contents: Read and write</b>, <b>Actions: Read and write</b></li>' +
                '<li><b>Generate token</b> → 바로 복사 (다시 안 보여 줘요)</li></ol></details>' +
                '<p class="muted small center">저장소: ' + esc(repo) + '</p></div>';
            var go = async function () {
                var v = $('#tk').value.trim(), err = $('#tkErr');
                if (!v) return;
                err.textContent = '';
                $('#tkGo').disabled = true; $('#tkGo').textContent = '확인 중…';
                Core.token(v);
                try { await Core.api(''); renderSetup(); }
                catch (e) {
                    Core.token('');
                    err.textContent = (e.status === 401 ? '토큰이 맞지 않아요.' : e.status === 404 ? '저장소(' + repo + ')를 못 찾았어요. 토큰에 이 저장소를 골랐는지 확인해 주세요.' : '확인하지 못했어요: ' + e.message);
                    $('#tkGo').disabled = false; $('#tkGo').textContent = '확인';
                }
            };
            $('#tkGo').onclick = go;
            $('#tk').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) go(); });
            return;
        }
        box.innerHTML = '<div class="setup-card"><p class="muted center">저장소 확인 중…</p></div>';
        var exists;
        try {
            var r = await Core.api('/contents/data/config.json?ref=main&t=' + Date.now(), { raw: true });
            if (r.status === 401 || r.status === 403) { Core.token(''); toast('토큰을 다시 확인해 주세요', 3000); return renderSetup(); }
            exists = r.status !== 404;
        } catch (e) { box.innerHTML = '<div class="setup-card"><p class="err">' + esc(e.message) + '</p><button class="btn wide" onclick="location.reload()">다시 시도</button></div>'; return; }

        if (!exists) {
            box.innerHTML = '<div class="setup-card"><div class="logo">🔑</div><h2>열쇠 만들기</h2><p class="step">2 / 2 · 처음 한 번만</p>' +
                '<p>대화·설정·사진을 잠그는 열쇠예요. 저장소는 공개라서 이 열쇠로 잠가 둬야 남이 못 읽어요.</p>' +
                '<button class="btn primary wide" id="mk" type="button">새 열쇠 만들기</button>' +
                '<div id="kbox" hidden><div class="keytext" id="kt"></div><button class="btn wide" id="kCopy" type="button">📋 열쇠 복사</button>' +
                '<ol class="guide"><li>저장소 <b>Settings → Secrets and variables → Actions → New repository secret</b></li>' +
                '<li>Name: <b>VAULT_KEY</b> · Secret: 이 열쇠 붙여넣기 → <b>Add secret</b></li>' +
                '<li><b>메모장 등에 따로 꼭 보관하세요.</b> 잃어버리면 대화를 못 엽니다.</li></ol>' +
                '<a class="btn wide" href="https://github.com/' + esc(repo) + '/settings/secrets/actions/new" target="_blank" rel="noopener">Secret 넣는 화면 열기</a>' +
                '<button class="btn primary wide" id="kDone" type="button" style="margin-top:10px">Secret에 넣고 따로 보관했어요</button></div></div>';
            var key = '';
            $('#mk').onclick = function () {
                key = Core.newKey();
                $('#kt').textContent = key;
                $('#kbox').hidden = false;
                $('#mk').hidden = true;
            };
            $('#kCopy').onclick = function () { copyText(key); };
            $('#kDone').onclick = async function () {
                if (!(await confirmBox('열쇠를 VAULT_KEY Secret에 넣고, 메모장에도 저장했나요? 이 화면을 넘기면 설정 → 이 기기에서만 다시 볼 수 있어요.', '네, 했어요'))) return;
                Core.keyText(key);
                finishSetup(true);
            };
        } else {
            box.innerHTML = '<div class="setup-card"><div class="logo">🔑</div><h2>열쇠 넣기</h2><p class="step">2 / 2</p>' +
                '<p>이미 쓰던 저장소예요. 처음에 만들어 보관해 둔 <b>열쇠</b>를 붙여 넣어 주세요.</p>' +
                '<input class="field" id="kIn" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="열쇠 붙여넣기">' +
                '<p class="err" id="kErr"></p><button class="btn primary wide" id="kGo" type="button">확인</button></div>';
            $('#kGo').onclick = async function () {
                var v = $('#kIn').value.replace(/\s+/g, ''), err = $('#kErr');
                if (!v) return;
                Core.keyText(v);
                err.textContent = '';
                try { await Core.readJSON(CONFIG, null); finishSetup(false); }
                catch (e) { Core.keyText(''); err.textContent = e.code === 'badkey' ? '열쇠가 맞지 않아요. 다시 확인해 주세요.' : e.message; }
            };
        }
    }
    async function finishSetup(isNew) {
        $('#setup').hidden = true;
        $('#main').hidden = false;
        var ok = await start();
        if (!ok) return;
        if (isNew || !cfg) { switchTab('settings'); setTimeout(function () { toast('이름·캐릭터 프롬프트·모델 이름을 먼저 저장해 주세요', 3500); }, 300); }
        else switchTab('chat');
    }

    // ================================================================ 탭 · 시작
    function switchTab(t) {
        tab = t;
        $$('.view').forEach(function (v) { v.classList.toggle('on', v.id === 'view-' + t); });
        $$('.tabbar button').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === t); });
        if (t === 'chat') renderChat({ bottom: true });
        if (t === 'letters') renderLetters();
        if (t === 'settings') renderSettings();
    }
    async function start() {
        try { await Promise.all([loadCfg(), loadStore()]); }
        catch (e) { fail(e, '불러오지 못했어요'); return false; }
        renderHeader();
        applyTheme();
        renderChat({ bottom: true });
        loadAvatar();
        return true;
    }
    async function refresh(quiet) {
        try { await loadStore(); } catch (e) { if (!quiet) fail(e, '불러오지 못했어요'); return; }
        if (tab === 'chat') renderChat();
        else if (tab === 'letters') renderLetters();
        else renderMemory();
    }

    // 아이폰 키보드가 올라와도 입력창이 보이게
    function fitViewport() {
        var vv = window.visualViewport;
        var set = function () {
            var box = $('#msgs');
            var nb = box && box.scrollHeight - box.scrollTop - box.clientHeight < 140;
            document.documentElement.style.setProperty('--app-h', (vv ? vv.height : window.innerHeight) + 'px');
            if (window.scrollY) window.scrollTo(0, 0);
            if (nb) box.scrollTop = box.scrollHeight;
        };
        set();
        (vv || window).addEventListener('resize', set);
        if (vv) vv.addEventListener('scroll', set);
        window.addEventListener('orientationchange', function () { setTimeout(set, 300); });
    }

    function bind() {
        // 탭
        $$('.tabbar button').forEach(function (b) { b.onclick = function () { switchTab(b.dataset.tab); }; });

        // 채팅 위 막대
        $('#btnSearch').onclick = showSearch;
        $('#btnFavs').onclick = showFavs;
        $('#btnReload').onclick = async function () {
            var b = this; b.disabled = true;
            try { await Promise.all([loadCfg(), loadStore()]); applyTheme(); renderChat(); loadAvatar(); toast('새로 고쳤어요'); }
            catch (e) { fail(e, '불러오지 못했어요'); }
            b.disabled = false;
        };

        // 입력창
        var input = $('#input');
        input.addEventListener('input', function () { autosize(input); updateSendBtn(); });
        input.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' && IS_PC && !e.shiftKey && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); sendText(); }
        });
        if (!IS_PC) {
            input.addEventListener('focus', function () { document.body.classList.add('typing'); });
            input.addEventListener('blur', function () { setTimeout(function () { if (document.activeElement !== input) document.body.classList.remove('typing'); }, 120); });
        }
        $('#composer').addEventListener('submit', function (e) { e.preventDefault(); sendText(); if (!IS_PC) input.focus(); });
        $('#btnSend').addEventListener('mousedown', function (e) { e.preventDefault(); });   // 누를 때 키보드 안 내려가게
        $('#btnPlus').onclick = function () { $('#file').click(); };
        $('#file').onchange = function () { var f = this.files[0]; this.value = ''; if (f) sendPhoto(f); };

        // 말풍선
        var msgs = $('#msgs');
        longPress(msgs, '.bubble, .photo, .ooc', function (t) {
            var row = t.closest('.msg');
            if (row && row.dataset.id) msgMenu(row.dataset.id);
        });
        msgs.addEventListener('pointerdown', function () { if (!IS_PC && document.activeElement === input) input.blur(); });   // 대화창 누르면 키보드 내림
        var lastChip = { id: '', at: 0 };
        msgs.addEventListener('click', function (e) {
            if (!clickOK()) return;
            if (e.target.closest('[data-retry]')) { failed = false; if (running) again = true; else runChat(); return; }
            var chip = e.target.closest('.ooc');
            if (chip) {                                  // 두 번 누르면 원문 수정
                var id = chip.closest('.msg').dataset.id, now = Date.now();
                if (lastChip.id === id && now - lastChip.at < 400) {
                    lastChip = { id: '', at: 0 };
                    var m = store.chat.find(function (x) { return x.id === id; });
                    if (m) editMsg(m);
                } else lastChip = { id: id, at: now };
                return;
            }
            var ph = e.target.closest('.photo:not(.card)');
            if (ph) { var img = $('img', ph); if (img && img.src) { $('#viewer img').src = img.src; $('#viewer').hidden = false; } }
        });
        msgs.addEventListener('scroll', function () {
            if (msgs.scrollTop < 60 && allMsgs().length > limit) {
                var keep = msgs.scrollHeight - msgs.scrollTop;
                limit += 200;
                renderChat({ keep: keep });
            }
        });
        $('#viewer').onclick = function () { this.hidden = true; };

        // 편지
        var lb = $('#lettersBody');
        longPress(lb, '.paper, .letter-item', function (t) { letterMenu(t.dataset.day); });
        lb.addEventListener('click', function (e) {
            if (!clickOK()) return;
            if (e.target.closest('#getLetter')) return requestLetter();
            if (e.target.closest('#repGo')) return sendReply(openDay);
            if (e.target.closest('#repAgain')) return requestReply(openDay);
            var it = e.target.closest('.letter-item');
            if (it) { openDay = it.dataset.day; renderLetters(); lb.scrollTop = 0; }
        });
        lb.addEventListener('input', function (e) { if (e.target.id === 'repIn') autosize(e.target); });
        $('#lettersHead').addEventListener('click', function (e) {
            if (e.target.closest('#lBack')) { openDay = null; renderLetters(); }
        });

        // 설정
        var sb = $('#settingsBody');
        sb.addEventListener('input', onField);
        sb.addEventListener('change', onField);
        sb.addEventListener('input', function (e) { if (e.target.id === 'memText') { e.target.dataset.dirty = '1'; autosize(e.target); } });
        sb.addEventListener('click', async function (e) {
            var t = e.target.closest('button');
            if (!t) return;
            if (t.id === 'pickAv') $('#avFile').click();
            if (t.id === 'bgPick') $('#bgFile').click();
            if (t.id === 'pushOn') enablePush();
            if (t.id === 'pushOff') disablePush();
            if (t.id === 'ktPick') $('#ktFile').click();
            if (t.id === 'ktDel' && draft) { draft.theme.kt = null; syncThemeUI(); updateBar(); }
            if (t.id === 'bgDel' && draft) { draft.theme.bgImg = ''; syncThemeUI(); updateBar(); }
            if (t.dataset.preset != null && draft) {
                var keepImg = draft.theme.bgImg;
                draft.theme = Object.assign({ shape: 'round', pattern: '', face: '', kt: null }, clone(PRESETS[+t.dataset.preset][1]));
                if (+t.dataset.preset === 0) draft.theme.bgImg = keepImg;
                syncThemeUI(); updateBar();
            }
            if (t.dataset.reset && draft) { draft.theme[t.dataset.reset] = ''; syncThemeUI(); updateBar(); }
            if (t.id === 'memSave') saveMemory();
            if (t.id === 'memRun') runMemory();
            if (t.id === 'arcLoad') loadArchive();
            if (t.dataset.arc) openArchive(t.dataset.arc);
            if (t.id === 'tkChange') {
                var v = await inputBox('GitHub 토큰 바꾸기', '새로 만든 토큰을 붙여 넣어 주세요.', 'github_pat_…', true);
                if (!v) return;
                var old = Core.token();
                Core.token(v);
                try { await Core.api(''); toast('토큰을 바꿨어요'); renderSettings(true); }
                catch (err) { Core.token(old); toast('이 토큰으로는 저장소에 들어갈 수 없어요', 3000); }
            }
            if (t.id === 'tkDel' && await confirmBox('이 기기에서 토큰을 지울까요? 다시 쓰려면 토큰을 새로 넣어야 해요.', '지우기', true)) {
                Core.token('');
                showSetup();
            }
            if (t.id === 'keyToggle') {
                var s = $('#keyShow'), on = t.textContent === '보기';
                s.textContent = on ? Core.keyText() : '••••••••••••';
                t.textContent = on ? '가리기' : '보기';
            }
            if (t.id === 'keyCopy') copyText(Core.keyText());
            if (t.id === 'keyChange') {
                var k = await inputBox('열쇠 바꾸기', '저장소 Secret의 <b>VAULT_KEY</b>와 같은 열쇠를 넣어야 해요.', '열쇠 붙여넣기', true);
                if (!k) return;
                var oldK = Core.keyText();
                Core.keyText(k.replace(/\s+/g, ''));
                try { await Core.readJSON(CONFIG, null); await loadStore(); toast('열쇠를 바꿨어요'); }
                catch (err) { Core.keyText(oldK); toast('열쇠가 맞지 않아요', 3000); }
            }
        });
        sb.addEventListener('input', function (e) {
            var k = e.target.dataset && e.target.dataset.color;
            if (!k || !draft) return;
            draft.theme[k] = e.target.value;
            syncThemeUI(); updateBar();
        });
        $('#ktFile').onchange = async function () {
            var f = this.files[0];
            this.value = '';
            if (!f || !draft) return;
            try {
                var r = await importKtheme(f);
                draft.theme = Object.assign(draft.theme, { kt: r.kt, bg: r.bg || draft.theme.bg, bgImg: r.bgImg || draft.theme.bgImg, dim: 0, shape: 'round', pattern: '',
                    meText: r.kt.sendText || draft.theme.meText, aiText: r.kt.recvText || draft.theme.aiText });
                syncThemeUI(); updateBar();
                toast('「' + r.kt.name + '」 불러왔어요! 아래 저장을 눌러 주세요', 3500);
            } catch (e) { fail(e, '테마 파일을 읽지 못했어요: ' + (e.message || '')); }
        };
        $('#bgFile').onchange = async function () {
            var f = this.files[0];
            this.value = '';
            if (!f || !draft) return;
            toast('배경 사진 올리는 중…');
            try {
                var up = await Core.uploadImage(f, 'profile');
                themeImg = { path: up.path, url: up.url };
                draft.theme.bgImg = up.path;
                syncThemeUI(); updateBar();
                toast('아래 저장을 누르면 다른 기기에도 적용돼요');
            } catch (e) { fail(e, '사진을 올리지 못했어요'); }
        };
        $('#avFile').onchange = async function () {
            var f = this.files[0];
            this.value = '';
            if (!f || !draft) return;
            toast('사진 올리는 중…');
            try {
                var up = await Core.uploadImage(f, 'profile');
                draft.ai_photo = up.path;
                var prev = $('#avPrev');
                if (prev) prev.innerHTML = '<span class="av"><img src="' + up.url + '" alt=""></span>';
                updateBar();
                toast('아래 저장을 누르면 바뀌어요');
            } catch (e) { fail(e, '사진을 올리지 못했어요'); }
        };
        $('#saveBtn').onclick = saveSettings;
        $('#revertBtn').onclick = function () { draft = null; renderSettings(true); applyTheme(); toast('되돌렸어요'); };

        // 창으로 돌아오면 다시 읽기
        document.addEventListener('visibilitychange', function () {
            if (document.visibilityState === 'visible' && !$('#main').hidden && Core.token() && Core.keyText() && !running) refresh(true);
        });
    }

    function boot() {
        fitViewport();
        bind();
        if (!Core.token() || !Core.keyText()) { showSetup(); return; }
        $('#main').hidden = false;
        start().then(function (ok) {
            if (ok && cfg && location.hash === '#letters') { switchTab('letters'); history.replaceState(null, '', location.pathname); }
            if (ok && !cfg) { switchTab('settings'); setTimeout(function () { toast('설정을 먼저 저장해 주세요', 3000); }, 300); }
        });
    }
    boot();
})();
