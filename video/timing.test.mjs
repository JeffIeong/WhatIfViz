import test from 'node:test'
import assert from 'node:assert/strict'
import { makeTimeline } from './index.mjs'

test('cut audio and images on the same frame after deleting, moving and editing scenes', () => {
  const a = {id:'a', duration:1.01, narration:''}
  const b = {id:'b', duration:2.75, spoken:'Removed line'}
  const c = {id:'c', duration:2.02, spoken:'New narration'}
  const project = {scenes:[a,b,c],timeline:[{sceneId:'a',text:'Opening line'},{sceneId:'c',text:'Earlier narration'}]}
  project.scenes = [c,a]
  const result = makeTimeline(project)
  assert.deepEqual(result.shots.map(s => [s.sceneId,s.first,s.len,s.line]), [['c',0,51,'New narration'],['a',51,25,'Opening line']])
  assert.equal(result.total,76)
  assert.throws(() => makeTimeline({scenes:[]}))
  assert.throws(() => makeTimeline({scenes:[{duration:0}]}))
})
