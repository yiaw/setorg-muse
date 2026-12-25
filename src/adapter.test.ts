import { beforeEach, describe, expect, it, vi } from "vitest";
import { DemoAdapter } from "./adapter";

function installLocalStorage() {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
    removeItem: (key: string) => store.delete(key),
    clear: () => store.clear(),
  });
  return store;
}

describe("DemoAdapter", () => {
  beforeEach(() => {
    installLocalStorage();
  });

  it("seeds a labelled demo roster", async () => {
    const adapter = new DemoAdapter();
    const agents = await adapter.listAgents();
    expect(agents.length).toBeGreaterThan(0);
    expect(agents.some((a) => a.status === "offline")).toBe(true);
  });

  it("dispatches a task, records the route, and returns a reply", async () => {
    const adapter = new DemoAdapter();
    const reply = await adapter.sendTask("sari", "Perbaiki bug login");
    expect(reply.direction).toBe("reply");
    const messages = await adapter.listMessages("sari");
    expect(messages.map((m) => m.direction)).toEqual(["sent", "reply"]);
    const log = await adapter.listRouteLog();
    expect(log[0].event).toBe("replied");
    expect(log[1].event).toBe("dispatched");
  });

  it("rejects tasks to offline agents and logs the failure", async () => {
    const adapter = new DemoAdapter();
    await expect(adapter.sendTask("dewi", "Halo")).rejects.toThrow("offline");
    const log = await adapter.listRouteLog();
    expect(log[0].event).toBe("failed");
  });

  it("adds agents and survives a reload from local storage", async () => {
    const adapter = new DemoAdapter();
    const added = await adapter.addAgent({ name: "Intan", role: "Riset" });
    const reloaded = new DemoAdapter();
    const agents = await reloaded.listAgents();
    expect(agents.some((a) => a.id === added.id && a.name === "Intan")).toBe(true);
  });

  it("assigns a provided human name when name is left empty", async () => {
    const adapter = new DemoAdapter();
    const added = await adapter.addAgent({});
    expect(added.name).toBe("Intan");
    expect(added.role).toBe("Agen umum");
    const second = await adapter.addAgent({ name: "  " });
    expect(second.name).toBe("Galih");
  });

  it("updates and deletes an agent profile", async () => {
    const adapter = new DemoAdapter();
    const updated = await adapter.updateAgent("sari", { name: "Sari Wulandari", role: "Lead Coding" });
    expect(updated.name).toBe("Sari Wulandari");
    await adapter.deleteAgent("sari");
    const agents = await adapter.listAgents();
    expect(agents.some((a) => a.id === "sari")).toBe(false);
    expect(await adapter.listMessages("sari")).toHaveLength(0);
  });

  it("falls back to seed data when local storage is corrupt", async () => {
    const store = installLocalStorage();
    store.set("setorg-muse-demo-v2", JSON.stringify({ agents: "rusak" }));
    const adapter = new DemoAdapter();
    expect((await adapter.listAgents()).length).toBeGreaterThan(0);
    expect(await adapter.listRouteLog()).not.toHaveLength(0);
  });
});
