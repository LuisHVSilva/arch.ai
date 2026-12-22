import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Project} from '../src/domain/schema';
test('rejects invalid project',()=>assert.throws(()=>Project.restore({})));
test('round trips project',()=>{const p={id:'p',name:'Test',diagrams:[],versions:[],documents:[]};assert.deepEqual(Project.restore(p).snapshot(),p);});
