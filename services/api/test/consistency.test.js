const {test}=require('node:test'),assert=require('node:assert/strict');
const P=require('../src/learning-planning');
test('activity summary, roadmap workload and credits share selections plus generated items without double counting',()=>{
 const c={courses:[{id:'A'},{id:'B'}],programmes:[{id:'P',requirements:[{courseId:'A',credits:3,category:'core'},{courseId:'B',credits:4,category:'core'}]}]};
 const s={profile:{programme:'P',year:'2',careerId:'career',courses:['A']},academicRecords:[{courseId:'A',result:'passed'}],activities:{A:'Pending',B:'Pending',X:'Completed'},plan:[{id:'Y',order:1},{id:'B',order:2}],timetable:[]};
 assert.deepEqual(P.summary(s),{ids:['Y','B','A','X'],total:4,completed:2,remaining:2});
 const items=[{id:'A',kind:'course',credits:3},{id:'B',kind:'course',credits:4},{id:'X',kind:'external',durationHours:10},{id:'Y',kind:'external',durationHours:24}];
 assert.equal(P.credits(s,c).earned,3);assert.equal(P.credits(s,c).planned,4);
 const roadmap=P.roadmap(s,items,c);assert.equal(roadmap.hours,184);assert.equal(roadmap.milestones.length,4);assert.equal(roadmap.milestones.find(x=>x.id==='A').status,'Completed');
 assert.deepEqual(P.workload(items[1],{}),{hours:160,basis:'total SLT (credits × 40)'});
 s.planCareerId='old-career';assert.ok(!P.activityIds(s).includes('Y'));
});
test('completed-only roadmaps retain history without demanding new study capacity',()=>{
 const s={profile:{programme:'P',careerId:'c',courses:[]},activities:{X:'Completed'},plan:[{id:'X',order:1}],timetable:[]};
 const result=P.roadmap(s,[{id:'X',kind:'external',durationHours:24}],{courses:[],programmes:[]});
 assert.equal(result.status,'completed');assert.equal(result.hours,0);assert.equal(result.reasons.length,0);assert.equal(result.milestones[0].status,'Completed');assert.deepEqual(result.allocations,[]);
});
test('switching programmes preserves nonshared result history and restores passed courses on return',()=>{
 const catalog={programmes:[{id:'P',requirements:[{courseId:'A'}]},{id:'Q',requirements:[{courseId:'B'}]}]};
 const s={profile:{programme:'P'},academicRecords:[{courseId:'A',result:'passed',grade:'B'}]};
 let next={programme:'Q',courses:[]};P.switchProgramme(s,next,catalog);s.profile=next;assert.deepEqual(s.academicRecords,[]);assert.equal(s.academicRecordHistory.P[0].grade,'B');
 next={programme:'P',courses:[]};P.switchProgramme(s,next,catalog);assert.equal(s.academicRecords[0].grade,'B');assert.deepEqual(next.courses,['A']);
});
