// Shared 1080 px print ornament. Keep the central text column free of vines.
const tau=2*Math.PI;
const gold='#b28748',sage='#778775',rose='#aa5c66',cream='#fff0cc';

function star(c,x,y,r){
  c.save();c.translate(x,y);c.fillStyle=gold;c.beginPath();
  c.moveTo(0,-r);
  for(let i=0;i<4;i++){
    c.quadraticCurveTo(0,0,r,0);
    c.rotate(Math.PI/2);
  }
  c.fill();c.restore();
}

function blossom(c,x,y,r){
  c.save();c.translate(x,y);c.scale(r/32,r/32);
  c.strokeStyle='#966734';c.lineWidth=1.6;
  for(let i=0;i<10;i++){
    c.rotate(tau/10);c.fillStyle=i%2?rose:'#da9390';
    c.beginPath();c.moveTo(0,0);
    c.bezierCurveTo(-14,-18,-9,-29,0,-32);
    c.bezierCurveTo(9,-29,14,-18,0,0);c.fill();c.stroke();
    c.fillStyle=cream;c.beginPath();c.ellipse(0,-15,2,8,0,0,tau);c.fill();
  }
  c.fillStyle=cream;c.beginPath();c.arc(0,0,10,0,tau);c.fill();c.stroke();
  star(c,0,0,10);c.restore();
}

function tendril(c){
  c.strokeStyle=gold;c.lineWidth=2.6;
  c.beginPath();c.moveTo(40,128);
  c.bezierCurveTo(8,5,160,34,242,51);
  c.bezierCurveTo(335,70,315,23,286,39);
  c.bezierCurveTo(270,48,292,57,294,45);c.stroke();
  for(let i=0;i<4;i++){
    c.save();c.translate(84+i*37,50+i*2);c.scale(1-i*.12,1-i*.12);
    c.fillStyle=i%2?'#acb398':sage;
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(21,40,69,25);
    c.quadraticCurveTo(38,25,0,0);c.fill();c.stroke();
    c.strokeStyle=cream;c.lineWidth=1.5;c.beginPath();c.moveTo(8,8);c.quadraticCurveTo(23,25,48,26);c.stroke();
    c.restore();
  }
  star(c,330,48,11);
}

export function frame(c,h){
  c.save();
  c.strokeStyle=gold;
  for(const [inset,line,r] of [[21,4,22],[30,1.6,36],[49,2,85]]){
    c.lineWidth=line;c.beginPath();c.roundRect(inset,inset,1080-2*inset,h-2*inset,r);c.stroke();
  }
  for(const x of [0,1080]){
    c.save();c.translate(x,h/2);c.scale(x?-1:1,1);
    for(const s of [-1,1]){
      c.save();c.translate(0,s*h/2);c.scale(1,-s);
      tendril(c);c.save();c.transform(0,1,1,0,0,0);tendril(c);c.restore();
      blossom(c,74,74,38);c.restore();
    }
    for(let y=-150;y<=150;y+=30)star(c,49,y,y===0?22:6);
    blossom(c,49,0,19);c.restore();
  }
  c.restore();
}

export function orbits(c,y,ry){
  c.save();c.translate(540,y);c.strokeStyle=gold;
  for(const sign of [-1,1]){
    c.save();c.rotate(sign*.23);c.globalAlpha=.56;c.lineWidth=2;
    c.beginPath();c.ellipse(0,0,401,ry,0,0,tau);c.stroke();
    c.setLineDash([2,9]);c.beginPath();c.ellipse(0,0,416,ry+14,0,0,tau);c.stroke();
    c.globalAlpha=1;
    for(const i of [0,1,5,6,7,11]){
      const a=i*tau/12;
      star(c,401*Math.cos(a),ry*Math.sin(a),i%3?12:23);
    }
    c.restore();
  }
  c.restore();
}
