import fs from "fs";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

let inMemoryMode = false;
let seeded = false;

export const isInMemoryMode = () => inMemoryMode;
export const enableInMemoryMode = () => {
  inMemoryMode = true;
};

const collections = new Map();
const modelRegistry = new Map();

const newId = () => new mongoose.Types.ObjectId().toString();

function cloneVal(v) {
  if (v instanceof Date) return new Date(v.getTime());
  if (Array.isArray(v)) return v.map(cloneVal);
  if (v && typeof v === "object") {
    if (v._bsontype === "ObjectId" || v.constructor?.name === "ObjectId") return String(v);
    const out = {};
    for (const [k, val] of Object.entries(v)) out[k] = cloneVal(val);
    return out;
  }
  return v;
}

function eqVal(a, b) {
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
  if (a == null && b == null) return true;
  if (a == null || b == null) return false;
  if (typeof a === "boolean" || typeof b === "boolean") return a === b;
  if (typeof a === "number" && typeof b === "number") return a === b;
  return String(a) === String(b);
}

function cmpVal(a, b) {
  const va = a instanceof Date ? a.getTime() : a;
  const vb = b instanceof Date ? b.getTime() : b;
  if (va < vb) return -1;
  if (va > vb) return 1;
  return 0;
}

function getByPath(obj, path) {
  const parts = path.split(".");
  let cur = obj;
  for (let i = 0; i < parts.length; i++) {
    if (cur == null) return undefined;
    if (Array.isArray(cur)) {
      const rest = parts.slice(i).join(".");
      return cur.map(item => getByPath(item, rest));
    }
    cur = cur[parts[i]];
  }
  return cur;
}

function matchesCondition(val, cond) {
  if (cond instanceof RegExp) {
    if (Array.isArray(val)) return val.some(v => cond.test(String(v ?? "")));
    return cond.test(String(val ?? ""));
  }
  if (cond && typeof cond === "object" && !(cond instanceof Date) && !Array.isArray(cond) && cond._bsontype !== "ObjectId") {
    const keys = Object.keys(cond);
    if (keys.some(k => k.startsWith("$"))) {
      for (const [op, target] of Object.entries(cond)) {
        if (op === "$in") {
          const list = Array.isArray(target) ? target : [];
          if (Array.isArray(val)) {
            if (!val.some(v => list.some(t => eqVal(v, t)))) return false;
          } else if (!list.some(t => eqVal(val, t))) {
            return false;
          }
        } else if (op === "$ne") {
          if (Array.isArray(val)) {
            if (val.some(v => eqVal(v, target))) return false;
          } else if (eqVal(val, target)) {
            return false;
          }
        } else if (op === "$gt") {
          if (val == null || cmpVal(val, target) <= 0) return false;
        } else if (op === "$gte") {
          if (val == null || cmpVal(val, target) < 0) return false;
        } else if (op === "$lt") {
          if (val == null || cmpVal(val, target) >= 0) return false;
        } else if (op === "$lte") {
          if (val == null || cmpVal(val, target) > 0) return false;
        } else if (op === "$regex") {
          const rx = target instanceof RegExp ? target : new RegExp(target, cond.$options || "");
          if (!rx.test(String(val ?? ""))) return false;
        }
      }
      return true;
    }
  }
  if (Array.isArray(val)) return val.some(v => eqVal(v, cond));
  return eqVal(val, cond);
}

function matchesFilter(doc, filter = {}) {
  if (!filter || !Object.keys(filter).length) return true;
  for (const [key, cond] of Object.entries(filter)) {
    if (key === "$or") {
      if (!Array.isArray(cond) || !cond.some(sub => matchesFilter(doc, sub))) return false;
    } else if (key === "$and") {
      if (!Array.isArray(cond) || !cond.every(sub => matchesFilter(doc, sub))) return false;
    } else {
      const val = getByPath(doc, key);
      if (!matchesCondition(val, cond)) return false;
    }
  }
  return true;
}

function applyFieldTransforms(doc, cfg, isCreate) {
  const out = cloneVal(doc);
  if (isCreate && !out._id) out._id = newId();
  if (out._id) out._id = String(out._id);

  if (isCreate && cfg.defaults) {
    for (const [k, def] of Object.entries(cfg.defaults)) {
      if (out[k] === undefined) out[k] = typeof def === "function" ? def() : cloneVal(def);
    }
  }
  for (const f of cfg.trim || []) {
    if (typeof out[f] === "string") out[f] = out[f].trim();
  }
  for (const f of cfg.uppercase || []) {
    if (typeof out[f] === "string") out[f] = out[f].toUpperCase();
  }
  for (const f of cfg.lowercase || []) {
    if (typeof out[f] === "string") out[f] = out[f].toLowerCase();
  }
  const now = new Date();
  if (isCreate && !out.createdAt) out.createdAt = now;
  out.updatedAt = now;
  return out;
}

function checkUnique(store, doc, uniqueFields = []) {
  for (const f of uniqueFields) {
    if (doc[f] === undefined || doc[f] === null) continue;
    const dup = store.find(d => String(d._id) !== String(doc._id) && eqVal(d[f], doc[f]));
    if (dup) {
      const err = new Error(`Duplicate value for ${f}`);
      err.code = 11000;
      throw err;
    }
  }
}

function applyUpdate(doc, update, filter, cfg) {
  let modified = false;
  const target = cloneVal(doc);
  const ops = update && typeof update === "object" ? update : {};
  const hasDollar = Object.keys(ops).some(k => k.startsWith("$"));

  const setField = (path, val) => {
    if (path.includes(".$.")) {
      const [arrField, subField] = path.split(".$.");
      const arr = target[arrField];
      if (!Array.isArray(arr)) return;
      const filterKey = Object.keys(filter || {}).find(k => k.startsWith(`${arrField}.`));
      const matchSub = filterKey ? filterKey.slice(arrField.length + 1) : null;
      const matchVal = filterKey ? filter[filterKey] : undefined;
      const idx = matchSub ? arr.findIndex(item => eqVal(item?.[matchSub], matchSub === "_id" ? matchVal : matchVal)) : -1;
      if (idx >= 0) {
        arr[idx][subField] = cloneVal(val);
        modified = true;
      }
      return;
    }
    target[path] = cloneVal(val);
    modified = true;
  };

  if (!hasDollar) {
    for (const [k, v] of Object.entries(ops)) setField(k, v);
  } else {
    for (const [op, payload] of Object.entries(ops)) {
      if (op === "$set") {
        for (const [k, v] of Object.entries(payload || {})) setField(k, v);
      } else if (op === "$push") {
        for (const [k, v] of Object.entries(payload || {})) {
          if (!Array.isArray(target[k])) target[k] = [];
          if (v && typeof v === "object" && Array.isArray(v.$each)) {
            for (const item of v.$each) target[k].push(cloneVal(item));
          } else {
            target[k].push(cloneVal(v));
          }
          modified = true;
        }
      } else if (op === "$addToSet") {
        for (const [k, v] of Object.entries(payload || {})) {
          if (!Array.isArray(target[k])) target[k] = [];
          if (!target[k].some(item => eqVal(item, v))) {
            target[k].push(cloneVal(v));
            modified = true;
          }
        }
      } else if (op === "$pull") {
        for (const [k, v] of Object.entries(payload || {})) {
          if (Array.isArray(target[k])) {
            const before = target[k].length;
            target[k] = target[k].filter(item => !eqVal(item, v));
            if (target[k].length !== before) modified = true;
          }
        }
      }
    }
    // Also apply any non-$ top-level keys if mixed
    for (const [k, v] of Object.entries(ops)) {
      if (!k.startsWith("$")) setField(k, v);
    }
  }

  return { updated: applyFieldTransforms(target, cfg, false), modified };
}

function projectDoc(doc, selectSpec, hiddenFields = []) {
  if (!doc) return null;
  const out = cloneVal(doc);
  if (!selectSpec) {
    for (const h of hiddenFields) delete out[h];
    return out;
  }
  const tokens = String(selectSpec).trim().split(/\s+/).filter(Boolean);
  if (tokens.every(t => t.startsWith("+") || t.startsWith("-"))) {
    for (const h of hiddenFields) {
      if (!tokens.includes(`+${h}`)) delete out[h];
    }
    for (const t of tokens) {
      if (t.startsWith("-")) delete out[t.slice(1)];
    }
    return out;
  }
  const picked = { _id: out._id };
  for (const t of tokens) {
    const clean = t.replace(/^[+-]/, "");
    if (out[clean] !== undefined) picked[clean] = out[clean];
  }
  return picked;
}

function populateDocs(docs, populates, refs = {}) {
  if (!populates.length) return docs;
  const lookup = (modelName, id, selectFields) => {
    if (!id) return null;
    const refStore = collections.get(modelName) || [];
    const found = refStore.find(d => eqVal(d._id, id));
    if (!found) return null;
    const refCfg = modelRegistry.get(modelName)?.cfg || {};
    return projectDoc(found, selectFields, refCfg.hidden || []);
  };

  for (const doc of docs) {
    if (!doc) continue;
    for (const { path, select } of populates) {
      const modelName = refs[path];
      if (!modelName) continue;
      if (path.includes(".")) {
        const [arrField, subField] = path.split(".");
        if (Array.isArray(doc[arrField])) {
          for (const item of doc[arrField]) {
            if (item && item[subField] != null) {
              item[subField] = lookup(modelName, item[subField], select);
            }
          }
        }
      } else if (doc[path] != null) {
        doc[path] = lookup(modelName, doc[path], select);
      }
    }
  }
  return docs;
}

function attachMethods(doc, cfg, store) {
  if (!doc) return null;
  const wrapped = doc;
  Object.defineProperty(wrapped, "save", {
    enumerable: false,
    configurable: true,
    value: async function () {
      const idx = store.findIndex(d => eqVal(d._id, this._id));
      const existing = idx >= 0 ? store[idx] : {};
      const clean = applyFieldTransforms({ ...existing, ...cloneVal(this) }, cfg, idx < 0);
      checkUnique(store, clean, cfg.unique);
      if (idx >= 0) store[idx] = clean;
      else store.push(clean);
      Object.assign(this, cloneVal(clean));
      return this;
    }
  });
  for (const [name, fn] of Object.entries(cfg.methods || {})) {
    Object.defineProperty(wrapped, name, {
      enumerable: false,
      configurable: true,
      value: fn
    });
  }
  return wrapped;
}

class MemoryQuery {
  constructor(execFn, cfg, store, single = false) {
    this._execFn = execFn;
    this._cfg = cfg;
    this._store = store;
    this._single = single;
    this._select = null;
    this._sort = null;
    this._limit = null;
    this._populates = [];
  }
  select(s) { this._select = s; return this; }
  sort(s) { this._sort = s; return this; }
  limit(n) { this._limit = n; return this; }
  populate(path, select) { this._populates.push({ path, select }); return this; }

  async _run() {
    let res = await this._execFn();
    if (this._single) {
      if (!res) return null;
      let d = projectDoc(res, this._select, this._cfg.hidden || []);
      populateDocs([d], this._populates, this._cfg.refs);
      return attachMethods(d, this._cfg, this._store);
    }
    let list = Array.isArray(res) ? res : [];
    if (this._sort) {
      const entries = Object.entries(this._sort);
      list = [...list].sort((a, b) => {
        for (const [k, dir] of entries) {
          const c = cmpVal(getByPath(a, k), getByPath(b, k));
          if (c !== 0) return c * (dir < 0 ? -1 : 1);
        }
        return 0;
      });
    }
    if (this._limit != null) list = list.slice(0, this._limit);
    list = list.map(d => projectDoc(d, this._select, this._cfg.hidden || []));
    populateDocs(list, this._populates, this._cfg.refs);
    return list.map(d => attachMethods(d, this._cfg, this._store));
  }

  then(resolve, reject) { return this._run().then(resolve, reject); }
  catch(reject) { return this._run().catch(reject); }
  finally(cb) { return this._run().finally(cb); }
}

export function createMemoryModel(name, cfg = {}) {
  if (!collections.has(name)) collections.set(name, []);
  const store = collections.get(name);

  const model = {
    find(filter = {}) {
      return new MemoryQuery(() => store.filter(d => matchesFilter(d, filter)), cfg, store, false);
    },
    findOne(filter = {}) {
      return new MemoryQuery(() => store.find(d => matchesFilter(d, filter)) || null, cfg, store, true);
    },
    findById(id) {
      return new MemoryQuery(() => (id ? store.find(d => eqVal(d._id, id)) || null : null), cfg, store, true);
    },
    async create(data) {
      const doc = applyFieldTransforms(data, cfg, true);
      checkUnique(store, doc, cfg.unique);
      store.push(doc);
      return attachMethods(projectDoc(doc, null, cfg.hidden || []), cfg, store);
    },
    async insertMany(arr) {
      const out = [];
      for (const item of arr) out.push(await model.create(item));
      return out;
    },
    async updateOne(filter, update) {
      const idx = store.findIndex(d => matchesFilter(d, filter));
      if (idx < 0) return { matchedCount: 0, modifiedCount: 0 };
      const { updated, modified } = applyUpdate(store[idx], update, filter, cfg);
      checkUnique(store, updated, cfg.unique);
      store[idx] = updated;
      return { matchedCount: 1, modifiedCount: modified ? 1 : 0 };
    },
    findOneAndUpdate(filter, update, opts = {}) {
      return new MemoryQuery(() => {
        const idx = store.findIndex(d => matchesFilter(d, filter));
        if (idx < 0) return null;
        const before = cloneVal(store[idx]);
        const { updated } = applyUpdate(store[idx], update, filter, cfg);
        checkUnique(store, updated, cfg.unique);
        store[idx] = updated;
        return opts.new === false ? before : updated;
      }, cfg, store, true);
    },
    findByIdAndUpdate(id, update, opts = {}) {
      return model.findOneAndUpdate({ _id: id }, update, opts);
    },
    async findByIdAndDelete(id) {
      const idx = store.findIndex(d => eqVal(d._id, id));
      if (idx < 0) return null;
      const [removed] = store.splice(idx, 1);
      return projectDoc(removed, null, cfg.hidden || []);
    },
    async deleteMany(filter = {}) {
      const before = store.length;
      const kept = store.filter(d => !matchesFilter(d, filter));
      store.length = 0;
      store.push(...kept);
      return { deletedCount: before - kept.length };
    },
    async countDocuments(filter = {}) {
      return store.filter(d => matchesFilter(d, filter)).length;
    },
    async exists(filter = {}) {
      const found = store.find(d => matchesFilter(d, filter));
      return found ? { _id: found._id } : null;
    },
    async aggregate(pipeline = []) {
      let rows = store.map(cloneVal);
      for (const stage of pipeline) {
        if (stage.$match) {
          rows = rows.filter(d => matchesFilter(d, stage.$match));
        } else if (stage.$group) {
          const { _id: idSpec, ...accSpecs } = stage.$group;
          const groups = new Map();
          for (const r of rows) {
            const keyObj = {};
            if (idSpec && typeof idSpec === "object") {
              for (const [k, expr] of Object.entries(idSpec)) {
                const field = String(expr).replace(/^\$/, "");
                keyObj[k] = getByPath(r, field);
              }
            }
            const keyStr = JSON.stringify(keyObj);
            if (!groups.has(keyStr)) {
              const init = { _id: keyObj };
              for (const accKey of Object.keys(accSpecs)) init[accKey] = 0;
              groups.set(keyStr, init);
            }
            const g = groups.get(keyStr);
            for (const [accKey, accExpr] of Object.entries(accSpecs)) {
              if (accExpr && accExpr.$sum != null) g[accKey] += Number(accExpr.$sum) || 0;
            }
          }
          rows = [...groups.values()];
        } else if (stage.$sort) {
          const entries = Object.entries(stage.$sort);
          rows.sort((a, b) => {
            for (const [k, dir] of entries) {
              const c = cmpVal(getByPath(a, k), getByPath(b, k));
              if (c !== 0) return c * (dir < 0 ? -1 : 1);
            }
            return 0;
          });
        }
      }
      return rows;
    },
    ...(cfg.statics || {})
  };

  modelRegistry.set(name, { model, cfg });
  return model;
}

export function withMemoryFallback(mongooseModel, memoryModel) {
  return new Proxy(mongooseModel, {
    get(target, prop) {
      const active = inMemoryMode ? memoryModel : target;
      const val = active[prop];
      return typeof val === "function" ? val.bind(active) : val;
    }
  });
}

export async function seedInMemoryIfEmpty() {
  if (!inMemoryMode || seeded) return;
  seeded = true;
  const Student = modelRegistry.get("Student")?.model;
  const Teacher = modelRegistry.get("Teacher")?.model;
  const Subject = modelRegistry.get("Subject")?.model;
  if (!Student || !Teacher || !Subject) return;

  const data = JSON.parse(fs.readFileSync(new URL("../data/seedData.json", import.meta.url), "utf8"));
  for (const x of data.teachers) {
    if (await Teacher.exists({ teacherId: x.teacherId })) continue;
    const { password, passwordHash, ...rest } = x;
    await Teacher.create({ ...rest, passwordHash: passwordHash || await bcrypt.hash(password, 10) });
  }
  for (const x of data.students) {
    if (await Student.exists({ $or: [{ rollNo: x.rollNo }, { email: x.email }] })) continue;
    const { password, passwordHash, ...rest } = x;
    await Student.create({ ...rest, passwordHash: passwordHash || await bcrypt.hash(password, 10) });
  }
  const allTeachers = await Teacher.find({});
  const bySubject = new Map(allTeachers.map(t => [t.subject, t._id]));
  const fallbackTeacher = allTeachers[0]?._id || null;
  for (const g of data.groups) {
    const tag = (g.rollPrefix || g.course).replace(/[^A-Z0-9]/gi, "").toUpperCase();
    for (const [i, name] of data.subjects[g.course].entries()) {
      const code = `${tag}${g.code}-${101 + i}`;
      if (await Subject.exists({ code })) continue;
      await Subject.create({ name, code, course: g.course, batch: g.batch, teacher: bySubject.get(name) || fallbackTeacher });
    }
  }
  console.log(`[AI Studio] In-memory database seeded (${data.teachers.length} teachers, ${data.students.length} students).`);
}
