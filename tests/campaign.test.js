import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { app, Campaign } from '../src/server.js';
const ids = [];
const sample = {name:'Test campaign', objective:'Leads', startDate:'2026-12-22', endDate:'2026-12-31', currency:'USD', dailyBudget:50, status:'draft'};
beforeAll(async()=>{ await mongoose.connect(process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/campaign-hub-test'); });
afterAll(async()=>{ if(ids.length) await Campaign.deleteMany({_id:{$in:ids}}); await mongoose.disconnect(); });
describe('campaign API',()=>{
it('creates, reads, updates and deletes a campaign',async()=>{ const created=await request(app).post('/api/campaigns').send(sample); expect(created.status).toBe(201); const id=created.body._id; ids.push(id); expect(created.body.name).toBe(sample.name); const list=await request(app).get('/api/campaigns'); expect(list.status).toBe(200); expect(list.body.some(c=>c._id===id)).toBe(true); const one=await request(app).get('/api/campaigns/'+id); expect(one.status).toBe(200); const updated=await request(app).patch('/api/campaigns/'+id).send({status:'paused',dailyBudget:75}); expect(updated.status).toBe(200); expect(updated.body.status).toBe('paused'); expect(updated.body.dailyBudget).toBe(75); const deleted=await request(app).delete('/api/campaigns/'+id); expect(deleted.status).toBe(200); expect((await request(app).get('/api/campaigns/'+id)).status).toBe(404); });
it('rejects invalid payloads and identifiers',async()=>{ for(const patch of [{name:' '},{startDate:'2026-02-30'},{endDate:'2026-01-01'},{dailyBudget:-1},{currency:'usd'},{objective:'Other'},{links:{meta:{id:'x'}}}]) { const response=await request(app).post('/api/campaigns').send({...sample,...patch}); expect(response.status).toBe(400); expect(response.body.error).toBeTruthy(); } expect((await request(app).get('/api/campaigns/not-an-id')).status).toBe(400); expect((await request(app).patch('/api/campaigns/000000000000000000000000').send({status:'paused'})).status).toBe(404); });
});