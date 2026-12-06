const B1Art = (() => {
  const navy = '#252143', paper = '#fff6d9', gold = '#ffbf38', coral = '#ed4f39'
  function path(d, fill, stroke = navy, width = 3) {
    const shape = new Path2D(d)
    if (fill) { c.fillStyle = fill; c.fill(shape) }
    if (stroke) { c.lineWidth = width; c.strokeStyle = stroke; c.stroke(shape) }
  }
  function at(x, y, scale, fn, angle = 0) {
    c.save()
    c.translate(x,y)
    c.scale(scale,scale)
    c.rotate(angle)
    c.lineCap = c.lineJoin = 'round'
    fn()
    c.restore()
  }
  function kid(x, y, h, t, action = 'wait') {
    const stride = action === 'walk' ? Math.sin(11*t) : 0
    const lift = action === 'wave' ? 1 : 0
    at(x,y,h/100,()=>{
      const bounce = 2*Math.abs(stride) + Math.sin(t*4)*0.8
      for (const side of [-1,1]) {
        const dx = side*(7 + stride*10)
        const dy = -7-Math.max(0,side*Math.cos(t*11)*Math.abs(stride)*8)
        line(side*6,-25,dx,dy,navy,9)
        box(dx-5,dy-2,16,9,4,navy)
        box(dx-3,dy,12,4,2,paper)
      }
      c.translate(0,-bounce)
      box(-22,-49,21,27,6,navy)
      box(-20,-47,16,22,4,'#4b9e91')
      path('M-10 -54 L11 -54 Q17 -46 15 -20 H-14 Q-17 -41 -10 -54Z',gold)
      path('M-13 -31 L14 -31 L14 -26 L-13 -26Z',paper,null)
      for (const side of [-1,1]) {
        const reach = side === 1 ? lift : 0
        const ax = side*17 - side*stride*11 + reach*9
        const ay = -31-reach*(29+4*Math.sin(t*6))
        line(side*11,-45,ax,ay,navy,12)
        line(side*11,-45,ax,ay,gold,7)
        oval(ax,ay,5.8,5.8,navy)
        oval(ax,ay,4,4,'#ffcf99')
      }
      path('M-12 -55 Q-32 -65 -21 -83 Q-12 -97 8 -89 Q26 -84 23 -62 Q19 -45 -4 -49Z','#643a3a')
      path('M-12 -65 Q-5 -66 -1 -76 Q8 -70 20 -73 Q28 -54 12 -49 Q-1 -45 -12 -54 C-23 -53 -23 -68 -12 -65Z','#ffdaaa')
      oval(3,-63,2.2,3.7,navy); oval(17,-64,2.2,3.7,navy)
      oval(-3,-57,4,2,'#f39471')
      path('M7 -57 Q11 -52 14 -58',null,navy,2)
      path('M-24 -75 Q-27 -97 -5 -98 Q14 -100 21 -80 L32 -79 Q34 -72 13 -74Z',coral)
      path('M-16 -83 Q-14 -91 -6 -92',null,'#ff9b61',4)
      oval(9,-86,5,5,paper)
      path('M-14 -51 Q-1 -46 12 -51 L14 -45 Q0 -41 -14 -45Z',coral,navy,2)
    })
  }
  function ant(x,y,w,t) {
    at(x,y,w/200,()=>{
      for (let i=0;i<6;i++) {
        const k=i%3, a=Math.sin(10*t+i*Math.PI)*6
        const color=i<3?'#905146':navy
        path('M'+(6+k*6)+' -30 L'+(-25+k*38+a)+' -39 L'+(-40+k*49+a)+' -3 l-7 0',null,color,4)
      }
      for(const [u,v,rx,ry] of [[-60,-42,40,28],[-17,-31,12,10],[10,-35,20,17],[60,-47,31,29]]) {
        oval(u,v,rx,ry,navy)
        oval(u-2,v-4,rx*.78,ry*.72,'#704054')
        oval(u-3,v-ry*.51,rx*.39,ry*.15,'#b77871')
      }
      path('M60 -68 Q48 -106 18 -91 M75 -65 Q89 -90 102 -81',null,navy,4)
      oval(18,-91,5,5,navy);oval(102,-81,5,5,navy)
      oval(71,-49,8,10,paper);oval(74,-48,5,7,navy)
      path('M72 -34 Q80 -31 86 -40',null,paper,2.5)
    })
  }
  function water(x,y,r,t) {
    at(x,y,r,()=>{
      const g=c.createRadialGradient(-.34,-.42,.05,0,0,1)
      g.addColorStop(0,'#f7fffd');g.addColorStop(.39,'#8ee9f0')
      g.addColorStop(.81,'#38afd1');g.addColorStop(1,'#1476b0')
      oval(0,0,1,1,g)
      path('M-.9 .12 A.91 .91 0 0 0 .72 .54 Q-.3 .99 -.9 .12','#9cffee',null)
      oval(-.46,-.48,.17,.12,'white')
      oval(-.22,-.67,.07,.07,'white')
      star(.59,-.6,.12+.04*Math.cos(t*4),paper)
    })
  }
  function breakfast(t) {
    const g=c.createLinearGradient(0,0,0,570)
    g.addColorStop(0,'#97dadd');g.addColorStop(.7,'#ffe9af');g.addColorStop(1,'#ffcd8a')
    box(0,0,1280,720,0,g)
    oval(1030,115,124,124,'#fff3bb')
    for(let i=0;i<9;i++) oval(i*190-50,350+53*Math.sin(i*8),170,103,'#8cc2a6')
    for(const x of [130,716,1190]) box(x,0,22,391,1,'#fff4d5')
    box(0,344,1280,55,0,'#fff4d5')
    box(0,363,1280,9,0,'#eebd99')
    box(0,394,1280,326,0,'#e8a264')
    box(0,402,1280,211,0,'#ffc77e')
    for(let i=0;i<25;i++) {
      const x=i*181%1311-90, y=420+i*49%187
      line(x,y,x+40+45*Math.cos(i*3),y,'#eda75b',4)
    }
    at(1100,421,1,()=>{
      path('M-78 -125 C-195 -171 -205 4 -69 -34',null,'#507678',36)
      path('M-78 -125 C-195 -171 -205 4 -69 -34',null,'#89c5ac',23)
      path('M-99 -175 Q-95 -14 -71 -5 Q0 15 78 -7 Q99 -18 101 -175Z','#6bb6aa','#507678',5)
      oval(0,-175,102,19,'#fff6d9');oval(0,-175,88,12,'#995444')
      path('M-42 -92 C-68 -133 -3 -144 0 -111 C18 -152 68 -123 38 -91 L1 -56Z','#ffefbe',null)
      for (let i=0;i<3;i++) {
        const a=15*Math.sin(t*2+i)
        at(-42+i*43,-204,1,()=>path('M0 0 Q'+a+' -22 0 -45 T0 -89',null,'#fff9dfaa',8))
      }
    })
    for(const [x,y,r] of [[105,470,28],[60,495,12],[1180,499,16],[1154,511,8],[350,532,7],[1220,514,6]]) {
      oval(x,y+3,r,r*.57,'#b96b3c')
      oval(x-2,y-3,r*.92,r*.63,'#ec9946')
      oval(x-r*.2,y-r*.35,r*.46,r*.26,'#ffe4a3')
    }
  }
  return {kid, ant, water, breakfast, at, path, navy, paper, gold, coral}
})()
const episode = {
  title: "What if you were ant-sized?",
  controls: [{key:'height',label:"Your new height",min:2,max:11,step:0.1,value:5,unit:'mm'}],
  facts: "Begin at 1.70 m and 65 kg. Scale all dimensions equally and keep density constant. At height h millimeters, the length ratio k = h/1700. Area scales as k², volume and mass as k³. Treat the 3 mm water drop as a sphere at 1 mg/mm³. Its mass is about 14.14 mg. Ignore buoyancy and the containers. The ant is 5 mm long. This model describes geometric scaling only.",
  lines(p) {
    const h=p.height, mass=65e6*(h/1700)**3
    return [
      "If you shrank to the size of an ant, what would breakfast look like?",
      h===5?"You're five millimeters tall, exactly as tall as this ant is long.":"You're now "+h+" millimeters tall. The ant is five millimeters long.",
      "Halve every length. Area falls to a quarter, volume to an eighth.",
      h===5?"At the same density, you'd weigh only about 1.7 milligrams.":"At the same density, your mass is about "+fmt(mass)+" milligrams.",
      "That water drop beside you is only three millimeters across.",
      mass<4.5*Math.PI?"One little water drop outweighs you!":"Now you're heavier! Try making yourself a bit shorter."
    ]
  },
  draw(i,t,p) {
    const {kid,ant,water,breakfast,at,path,navy,paper,gold,coral}=B1Art
    const h=p.height, mass=65e6*(h/1700)**3, drop=4.5*Math.PI
    const floor=554, k=36, teal='#136561'
    function tag(text,x,y,w,fill=navy,fg=paper) {
      box(x-w/2,y-25,w,50,25,fill)
      label(text,x,y,26,fg,'center',w-24)
    }
    function ruler(x,y,length,vertical,text) {
      at(x,y,1,()=>{
        line(0,0,length,0,navy,3)
        for(const j of [0,length]) line(j,-9,j,9,navy,3)
      },vertical?-Math.PI/2:0)
      if(vertical) tag(text,x-82,y-length/2,136)
      else tag(text,x+length/2,y-38,152)
    }
    function cube(x,y,s,color,alpha) {
      at(x,y,s,()=>{
        c.globalAlpha=alpha
        const edge=3/s
        path('M0 0 L.42 -.32 H1.42 L1 0Z',color?'#ffdf80':'#90decf',navy,edge)
        path('M1 0 L1.42 -.32 V.68 L1 1Z',color?'#cc542c':'#39877f',navy,edge)
        path('M0 0 H1 V1 H0Z',color?'#ff924c':'#55bcad',navy,edge)
      })
    }
    c.save()
    c.lineCap=c.lineJoin='round'
    breakfast(t)
    if(i===0) {
      label("What if you",67,111,78,navy)
      label("were ant-sized?",61,221,82,navy,'left',640)
      tag("On the breakfast table",205,323,278,teal)
      const x=756+70*ease(t/3)
      oval(x,558,91,13,'#c97b4c78')
      kid(x,555,275+14*Math.sin(t*2),t,t<2.8?'walk':'wave')
      const a=250+135*ease(t/6)
      oval(a,557,155,11,'#c97b4c78')
      ant(a,555,314,t)
      water(1055,488,66,t)
      star(952,399,17,paper);star(915,432,8,paper)
    } else if(i===1) {
      label("How tall are you now?",58,74,54,navy)
      tag("Originally 1.70 m",151,138,184,teal)
      const factor=ease((t-.35)/2.5)
      const visibleHeight=412+(k*h-412)*factor
      const ax=900+57*ease(t/4)
      oval(430,floor+3,visibleHeight*.33,10,'#c97b4c88')
      kid(430,floor,visibleHeight,t,'wave')
      if(factor===1) ruler(430-visibleHeight*.38-21,floor,visibleHeight,true,fmt(h)+' mm')
      else tag("Shrinking…",206,343,185)
      const width=k*5
      ant(ax,floor,width,t)
      ruler(ax-width/2,floor-width*.52-19,width,false,'5 mm')
      const spacing=k
      box(0,571,1280,59,0,'#fff1bd')
      for(let j=-24;j<=31;j++) {
        const x=430+j*spacing
        line(x,571,x,571+(j%5?15:30),navy,2)
        if(j%5===0 && x>24 && x<1204) label(String(j),x,612,18,navy,'center')
      }
      label('mm',1255,607,19,navy,'right')
    } else if(i===2) {
      box(0,0,1280,630,0,'#fff1d6')
      label("Halve every edge",62,74,55,navy)
      const highlight=ease((t-.5)/1.8)
      const split=13*ease((t-2)/2)
      for(let j=0;j<3;j++) {
        const x=220+j*409
        label(["Length","Area","Volume"][j],x,172,35,teal,'center')
        if(j===0) {
          box(x-121,316,242,30,4,navy)
          box(x-118,319,236,24,2,'#55bcad')
          box(x-118,319,118,24,2,'#ff924c')
          line(x,309,x,353,navy,4)
          kid(x-62,315,92,t,'wave')
        } else if(j===1) {
          for(let a=0;a<2;a++) for(let b=0;b<2;b++){
            const left=x-101+102*a+(a-.5)*split,top=231+102*b+(b-.5)*split
            box(left,top,103,103,4,navy)
            box(left+3,top+3,97,97,2,!a&&b?'#ff924c':'#55bcad')
          }
        } else {
          for(let z=1;z>=0;z--) for(let a=0;a<2;a++) for(let b=1;b>=0;b--){
            const dx=(a-.5)*(80+split)+(z-.5)*(34+split)
            const dy=(b-.5)*(80+split)-(z-.5)*(26+split)
            const selected=!a&&b&&!z
            cube(x-57+dx,303+dy,80,selected,selected?1:1-.1*highlight)
          }
        }
        label(['1 / 2','1 / 4','1 / 8'][j],x,515,57,navy,'center')
        label(["A line segment","A square face","A sugar cube"][j],x,581,26,teal,'center')
      }
    } else if(i===3) {
      label("How much would you weigh?",57,78,55,navy)
      label("Same average density",61,146,31,teal)
      const f=ease((t-.25)/4)
      const ratio=(h/1700)**f
      const mg=65e6*ratio**3
      const display=mg>=1e6?fmt(mg/1e6)+' kg':mg>=1e3?fmt(mg/1e3)+' g':fmt(mg)+' mg'
      box(50,216,571,312,35,navy)
      label("Height   "+fmt(1700*ratio)+' mm',92,273,32,'#9ee8da')
      label(display,88,369,76,paper,'left',488)
      line(90,433,574,433,'#ffffff50',2)
      label("Mass scales with height cubed",92,480,30,'#ffda79')
      const x=894
      oval(x,566,244,19,'#cb7d4577')
      box(x-198,461,396,108,27,navy)
      box(x-191,469,382,92,21,teal)
      box(x-217,440,434,37,18,navy)
      box(x-209,445,418,17,8,paper)
      box(x-116,488,232,57,9,'#ceedd7')
      label(display,x,519,34,navy,'center',216)
      kid(x,442,305+(25*h-305)*f,t,'wait')
      label("Figure enlarged",x,600,22,navy,'center')
    } else if(i===4) {
      label("You or the drop: who's heavier?",57,76,55,navy)
      tag("To the same scale",164,153,208,teal)
      const x=390+145*ease(t/4), r=1.5*k, wx=860
      oval(x,floor+3,k*h*.3,10,'#c97b4c88')
      kid(x,floor,k*h,t,t<4?'walk':'wait')
      ruler(x-k*h*.36-19,floor,k*h,true,fmt(h)+' mm')
      oval(wx,floor+3,r*.83,9,'#9a7d6288')
      water(wx,floor-r,r,t)
      ruler(wx-r,floor-2*r-20,2*r,false,'3 mm')
      star(wx+r*.91,floor-r*1.92,12+5*Math.sin(5*t),paper)
    } else {
      const heavier=drop>mass
      const tilt=(heavier?1:-1)*ease((t-1)/2.1)
      const left=411-60*tilt,right=411+60*tilt
      label(t<1?"Which pan will sink?":heavier?"The drop is heavier!":"You're heavier!",58,74,58,navy)
      tag("The drop has "+fmt(drop/mass)+" × your mass",670,149,484,teal)
      path('M590 558 L627 408 Q640 383 653 408 L690 558Z',teal,navy,6)
      box(518,545,244,34,17,navy)
      line(330,left,950,right,navy,22)
      line(330,left,950,right,gold,10)
      oval(640,411,26,26,navy);oval(640,411,17,17,paper)
      for(const [x,y] of [[330,left],[950,right]]) {
        box(x-147,y-10,294,24,12,navy)
        box(x-141,y-7,282,7,3,paper)
      }
      const scale=21
      kid(330,left-11,h*scale,t,'wave')
      water(950,right-11-1.5*scale,1.5*scale,t)
      tag("You   "+fmt(mass)+' mg',330,left+61,235)
      tag("Water   "+fmt(drop)+' mg',950,right+61,262)
      label("Change your height. Which pan sinks?",640,601,27,navy,'center')
    }
    c.restore()
  }
}
