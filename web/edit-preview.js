import {render} from '../engine/index.js'

// The editor and exporter share this renderer. Compare the visible stage at
// three times, without allowing a new subtitle alone to pass as a visual edit.
export class UnchangedFrame extends Error {}
export function verifyEditedFrames(previous, current, patches) {
 const descriptors=new Map()
 for(const patch of patches){
  if(patch.op==='replaceScene')descriptors.set(patch.sceneId,true)
  if(patch.op==='object' && !['caption','title'].includes(patch.objectId))descriptors.set(patch.sceneId,true)
 }
 if(!descriptors.size)return
 const canvas=document.createElement('canvas');canvas.width=320;canvas.height=180
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 const body=(project,scene,t)=>{
  ctx.resetTransform();ctx.clearRect(0,0,320,180);ctx.scale(.25,.25)
  render(ctx,project,{...scene,title:'',script:'',narration:'　'},t)
  return ctx.getImageData(0,0,320,155).data
 }
 for(const id of descriptors.keys()){
  const a=previous.scenes.find(s=>s.id===id),b=current.scenes.find(s=>s.id===id)
  if(!a||!b)continue
  if(patches.some(p=>p.sceneId===id&&p.op==='replaceScene')&&a.art&&
     JSON.stringify(a.art)===JSON.stringify(b.art)&&JSON.stringify(a.objects)===JSON.stringify(b.objects))continue
  let changed=false
  for(const fraction of [.12,.5,.88]){
   const t=fraction*Math.min(a.duration,b.duration)
   const old=body(previous,a,t),next=body(current,b,t)
   if(old.some((v,i)=>v!==next[i])){changed=true;break}
  }
  if(!changed)throw new UnchangedFrame('Scene '+(current.scenes.indexOf(b)+1)+' has no visible changes. Edit a visible layer or redraw the scene.')
 }
}
