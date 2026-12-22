import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { app, Campaign } from '../src/server.js';
beforeEach(() => vi.stubGlobal('fetch', vi.fn(() => { throw new Error('Unexpected network request'); })));
const ids = [];
const sample = { name:'Provider test', objective:'Leads', startDate:'2026-12-22', endDate:'2026-12-31', currency:'USD', dailyBudget:50, status:'draft' };
const ok = data => ({ ok:true, json:async()=>data });
beforeAll(async()=>{ await mongoose.connect(process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/campaign-hub-test'); });
afterAll(async()=>{ if(ids.length) await Campaign.deleteMany({_id:{$in:ids}}); await mongoose.disconnect(); });
afterEach(()=>{ vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
async function createLocal(){ const r=await request(app).post('/api/campaigns').send(sample); expect(r.status).toBe(201); ids.push(r.body._id); return r.body._id; }
describe('provider adapters',()=>{
    it('reports missing configuration without contacting a provider',async()=>{
        vi.stubEnv('META_AD_ACCOUNT_ID',''); vi.stubEnv('META_ACCESS_TOKEN',''); vi.stubEnv('GOOGLE_ADS_CUSTOMER_ID','');
        const fetchMock=vi.fn(); vi.stubGlobal('fetch',fetchMock);
        const id=await createLocal(); const r=await request(app).post(`/api/campaigns/${id}/providers/meta`).send({specialAdCategories:[]});
        expect(r.status).toBe(503); expect(fetchMock).not.toHaveBeenCalled();
        });
        it('creates a paused Meta shell once and syncs mocked metrics',async()=>{
        vi.stubEnv('META_AD_ACCOUNT_ID','123'); vi.stubEnv('META_ACCESS_TOKEN','test-token');
        const fetchMock=vi.fn().mockResolvedValueOnce(ok({id:'456'})).mockResolvedValueOnce(ok({data:[{impressions:'100',clicks:'7',spend:'12.50',account_currency:'USD'}]})); vi.stubGlobal('fetch',fetchMock);
        const id=await createLocal(); const path=`/api/campaigns/${id}/providers/meta`;
        const created=await request(app).post(path).send({specialAdCategories:[]}); expect(created.status).toBe(201);
        expect(fetchMock.mock.calls[0][1].body.get('status')).toBe('PAUSED'); expect(fetchMock.mock.calls[0][1].body.get('objective')).toBe('OUTCOME_LEADS');
        const duplicate=await request(app).post(path).send({specialAdCategories:[]}); expect(duplicate.status).toBe(409);
        const synced=await request(app).post(path+'/sync'); expect(synced.status).toBe(200); expect(synced.body.links.meta.metrics.impressions).toBe(100); expect(synced.body.links.meta.metrics.spend).toBe(12.5);
        });
        it('creates an atomic paused Google shell with an explicit declaration and syncs mocked metrics',async()=>{
            vi.stubEnv('GOOGLE_ADS_CUSTOMER_ID','123'); vi.stubEnv('GOOGLE_ADS_ACCESS_TOKEN','test-token'); vi.stubEnv('GOOGLE_ADS_DEVELOPER_TOKEN','test-dev'); vi.stubEnv('GOOGLE_ADS_LOGIN_CUSTOMER_ID','');
            const fetchMock=vi.fn();
            fetchMock.mockResolvedValueOnce(ok({results:[{customer:{currencyCode:'USD'}}]}));
            fetchMock.mockResolvedValueOnce(ok({mutateOperationResponses:[{}, {campaignResult:{resourceName:'customers/123/campaigns/789'}}]}));
            fetchMock.mockResolvedValueOnce(ok({results:[{customer:{currencyCode:'USD'},metrics:{impressions:'300',clicks:'9',costMicros:'5000000'}}]}));
            vi.stubGlobal('fetch',fetchMock);
            const id=await createLocal(); const path=`/api/campaigns/${id}/providers/google`;
            const missing=await request(app).post(path).send({}); expect(missing.status).toBe(400); expect(fetchMock).not.toHaveBeenCalled();
            const created=await request(app).post(path).send({euPoliticalAdvertising:false}); expect(created.status).toBe(201);
            const body=JSON.parse(fetchMock.mock.calls[1][1].body); expect(body.mutateOperations[0].campaignBudgetOperation.create.amountMicros).toBe('50000000');
            expect(body.mutateOperations[1].campaignOperation.create.status).toBe('PAUSED'); expect(body.mutateOperations[1].campaignOperation.create.containsEuPoliticalAdvertising).toBe('DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING');
            const synced=await request(app).post(path+'/sync'); expect(synced.status).toBe(200); expect(synced.body.links.google.metrics.spend).toBe(5);
            });
            it('blocks blind retries after an ambiguous remote failure',async()=>{
            vi.stubEnv('META_AD_ACCOUNT_ID','123'); vi.stubEnv('META_ACCESS_TOKEN','test-token'); const fetchMock=vi.fn().mockRejectedValue(new Error('timeout')); vi.stubGlobal('fetch',fetchMock);
            const id=await createLocal(); const path=`/api/campaigns/${id}/providers/meta`;
            const failed=await request(app).post(path).send({specialAdCategories:[]}); expect(failed.status).toBe(502);
            const retry=await request(app).post(path).send({specialAdCategories:[]}); expect(retry.status).toBe(409); expect(fetchMock).toHaveBeenCalledTimes(1);
            });

        it('rejects invalid provider requests before network calls', async () => { vi.stubEnv('META_AD_ACCOUNT_ID','123'); vi.stubEnv('META_ACCESS_TOKEN','test-token'); const id=await createLocal(); expect((await request(app).post('/api/campaigns/not-an-id/providers/meta').send({specialAdCategories:[]})).status).toBe(400); expect((await request(app).post(`/api/campaigns/${id}/providers/nope`).send({})).status).toBe(404); expect((await request(app).post(`/api/campaigns/${id}/providers/meta`).send({specialAdCategories:['INVALID']})).status).toBe(400); expect((await request(app).post(`/api/campaigns/${id}/providers/meta/sync`)).status).toBe(409); expect(fetch).not.toHaveBeenCalled(); });
        it('rejects a Google currency mismatch without creating a shell', async () => { vi.stubEnv('GOOGLE_ADS_CUSTOMER_ID','123'); vi.stubEnv('GOOGLE_ADS_ACCESS_TOKEN','test-token'); vi.stubEnv('GOOGLE_ADS_DEVELOPER_TOKEN','test-dev'); const mock=vi.fn().mockResolvedValueOnce(ok({results:[{customer:{currencyCode:'EUR'}}]})); vi.stubGlobal('fetch',mock); const id=await createLocal(); const res=await request(app).post(`/api/campaigns/${id}/providers/google`).send({euPoliticalAdvertising:false}); expect(res.status).toBe(400); expect(mock).toHaveBeenCalledTimes(1); });
        });
