(async () => {
  const canvas=document.querySelector('#film'), heading=document.querySelector('#heading');
  const options=document.querySelector('#options'), status=document.querySelector('#status');
  const spoken=document.querySelector('#spoken'), replay=document.querySelector('#replay');
  const route=[...document.querySelectorAll('.route li')];
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const fields=[
    { question:'留几分钟给自己？', values:['3 分钟','5 分钟','10 分钟','15 分钟'] },
    { question:'现在的精力怎么样？', values:['有点累','还可以','精神好'] },
    { question:'此刻，你在哪里？', values:['等饭','桌前','路上','在家','跳过'] }
  ];
  const ideas={
    '等饭':[['听一听周围','先分辨身边最轻的一种声音。'],['收集餐桌颜色','先找一种让你想起秋天的颜色。']],
    '桌前':[['远望片刻','先放下手里的东西，望向远处。'],['桌边速写','先在纸上画出手边杯子的轮廓。']],
    '路上':[['停下来听风','先在安全处站定，听一听风声。'],['沿路拾色','先在路边安全处找一抹暖色。']],
    '在家':[['看光慢移','先找一个能看见自然光的位置。'],['留一张光影','先找家里最柔和的一片光。']],
    '跳过':[['给肩膀放个假','先放松肩膀，慢慢呼一口气。'],['寻找三种颜色','先看看身边哪种颜色最显眼。']]
  };
  let film;
  try { film=await CoastalFilm.create(canvas); }
  catch { heading.textContent='月台素材加载失败'; status.textContent='请将预览文件放在同一文件夹'; replay.textContent='重新加载'; replay.onclick=()=>location.reload(); return; }
  let epoch,issued,ticket,picks,stage,frame=0;
  let reduced=motion.matches;
  function size() {
    const bounds=canvas.getBoundingClientRect(), dpr=Math.min(devicePixelRatio,2);
    canvas.width=Math.max(1,Math.round(bounds.width*dpr));
    canvas.height=Math.max(1,Math.round(bounds.height*dpr));
  }
  function panel(key,step,kicker,title) {
    if(stage===key) return false;
    stage=key; status.textContent=kicker; heading.textContent=title; options.replaceChildren();
    route.forEach((node,index)=>{node.classList.toggle('active',index===step);if(index===step) node.setAttribute('aria-current','step');else node.removeAttribute('aria-current');});
    return true;
  }
  function summary(text) {
    const note=document.createElement('span'); note.className='condition'; note.textContent=text; options.append(note);
  }
  function select(value, moveFocus) {
    const field=fields[picks.length];
    if(!field || !field.values.includes(value)) return;
    picks.push(value);
    if(picks.length===3) {
      const [duration,energy,scene]=picks, [title,first]=ideas[scene][energy==='有点累'?0:1];
      ticket={ minutes:parseInt(duration,10), energy, scene:scene==='跳过'?'不限场景':scene, title, first };
      issued=performance.now()-epoch;
      spoken.textContent='你的车票已生成。'+title+'。'+first+' 预计 '+duration+'。';
    }
    update(performance.now()-epoch);
    if(moveFocus) (options.querySelector('button') || replay).focus({preventScroll:true});
  }
  function update(time) {
    if(issued>=0) {
      const age=time-issued;
      if(age>=CoastalFilm.departureEnd) {
        if(panel('gone',3,'列车已离站','一路顺风')) summary(ticket.first+' 预计 '+ticket.minutes+' 分钟。');
      } else if(age>=CoastalFilm.departureStart) {
        if(panel('leave',3,'正在发车','带上车票，出发了')) summary(picks.join('  ·  '));
      } else if(panel('print',2,'月台出票中','你的此刻车票')) summary(picks.join('  ·  '));
      return;
    }
    if(time<(reduced?200:CoastalFilm.arrival)) {panel('arrive',0,'列车进站中','海风月台');return;}
    const i=picks.length;
    const prompt=i===0?'列车已停稳 · 时间':picks.join(' · ')+'  /  '+['时间','精力','场景'][i];
    if(panel('pick'+i,1,prompt,fields[i].question)){
      for(const value of fields[i].values) {
        const button=document.createElement('button'); button.type='button';button.className='pick';button.textContent=value;
        button.addEventListener('click',event=>select(value,event.detail===0 && document.activeElement===button));options.append(button);
      }
    }
  }
  function draw(now) {
    const time=Math.max(0,now-epoch);
    update(time);film.render({time,issued,ticket,reduced});
    if(issued<0 || time-issued<CoastalFilm.end) frame=requestAnimationFrame(draw);
  }
  function start() {
    cancelAnimationFrame(frame);epoch=performance.now();issued=-1;ticket=null;picks=[];stage='';spoken.textContent='';
    draw(epoch);
  }
  new ResizeObserver(()=>{size();film.render({time:Math.max(0,performance.now()-epoch),issued,ticket,reduced});}).observe(canvas);
  replay.addEventListener('click',()=>{reduced=false;start();});
  size();start();
})();
