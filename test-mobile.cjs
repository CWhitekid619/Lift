/* Run from any directory with "node test-mobile.cjs". Requires Node.js and Edge
   or Chrome. Set CHROME_BIN to select another Chromium executable. All storage
   is isolated in a temporary browser profile. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');

function testRewards() {
  const expect = (condition, message) => { if (!condition) throw Error(message); };
  const lookup = (selector, root = document) => root.querySelector(selector);
  const overlay = lookup('#chx');
  const slot = index => lookup('#chx-pick [data-slot="' + index + '"]');
  const center = element => {
    const rect = element.getBoundingClientRect();
    return [rect.left + rect.width / 2, rect.top + rect.height / 2];
  };
  function drag(source, destination, finish = 'pointerup') {
    const [sx, sy] = center(source);
    const [x, y] = destination;
    function fire(node, type, clientX, clientY) {
      node.dispatchEvent(new PointerEvent(type, { bubbles: true, isPrimary: true,
        pointerType: 'touch', pointerId: 7, button: 0, clientX, clientY }));
    }
    fire(source, 'pointerdown', sx, sy);
    fire(window, 'pointermove', (x + sx) / 2, (y + sy) / 2);
    fire(window, 'pointermove', x, y);
    const ghost = lookup('body > .ch-offer[aria-hidden]');
    if (source.classList.contains('ch-offer') && chPickCan(0)) {
      expect(ghost && Math.abs(center(ghost)[0] - x) < 2 && Math.abs(center(ghost)[1] - y) < 2, 'Drag preview missed pointer');
    }
    fire(window, finish, x, y);
    expect(!lookup('body > .ch-offer[aria-hidden]'), 'Stale drag preview');
  }
  function chest(id, variant, other) {
    const cards = [id, other].map(cardId => ({id: cardId, v: cardId === id ? variant : '', dx: 1}));
    chBX = {tier: 'silber', best: 'e', res: {cards, ex: []}, flipped: cards.length};
    overlay.className = 'chx';overlay.style.justifyContent = '';overlay.scrollTop = 0;
    chBoxCards();
    overlay.querySelectorAll('.ch-pack-card').forEach(card => card.classList.add('flip'));
    chBoxAfter(0);
  }
  function checkFace(source, label) {
    const rect = source.querySelector('.chc-front').getBoundingClientRect();
    for (const selector of ['.chc-rar', '.chc-nm', '.chc-eff']) {
      const range = document.createRange();
      range.selectNodeContents(source.querySelector(selector));
      for (const line of range.getClientRects()) {
        expect(line.bottom <= rect.bottom + 1 && line.top >= rect.top - 1 &&
          line.left >= rect.left - 1 && line.right <= rect.right + 1, 'Clipped ' + selector + ' on ' + label);
      }
    }
  }
  chSnd = chHaptic = chConfetti = vib = chQueue = chQOnce = () => {};
  obSkip();chRunInit();lookup('#toast').classList.remove('show');ch.rl.slots = 3;
  ch.boxes = [];ch.nx = [];
  let cases = 0;
  for (const card of CH_C) {
    const [owned, other] = CH_C.filter(c => c.id !== card.id);
    for (const variant of ['', 'f', 'h', 'p', 's']) {
      for (const scene of ['chest', 'wonder']) {
        const label = [card.n, variant || 'base', scene, innerWidth].join('/');
        ch.deck = [chInst(owned.id, '')];
        if (scene === 'chest') chest(card.id, variant, other.id);
        else chWpShowReward({id: card.id, v: variant});
        const source = lookup(scene === 'chest' ? '#chc0' : '#ch-bag-offer');
        source.click();
        checkFace(source, label);
        expect(source.getAttribute('aria-pressed') === 'true', 'Selection state ' + label);
        drag(source, center(lookup('#chx-pick .lk')));
        expect(chBX.picks.length === 0, 'Locked slot accepted ' + label);
        drag(source, center(slot(1)));
        expect(chBX.bag[1]?.id === card.id && chBX.bag[1].v === variant && ch.deck.length === 1, 'Wrong insertion ' + label);
        drag(slot(1), [center(slot(0))[0], slot(0).getBoundingClientRect().top - 30]);
        expect(chBX.bag[1].id === card.id, 'Moved outside row ' + label);
        drag(slot(1), center(slot(0)));
        expect(chBX.bag[0].id === card.id, 'Move left ' + label);
        drag(slot(0), center(slot(1)));
        expect(chBX.bag[1].id === card.id, 'Move right ' + label);
        slot(1).click();
        expect(!chBX.picks.length && !lookup('#ch-bag-overlay'), 'Tap to undo ' + label);
        cases++;
      }
    }
  }
  // An offer can be replaced without committing either card to the live bag.
  ch.deck = [chInst(1,'')];chest(2,'h',3);
  drag(lookup('#chc0'), center(slot(1)), 'pointercancel');
  expect(!chBX.picks.length,'Canceled drag added a card');
  drag(lookup('#chc0'), center(slot(1)));
  drag(lookup('#chc1'), center(slot(1)));
  expect(chBX.picks.length === 1 && chBX.bag[1].id === 3,'Replacing offer failed');
  chPickCommit();
  // The Shop detail must reflect the offered instance, even for an owned variant.
  ch.cards[48] = 1;ch.vars[48] = 'h';ch.run.shopOpen = true;chShop(1);
  ch.shop.cards = [{id:48, v:'f', sold:false}];chShop(1);
  lookup('.shp .chx-mc').click();
  expect(lookup('#chx .vtag').textContent === 'FOIL' && lookup('#chx .chc-eff').textContent.includes('50'), 'Wrong shop variant');
  chShowCards();const scroll = lookup('#chx .chx-scroll');scroll.scrollTop = 800;
  const previous = scroll.scrollTop;
  lookup('[onclick="chCardDetail(48)"]').click();
  lookup('#chx button[onclick="chShowCards(true)"]').click();
  expect(previous > 0 && lookup('#chx .chx-scroll').scrollTop === previous, 'Album lost position');
  ch.pp = 500;ch.deck = [chInst(48,'h')];chClaimWish(48);
  expect(ch.pp === 500 && !chBX,'Charged for equipped wish');
  ch.deck = [1,2,3].map(id=>chInst(id,''));chClaimWish(48);chPickPut(0);chPickCommit();
  expect(ch.pp === 500 && ch.deck.length === 3,'Charged for unplaced wish');
  chClaimWish(48);slot(0).click();lookup('[data-bag-sell]').click();lookup('[data-bag-sell]').click();
  chPickPut(0);chPickCommit();chPickCommit();
  expect(ch.pp === 500 - CH_WISH.e && chInDeck(48),'Wish purchase after sale failed');
  for (const [id,key] of [[15,'heat'],[62,'shop'],[79,'goal'],[87,'hg']]) {
    ch.deck = [1,2,3,id].map(n=>chInst(n,''));
    expect(chSp(key) === 0,'Inactive ' + key + ' applied');
    ch.deck.shift();expect(chSp(key) > 0,'Active ' + key + ' missing');
  }
  // End the first page with a real, paid-out chest and an uncommitted pick.
  ch.deck = [chInst(1,'')];ch.boxes = ['silber'];ch.seen.kisten = true;chBX = null;
  chOpenBox(true);chBoxCards();overlay.querySelectorAll('.ch-pack-card').forEach(card => card.classList.add('flip'));
  const index = chBX.res.cards.findIndex(c=>c.id!==1);
  chBoxAfter(index);chPickPut(index,0);const reward = chBX.bag[0];
  return {cases, id:reward.id, variant:reward.v, boxes:ch.stats.boxes, coins:ch.coins, pp:ch.pp};
}
function testRestored(before) {
  function expect(condition, message) { if (!condition) throw Error(message); }
  expect(chBX?.bag[0]?.id === before.id && chBX.bag[0].v === before.variant, 'Reload lost draft');
  expect(chBX.bag[1] === ch.deck[0], 'Reload broke owned card identity');
  expect(ch.stats.boxes === before.boxes && ch.coins === before.coins && ch.pp === before.pp,'Reload repeated payout');
  chPickCommit();
  expect(!ch.pendingChest && ch.deck[0].id === before.id, 'Commit after reload failed');
}

const executable = [process.env.CHROME_BIN,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'
].find(file=>file && fs.existsSync(file));
assert(executable,'Set CHROME_BIN to your Edge or Chrome executable');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'lift-mobile-'));
try {
  const app=fs.readFileSync(path.join(__dirname,'index.html'),'utf8')
    .replace('<head>',"<head><script>localStorage.setItem('wt_lang','de')</script>")
    .replace(/<link[^>]+fonts\.googleapis[^>]*>/,'')
    .replace('</head>','<style>*,*::after,*::before{animation:none!important;transition:none!important}</style></head>')
    .replace('</body>',()=>'<script>'+testRewards.toString()+testRestored.toString()+'</script></body>');
  fs.writeFileSync(path.join(dir,'app.html'),app);
  for (const [width,height] of [[320,568],[390,844],[430,932]]) {
    const wrapper=path.join(dir,'test.html');
    fs.writeFileSync(wrapper,'<meta charset=utf-8><style>*{margin:0;border:0}</style><pre id="result" hidden></pre>'+
      '<script>let before;function run(frame){try{if(!before){before=frame.contentWindow.testRewards();frame.contentWindow.location.reload();return}'+
      'frame.contentWindow.testRestored(before);result.textContent="PASS "+before.cases}catch(e){result.textContent=e.stack}}</script>'+
      '<iframe width="'+width+'" height="'+height+'" onload="run(this)" src="app.html"></iframe>');
    const r=spawnSync(executable,['--headless=new','--disable-gpu','--no-first-run','--disable-background-networking',
      '--disable-extensions','--allow-file-access-from-files','--hide-scrollbars','--user-data-dir='+path.join(dir,'profile-'+width),
      '--window-size=540,1000','--dump-dom',pathToFileURL(wrapper).href],{encoding:'utf8',timeout:120000,maxBuffer:16000000});
    assert.equal(r.status,0,r.error?.message||r.stderr?.slice(-500));
    const message=r.stdout.match(/<pre id="result"[^>]*>(.*?)<\/pre>/s)?.[1];
    assert.match(message||'No result',/^PASS \d+$/,message);
    console.log(width+' × '+height+' | '+message+' card cases, shop, wish, album and reload');
  }
} finally {
  fs.rmSync(dir,{recursive:true,force:true,maxRetries:4,retryDelay:200});
}
