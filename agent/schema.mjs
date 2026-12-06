const text = { type:'string' }
const number = { type:'number' }
const choice = (...values) => ({ type:'string', enum:values })
const list = items => ({type:'array',items})
const record = properties => ({
  type:'object', additionalProperties:false, properties, required:Object.keys(properties)
})
const symbol = { key:text, label:text, unit:text }
const formula = record({
  name:text, description:text, formula:text, output:record({label:text, unit:text}),
  variable:record({...symbol,min:number,max:number,baseline:number,variant:number}),
  constants:list(record({...symbol,value:number})), tests:list(record({x:number,y:number}))
})
const layer = record({
  id:text, label:text, kind:choice('cat','planet','wall','ellipse','rect','text','star','line','path','polygon'),
  x:number,y:number,w:number,h:number,color:text,text,points:list(list(number)),toX:number,toY:number,
  motion:choice('still','move','pulse','bounce')
})
const scene = record({
  title:text,duration:number,narration:text,art:record({background:text,showTitle:{type:'boolean'},layers:list(layer)})
})
export const schema = record({
  status:choice('ready','clarify','illustrative'), answer:text,
  sources:list(record({title:text,url:text,locator:text})), assumptions:list(text),
  modelId:choice('jump','formula','fantasy'),
  story:{anyOf:[record({title:text,premise:text,scenes:list(scene)}),{type:'null'}]},
  model:{anyOf:[formula,{type:'null'}]},
  params:record(Object.fromEntries(['gravityRatio','vx','vy','wallHeight','wallX','wallWidth','mass','radius']
    .map(key => [key,{type:['number','null']}]))),
  patches:list(record({
    op:choice('param','project','object','scene','insert','replaceScene','insertScene','deleteScene','moveScene'),
    sceneId:text,objectId:text,key:text,
    value:{anyOf:[number,text,scene]}
  }))
})
