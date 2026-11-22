/* The film uses one clock for the train, the paper feed and the departure signal. */
const CoastalFilm = (() => {
  const arrival = 5500, departureStart = 3650, departureEnd = 8600, end = 9350;
  const cap = value => Math.min(1, Math.max(0, value));
  const smooth = value => { const p = cap(value); return p * p * (3 - 2 * p); };
  const mix = (a, b, p) => a + (b - a) * p;
  const serif = '"Songti SC","SimSun",Georgia,serif';
  const sans = '"Microsoft YaHei","PingFang SC",sans-serif';
  const mono = 'Consolas,monospace';

  async function load(src) {
    const image = new Image();
    image.src = src;
    await image.decode();
    return image;
  }

  async function create(canvas) {
    const [coast, train] = await Promise.all([load('coast.webp'), load('express.webp')]);
    const c = canvas.getContext('2d', { alpha: false });
    function box(x,y,w,h,r,fill,stroke) {
      c.beginPath(); c.roundRect(x,y,w,h,r); c.fillStyle=fill; c.fill();
      if (stroke) { c.strokeStyle=stroke; c.lineWidth=1.4; c.stroke(); }
    }
    function line(x,y,x2,y2,color,width=1) {
      c.beginPath(); c.moveTo(x,y); c.lineTo(x2,y2); c.strokeStyle=color; c.lineWidth=width; c.stroke();
    }
    function label(str,x,y,font,color,align='left') {
      c.textAlign=align; c.fillStyle=color; c.font=font; c.fillText(str,x,y);
    }
    function ellipse(x,y,rx,ry,color) {
      c.beginPath(); c.ellipse(x,y,rx,ry,0,0,Math.PI*2); c.fillStyle=color; c.fill();
    }
    function halo(x,y,r,color) {
      const glow=c.createRadialGradient(x,y,0,x,y,r);
      glow.addColorStop(0,color); glow.addColorStop(1,'rgba(255,209,147,0)');
      c.fillStyle=glow; c.fillRect(x-r,y-r,2*r,2*r);
    }
    function stationSign(width, compact) {
      const scale = compact ? .74 : .95;
      c.save(); c.translate(width-(compact?22:50)-284*scale,0); c.scale(scale,scale);
      for (const x of [27,255]) {
        line(x,0,x,35,'#4e453d',4); line(x+2,0,x+2,35,'#cda37b',1);
      }
      c.shadowColor='#44362d77'; c.shadowOffsetY=3; c.shadowBlur=6;
      box(0,32,284,87,5,'#2d403a','#765c48'); c.shadowBlur=0; c.shadowOffsetY=0;
      box(4,36,276,79,3,'#30453e','#b4a382');
      line(74,47,74,103,'#a69876');
      label('03',37,86,'36px Georgia','#f4dfaf','center');
      label('海 风 月 台',91,74,'600 23px '+serif,'#fff0c9');
      label('H A I F E N G   S T A T I O N',92,96,'10px '+mono,'#e3cda2');
      for(const x of [10,274]) for(const y of [42,108]) ellipse(x,y,2,2,'#c7ad83');
      c.restore();
    }
    function ambience(t,bx,by,s) {
      c.save(); c.translate(bx,by); c.scale(s,s);
      for(let i=0;i<38;i++){
        const x=1240+Math.sin(i*25.39)*190, y=429+(i*43.27)%73;
        const shimmer=(1+Math.sin(t*.0018+i*2.4))*.19;
        line(x,y,x+3+(i%5)*2,y,'rgba(255,241,180,'+shimmer+')',1.4);
      }
      for(let i=0;i<4;i++){
        const x=875+i*26+((t*.011)%820), y=336-i*7+Math.sin(t*.0008+i)*3;
        const wing=2+Math.sin(t*.004+i)*2.5;
        c.strokeStyle='#705a51aa'; c.lineWidth=1.3; c.beginPath(); c.moveTo(x-5,y-wing);
        c.quadraticCurveTo(x-2,y-wing,x,y); c.quadraticCurveTo(x+2,y-wing,x+5,y-wing*.8); c.stroke();
      }
      c.restore();
    }

    function paper(ticket,stamp) {
      const ink='#324337', brown='#755a41';
      const stock=c.createLinearGradient(0,0,330,195);
      stock.addColorStop(0,'#fff2cf'); stock.addColorStop(.78,'#f1ddb4'); stock.addColorStop(1,'#dfc798');
      box(0,0,340,202,3,stock,'#ad9166');
      for(let i=0;i<470;i++){
        c.fillStyle=i%2?'#ad89541c':'#fffbea55';
        c.fillRect((i*83.671)%338+1,(i*57.959)%200+1,1.3,.9);
      }
      box(9,9,322,184,1,'#ffffff00','#b59e75');
      label('WHYNOT   /   COASTAL RAIL',21,30,'bold 12px '+mono,ink);
      label('WN 0417',316,30,'12px '+mono,brown,'right');
      line(21,40,319,40,'#ae936d');
      label('此 刻 车 票',20,78,'bold 32px '+serif,ink);
      label(ticket.title,21,112,'600 22px '+serif,ink);
      label(ticket.first,21,137,'15px '+sans,ink);
      c.setLineDash([3,4]); line(10,152,330,152,'#a28c69'); c.setLineDash([]);
      label(ticket.minutes+' 分钟  /  '+ticket.energy+'  /  '+ticket.scene,21,178,'14px '+sans,brown);
      for(let i=0,x=261;i<24;i++){const w=1+((i*7)%3===0?1:0);c.fillStyle=ink;c.fillRect(x,161,w,20);x+=w+1.1;}
      if(stamp>0) {
        c.save(); c.translate(287,85); c.rotate(-.15); const z=1+(1-stamp)*.45;c.scale(z,z);
        c.globalAlpha=.84*stamp; c.strokeStyle='#9e4731'; c.lineWidth=2.1;
        for(const r of [26,22]) {c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke();}
        label('出 发',0,4,'bold 12px '+serif,'#9e4731','center');
        label('W N',0,16,'8px '+mono,'#9e4731','center'); c.restore();
      }
    }
    function dispenser(w,h,age,ticket,compact) {
      if(age<0 || !ticket) return;
      const scale=compact?Math.min(1.1,(w-60)/390):1.16;
      const lift=smooth(age/580);
      const feed=.62*smooth((age-550)/840)+.38*smooth((age-1480)/600);
      c.save();c.translate(compact?28:Math.max(50,w*.07),h+(1-lift)*195);c.scale(scale,scale);
      // Feed the stock through a fixed opening. The back half stays inside the casing.
      box(-2,-64,378,110,12,'#574d3e','#423c33');
      box(6,-75,360,54,10,'#b79c70','#e6c399');
      box(11,-57,350,19,7,'#403c32','#d7bc8f');
      box(14,-53,344,9,4,'#241f1c');
      c.save();c.beginPath();c.rect(-10,-330,400,282);c.clip();
      c.translate(16,-48-198*feed);c.rotate(-.012*feed);
      paper(ticket,smooth((age-2210)/160));c.restore();
      const lipShadow=c.createLinearGradient(0,-63,0,-48);
      lipShadow.addColorStop(0,'#5a412500');lipShadow.addColorStop(1,'#5a41255c');
      c.fillStyle=lipShadow;c.fillRect(16,-48-Math.min(15,198*feed),340,Math.min(15,198*feed));
      const enamel=c.createLinearGradient(0,-43,0,21);enamel.addColorStop(0,'#536253');enamel.addColorStop(.15,'#35493e');enamel.addColorStop(1,'#273a31');
      box(-2,-40,378,69,8,enamel,'#9b896a');
      line(8,-35,367,-35,'#bca479');
      label('海 岸 支 线   /   T I C K E T S',23,-12,'12px '+mono,'#e2d4af');
      ellipse(343,-17,4.2,4.2,age>2210?'#b8d793':'#e8b775');c.restore();
    }
    function render({time, issued=-1, ticket=null, reduced=false}) {
      const h=820, w=h*canvas.width/canvas.height;
      c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
      const age=issued<0?-1:time-issued, compact=w<1030;
      const base=Math.max(w/coast.width,h/coast.height);
      const zoom=reduced?1:1+.027*smooth(time/arrival)-.018*smooth((age-departureStart)/5300);
      const s=base*zoom, bw=coast.width*s, bh=coast.height*s;
      const bx=(w-bw)*(compact?.63:.52), by=Math.max(h-bh,Math.min(0,h*.795-741*s));
      c.drawImage(coast,bx,by,bw,bh);
      if(!reduced) ambience(time,bx,by,s);
      const rail=by+741*s, tw=Math.min(bw*1.085,w*(compact?1.77:1.23)), th=tw*train.height/train.width;
      const stop=w*.94-tw, p=cap((time-250)/5250);
      const entering=1-Math.pow(1-p,2.05);
      const leaving=cap((age-departureStart)/(departureEnd-departureStart));
      const tx=reduced?(age<departureStart?stop:w+40):mix(-tw-30,stop,entering)+(w-stop+48)*leaving**1.85;
      const ty=rail-th*(347/358);
      const wire=ty+th*(15/358);
      line(0,wire,w,wire,'#675649b3',1.5);
      c.beginPath(); c.moveTo(0,wire-21); c.quadraticCurveTo(w*.26,wire+1,w*.52,wire-21);
      c.quadraticCurveTo(w*.76,wire+1,w,wire-21); c.lineWidth=1; c.strokeStyle='#66584999'; c.stroke();
      for(let i=0;i<=8;i++){
        const u=(i%4)/4;
        line(w*i/8,wire-21+44*u*(1-u),w*i/8,wire,'#72605088');
      }
      c.save();c.translate(tx,ty);
      const shadow=c.createLinearGradient(0,th*.91,0,th*1.025);
      shadow.addColorStop(0,'#34291c00');shadow.addColorStop(.65,'#382a2460');shadow.addColorStop(1,'#34291c00');
      c.fillStyle=shadow;c.fillRect(tw*.04,th*.91,tw*.92,th*.115);
      c.drawImage(train,0,0,tw,th);
      halo(tw*.966,th*.675,th*.105,'rgba(255,202,116,.41)');c.restore();
      // A quiet falloff at the edge keeps the amber-lit landscape in focus.
      const shade=c.createLinearGradient(0,h*.87,0,h);shade.addColorStop(0,'#382b2500');shade.addColorStop(1,'#382b2543');
      c.fillStyle=shade;c.fillRect(0,h*.87,w,h*.13);
      stationSign(w,compact);
      dispenser(w,h,reduced&&age>=0?Math.max(2500,age):age,ticket,compact);
    }
    return { render };
  }
  return { create, arrival, departureStart, departureEnd, end };
})();
