 // ====== Utility: tiny sleep
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));

    // ====== Audio setup (WebAudio)
    const Audio = (() => {
      let ctx = null;
      const ensure = () => ctx || (ctx = new (window.AudioContext || window.webkitAudioContext)());
      const play = (freq = 440, ms = 350, volume = 0.1) => {
        const ac = ensure();
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.value = volume;
        osc.connect(gain).connect(ac.destination);
        osc.start();
        osc.stop(ac.currentTime + ms / 1000);
      };
      const beep = (ms = 200) => play(110, ms, 0.12);
      return { play, beep, resume: ensure };
    })();

    const COLORS = ['green', 'red', 'yellow', 'blue'];
    const FREQS = { green: 329.63, red: 261.63, yellow: 220.00, blue: 164.81 };

    // ====== DOM refs
    const board = document.getElementById('board');
    const pads = Array.from(board.querySelectorAll('.pad'));
    const roundEl = document.getElementById('round');
    const bestEl = document.getElementById('best');
    const startBtn = document.getElementById('startBtn');
    const strictToggle = document.getElementById('strictToggle');
    const soundToggle = document.getElementById('soundToggle');
    const speedSel = document.getElementById('speed');
    const live = document.getElementById('live');

    // ====== Game state
    let sequence = [];
    let accepting = false;
    let index = 0;
    let round = 0;
    let best = 0;

    // ====== Speed map
    const speedMap = {
      normal: { on: 550, off: 200, gap: 180 },
      fast:   { on: 420, off: 160, gap: 140 },
      insane: { on: 280, off: 120, gap: 120 },
    };

    // ====== Helpers
    function announce(msg){ live.textContent = msg; }

    function setRound(n){ round = n; roundEl.textContent = n; best = Math.max(best, n); bestEl.textContent = best; }

    function randomColor(){ return COLORS[Math.floor(Math.random() * COLORS.length)]; }

    function getDur(){ return speedMap[speedSel.value]; }

    async function flashPad(color, {on, off} = getDur()){
      const pad = pads.find(p => p.dataset.color === color);
      if(!pad) return;
      pad.classList.add('glow', color);
      if(soundToggle.checked) Audio.play(FREQS[color], on);
      await sleep(on);
      pad.classList.remove('glow', color);
      await sleep(off);
    }

    async function playSequence(){
      accepting = false;
      announce(`Round ${round}. Listen…`);
      for (let i = 0; i < sequence.length; i++){
        await flashPad(sequence[i]);
        await sleep(getDur().gap);
      }
      index = 0;
      accepting = true;
      announce(`Your turn. ${sequence.length} taps.`);
    }

    async function handleUser(color){
      if(!accepting) return;
      // quick feedback
      await flashPad(color, {on: 180, off: 60});

      const expected = sequence[index];
      if(color !== expected){
        // wrong!
        announce('Wrong move!');
        if(soundToggle.checked) Audio.beep(350);
        accepting = false;
        if (strictToggle.checked){
          // reset
          await sleep(400);
          endGame(false);
        } else {
          // replay
          await sleep(500);
          announce('Try again…');
          index = 0;
          await playSequence();
        }
        return;
      }

      index++;
      if(index === sequence.length){
        
        setRound(round + 1);
        await sleep(400);
        nextRound();
      }
    }

    async function nextRound(){
      sequence.push(randomColor());
      await playSequence();
    }

    function endGame(won){
      accepting = false;
      const msg = won ? `You win! Reached ${round}.` : `Game over at ${round}.`;
      announce(msg);
      startBtn.disabled = false;
      startBtn.textContent = 'Start';
    }

    async function start(){
      await Audio.resume();
      sequence = [];
      setRound(0);
      startBtn.disabled = true;
      startBtn.textContent = 'Playing…';
      await sleep(200);
      setRound(1);
      sequence.push(randomColor());
      await playSequence();
    }

    // ====== Events
    startBtn.addEventListener('click', start);
    pads.forEach(p => p.addEventListener('click', e => handleUser(e.currentTarget.dataset.color)));

    // Keyboard: 1-4 map to colors
    const keyMap = { '1':'green', '2':'red', '3':'yellow', '4':'blue' };
    window.addEventListener('keydown', (e) => {
      if(keyMap[e.key]) handleUser(keyMap[e.key]);
    });

    // Optional win condition (classic 20)
    const observer = new MutationObserver(() => {
      if(round >= 20){ endGame(true); }
    });
    observer.observe(roundEl, { childList: true });

    // Prefocus for keyboard play
    window.addEventListener('load', () => announce('Press Start to play. Keys 1–4 work too.'));