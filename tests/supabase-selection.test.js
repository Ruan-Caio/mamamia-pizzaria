import test from "node:test";
import assert from "node:assert/strict";
import { selectDataService } from "../js/services/select-data-service.js";
import { createSupabaseService } from "../js/services/supabase-service.js";

const demo = {
    name: "demo",
    async getProducts() {},
    async createDemoOrder() {}
};
const supabase = { name: "supabase" };
const createSupabase = () => supabase;

test("an empty config keeps the local demo service", () => {
    assert.deepEqual(selectDataService({}, { demoService: demo, createSupabase }), {
        service: demo,
        mode: "local",
        notice: ""
    });
});

test("a complete public config selects the Supabase service", () => {
    assert.deepEqual(selectDataService({ url: "https://project.supabase.co", anonKey: "sb_publishable_example" }, { demoService: demo, createSupabase }), {
        service: supabase,
        mode: "supabase",
        notice: ""
    });
});

test("partial config stays local and clearly reports that it is incomplete", () => {
    const selected = selectDataService({ url: "https://project.supabase.co" }, { demoService: demo, createSupabase });
    assert.equal(selected.service, demo);
    assert.equal(selected.mode, "local");
    assert.match(selected.notice, /incompleta/i);
});

test("invalid public config is rejected instead of silently falling back", () => {
    assert.throws(() => selectDataService({ url: "https://project.supabase.co", anonKey: "sb_secret_private" }, { demoService: demo, createSupabase: createSupabaseService }), /privad|public|publishable|anon/i);
});
