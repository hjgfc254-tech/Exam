(function(){
  var QA = window.QA;
  var $ = function(s, r){ return (r||document).querySelector(s); };
  var $$ = function(s, r){ return Array.prototype.slice.call((r||document).querySelectorAll(s)); };
  var ar = function(n){ return String(n).replace(/\d/g, function(d){ return '٠١٢٣٤٥٦٧٨٩'[d]; }); };
  var esc = function(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); };
  var topicOf = {}; QA.topics.forEach(function(t){ topicOf[t.id] = t; });
  var colorVar = function(id){ return 'var(--t-' + id + ')'; };

  /* ===== الحفظ في المتصفح ===== */
  var store = {seen:[], known:[], review:[]};
  try { var saved = JSON.parse(localStorage.getItem('ismail-qa') || 'null'); if(saved) store = Object.assign(store, saved); } catch(e){}
  var seen = new Set(store.seen), known = new Set(store.known), review = new Set(store.review);
  function save(){ try{ localStorage.setItem('ismail-qa', JSON.stringify({seen:Array.from(seen), known:Array.from(known), review:Array.from(review)})); }catch(e){} }

  /* ===== الترمومتر ===== */
  function mix(a, b, t){
    var pa = [parseInt(a.slice(1,3),16), parseInt(a.slice(3,5),16), parseInt(a.slice(5,7),16)];
    var pb = [parseInt(b.slice(1,3),16), parseInt(b.slice(3,5),16), parseInt(b.slice(5,7),16)];
    return 'rgb(' + pa.map(function(v, i){ return Math.round(v + (pb[i]-v)*t); }).join(',') + ')';
  }
  function heat(p){ return p < .5 ? mix('#4a2a33', '#9e2b45', p/.5) : mix('#9e2b45', '#e2899b', (p-.5)/.5); }
  function updateThermo(){
    var total = QA.units.length, n = 0;
    QA.units.forEach(function(u){ if(seen.has(u.key) || known.has(u.key)) n++; });
    var p = n / total, c = heat(p);
    $('#thermoFill').style.width = (p*100) + '%';
    $('#thermoFill').style.background = c;
    $('.thermo-bulb').style.background = c;
    $('#thermoPct').textContent = ar(Math.round(p*100)) + '٪';
    $('#thermoCap').textContent =
      n === 0 ? 'عندك ' + ar(total) + ' إجابة. كل ما تشوف إجابة الشريط بيتملي.' :
      p < 1   ? 'شُفت ' + ar(n) + ' من ' + ar(total) + ' إجابة' :
                'خلّصت كل الإجابات. راجع الكروت اللي علّمت عليها «لسه».';
  }

  /* ===== التبديل بين الطرق ===== */
  $$('.mode').forEach(function(b){
    b.addEventListener('click', function(){
      $$('.mode').forEach(function(x){ x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b); });
      $$('.view').forEach(function(v){ v.classList.toggle('on', v.id === 'view-' + b.dataset.mode); });
      window.scrollTo({top:0});
      if(b.dataset.mode === 'cards') showCard();
      if(b.dataset.mode === 'quiz' && !quizState) startQuiz();
    });
  });

  /* ===== القائمة ===== */
  function optsHtml(opts){
    return '<div class="opts">' + opts.map(function(o){ return '<span class="opt"><b>' + o.k + '</b>' + esc(o.t) + '</span>'; }).join('') + '</div>';
  }
  function linesHtml(lines){
    var out = [], buf = [];
    lines.forEach(function(l){
      if(QA.isOpts(l)){
        if(buf.length){ out.push(esc(buf.join('\n'))); buf = []; }
        var opts = l.split(/\s{2,}/).map(function(o){ var m = o.match(/^\((أ|ب|جـ|ج|د)\)\s*(.*)$/); return {k:m[1], t:m[2]}; });
        out.push(optsHtml(opts));
      } else buf.push(l);
    });
    if(buf.length) out.push(esc(buf.join('\n')));
    return out.join('');
  }
  function answerHtml(text){ return '<div class="answer"><div><div class="inner">' + esc(text) + '</div></div></div>'; }

  var toggles = [];
  function bindReveal(holder, key){
    var btn = $(':scope > .reveal', holder);
    function set(on, silent){
      holder.classList.toggle('open', on);
      btn.textContent = on ? 'اخفِ الإجابة' : 'اظهر الإجابة';
      btn.setAttribute('aria-expanded', on);
      if(on && !silent) seen.add(key);
    }
    set(false, true);
    btn.addEventListener('click', function(){ set(!holder.classList.contains('open')); save(); updateThermo(); });
    var t = {set:set, holder:holder, key:key}; toggles.push(t); return t;
  }

  var list = $('#list');
  QA.topics.forEach(function(tp){
    var group = document.createElement('div');
    group.className = 'group'; group.dataset.topic = tp.id; group.style.setProperty('--c', colorVar(tp.id));
    group.innerHTML = '<h2 class="group-title">' + tp.name + '<small>' + ar(tp.qs.length) + ' سؤال</small></h2>';
    tp.qs.forEach(function(qi){
      var q = QA.blocks[qi-1];
      var el = document.createElement('article');
      el.className = 'q'; el.id = 'q' + q.i;
      var tags = q.types.map(function(t){ return '<span class="tag">' + t + '</span>'; }).join('') +
                 (q.fig ? '<span class="tag fig">الرسمة في الملزمة</span>' : '');
      var html = '<div class="q-head"><span class="q-num">س' + ar(q.i) + '</span><div class="tags">' + tags + '</div></div>' +
                 '<div class="q-main"><h3 class="q-title">' + esc(q.title) + '</h3>';
      if(q.subs){
        q.subs.forEach(function(s){
          html += '<div class="part"><span class="part-n">' + ar(s.n) + '</span><div class="part-q">' + esc(s.q) + (s.opts ? optsHtml(s.opts) : '') + '</div>' +
                  '<button class="reveal" type="button"></button>' + answerHtml(s.a) + '</div>';
        });
        html += '</div><div class="q-foot"><button class="mini" type="button">اظهر إجابات السؤال كله</button></div>';
      } else {
        html += '<div class="whole">' + (q.ql.length ? '<div class="q-body">' + linesHtml(q.ql) + '</div>' : '') +
                '<button class="reveal wide" type="button"></button>' + answerHtml(q.al.join('\n')) + '</div></div>';
      }
      el.innerHTML = html;
      var mine = [];
      if(q.subs){
        $$('.part', el).forEach(function(p, k){ mine.push(bindReveal(p, q.i + '.' + q.subs[k].n)); });
        var mini = $('.mini', el);
        mini.addEventListener('click', function(){
          var on = mine.some(function(t){ return !t.holder.classList.contains('open'); });
          mine.forEach(function(t){ t.set(on); });
          mini.textContent = on ? 'اخفِ إجابات السؤال كله' : 'اظهر إجابات السؤال كله';
          save(); updateThermo();
        });
      } else mine.push(bindReveal($('.whole', el), String(q.i)));
      el.style.setProperty('--c', colorVar(tp.id));
      q.el = el;
      group.appendChild(el);
    });
    list.appendChild(group);
  });

  // التصنيفات
  var curTopic = '', curType = '';
  var topicsBox = $('#topics');
  [{id:'', name:'الكل', n:QA.blocks.length}].concat(QA.topics.map(function(t){ return {id:t.id, name:t.short, n:t.qs.length}; }))
  .forEach(function(t){
    var b = document.createElement('button');
    b.className = 'topic' + (t.id ? '' : ' on');
    if(t.id) b.style.setProperty('--c', colorVar(t.id));
    b.innerHTML = (t.id ? '<i></i>' : '') + t.name + ' <small>' + ar(t.n) + '</small>';
    b.addEventListener('click', function(){
      curTopic = t.id; $$('.topic').forEach(function(x){ x.classList.toggle('on', x === b); }); filter();
    });
    topicsBox.appendChild(b);
  });
  var typeSel = $('#typeSel');
  QA.types.forEach(function(n){
    var c = QA.blocks.filter(function(q){ return q.types.indexOf(n) !== -1; }).length;
    if(c){ var o = document.createElement('option'); o.value = n; o.textContent = n + ' (' + ar(c) + ')'; typeSel.appendChild(o); }
  });
  typeSel.addEventListener('change', function(){ curType = typeSel.value; filter(); });
  $('#search').addEventListener('input', filter);
  function filter(){
    var t = QA.norm($('#search').value.trim()), shown = 0;
    QA.blocks.forEach(function(q){
      var ok = (!curTopic || q.topic === curTopic) && (!curType || q.types.indexOf(curType) !== -1) && (!t || q.search.indexOf(t) !== -1);
      q.el.hidden = !ok; if(ok) shown++;
    });
    $$('.group').forEach(function(g){ g.hidden = !$$('.q', g).some(function(e){ return !e.hidden; }); });
    $('#empty').hidden = shown > 0;
    $('#countLbl').textContent = ar(shown) + ' سؤال';
  }
  $('#revealAll').addEventListener('click', function(){
    var vis = toggles.filter(function(t){ return !t.holder.closest('.q').hidden; });
    var on = vis.some(function(t){ return !t.holder.classList.contains('open'); });
    vis.forEach(function(t){ t.set(on); });
    $('#revealAll').textContent = on ? 'اخفِ كل الإجابات' : 'اظهر كل الإجابات';
    save(); updateThermo();
  });

  /* ===== الكروت ===== */
  var deck = QA.units.slice(), pos = 0, cardFilter = 'all';
  var flip = $('#flip');
  function currentDeck(){ return cardFilter === 'review' ? deck.filter(function(u){ return review.has(u.key); }) : deck; }
  function showCard(){
    var d = currentDeck();
    $('#deckEmpty').hidden = d.length > 0;
    $('#deck').hidden = !d.length;
    $('.deck-ctrl').style.visibility = d.length ? '' : 'hidden';
    if(!d.length){ $('#deckCount').textContent = ''; return; }
    if(pos >= d.length) pos = 0;
    var u = d[pos], tp = topicOf[u.topic];
    flip.classList.remove('flipped');
    $('.deck').style.setProperty('--c', colorVar(u.topic));
    $('#fTag').textContent = tp.short + '، سؤال ' + ar(u.q) + (u.n ? ' بند ' + ar(u.n) : '');
    $('#fCtx').textContent = u.ctx;
    $('#fQ').innerHTML = (u.opts ? esc(u.text) + optsHtml(u.opts) : linesHtml(u.text.split('\n')));
    $('#fA').textContent = u.a;
    $('#markYes').classList.toggle('picked', known.has(u.key));
    $('#markNo').classList.toggle('picked', review.has(u.key));
    $('#deckCount').textContent = 'كارت ' + ar(pos+1) + ' من ' + ar(d.length) + '، حافظ ' + ar(known.size) + '، محتاج تراجع ' + ar(review.size);
  }
  function turn(){
    flip.classList.toggle('flipped');
    var d = currentDeck();
    if(flip.classList.contains('flipped') && d[pos]){ seen.add(d[pos].key); save(); updateThermo(); }
  }
  flip.addEventListener('click', turn);
  flip.addEventListener('keydown', function(e){ if(e.key === ' ' || e.key === 'Enter'){ e.preventDefault(); turn(); } });
  function go(step){ var d = currentDeck(); if(!d.length) return; pos = (pos + step + d.length) % d.length; showCard(); }
  $('#next').addEventListener('click', function(){ go(1); });
  $('#prev').addEventListener('click', function(){ go(-1); });
  function mark(isKnown){
    var d = currentDeck(), u = d[pos]; if(!u) return;
    seen.add(u.key);
    if(isKnown){ known.add(u.key); review.delete(u.key); } else { review.add(u.key); known.delete(u.key); }
    save(); updateThermo();
    if(cardFilter === 'review' && isKnown){ showCard(); } else go(1);
  }
  $('#markYes').addEventListener('click', function(){ mark(true); });
  $('#markNo').addEventListener('click', function(){ mark(false); });
  $$('#cardFilter button').forEach(function(b){
    b.addEventListener('click', function(){
      cardFilter = b.dataset.f; pos = 0;
      $$('#cardFilter button').forEach(function(x){ x.classList.toggle('on', x === b); });
      showCard();
    });
  });
  $('#shuffle').addEventListener('click', function(){
    for(var i = deck.length - 1; i > 0; i--){ var j = Math.floor(Math.random()*(i+1)); var t = deck[i]; deck[i] = deck[j]; deck[j] = t; }
    pos = 0; showCard();
  });
  // سحب بالصباع
  var sx = null;
  flip.addEventListener('touchstart', function(e){ sx = e.touches[0].clientX; }, {passive:true});
  flip.addEventListener('touchend', function(e){
    if(sx === null) return; var dx = e.changedTouches[0].clientX - sx; sx = null;
    if(Math.abs(dx) > 60){ go(dx > 0 ? 1 : -1); }
  });
  document.addEventListener('keydown', function(e){
    if(!$('#view-cards').classList.contains('on') || e.target.tagName === 'INPUT') return;
    if(e.key === 'ArrowLeft') go(1); if(e.key === 'ArrowRight') go(-1);
  });

  /* ===== الاختبار ===== */
  var quizState = null;
  function startQuiz(){
    var qs = QA.quiz.slice();
    for(var i = qs.length - 1; i > 0; i--){ var j = Math.floor(Math.random()*(i+1)); var t = qs[i]; qs[i] = qs[j]; qs[j] = t; }
    quizState = {qs:qs, i:0, res:[]};
    renderQuiz();
  }
  function renderQuiz(){
    var box = $('#quiz'), s = quizState;
    var dots = '<div class="dots">' + s.qs.map(function(_, k){
      return '<i class="' + (s.res[k] === true ? 'ok' : s.res[k] === false ? 'bad' : k === s.i ? 'cur' : '') + '"></i>';
    }).join('') + '</div>';
    if(s.i >= s.qs.length){
      var score = s.res.filter(Boolean).length, p = score / s.qs.length;
      box.style.setProperty('--c', heat(p));
      box.innerHTML = dots + '<div class="quiz-card result"><div class="big">' + ar(score) + '<small style="font-size:1.6rem"> / ' + ar(s.qs.length) + '</small></div>' +
        '<p>' + (p === 1 ? 'ولا غلطة. جاهز للامتحان.' : p >= .75 ? 'نتيجة قوية. راجع اللي غلطت فيه وهتقفلها.' : p >= .5 ? 'كويس، بس محتاج تراجع الأسئلة اللي غلطت فيها.' : 'ارجع لقائمة الأسئلة وذاكر الجزء ده تاني، وبعدين جرّب.') + '</p>' +
        '<button class="quiz-next" id="again">اختبار جديد بترتيب مختلف</button></div>';
      $('#again').addEventListener('click', startQuiz);
      return;
    }
    var q = s.qs[s.i];
    box.style.setProperty('--c', colorVar(q.topic));
    box.innerHTML =
      '<div class="quiz-top"><span>سؤال ' + ar(s.i+1) + ' من ' + ar(s.qs.length) + '</span><span>صح ' + ar(s.res.filter(Boolean).length) + '</span></div>' + dots +
      '<div class="quiz-card"><p class="quiz-ctx">من سؤال ' + ar(q.q) + '، ' + topicOf[q.topic].short + '</p>' +
      '<p class="quiz-stem">' + esc(q.stem) + '</p><div class="choices">' +
      q.opts.map(function(o){ return '<button class="choice" data-k="' + o.k + '"><b>' + o.k + '</b><span>' + esc(o.t) + '</span></button>'; }).join('') +
      '</div><div id="after"></div></div>';
    $$('.choice', box).forEach(function(c){
      c.addEventListener('click', function(){
        var right = c.dataset.k === q.k;
        s.res[s.i] = right;
        $('.quiz-top span:last-child', box).textContent = 'صح ' + ar(s.res.filter(Boolean).length);
        $$('.choice', box).forEach(function(x){ x.disabled = true; if(x.dataset.k === q.k) x.classList.add('right'); });
        if(!right) c.classList.add('wrong');
        var rightText = (q.opts.filter(function(o){ return o.k === q.k; })[0] || {}).t || '';
        var extra = q.why && q.why.indexOf(rightText) === -1 ? q.why : (q.why.match(/\((.+)\)\.?$/) || [,''])[1];
        $('#after').innerHTML = '<div class="verdict ' + (right ? 'ok' : 'bad') + '">' +
          (right ? 'إجابة صحيحة' : 'الإجابة الصحيحة: (' + q.k + ') ' + esc(rightText)) +
          (extra ? '<span>' + esc(extra) + '</span>' : '') + '</div>' +
          '<button class="quiz-next" id="qNext">' + (s.i + 1 < s.qs.length ? 'السؤال اللي بعده' : 'شوف نتيجتك') + '</button>';
        $('#qNext').addEventListener('click', function(){ s.i++; renderQuiz(); window.scrollTo({top:0}); });
        $('#qNext').focus();
      });
    });
  }

  filter();
  updateThermo();
  function barH(){ document.documentElement.style.setProperty('--appbar-h', $('.appbar').offsetHeight + 'px'); }
  barH(); window.addEventListener('resize', barH);
})();
