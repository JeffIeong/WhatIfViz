const episode={
 title:"What if each pet doubled the cats?",
 controls:[{key:'n',label:"Number of pets",value:20,min:0,max:40,step:1,unit:"pets"},{key:'food',label:"Daily food supply",min:1,max:100,step:1,value:10,unit:"tonnes"}],
 facts:"Start with one magical cat. Each pet splits every cat in two, giving 2ⁿ cats after n pets. For this thought experiment, allow 50 g of food per cat per day. One metric tonne feeds 20,000 cats. Food shortages do not stop the magic. In some scenes a cat face stands for a group, as the labels indicate.",
 lines(p){
 return ["Every time you pet a cat, all the cats double. How many times would you dare?","Start with one cat. Six pets later, the sofa is packed.","Ten pets make 1,024 cats.",p.n===20?"Ten more pets, and there are over a million cats!":"After "+p.n+" pets, look how many cats there are.","Suppose each cat gets fifty grams of food a day.",2**p.n>p.food*20000?"Oops, there's not enough food. How many pets could you afford?":"Enough for today! How many more pets before dinner runs short?"]
 },
 draw(i,t,p){
 const n=p.n,N=2**n,cap=p.food*20000,pretty=x=>x.toLocaleString('en-US')
 const peach='#ffaf80',pink='#ff99ba',pale='#ffe8b3'
 const face=(x,y,s,j)=>{
 c.save();c.translate(x,y);c.scale(s,s)
 const fur=[peach,'#f9e9cc','#a5bff0','#ffa7b0','#d5c4ff'][j%5]
 c.beginPath();c.moveTo(-.47,0);c.lineTo(-.42,-.51);c.lineTo(-.16,-.31);c.lineTo(.16,-.31);c.lineTo(.42,-.51);c.lineTo(.47,0);c.fillStyle=fur;c.fill()
 oval(0,.04,.47,.39,fur)
 oval(-.17,.02,.045,.068,ink);oval(.17,.02,.045,.068,ink)
 oval(0,.135,.05,.037,ink);oval(-.29,.13,.078,.043,'#fc8385');oval(.29,.13,.078,.043,'#fc8385')
 c.restore()
 }
 function couch(){
 box(79,284,1122,279,64,ink);box(87,292,1106,263,57,'#ad596f')
 for(let j=0;j<3;j++){
 box(145+j*332,302,327,183,37,'#e17583');box(145+j*332,434,327,99,26,'#ffac99')
 box(145+j*332,454,327,79,22,'#f4878b')}
 for(let x of [62,1080]){box(x,383,137,166,41,'#f58485');box(x,379,137,56,27,'#ffb494');box(x+35,547,62,35,7,'#784d62')}
 }
 function couchCats(count){
 // Keep each face the same size as new rows fill the sofa and spill over its arms.
 const rows=count===64?[10,11,11,11,11,10]:Array(Math.ceil(count/8)).fill(Math.min(count,8))
 const front=count===64?572:487
 let remaining=count
 for(const [row,cols] of rows.entries()){
 remaining-=cols
 const y=front-(rows.length-1-row)*80
 for(let col=0;col<cols;col++){
 const x=640+(col-(cols-1)/2)*111
 face(x,y+Math.sin(t*3+col)*3,116,remaining+col)
 }
 }
 }
 function grid(count,cols,x,y,w,h){
 const rows=Math.ceil(count/cols),step=Math.min(w/cols,h/rows)
 for(let j=0;j<count;j++){
 const row=Math.floor(j/cols),num=Math.min(cols,count-row*cols)
 face(x+(j%cols-(num-1)/2)*step,y+(row-(rows-1)/2)*step+Math.sin(t*3+j)*step*.04,step*.92,j)
 }}
 if(i===0){
 couch()
 label("One pet.",83,105,79,cream)
 label("Twice the cats?",78,211,75,yellow,'left',607)
 drawCat(c,848,486,339,'cheer',t)
 for(let j=0;j<3;j++)face(318+j*128,424+Math.sin(t*3+j)*9,114,j)
 for(let j=0;j<7;j++)star(664+j*79,111+35*Math.sin(j*3+t),8+j%4*3,j%2?yellow:mint)
 }else if(i===1){
 couch();const a=Math.min(6,Math.floor(t*1.08))
 label("Pet "+a,78,62,46,cream)
 label('× 2',640,51,43,mint,'center')
 label((2**a===1?"1 cat":2**a+" cats"),1195,62,66,yellow,'right')
 couchCats(2**a)
 for(let j=0;j<7;j++)oval(490+50*j,96,9,9,j<=a?yellow:'#8586b2')
 }else if(i===2){
 box(0,0,1280,630,0,'#18204377')
 label("Four more pets",72,99,50)
 const a=Math.min(10,7+Math.floor(t/1.35))
 label("2 raised to "+a,74,225,39,mint)
 label(pretty(2**a)+" cats",66,321,78,yellow)
 label("One face stands for one cat",76,435,30,cream)
 grid(2**a,2**Math.ceil(a/2),903,315,560,556)
 }else if(i===3){
 box(0,0,1280,630,0,'#18204388')
 const a=Math.round(n*ease(t/4.5)),count=2**a
 label("After "+a+" pets",67,72,39,mint)
 label((count===1?"1 cat":pretty(count)+" cats"),67,177,86,yellow,'left',1120)
 const max=Math.max(n,1)
 for(let j=0;j<=n;j++){
 const w=1100/(max+1),h=236*2**(j-n)
 box(76+j*w,518-Math.max(h,2),w*.83,Math.max(h,2),1,j<=a?mint:'#837aab')
 }
 line(66,520,1186,520,cream,2)
 label("0 pets",69,556,24)
 if(n>0)label(n+" pets",1181,556,24,cream,'right')
 label("Each column has twice as many cats as the last.",640,586,27,cream,'center')
 drawCat(c,848,508,142,'idle',t)
 }else if(i===4){
 label("How much food today?",67,83,54)
 drawCat(c,284,526,317,'idle',t)
 box(531,169,655,357,37,ink)
 label("50 g per cat per day",579,235,37,cream)
 label('×   '+pretty(N)+" cats",579,315,41,mint,'left',573)
 line(580,373,1130,373,'#8490b2',2)
 label((N<20000?pretty(N*50)+" g":(N/20000).toLocaleString('en-US',{maximumFractionDigits:5})+" tonnes"),579,449,50,yellow,'left',565)
 oval(333,535,109,18,'#26255099')
 for(let j=0;j<32;j++)oval(270+(j*31)%132,480+Math.sin(j*7)*13-Math.cos(t*4+j)*3,10,9,j%2?'#ba6a36':'#e9a156')
 box(245,484,182,52,22,'#62cdda');box(228,476,212,18,9,mint)
 }else{
 const shortage=N>cap,threshold=Math.floor(Math.log2(cap))
 label(shortage?"Food shortage!":"Enough for today!",68,93,71,yellow)
 label(p.food+" tonnes can feed "+pretty(cap)+" cats",74,194,39)
 label("After "+p.n+" pets: "+pretty(N)+" cats",74,275,38,mint,'left',826)
 label("Pet "+(threshold+1)+" is one too many",75,399,49,cream)
 for(let j=0;j<2;j++){
 const x=71+365*j
 box(x,465,340,97,21,ink)
 label((threshold+j)+" pets · "+pretty(2**(threshold+j))+" cats",x+170,514,27,j?pink:mint,'center',310)}
 drawCat(c,1023,536,302,shortage?'bump':'cheer',t)
 }
 }
}
