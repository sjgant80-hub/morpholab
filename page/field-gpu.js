// field-gpu.js — kernel/field.mjs RESTATED FOR THE GRAPHICS CARD. The same two lines of whole-number arithmetic, on
// every channel of every cell at once: a channel takes (its junction neighbours − its own) >> DIFF and loses its own
// >> LEAK; an organiser adds its strength to the lit chips of its code; the voltage is drawn to its neighbours and to
// its rest. Then the two readings every cell is given: the inhibitor, and how loud it hears its own lobe.
// The body stays where it is, in the gated kernel. kernel/wire.mjs lays it out (wiring), this file takes the field's
// substeps, and what comes back goes into the body again (absorb). Whole numbers only, so there is no tolerance:
// scripts/gpu-parity.mjs holds every number that comes back to the kernel's, exactly.
const FieldGPU = (() => {
  // every code's row of the lit table is WORDS words of 32 chips: room for the longest register this build carries (255)
  const WORDS = 8;
  const WGSL = /* wgsl */`
struct P { used: u32, C: u32, diff: u32, leak: u32, vdiff: u32, vleak: u32, esh: u32, down: u32 }
@group(0) @binding(0) var<uniform> p: P;
@group(0) @binding(1) var<storage, read> nb: array<u32>;
@group(0) @binding(2) var<storage, read> cell: array<i32>;
@group(0) @binding(3) var<storage, read> lit: array<u32>;
@group(0) @binding(4) var<storage, read> sIn: array<i32>;
@group(0) @binding(5) var<storage, read_write> sOut: array<i32>;
@group(0) @binding(6) var<storage, read> vIn: array<i32>;
@group(0) @binding(7) var<storage, read_write> vOut: array<i32>;

// is channel c one of the chips the code speaks on: one bit of the code's row of the lit table
fn speaks(code: u32, c: u32) -> bool { return ((lit[code * ${WORDS}u + (c >> 5u)] >> (c & 31u)) & 1u) == 1u; }

// one substep for the place i. A place no cell is in has no neighbours, no strength and nothing in it: the same two
// lines leave it at nought, so it needs no test of its own.
@compute @workgroup_size(64)
fn substep(@builtin(global_invocation_id) id: vec3<u32>) {
  let i = id.x;
  if (i >= p.used) { return; }
  let at = i * p.C;
  let n0 = nb[i * 6u]; let n1 = nb[i * 6u + 1u]; let n2 = nb[i * 6u + 2u]; let n3 = nb[i * 6u + 3u]; let n4 = nb[i * 6u + 4u]; let n5 = nb[i * 6u + 5u];
  var k: i32 = 0;
  var vsum: i32 = 0;
  if (n0 != 0u) { k += 1; vsum += vIn[n0]; }
  if (n1 != 0u) { k += 1; vsum += vIn[n1]; }
  if (n2 != 0u) { k += 1; vsum += vIn[n2]; }
  if (n3 != 0u) { k += 1; vsum += vIn[n3]; }
  if (n4 != 0u) { k += 1; vsum += vIn[n4]; }
  if (n5 != 0u) { k += 1; vsum += vIn[n5]; }
  let o0 = n0 * p.C; let o1 = n1 * p.C; let o2 = n2 * p.C; let o3 = n3 * p.C; let o4 = n4 * p.C; let o5 = n5 * p.C;
  let code = u32(cell[i * 4u + 1u]);
  let loud = cell[i * 4u + 2u];
  for (var c: u32 = 0u; c < p.C; c++) {
    let s = sIn[at + c];
    let sum = sIn[o0 + c] + sIn[o1 + c] + sIn[o2 + c] + sIn[o3 + c] + sIn[o4 + c] + sIn[o5 + c];
    var next = s + ((sum - k * s) >> p.diff) - (s >> p.leak);
    if (loud != 0 && speaks(code, c)) { next += loud; }
    sOut[at + c] = next;
  }
  let v = vIn[i];
  vOut[i] = v + ((vsum - k * v) >> p.vdiff) + ((cell[i * 4u + 3u] - v) >> p.vleak);
}

@group(0) @binding(8) var<storage, read_write> eOut: array<i32>;
@group(0) @binding(9) var<storage, read_write> aOut: array<i32>;

@compute @workgroup_size(64)
fn readings(@builtin(global_invocation_id) id: vec3<u32>) {
  let i = id.x;
  if (i >= p.used) { return; }
  let at = i * p.C;
  let code = u32(cell[i * 4u + 1u]);
  var e: i32 = 0;
  var a: i32 = 0;
  for (var c: u32 = 0u; c < p.C; c++) {
    let s = sIn[at + c];
    e += s >> p.esh;
    if (speaks(code, c)) { a += s; } else { a -= s; }
  }
  eOut[i] = e;
  aOut[i] = a >> p.down;
}`;

  // litTable(sign, C) → for every code, the channels it speaks on, one bit a channel, WORDS words a code: the kernel's
  // own table of signs (body.signs), packed.
  function litTable(sign, C) {
    const t = new Uint32Array(C * WORDS);
    for (let s = 0; s !== C; s++) for (let c = 0; c !== C; c++) if (sign[s * C + c] === 1) t[s * WORDS + (c >> 5)] |= 1 << (c & 31);
    return t;
  }

  // make(device, o) → a field stepper for bodies of C channels and up to `cap` places. o: { C, stages, cap, model, sign }
  // (model is the kernel's MODEL; a test may hand in a changed copy to prove the comparison notices).
  async function make(device, o) {
    const C = o.C, cap = o.cap, M = o.model, lit = litTable(o.sign, C);
    const mod = device.createShaderModule({ code: o.wgsl || WGSL });
    const U = GPUBufferUsage, buf = (size, usage) => device.createBuffer({ size: Math.max(16, size), usage });
    const pBuf = buf(32, U.UNIFORM | U.COPY_DST), nbBuf = buf(cap * 24, U.STORAGE | U.COPY_DST), metaBuf = buf(cap * 16, U.STORAGE | U.COPY_DST), litBuf = buf(lit.byteLength, U.STORAGE | U.COPY_DST);
    const S = [0, 1].map(() => buf(cap * C * 4, U.STORAGE | U.COPY_DST | U.COPY_SRC)), V = [0, 1].map(() => buf(cap * 4, U.STORAGE | U.COPY_DST | U.COPY_SRC));
    const eBuf = buf(cap * 4, U.STORAGE | U.COPY_SRC), aBuf = buf(cap * 4, U.STORAGE | U.COPY_SRC);
    const back = buf(cap * C * 4 + cap * 12, U.MAP_READ | U.COPY_DST);
    device.queue.writeBuffer(litBuf, 0, lit);
    const layoutStep = device.createBindGroupLayout({ entries: [
      { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } }, { binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } },
      { binding: 2, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } }, { binding: 3, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } },
      { binding: 4, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } }, { binding: 5, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
      { binding: 6, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } }, { binding: 7, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } }] });
    const layoutRead = device.createBindGroupLayout({ entries: [
      { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } }, { binding: 2, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } },
      { binding: 3, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } }, { binding: 4, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } },
      { binding: 8, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } }, { binding: 9, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } }] });
    // a shader that does not compile makes no pipeline: the promise is refused, and whoever asked for the card hears of it
    const pipeStep = await device.createComputePipelineAsync({ layout: device.createPipelineLayout({ bindGroupLayouts: [layoutStep] }), compute: { module: mod, entryPoint: 'substep' } });
    const pipeRead = await device.createComputePipelineAsync({ layout: device.createPipelineLayout({ bindGroupLayouts: [layoutRead] }), compute: { module: mod, entryPoint: 'readings' } });
    const res = (b) => ({ buffer: b });
    const groupStep = [0, 1].map((a) => device.createBindGroup({ layout: layoutStep, entries: [{ binding: 0, resource: res(pBuf) }, { binding: 1, resource: res(nbBuf) }, { binding: 2, resource: res(metaBuf) }, { binding: 3, resource: res(litBuf) }, { binding: 4, resource: res(S[a]) }, { binding: 5, resource: res(S[1 - a]) }, { binding: 6, resource: res(V[a]) }, { binding: 7, resource: res(V[1 - a]) }] }));
    const groupRead = [0, 1].map((a) => device.createBindGroup({ layout: layoutRead, entries: [{ binding: 0, resource: res(pBuf) }, { binding: 2, resource: res(metaBuf) }, { binding: 3, resource: res(litBuf) }, { binding: 4, resource: res(S[a]) }, { binding: 8, resource: res(eBuf) }, { binding: 9, resource: res(aBuf) }] }));
    let cur = 0, lost = false, busy = false;
    device.lost.then(() => { lost = true; });

    return {
      cap, C,
      get lost() { return lost; },
      // load(S, used) → the whole signal field as the kernel holds it (C channels a place), put on the card
      load(field, used) { device.queue.writeBuffer(S[cur], 0, field, 0, Math.min(used, cap) * C); },
      // tick(w, substeps) → the wiring goes up, the field takes its substeps and its readings, and everything comes
      // back: { used, S, V, E, amp }, laid out by place. null if the card was lost, is still busy with the tick before,
      // or the body is bigger than the card.
      async tick(w, substeps) {
        if (lost) return null;
        if (busy) return null;
        if (w.used > cap) return null;
        busy = true;
        try {
          const used = w.used;
          device.queue.writeBuffer(pBuf, 0, new Uint32Array([used, C, M.DIFF, M.LEAK, M.VDIFF, M.VLEAK, M.ESH, o.stages - 1]));
          device.queue.writeBuffer(nbBuf, 0, w.nb); device.queue.writeBuffer(metaBuf, 0, w.meta); device.queue.writeBuffer(V[cur], 0, w.v);
          const enc = device.createCommandEncoder(), groups = Math.ceil(used / 64);
          for (let s = 0; s !== substeps; s++) { const pass = enc.beginComputePass(); pass.setPipeline(pipeStep); pass.setBindGroup(0, groupStep[cur]); pass.dispatchWorkgroups(groups); pass.end(); cur = 1 - cur; }
          const pass = enc.beginComputePass(); pass.setPipeline(pipeRead); pass.setBindGroup(0, groupRead[cur]); pass.dispatchWorkgroups(groups); pass.end();
          const sBytes = used * C * 4, row = used * 4;
          enc.copyBufferToBuffer(S[cur], 0, back, 0, sBytes); enc.copyBufferToBuffer(V[cur], 0, back, sBytes, row); enc.copyBufferToBuffer(eBuf, 0, back, sBytes + row, row); enc.copyBufferToBuffer(aBuf, 0, back, sBytes + 2 * row, row);
          device.queue.submit([enc.finish()]);
          await back.mapAsync(GPUMapMode.READ, 0, sBytes + 3 * row);
          const all = new Int32Array(back.getMappedRange(0, sBytes + 3 * row).slice(0));
          back.unmap();
          return { used, S: all.subarray(0, used * C), V: all.subarray(used * C, used * C + used), E: all.subarray(used * C + used, used * C + 2 * used), amp: all.subarray(used * C + 2 * used, used * C + 3 * used) };
        } catch (e) { lost = true; return null; } finally { busy = false; }
      },
      destroy() { for (const b of [pBuf, nbBuf, metaBuf, litBuf, ...S, ...V, eBuf, aBuf, back]) b.destroy(); },
    };
  }
  return { make, WGSL, litTable, WORDS };
})();
