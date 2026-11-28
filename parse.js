/* يحوّل نص الأسئلة لبيانات منظمة */
(function(){
  var TOPICS = [
    {id:'heat', name:'الطاقة الحرارية والنظام', short:'الطاقة الحرارية', qs:[1,2,3,4,5,6,7,8,9,10,11,12,52,53,54,55,56,57,58,59,60]},
    {id:'matter', name:'حالات المادة', short:'حالات المادة', qs:[13]},
    {id:'transfer', name:'انتقال الحرارة', short:'انتقال الحرارة', qs:[14,15,16,20,21,22,44,45,46,47,48,49,50,51,61,62,63,64,65,66]},
    {id:'chem', name:'التغيرات والتفاعلات الكيميائية', short:'الكيمياء', qs:[17,18,19,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43]}
  ];
  var TYPES = [
    ['علل', /علل/], ['أكمل', /أكمل/], ['اختر', /اختر/], ['قارن', /قارن/],
    ['تعريفات ومصطلحات', /المقصود|المصطلح|تشير إليه|ما تدل عليه|مفهوم/],
    ['ماذا يحدث', /ماذا يحدث|ماذا تلاحظ/], ['صيغ كيميائية', /الصيغة/],
    ['صح وخطأ', /✓/], ['صوّب', /صوّب/], ['أهمية وأمثلة', /أهمية|مثالًا/],
    ['أسئلة الأشكال', /راجع الشكل|راجع الأشكال/]
  ];
  var NUM = /^(\d+)- /;
  var OPT_START = /^\((أ|ب|ج|جـ|د)\) /;
  var isOpts = function(l){ return OPT_START.test(l) && l.indexOf('  (') !== -1; };
  var isSection = function(l){ return (/^\((أ|ب)\) /.test(l) && !isOpts(l)) || /^(أولًا|ثانيًا)/.test(l); };
  var FIG = /\s*\(راجع[^)]*\)/g;
  var norm = function(s){ return s.replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[ً-ْ]/g,''); };
  var letter = function(x){ return x === 'ج' ? 'جـ' : x; };

  function items(lines){
    var out = [], cur = null, pre = [];
    lines.forEach(function(l){
      var m = l.match(NUM);
      if(m){ cur = {n:+m[1], lines:[l.replace(NUM,'')]}; out.push(cur); }
      else if(cur) cur.lines.push(l); else pre.push(l);
    });
    return {pre:pre, items:out};
  }
  function splitOpts(lines){
    var text = [], opts = null;
    lines.forEach(function(l){
      if(isOpts(l)) opts = l.split(/\s{2,}/).map(function(o){
        var m = o.match(/^\((أ|ب|ج|جـ|د)\)\s*(.*)$/); return {k:letter(m[1]), t:m[2]};
      });
      else text.push(l);
    });
    return {text:text.join('\n'), opts:opts};
  }

  /* أسئلة الاختيار من متعدد من أي سؤال */
  function mcqs(q){
    var found = [], sec = /^\((أ|ب)\) /.test(q.title) ? q.title.charAt(1) : '', last = null;
    q.ql.forEach(function(l){
      if(isSection(l) && /^\(/.test(l)) { sec = l.charAt(1); last = null; return; }
      var m = l.match(NUM);
      if(m){ last = {sec:sec, n:+m[1], stem:l.replace(NUM,'')}; return; }
      if(isOpts(l) && last){ last.opts = splitOpts([l]).opts; found.push(last); last = null; }
    });
    if(!found.length) return [];
    var ans = {}; sec = '';
    q.al.forEach(function(l){
      if(/^\((أ|ب)\) /.test(l)) sec = l.charAt(1);
      var re = /(\d+)- \((أ|ب|جـ|ج|د)\)\s*([^]*?)(?=\s{2,}\d+- |$)/g, m;
      while((m = re.exec(l))) ans[sec + m[1]] = {k:letter(m[2]), why:m[3].trim()};
    });
    return found.filter(function(f){ return ans[f.sec + f.n]; }).map(function(f){
      var a = ans[f.sec + f.n];
      return {q:q.i, title:q.title, stem:f.stem, opts:f.opts, k:a.k, why:a.why, topic:q.topic};
    });
  }

  var blocks = window.QA_RAW.split(/\n===\n/).map(function(b, idx){
    var parts = b.split(/\n---\n/);
    var ql = parts[0].trim().split('\n'), al = parts[1].trim().split('\n');
    var title = ql.shift();
    var fig = /\(راجع (الشكل|الأشكال)/.test(parts[0]);
    title = title.replace(FIG, '').replace(/:$/, '');
    ql = ql.map(function(l){ return l.replace(FIG, ''); });
    var subs = null;
    if(!ql.concat(al).some(isSection)){
      var a = items(ql), c = items(al);
      if(a.items.length > 1 && !a.pre.length && !c.pre.length &&
         a.items.map(function(x){return x.n;}).join() === c.items.map(function(x){return x.n;}).join()){
        subs = a.items.map(function(x, k){ var s = splitOpts(x.lines); return {n:x.n, q:s.text, opts:s.opts, a:c.items[k].lines.join('\n')}; });
      }
    }
    var types = TYPES.filter(function(t){ return t[1].test(parts[0]); }).map(function(t){ return t[0]; });
    if(!types.length) types = ['أسئلة متنوعة'];
    return {i:idx+1, title:title, ql:ql, al:al, subs:subs, fig:fig, types:types, search:norm(b)};
  });

  TOPICS.forEach(function(t){ t.qs.forEach(function(i){ blocks[i-1].topic = t.id; }); });

  /* كل وحدة إجابة (للكروت والتقدم) */
  var units = [];
  blocks.forEach(function(q){
    if(q.subs) q.subs.forEach(function(s){
      units.push({key:q.i+'.'+s.n, q:q.i, ctx:q.title, text:s.q, opts:s.opts, a:s.a, topic:q.topic, n:s.n});
    });
    else units.push({key:String(q.i), q:q.i, ctx:'', text:q.title + (q.ql.length ? '\n' + q.ql.join('\n') : ''), a:q.al.join('\n'), topic:q.topic});
  });

  var quiz = [];
  blocks.forEach(function(q){ quiz = quiz.concat(mcqs(q)); });

  window.QA = {topics:TOPICS, types:TYPES.map(function(t){return t[0];}).concat(['أسئلة متنوعة']), blocks:blocks, units:units, quiz:quiz, norm:norm, isOpts:isOpts};
})();
