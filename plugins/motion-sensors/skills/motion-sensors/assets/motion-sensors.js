/*! @motion-lab/sensors v0.5.0 | MIT License | https://github.com/BoxPistols/motion-lab */
// \0rolldown/runtime.js
var e = Object.defineProperty, t = (t, n) => {
	let r = Object.setPrototypeOf({}, null);
	for (var i in t) e(r, i, {
		get: t[i],
		enumerable: !0
	});
	return n & 1 || e(r, Symbol.toStringTag, { value: "Module" }), n & 2 ? r : Object.preventExtensions(r);
}, n = "0.5.0", r = [
	"primary",
	"secondary",
	"tertiary",
	"menu"
], i = {
	primary: !1,
	secondary: !1,
	tertiary: !1,
	menu: !1
}, a = {
	deadzone: .06,
	sensitivity: 1,
	curve: 1,
	maxTiltDeg: 25,
	smoothing: .35,
	invertX: !1,
	invertY: !1,
	swapXY: !1,
	swingThreshold: .35
}, o = Math.PI / 180, s = (e, t, n) => Math.min(n, Math.max(t, e)), c = [
	1,
	0,
	0,
	0
];
function l(e) {
	let t = Math.hypot(e[0], e[1], e[2], e[3]) || 1;
	return [
		e[0] / t,
		e[1] / t,
		e[2] / t,
		e[3] / t
	];
}
function u(e, t) {
	return [
		e[0] * t[0] - e[1] * t[1] - e[2] * t[2] - e[3] * t[3],
		e[0] * t[1] + e[1] * t[0] + e[2] * t[3] - e[3] * t[2],
		e[0] * t[2] - e[1] * t[3] + e[2] * t[0] + e[3] * t[1],
		e[0] * t[3] + e[1] * t[2] - e[2] * t[1] + e[3] * t[0]
	];
}
var d = (e) => [
	e[0],
	-e[1],
	-e[2],
	-e[3]
];
function f(e, t) {
	let n = Math.hypot(...e) || 1, r = Math.sin(t / 2);
	return [
		Math.cos(t / 2),
		e[0] / n * r,
		e[1] / n * r,
		e[2] / n * r
	];
}
function p(e, t, n) {
	let r = f([
		1,
		0,
		0
	], e), i = f([
		0,
		1,
		0
	], t);
	return l(u(u(f([
		0,
		0,
		1
	], n), i), r));
}
function m(e) {
	let [t, n, r, i] = e;
	return {
		roll: Math.atan2(2 * (t * n + r * i), 1 - 2 * (n * n + r * r)),
		pitch: Math.asin(s(2 * (t * r - i * n), -1, 1)),
		yaw: Math.atan2(2 * (t * i + n * r), 1 - 2 * (r * r + i * i))
	};
}
function h(e, t) {
	let n = u(u(e, [
		0,
		t[0],
		t[1],
		t[2]
	]), d(e));
	return [
		n[1],
		n[2],
		n[3]
	];
}
function g(e) {
	let [t, n, r, i] = e;
	return [
		2 * (n * i - t * r),
		2 * (t * n + r * i),
		t * t - n * n - r * r + i * i
	];
}
function _(e) {
	let t = Math.hypot(...e);
	if (t < 1e-6) return c;
	let [n, r, i] = [
		e[0] / t,
		e[1] / t,
		e[2] / t
	];
	return p(Math.atan2(r, i), Math.atan2(-n, Math.hypot(r, i)), 0);
}
var v = (e) => Math.hypot(e[0], e[1], e[2]), y = class {
	q = [...c];
	beta;
	constructor(e = .08) {
		this.beta = e;
	}
	reset(e = c) {
		this.q = [...e];
	}
	resetFromAccel(e) {
		this.q = _(e);
	}
	update(e, t, n) {
		let [r, i, a, o] = this.q, [s, c, u] = e, d = .5 * (-i * s - a * c - o * u), f = .5 * (r * s + a * u - o * c), p = .5 * (r * c - i * u + o * s), m = .5 * (r * u + i * c - a * s), h = v(t);
		if (h > 1e-6 && Math.abs(h - 1) < .6) {
			let e = t[0] / h, n = t[1] / h, s = t[2] / h, c = 2 * r, l = 2 * i, u = 2 * a, g = 2 * o, _ = 4 * r, v = 4 * i, y = 4 * a, b = 8 * i, ee = 8 * a, x = r * r, S = i * i, C = a * a, w = o * o, T = _ * C + u * e + _ * S - l * n, E = v * w - g * e + 4 * x * i - c * n - v + b * S + b * C + v * s, D = 4 * x * a + c * e + y * w - g * n - y + ee * S + ee * C + y * s, O = 4 * S * o - l * e + 4 * C * o - u * n, k = Math.hypot(T, E, D, O);
			k > 1e-9 && (T /= k, E /= k, D /= k, O /= k, d -= this.beta * T, f -= this.beta * E, p -= this.beta * D, m -= this.beta * O);
		}
		r += d * n, i += f * n, a += p * n, o += m * n, this.q = l([
			r,
			i,
			a,
			o
		]);
	}
	gravity() {
		return g(this.q);
	}
}, b = {
	firstSamples: 600,
	windowSamples: 200,
	maxAbs: 5,
	step: 1,
	hold: 5
}, ee = 1.5, x = class {
	bias = [
		0,
		0,
		0
	];
	calibrated = !1;
	auto = null;
	lastAuto = null;
	sum = [
		0,
		0,
		0
	];
	sumSq = [
		0,
		0,
		0
	];
	count = 0;
	target = 0;
	manual = !1;
	cand = null;
	onDone;
	get collecting() {
		return this.target > 0;
	}
	get collectingManual() {
		return this.target > 0 && this.manual;
	}
	get progress() {
		return this.target > 0 ? this.count / this.target : +!!this.calibrated;
	}
	start(e, t) {
		this.begin(e, !0), this.onDone = t;
	}
	startAuto(e = {}) {
		this.auto = {
			...b,
			...e
		}, this.collecting || this.beginAuto();
	}
	stopAuto() {
		this.auto = null, this.cand = null, this.manual || (this.target = 0);
	}
	push(e) {
		if (this.target > 0) {
			for (let t = 0; t < 3; t++) this.sum[t] += e[t], this.sumSq[t] += e[t] * e[t];
			this.count++, this.count >= this.target && this.finish();
		}
		return [
			e[0] - this.bias[0],
			e[1] - this.bias[1],
			e[2] - this.bias[2]
		];
	}
	reset() {
		this.bias = [
			0,
			0,
			0
		], this.calibrated = !1, this.target = 0, this.manual = !1, this.cand = null, this.lastAuto = null, this.auto && this.beginAuto();
	}
	begin(e, t) {
		this.sum = [
			0,
			0,
			0
		], this.sumSq = [
			0,
			0,
			0
		], this.count = 0, this.target = e, this.manual = t;
	}
	beginAuto() {
		this.auto && (this.begin(this.calibrated ? this.auto.windowSamples : this.auto.firstSamples, !1), this.onDone = void 0);
	}
	finish() {
		let e = this.sum.map((e) => e / this.count), t = this.sumSq.map((t, n) => Math.sqrt(Math.max(0, t / this.count - e[n] * e[n]))), n = t.every((e) => e < ee), r = this.manual, i = this.onDone;
		this.target = 0, this.manual = !1, this.onDone = void 0, r ? (n && (this.bias = e, this.calibrated = !0), this.cand = null, i?.({
			ok: n,
			bias: e,
			std: t
		})) : this.lastAuto = this.decideAuto(e, t, n), this.auto && !this.collecting && this.beginAuto();
	}
	decideAuto(e, t, n) {
		let r = this.auto, i = (e, t) => e.some((e, n) => Math.abs(e - t[n]) > r.step), a = (n) => ({
			ok: n === "accepted",
			bias: e,
			std: t,
			reason: n
		});
		if (!n) return this.cand = null, a("moving");
		if (e.some((e) => Math.abs(e) > r.maxAbs)) return a("too-large");
		if (this.calibrated && i(e, this.bias)) {
			let t = this.cand;
			if (this.cand = {
				v: e,
				n: t && !i(e, t.v) ? t.n + 1 : 1
			}, this.cand.n < r.hold) return a("holding");
		}
		return this.cand = null, this.bias = e, this.calibrated = !0, a("accepted");
	}
}, S = class {
	alpha;
	v = null;
	constructor(e) {
		this.alpha = e;
	}
	next(e) {
		return this.v = this.v === null ? e : this.v + this.alpha * (e - this.v), this.v;
	}
	reset() {
		this.v = null;
	}
}, C = class {
	x;
	y;
	constructor(e) {
		this.x = new S(e), this.y = new S(e);
	}
	set alpha(e) {
		this.x.alpha = e, this.y.alpha = e;
	}
	next(e) {
		return {
			x: this.x.next(e.x),
			y: this.y.next(e.y)
		};
	}
	reset() {
		this.x.reset(), this.y.reset();
	}
};
function w(e, t) {
	let n = Math.hypot(e.x, e.y);
	if (n <= t || n === 0) return {
		x: 0,
		y: 0
	};
	let r = Math.min(1, (n - t) / (1 - t));
	return {
		x: e.x / n * r,
		y: e.y / n * r
	};
}
function T(e, t, n = 1) {
	let r = Math.hypot(e.x, e.y);
	if (r === 0) return e;
	let i = s(r ** +n * t, 0, 1);
	return {
		x: e.x / r * i,
		y: e.y / r * i
	};
}
function E(e, t, n) {
	let r = v(e) || 1, i = e[0] / r, a = e[1] / r, o = Math.asin(s(i, -1, 1)), c = Math.asin(s(a, -1, 1)), l = o, u = c;
	if (t) {
		let e = v(t) || 1;
		l -= Math.asin(s(t[0] / e, -1, 1)), u -= Math.asin(s(t[1] / e, -1, 1));
	}
	return {
		x: s(l / n, -1, 1),
		y: s(u / n, -1, 1)
	};
}
var D = (e) => [
	e[0] * o,
	e[1] * o,
	e[2] * o
], O = 20, k = 6, te = class {
	state = {
		speed: 0,
		dir: {
			x: 0,
			y: 0
		},
		active: !1,
		hit: !1,
		peak: 0
	};
	prevPointer = null;
	prevT = 0;
	peak = 0;
	peakDir = {
		x: 0,
		y: 0
	};
	cooldownMs = 250;
	lastHit = -1e400;
	armed = !0;
	reset() {
		this.prevPointer = null, this.peak = 0, this.armed = !0, this.state = {
			speed: 0,
			dir: {
				x: 0,
				y: 0
			},
			active: !1,
			hit: !1,
			peak: 0
		};
	}
	update(e, t, n) {
		let r = 0, i = {
			x: 0,
			y: 0
		};
		if (e.swingSpeed !== void 0) r = e.swingSpeed;
		else if (e.angularVelocity) {
			let [t, n, a] = e.angularVelocity;
			r = Math.hypot(t, n, a) / 20;
			let o = Math.hypot(a, t) || 1;
			i = {
				x: -a / o,
				y: -t / o
			};
		} else if (e.pointer) {
			if (this.prevPointer && t > this.prevT) {
				let n = (t - this.prevT) / 1e3, a = (e.pointer.x - this.prevPointer.x) / n, o = (e.pointer.y - this.prevPointer.y) / n, s = Math.hypot(a, o);
				r = s / 6, i = s > 0 ? {
					x: a / s,
					y: o / s
				} : i;
			}
			this.prevPointer = { ...e.pointer };
		}
		this.prevT = t, r = Math.max(0, Math.min(1, r));
		let a = !1, o = 0, s = r >= n;
		return s || (this.armed = !0), s && this.armed && r > this.peak && (this.peak = r, this.peakDir = i), this.peak > 0 && (r < this.peak * .8 || !s) && (t - this.lastHit > this.cooldownMs && (a = !0, o = this.peak, i = this.peakDir, this.lastHit = t), this.peak = 0, s && (this.armed = !1)), this.state = {
			speed: r,
			dir: i,
			active: s,
			hit: a,
			peak: o
		}, this.state;
	}
}, ne = (e) => typeof e.sources == "function" && !("read" in e), re = class {
	settings;
	activeId = "auto";
	version = 0;
	entries = [];
	unsubs = /* @__PURE__ */ new Map();
	listeners = /* @__PURE__ */ new Set();
	lp;
	prevButtons = { ...i };
	swing = new te();
	lastSourceId = null;
	storageKey;
	now;
	constructor(e = {}) {
		if (this.storageKey = e.storageKey === void 0 ? null : e.storageKey, this.now = e.now ?? (() => typeof performance < "u" ? performance.now() : Date.now()), this.settings = {
			...a,
			...e.settings
		}, this.storageKey) try {
			let e = JSON.parse(globalThis.localStorage?.getItem(this.storageKey) ?? "null");
			e && (this.settings = {
				...this.settings,
				...e.settings
			}, this.activeId = e.activeId ?? "auto");
		} catch {}
		this.lp = new C(this.settings.smoothing);
	}
	subscribe = (e) => (this.listeners.add(e), () => {
		this.listeners.delete(e);
	});
	getVersion = () => this.version;
	changed(e = !1) {
		if (this.version++, e && this.storageKey) try {
			globalThis.localStorage?.setItem(this.storageKey, JSON.stringify({
				settings: this.settings,
				activeId: this.activeId
			}));
		} catch {}
		for (let e of this.listeners) e();
	}
	use(e) {
		let t = ne(e) ? {
			type: "provider",
			provider: e
		} : {
			type: "plugin",
			plugin: e
		};
		this.entries.push(t);
		let n = t.type === "provider" ? t.provider.subscribe : t.plugin.subscribe?.bind(t.plugin);
		return n && this.unsubs.set(t, n(() => this.changed())), this.changed(), () => {
			this.unsubs.get(t)?.(), this.unsubs.delete(t), this.entries = this.entries.filter((e) => e !== t), this.changed();
		};
	}
	all() {
		return this.entries.flatMap((e) => e.type === "plugin" ? [e.plugin] : e.provider.sources());
	}
	sources() {
		return this.all().filter((e) => e.isSupported().ok && e.isAvailable()).sort((e, t) => t.priority - e.priority);
	}
	find(e) {
		return this.all().find((t) => t.id === e) ?? null;
	}
	activeSource() {
		let e = this.sources();
		return this.activeId === "auto" ? e[0] ?? null : e.find((e) => e.id === this.activeId) ?? null;
	}
	setActive(e) {
		this.activeId = e, this.resetFilters(), this.changed(!0);
	}
	update(e) {
		this.settings = {
			...this.settings,
			...e
		}, this.lp.alpha = this.settings.smoothing, this.changed(!0);
	}
	setNeutral() {
		this.activeSource()?.setNeutral?.(), this.resetFilters(), this.changed();
	}
	feedback(e, t) {
		this.activeSource()?.feedback?.(e, t);
	}
	resetFilters() {
		this.lp.reset(), this.swing.reset();
	}
	poll() {
		let e = this.settings, t = this.now(), n = this.activeSource();
		(n?.id ?? null) !== this.lastSourceId && (this.lastSourceId = n?.id ?? null, this.resetFilters());
		let a = n?.read({
			settings: e,
			now: t
		}) ?? null, o = a?.tilt ?? {
			x: 0,
			y: 0
		};
		e.swapXY && (o = {
			x: o.y,
			y: o.x
		}), e.invertX && (o = {
			...o,
			x: -o.x
		}), e.invertY && (o = {
			...o,
			y: -o.y
		});
		let s = w(o, e.deadzone);
		s = T(s, e.sensitivity, e.curve), this.lp.alpha = e.smoothing, s = this.lp.next(s);
		let c = {
			...i,
			...a?.buttons
		}, l = { ...i }, u = { ...i };
		for (let e of r) l[e] = c[e] && !this.prevButtons[e], u[e] = !c[e] && this.prevButtons[e];
		this.prevButtons = c;
		let d = this.swing.update({
			swingSpeed: a?.swingSpeed,
			angularVelocity: a?.angularVelocity,
			pointer: a?.pointer
		}, t, e.swingThreshold);
		return {
			sourceId: n?.id ?? null,
			sourceLabel: n?.label ?? "なし",
			kind: n?.kind ?? null,
			capabilities: n?.capabilities ?? [],
			t,
			tilt: s,
			rawTilt: o,
			stick: a?.stick ? w(a.stick, e.deadzone) : {
				x: 0,
				y: 0
			},
			buttons: c,
			pressed: l,
			released: u,
			orientation: a?.orientation ?? null,
			angularVelocity: a?.angularVelocity ?? null,
			acceleration: a?.acceleration ?? null,
			pointer: a?.pointer ?? null,
			swing: d,
			confidence: a ? a.confidence ?? 1 : 0
		};
	}
};
function ie(e) {
	return new re(e);
}
// src/core/lateralAim.ts
var ae = {
	rangeDeg: 30,
	swingDeg: 400,
	settleMs: 250,
	deadbandDeg: 3,
	gravityAlpha: .02
}, oe = .05, se = class {
	options;
	gravity = null;
	yaw = 0;
	lastT = null;
	lastSwingAt = -1e400;
	constructor(e = {}) {
		this.options = {
			...ae,
			...e
		};
	}
	reset() {
		this.gravity = null, this.lastT = null, this.lastSwingAt = -1e400, this.yaw = 0;
	}
	recenter() {
		this.yaw = 0;
	}
	push(e, t, n) {
		let r = this.options, i = this.lastT === null ? 0 : Math.min(oe, Math.max(0, (e - this.lastT) / 1e3));
		this.lastT = e, Math.hypot(n[0], n[1], n[2]) > r.swingDeg && (this.lastSwingAt = e);
		let a = e - this.lastSwingAt < r.settleMs;
		if (!this.gravity) this.gravity = [
			t[0],
			t[1],
			t[2]
		];
		else if (!a) for (let e = 0; e < 3; e++) this.gravity[e] += r.gravityAlpha * (t[e] - this.gravity[e]);
		let o = this.gravity, s = Math.hypot(o[0], o[1], o[2]), c = s > 1e-6 ? (n[0] * o[0] + n[1] * o[1] + n[2] * o[2]) / s : 0;
		!a && Math.abs(c) > r.deadbandDeg && (this.yaw += c * i);
		let l = Math.max(-1, Math.min(1, -this.yaw / r.rangeDeg));
		return {
			t: e,
			yawDeg: this.yaw,
			position: l,
			rate: c,
			frozen: a
		};
	}
};
function ce(e, t = {}) {
	let n = new se(t);
	return e.map((e) => n.push(e[0], [
		e[1],
		e[2],
		e[3]
	], [
		e[4],
		e[5],
		e[6]
	]));
}
// src/core/imuRecording.ts
function le(e) {
	let t = e;
	if (!t || typeof t != "object") throw Error("記録の形式ではありません（オブジェクトではありません）");
	if (t.v !== 1) throw Error(`記録の形式のバージョンが違います（v: ${String(t.v)}）`);
	if (!Array.isArray(t.samples) || t.samples.length === 0) throw Error("サンプルが入っていません");
	let n = t.samples.findIndex((e) => !Array.isArray(e) || e.length !== 7 || e.some((e) => typeof e != "number" || !Number.isFinite(e)));
	if (n >= 0) throw Error(`${n + 1}件目のサンプルが、7つの数の並びになっていません`);
	return {
		v: 1,
		kind: String(t.kind ?? "unknown"),
		note: t.note,
		sampleDt: typeof t.sampleDt == "number" ? t.sampleDt : .005,
		samples: t.samples
	};
}
// src/core/orientation.ts
function ue(e, t, n) {
	let r = E(g(e), t, n * o);
	return {
		x: s(-r.x, -1, 1),
		y: s(r.y, -1, 1)
	};
}
function de(e, t, n) {
	let r = f([
		0,
		0,
		1
	], e * o), i = f([
		1,
		0,
		0
	], t * o), a = f([
		0,
		1,
		0
	], n * o);
	return u(u(r, i), a);
}
var fe = (e) => [
	e[3],
	e[0],
	e[1],
	e[2]
], pe = class {
	windowMs;
	burstGapMs;
	latest = null;
	last = 0;
	t0 = 0;
	n = 0;
	max = 0;
	burst = 0;
	constructor(e = 2e3, t = 3) {
		this.windowMs = e, this.burstGapMs = t;
	}
	push(e) {
		if (this.last) {
			let t = e - this.last;
			this.n++, this.max = Math.max(this.max, t), t < this.burstGapMs && this.burst++;
		} else this.t0 = e;
		this.last = e;
		let t = e - this.t0;
		t >= this.windowMs && this.n && (this.latest = {
			ms: t,
			n: this.n,
			perSec: this.n * 1e3 / t,
			maxGapMs: this.max,
			burstRatio: this.burst / this.n
		}, this.t0 = e, this.n = 0, this.max = 0, this.burst = 0);
	}
	reset() {
		this.latest = null, this.last = this.t0 = this.n = this.max = this.burst = 0;
	}
}, me = class {
	stillGyroDeg;
	gravityTolerance;
	n = 0;
	sum = 0;
	rejected = 0;
	constructor(e = 3, t = .6) {
		this.stillGyroDeg = e, this.gravityTolerance = t;
	}
	push(e, t) {
		if (Math.hypot(t[0], t[1], t[2]) >= this.stillGyroDeg) return;
		let n = Math.hypot(e[0], e[1], e[2]);
		this.n++, this.sum += n, Math.abs(n - 1) >= this.gravityTolerance && this.rejected++;
	}
	get stats() {
		return {
			samples: this.n,
			magnitude: this.n ? this.sum / this.n : 0,
			gravityRejectedRatio: this.n ? this.rejected / this.n : 0
		};
	}
	reset() {
		this.n = this.sum = this.rejected = 0;
	}
}, A = class {
	capacity;
	buf = [];
	start = 0;
	constructor(e) {
		this.capacity = e;
	}
	push(e) {
		this.buf.length < this.capacity ? this.buf.push(e) : (this.buf[this.start] = e, this.start = (this.start + 1) % this.capacity);
	}
	get length() {
		return this.buf.length;
	}
	toArray() {
		return this.buf.length < this.capacity ? this.buf.slice() : [...this.buf.slice(this.start), ...this.buf.slice(0, this.start)];
	}
	latest(e) {
		return this.toArray().slice(-e).reverse();
	}
	last() {
		if (this.buf.length !== 0) return this.buf.length < this.capacity ? this.buf[this.buf.length - 1] : this.buf[(this.start + this.capacity - 1) % this.capacity];
	}
	clear() {
		this.buf = [], this.start = 0;
	}
}, he = {
	left: ["ArrowLeft", "KeyA"],
	right: ["ArrowRight", "KeyD"],
	up: ["ArrowUp", "KeyW"],
	down: ["ArrowDown", "KeyS"],
	primary: ["Space", "Enter"],
	secondary: [
		"ShiftLeft",
		"ShiftRight",
		"Escape"
	],
	tertiary: ["KeyE"],
	menu: ["KeyP", "Tab"]
};
function ge(e = {}) {
	let t = {
		...he,
		...e.keys
	}, n = /* @__PURE__ */ new Set(), r = e.target ?? (typeof window < "u" ? window : void 0), i = (e) => {
		let t = e, r = t.target?.tagName;
		r !== "INPUT" && r !== "TEXTAREA" && r !== "SELECT" && n.add(t.code);
	}, a = (e) => n.delete(e.code), o = () => n.clear();
	r?.addEventListener("keydown", i), r?.addEventListener("keyup", a), r?.addEventListener("blur", o);
	let s = (e) => e.some((e) => n.has(e));
	return {
		id: "keyboard",
		kind: "keyboard",
		label: "キーボード",
		capabilities: [
			"tilt",
			"stick",
			"buttons"
		],
		priority: 0,
		isSupported: () => ({ ok: !!r }),
		isAvailable: () => !!r,
		status: () => ({ status: "connected" }),
		describe: () => "矢印キー / WASD で傾き、Space で決定、Shift でキャンセル",
		read() {
			let e = {
				x: +!!s(t.right) - !!s(t.left),
				y: +!!s(t.down) - !!s(t.up)
			};
			return {
				tilt: e,
				stick: e,
				buttons: {
					primary: s(t.primary),
					secondary: s(t.secondary),
					tertiary: s(t.tertiary),
					menu: s(t.menu)
				}
			};
		},
		dispose() {
			r?.removeEventListener("keydown", i), r?.removeEventListener("keyup", a), r?.removeEventListener("blur", o);
		}
	};
}
// src/plugins/gamepad.ts
function _e(e) {
	let t = () => typeof navigator < "u" ? navigator.getGamepads?.()[e] ?? null : null;
	return {
		id: `gamepad-${e}`,
		kind: "gamepad",
		get label() {
			return `Gamepad ${e + 1}: ${(t()?.id ?? "").slice(0, 36)}`;
		},
		capabilities: [
			"tilt",
			"stick",
			"buttons",
			"rumble"
		],
		priority: 20,
		isSupported: () => ({ ok: typeof navigator < "u" && "getGamepads" in navigator }),
		isAvailable: () => !!t()?.connected,
		status: () => ({ status: t() ? "connected" : "idle" }),
		describe: () => "左スティックで傾き、A(0)で決定、B(1)でキャンセル、Start(9)でメニュー",
		read() {
			let e = t();
			if (!e) return null;
			let n = {
				x: e.axes[0] ?? 0,
				y: e.axes[1] ?? 0
			}, r = (t) => !!e.buttons[t]?.pressed;
			return {
				tilt: n,
				stick: n,
				buttons: {
					primary: r(0),
					secondary: r(1),
					tertiary: r(2),
					menu: r(9)
				}
			};
		},
		feedback(e, n) {
			(t()?.vibrationActuator)?.playEffect?.("dual-rumble", {
				duration: n,
				strongMagnitude: e,
				weakMagnitude: e
			})?.catch(() => void 0);
		}
	};
}
function ve() {
	let e = /* @__PURE__ */ new Map();
	return {
		id: "gamepads",
		sources() {
			let t = typeof navigator < "u" && navigator.getGamepads ? navigator.getGamepads() : [], n = [];
			for (let r of t) r && (e.has(r.index) || e.set(r.index, _e(r.index)), n.push(e.get(r.index)));
			return n;
		},
		subscribe(e) {
			return typeof window > "u" ? () => void 0 : (window.addEventListener("gamepadconnected", e), window.addEventListener("gamepaddisconnected", e), () => {
				window.removeEventListener("gamepadconnected", e), window.removeEventListener("gamepaddisconnected", e);
			});
		}
	};
}
var j = new class {
	state = "idle";
	orientation = {
		alpha: null,
		beta: null,
		gamma: null,
		absolute: !1
	};
	motion = {
		accel: null,
		accelG: null,
		rotationRate: null,
		interval: 0
	};
	orientationEvents = 0;
	motionEvents = 0;
	lastEventAt = 0;
	version = 0;
	error = "";
	listening = !1;
	listeners = /* @__PURE__ */ new Set();
	subscribe = (e) => (this.listeners.add(e), () => {
		this.listeners.delete(e);
	});
	getVersion = () => this.version;
	changed() {
		this.version++;
		for (let e of this.listeners) e();
	}
	get supported() {
		return typeof window < "u" && ("DeviceOrientationEvent" in window || "DeviceMotionEvent" in window);
	}
	get needsPermission() {
		return typeof window.DeviceOrientationEvent?.requestPermission == "function";
	}
	async request() {
		if (!window.isSecureContext) return this.state = "insecure", this.error = "センサーはHTTPSでしか使えません。pnpm dev:https で起動し、https:// で開いてください。", this.changed(), this.state;
		if (!this.supported) return this.state = "unsupported", this.changed(), this.state;
		try {
			if (this.needsPermission) {
				let e = window.DeviceOrientationEvent, t = window.DeviceMotionEvent, n = await e.requestPermission(), r = typeof t?.requestPermission == "function" ? await t.requestPermission() : "granted";
				this.state = n === "granted" && r === "granted" ? "granted" : "denied";
			} else this.state = "granted";
		} catch (e) {
			this.state = "denied", this.error = e.message;
		}
		return this.state === "granted" && this.listen(), this.changed(), this.state;
	}
	listen() {
		this.listening || (this.listening = !0, window.addEventListener("deviceorientation", (e) => {
			this.orientation = {
				alpha: e.alpha,
				beta: e.beta,
				gamma: e.gamma,
				absolute: e.absolute
			}, this.orientationEvents++, this.lastEventAt = performance.now(), this.version++;
		}), window.addEventListener("devicemotion", (e) => {
			let t = (e) => e && e.x !== null ? [
				e.x ?? 0,
				e.y ?? 0,
				e.z ?? 0
			] : null, n = e.rotationRate;
			this.motion = {
				accel: t(e.acceleration),
				accelG: t(e.accelerationIncludingGravity),
				rotationRate: n && n.alpha !== null ? [
					n.alpha ?? 0,
					n.beta ?? 0,
					n.gamma ?? 0
				] : null,
				interval: e.interval
			}, this.motionEvents++, this.lastEventAt = performance.now(), this.version++;
		}));
	}
	get live() {
		return this.lastEventAt > 0 && performance.now() - this.lastEventAt < 1e3;
	}
}();
function ye() {
	return ((screen.orientation?.angle ?? window.orientation ?? 0) % 360 + 360) % 360;
}
function M(e, t, n = ye()) {
	switch (n) {
		case 90: return {
			x: e,
			y: -t
		};
		case 180: return {
			x: -t,
			y: -e
		};
		case 270: return {
			x: -e,
			y: t
		};
		default: return {
			x: t,
			y: e
		};
	}
}
// src/plugins/deviceMotion.ts
function be() {
	let e = null, t = !1;
	return typeof window < "u" && (window.addEventListener("pointerdown", (e) => {
		e.target?.closest?.("[data-tap-surface]") && (t = !0);
	}), window.addEventListener("pointerup", () => t = !1), window.addEventListener("pointercancel", () => t = !1)), {
		id: "device-motion",
		kind: "phone",
		label: "この端末のセンサー",
		capabilities: [
			"tilt",
			"orientation",
			"angularVelocity",
			"acceleration",
			"buttons",
			"swing"
		],
		priority: 30,
		isSupported: () => typeof window > "u" ? {
			ok: !1,
			reason: "ブラウザ外です"
		} : window.isSecureContext ? j.supported ? { ok: !0 } : {
			ok: !1,
			reason: "センサーのAPIがありません"
		} : {
			ok: !1,
			reason: "HTTPSで開く必要があります"
		},
		isAvailable: () => j.state === "granted" && j.orientation.beta !== null,
		status: () => ({
			status: j.state === "granted" ? "connected" : j.state === "denied" ? "error" : j.state === "unsupported" || j.state === "insecure" ? "unsupported" : "idle",
			message: j.error || void 0
		}),
		connect: async () => {
			await j.request();
		},
		subscribe: (e) => j.subscribe(e),
		describe: () => "端末を寝かせて傾ける。画面タップで決定。振ると swing が出る",
		read({ settings: n }) {
			let r = j.orientation;
			if (r.beta === null || r.gamma === null) return null;
			let i = M(r.beta, r.gamma), a = e ?? {
				x: 0,
				y: 0
			}, s = n.maxTiltDeg, c = (e) => Math.max(-1, Math.min(1, e)), l = j.motion;
			return {
				tilt: {
					x: c((i.x - a.x) / s),
					y: c((i.y - a.y) / s)
				},
				orientation: de(r.alpha ?? 0, r.beta, r.gamma),
				angularVelocity: l.rotationRate ? [
					l.rotationRate[1] * o,
					l.rotationRate[2] * o,
					l.rotationRate[0] * o
				] : void 0,
				acceleration: l.accelG ? [
					l.accelG[0] / 9.80665,
					l.accelG[1] / 9.80665,
					l.accelG[2] / 9.80665
				] : void 0,
				buttons: { primary: t }
			};
		},
		setNeutral() {
			let t = j.orientation;
			t.beta !== null && t.gamma !== null && (e = M(t.beta, t.gamma));
		},
		hasNeutral: () => e !== null,
		feedback(e, t) {
			typeof navigator < "u" && navigator.vibrate && e > .05 && navigator.vibrate(t);
		}
	};
}
// src/plugins/shared.ts
var xe = (e) => g(e), N = 1406, P = {
	JOYCON_L: 8198,
	JOYCON_R: 8199,
	PRO_CONTROLLER: 8201,
	CHARGING_GRIP: 8206
};
function Se(e) {
	switch (e) {
		case P.JOYCON_L: return "joycon-left";
		case P.JOYCON_R: return "joycon-right";
		case P.PRO_CONTROLLER: return "pro";
		default: return "unknown";
	}
}
var Ce = {
	"joycon-left": "Joy-Con (L)",
	"joycon-right": "Joy-Con (R)",
	pro: "Proコントローラー",
	unknown: "不明なデバイス"
}, F = {
	RUMBLE_AND_SUBCOMMAND: 1,
	RUMBLE_ONLY: 16
}, I = {
	SUBCOMMAND_REPLY: 33,
	FULL: 48,
	NFC_IR: 49,
	SIMPLE_HID: 63
}, we = {
	33: "サブコマンド応答",
	48: "標準フル（IMU付き）",
	49: "NFC/IR",
	63: "簡易HID"
}, L = {
	REQUEST_DEVICE_INFO: 2,
	SET_INPUT_REPORT_MODE: 3,
	SPI_FLASH_READ: 16,
	SET_PLAYER_LIGHTS: 48,
	SET_HOME_LIGHT: 56,
	ENABLE_IMU: 64,
	SET_IMU_SENSITIVITY: 65,
	ENABLE_VIBRATION: 72
}, Te = {
	2: "デバイス情報の要求",
	3: "入力レポートモードの設定",
	16: "SPIフラッシュ読み出し",
	48: "プレイヤーランプ",
	56: "HOMEランプ",
	64: "IMUの有効化",
	65: "IMU感度の設定",
	72: "振動の有効化"
}, R = {
	SERIAL_NUMBER: 24576,
	FACTORY_IMU_CAL: 24608,
	FACTORY_STICK_L_CAL: 24637,
	FACTORY_STICK_R_CAL: 24646,
	BODY_COLOR: 24656,
	USER_STICK_L_CAL: 32784,
	USER_STICK_R_CAL: 32795,
	USER_IMU_CAL: 32806
}, z = [178, 161], Ee = [
	0,
	1,
	64,
	64,
	0,
	1,
	64,
	64
], B = [
	{
		name: "Y",
		byte: 2,
		mask: 1,
		side: "R"
	},
	{
		name: "X",
		byte: 2,
		mask: 2,
		side: "R"
	},
	{
		name: "B",
		byte: 2,
		mask: 4,
		side: "R"
	},
	{
		name: "A",
		byte: 2,
		mask: 8,
		side: "R"
	},
	{
		name: "SR(R)",
		byte: 2,
		mask: 16,
		side: "R"
	},
	{
		name: "SL(R)",
		byte: 2,
		mask: 32,
		side: "R"
	},
	{
		name: "R",
		byte: 2,
		mask: 64,
		side: "R"
	},
	{
		name: "ZR",
		byte: 2,
		mask: 128,
		side: "R"
	},
	{
		name: "Minus",
		byte: 3,
		mask: 1,
		side: "shared"
	},
	{
		name: "Plus",
		byte: 3,
		mask: 2,
		side: "shared"
	},
	{
		name: "RStick",
		byte: 3,
		mask: 4,
		side: "shared"
	},
	{
		name: "LStick",
		byte: 3,
		mask: 8,
		side: "shared"
	},
	{
		name: "Home",
		byte: 3,
		mask: 16,
		side: "shared"
	},
	{
		name: "Capture",
		byte: 3,
		mask: 32,
		side: "shared"
	},
	{
		name: "Down",
		byte: 4,
		mask: 1,
		side: "L"
	},
	{
		name: "Up",
		byte: 4,
		mask: 2,
		side: "L"
	},
	{
		name: "Right",
		byte: 4,
		mask: 4,
		side: "L"
	},
	{
		name: "Left",
		byte: 4,
		mask: 8,
		side: "L"
	},
	{
		name: "SR(L)",
		byte: 4,
		mask: 16,
		side: "L"
	},
	{
		name: "SL(L)",
		byte: 4,
		mask: 32,
		side: "L"
	},
	{
		name: "L",
		byte: 4,
		mask: 64,
		side: "L"
	},
	{
		name: "ZL",
		byte: 4,
		mask: 128,
		side: "L"
	}
];
// src/joycon/protocol.ts
function V(e) {
	return e instanceof Uint8Array ? e : e instanceof DataView ? new Uint8Array(e.buffer, e.byteOffset, e.byteLength) : e instanceof ArrayBuffer ? new Uint8Array(e) : Uint8Array.from(e);
}
function De(e, t = " ") {
	return Array.from(e, (e) => e.toString(16).padStart(2, "0")).join(t);
}
function H(e) {
	return "0x" + e.toString(16).padStart(2, "0").toUpperCase();
}
function Oe(e) {
	let t = e.replace(/0x/gi, " ").split(/[\s,:]+/).filter(Boolean), n = (t.length === 1 && t[0].length > 2 ? t[0].match(/.{1,2}/g) ?? [] : t).map((e) => {
		let t = Number.parseInt(e, 16);
		if (Number.isNaN(t) || t < 0 || t > 255) throw Error(`16進数として読めません: "${e}"`);
		return t;
	});
	return Uint8Array.from(n);
}
var U = (e, t) => {
	let n = t << 8 | e;
	return n & 32768 ? n - 65536 : n;
};
function ke(e, t, n = [], r = Ee) {
	let i = /* @__PURE__ */ new Uint8Array(48);
	return i[0] = e & 15, i.set(Array.from(r).slice(0, 8), 1), i[9] = t & 255, i.set(Array.from(n).slice(0, 38), 10), i;
}
function Ae(e, t) {
	let n = /* @__PURE__ */ new Uint8Array(48);
	return n[0] = e & 15, n.set(Array.from(t).slice(0, 8), 1), n;
}
function je(e, t) {
	if (t < 1 || t > 29) throw RangeError("SPI読み出しは1〜29バイトです");
	return [
		e & 255,
		e >> 8 & 255,
		e >> 16 & 255,
		e >> 24 & 255,
		t
	];
}
function W(e, t, n) {
	let r = (e, t, n) => Math.min(n, Math.max(t, e)), i = (e) => Math.round(Math.log2(e / 10) * 32), a = i(r(e, 82, 1252)), o = i(r(t, 41, 626)), s = (a - 96) * 4, c = o - 64, l = Math.min(1, Math.max(0, n)), u;
	u = l === 0 ? 0 : l > .23 ? Math.log2(l * 8.7) * 32 : l > .12 ? Math.log2(l * 17) * 16 : l / .12 * Math.log2(2.04) * 16, u = Math.min(100, Math.max(0, Math.round(u)));
	let d = u * 2, f = Math.floor(u / 2) + 64;
	return [
		s & 255,
		d + (s >> 8 & 255) & 255,
		c + (f >> 8 & 255) & 255,
		f & 255
	];
}
function Me(e, t, n) {
	return {
		x: e | (t & 15) << 8,
		y: t >> 4 | n << 4
	};
}
function Ne(e, t, n) {
	let r = [
		0,
		0,
		e,
		t,
		n
	], i = {};
	for (let e of B) i[e.name] = (r[e.byte] & e.mask) !== 0;
	return i;
}
function Pe(e) {
	let t = e[1] >> 4;
	return {
		timer: e[0],
		batteryLevel: t & 14,
		charging: (t & 1) == 1,
		connectionInfo: e[1] & 15,
		buttonBytes: [
			e[2],
			e[3],
			e[4]
		],
		buttons: Ne(e[2], e[3], e[4]),
		leftStick: Me(e[5], e[6], e[7]),
		rightStick: Me(e[8], e[9], e[10]),
		vibratorReport: e[11]
	};
}
function Fe(e, t = 12) {
	let n = [];
	for (let r = 0; r < 3; r++) {
		let i = t + r * 12;
		if (i + 12 > e.length) break;
		n.push({
			accel: [
				U(e[i], e[i + 1]),
				U(e[i + 2], e[i + 3]),
				U(e[i + 4], e[i + 5])
			],
			gyro: [
				U(e[i + 6], e[i + 7]),
				U(e[i + 8], e[i + 9]),
				U(e[i + 10], e[i + 11])
			]
		});
	}
	return n;
}
function Ie(e, t) {
	let n = V(t);
	return (e === I.FULL || e === I.NFC_IR) && n.length >= 12 ? {
		type: "full",
		reportId: e,
		...Pe(n),
		imu: Fe(n)
	} : e === I.SUBCOMMAND_REPLY && n.length >= 14 ? {
		type: "subcommand-reply",
		reportId: e,
		...Pe(n),
		ack: n[12],
		subcommand: n[13],
		reply: n.slice(14)
	} : e === I.SIMPLE_HID && n.length >= 3 ? {
		type: "simple",
		reportId: e,
		buttonBytes: [n[0], n[1]],
		hat: n[2] & 15
	} : {
		type: "unknown",
		reportId: e,
		length: n.length
	};
}
var Le = (e) => !!(e & 128);
function Re(e) {
	let t = e[2] === 1 ? "Joy-Con (L)" : e[2] === 2 ? "Joy-Con (R)" : e[2] === 3 ? "Proコントローラー" : `不明(${e[2]})`;
	return {
		firmware: `${e[0]}.${e[1].toString(16).padStart(2, "0")}`,
		type: e[2],
		typeLabel: t,
		mac: De(e.slice(4, 10), ":").toUpperCase(),
		useSpiColors: e[11] === 1
	};
}
function ze(e) {
	let t = (e[0] | e[1] << 8 | e[2] << 16 | e[3] << 24) >>> 0, n = e[4];
	return {
		address: t,
		length: n,
		data: e.slice(5, 5 + n)
	};
}
var Be = {
	xCenter: 2048,
	yCenter: 2048,
	xMax: 1400,
	yMax: 1400,
	xMin: 1400,
	yMin: 1400
};
function Ve(e) {
	return [
		e[1] << 8 & 3840 | e[0],
		e[2] << 4 | e[1] >> 4,
		e[4] << 8 & 3840 | e[3],
		e[5] << 4 | e[4] >> 4,
		e[7] << 8 & 3840 | e[6],
		e[8] << 4 | e[7] >> 4
	];
}
function He(e) {
	let t = [];
	for (let n = 0; n < 6; n += 2) {
		let r = e[n] & 4095, i = e[n + 1] & 4095;
		t.push(r & 255, r >> 8 & 15 | (i & 15) << 4, i >> 4 & 255);
	}
	return t;
}
var Ue = (e) => Array.from(e).every((e) => e === 255);
function G(e, t) {
	if (e.length < 9 || Ue(e)) return null;
	let n = Ve(e);
	return t === "L" ? {
		xMax: n[0],
		yMax: n[1],
		xCenter: n[2],
		yCenter: n[3],
		xMin: n[4],
		yMin: n[5]
	} : {
		xCenter: n[0],
		yCenter: n[1],
		xMin: n[2],
		yMin: n[3],
		xMax: n[4],
		yMax: n[5]
	};
}
function We(e, t) {
	return He(t === "L" ? [
		e.xMax,
		e.yMax,
		e.xCenter,
		e.yCenter,
		e.xMin,
		e.yMin
	] : [
		e.xCenter,
		e.yCenter,
		e.xMin,
		e.yMin,
		e.xMax,
		e.yMax
	]);
}
function Ge(e, t) {
	let n = (e, t, n, r) => {
		let i = e - t, a = i >= 0 ? i / Math.max(1, n) : i / Math.max(1, r);
		return Math.max(-1, Math.min(1, a));
	};
	return {
		x: n(e.x, t.xCenter, t.xMax, t.xMin),
		y: n(e.y, t.yCenter, t.yMax, t.yMin)
	};
}
var K = {
	accelOrigin: [
		0,
		0,
		0
	],
	accelSensitivity: [
		16384,
		16384,
		16384
	],
	gyroOrigin: [
		0,
		0,
		0
	],
	gyroSensitivity: [
		13371,
		13371,
		13371
	]
};
function Ke(e) {
	if (e.length < 24 || Ue(e)) return null;
	let t = [];
	for (let n = 0; n < 12; n++) t.push(U(e[n * 2], e[n * 2 + 1]));
	return {
		accelOrigin: [
			t[0],
			t[1],
			t[2]
		],
		accelSensitivity: [
			t[3],
			t[4],
			t[5]
		],
		gyroOrigin: [
			t[6],
			t[7],
			t[8]
		],
		gyroSensitivity: [
			t[9],
			t[10],
			t[11]
		]
	};
}
function qe(e) {
	let t = [];
	for (let n of [
		...e.accelOrigin,
		...e.accelSensitivity,
		...e.gyroOrigin,
		...e.gyroSensitivity
	]) {
		let e = n < 0 ? n + 65536 : n;
		t.push(e & 255, e >> 8 & 255);
	}
	return t;
}
function Je(e, t = K) {
	return {
		accel: [
			0,
			1,
			2
		].map((n) => (e.accel[n] - t.accelOrigin[n]) * (4 / Math.max(1, t.accelSensitivity[n] - t.accelOrigin[n]))),
		gyro: [
			0,
			1,
			2
		].map((n) => (e.gyro[n] - t.gyroOrigin[n]) * (936 / Math.max(1, t.gyroSensitivity[n] - t.gyroOrigin[n])))
	};
}
function Ye(e, t = K) {
	let n = (e) => Math.max(-32768, Math.min(32767, Math.round(e)));
	return {
		accel: [
			0,
			1,
			2
		].map((r) => n(e.accel[r] / (4 / (t.accelSensitivity[r] - t.accelOrigin[r])) + t.accelOrigin[r])),
		gyro: [
			0,
			1,
			2
		].map((r) => n(e.gyro[r] / (936 / (t.gyroSensitivity[r] - t.gyroOrigin[r])) + t.gyroOrigin[r]))
	};
}
// src/joycon/JoyConDevice.ts
var Xe = {
	order: [
		0,
		1,
		2
	],
	sign: [
		1,
		1,
		1
	]
}, Ze = (e, t) => [
	e[t.order[0]] * t.sign[0],
	e[t.order[1]] * t.sign[1],
	e[t.order[2]] * t.sign[2]
], q = () => performance.now(), Qe = 400, $e = 1e3, et = .005, tt = .08, nt = 400, rt = 1, it = class {
	id;
	hid;
	kind;
	virtual;
	connectedAt = Date.now();
	version = 0;
	closed = !1;
	rawLog = new A(400);
	cmdLog = new A(300);
	imuHistory = new A(360);
	stats = {
		total: 0,
		byId: {},
		hz: 0,
		firstAt: 0,
		lastAt: 0
	};
	latest = null;
	latestStandard = null;
	lastSimple = null;
	deviceInfo = null;
	stickCal = {
		L: null,
		R: null,
		source: "none"
	};
	imuCal = null;
	imuCalSource = "none";
	initResults = [];
	filter = new y(.08);
	gyroBias = new x();
	axisMap = Xe;
	imuLatest = null;
	imuCorrected = null;
	imuSampleCount = 0;
	fixedSampleTime = !0;
	reportRate = new pe();
	stillAccel = new me();
	accelWarned = !1;
	imuReenableCount = 0;
	imuZeroSince = null;
	imuReenableAt = 0;
	imuReenabling = !1;
	imuWatch = !1;
	counter = 0;
	queue = Promise.resolve();
	pending = /* @__PURE__ */ new Map();
	hzWindow = [];
	lastFullAt = 0;
	listeners = /* @__PURE__ */ new Set();
	imuSampleListeners = /* @__PURE__ */ new Set();
	reportListeners = /* @__PURE__ */ new Set();
	onInput = (e) => this.handleReport(e.reportId, V(e.data));
	constructor(e, t = {}) {
		this.hid = e, this.kind = Se(e.productId), this.virtual = !!t.virtual, this.id = `${this.virtual ? "v" : "hid"}-${rt++}`;
		let n = t.autoGyroBias ?? !0;
		n && this.gyroBias.startAuto(n === !0 ? {} : n);
	}
	get label() {
		return `${this.hid.productName || "HID"}${this.virtual ? "（仮想）" : ""}`;
	}
	get hasLeftStick() {
		return this.kind !== "joycon-right";
	}
	get hasRightStick() {
		return this.kind !== "joycon-left";
	}
	onImuSample(e) {
		return this.imuSampleListeners.add(e), () => {
			this.imuSampleListeners.delete(e);
		};
	}
	subscribe(e) {
		return this.listeners.add(e), () => this.listeners.delete(e);
	}
	onReport(e) {
		return this.reportListeners.add(e), () => this.reportListeners.delete(e);
	}
	changed() {
		this.version++;
		for (let e of this.listeners) e();
	}
	log(e, t, n) {
		this.cmdLog.push({
			t: Date.now(),
			level: e,
			message: t,
			bytes: n
		}), this.changed();
	}
	async open() {
		this.hid.addEventListener("inputreport", this.onInput), this.hid.opened || (this.log("info", "device.open() を呼びます"), await this.hid.open()), this.log("info", `接続しました: ${this.hid.productName} (VID ${H(this.hid.vendorId)} / PID ${H(this.hid.productId)})`);
	}
	async close() {
		this.closed = !0, this.hid.removeEventListener("inputreport", this.onInput);
		let e = [...this.pending.values()];
		this.pending.clear();
		for (let t of e) t(null);
		try {
			this.hid.opened && await this.hid.close();
		} catch {}
		this.changed();
	}
	markDisconnected() {
		this.closed = !0, this.log("warn", "デバイスが切断されました");
	}
	handleReport(e, t) {
		let n = q();
		for (this.rawLog.push({
			t: n,
			reportId: e,
			bytes: t.slice()
		}), this.stats.total++, this.stats.byId[e] = (this.stats.byId[e] ?? 0) + 1, this.stats.firstAt || (this.stats.firstAt = n), this.stats.lastAt = n, this.hzWindow.push(n); this.hzWindow.length && this.hzWindow[0] < n - 1e3;) this.hzWindow.shift();
		this.stats.hz = this.hzWindow.length;
		let r = Ie(e, t);
		if (this.latest = r, (r.type === "full" || r.type === "subcommand-reply") && (this.latestStandard = r), r.type === "simple" && (this.lastSimple = {
			buttonBytes: r.buttonBytes,
			hat: r.hat
		}), r.type === "full" && (this.reportRate.push(n), this.processImu(r.imu, n)), r.type === "subcommand-reply") {
			let e = this.pending.get(r.subcommand);
			e ? (this.pending.delete(r.subcommand), e(r)) : this.log("in", `要求していない応答 ${H(r.subcommand)} ACK=${H(r.ack)}`, r.reply.slice(0, 16));
		}
		this.version++;
		for (let e of this.reportListeners) e(r, this);
	}
	processImu(e, t) {
		if (e.length === 0) return;
		this.watchImu(e, t);
		let n = this.lastFullAt ? t - this.lastFullAt : 15;
		this.lastFullAt = t;
		let r = this.fixedSampleTime ? et : Math.min(.05, Math.max(.001, n / 1e3 / 3)), i = this.imuCal ?? K;
		for (let n = 0; n < e.length; n++) {
			let a = Je(e[n], i), o = Ze(a.accel, this.axisMap), s = Ze(a.gyro, this.axisMap), c = this.gyroBias.push(s);
			if (this.imuLatest = a, this.imuCorrected = {
				accel: o,
				gyro: c
			}, this.filter.update(D(c), o, r), this.gyroBias.calibrated && this.stillAccel.push(o, c), this.imuSampleCount++, this.imuSampleListeners.size) {
				let r = t - (e.length - 1 - n) * et * 1e3;
				for (let e of this.imuSampleListeners) e(r, o, c);
			}
		}
		this.warnAccel();
		let a = this.imuCorrected;
		this.imuHistory.push({
			t,
			ax: a.accel[0],
			ay: a.accel[1],
			az: a.accel[2],
			gx: a.gyro[0],
			gy: a.gyro[1],
			gz: a.gyro[2]
		});
	}
	warnAccel() {
		let e = this.stillAccel.stats;
		this.accelWarned || e.samples < nt || Math.abs(e.magnitude - 1) < tt || (this.accelWarned = !0, this.log("warn", `止まっているときの加速度の大きさが ${e.magnitude.toFixed(3)}G で、1G から外れています。補正値の読み方か換算の誤りが考えられます（重力で向きを補正できなかった割合 ${(e.gravityRejectedRatio * 100).toFixed(0)}%）`));
	}
	watchImu(e, t) {
		e.every((e) => e.accel.every((e) => e === 0) && e.gyro.every((e) => e === 0)) ? (this.imuZeroSince === null && (this.imuZeroSince = t), !this.imuWatch || this.imuReenabling || t - this.imuZeroSince < Qe || t - this.imuReenableAt < $e || (this.imuReenabling = !0, this.imuReenableAt = t, this.imuReenableCount++, this.log("warn", `IMUの値が${Qe}ms以上0のままなので、IMUを有効にし直します（${this.imuReenableCount}回目）`), this.enableImu(!0).catch((e) => this.log("error", `IMUを有効にし直せませんでした: ${e.message}`)).finally(() => {
			this.imuReenabling = !1, this.changed();
		}))) : this.imuZeroSince = null;
	}
	sticks() {
		let e = this.latestStandard;
		return e ? {
			left: Ge(e.leftStick, this.stickCal.L ?? Be),
			right: Ge(e.rightStick, this.stickCal.R ?? Be)
		} : null;
	}
	sendSubcommand(e, t = [], n = {}) {
		let r = () => this.sendSubcommandNow(e, t, n), i = this.queue.then(r, r);
		return this.queue = i.catch(() => void 0), i;
	}
	async sendSubcommandNow(e, t, { timeoutMs: n = 600, retries: r = 2, quiet: i = !1 }) {
		if (this.closed) throw Error("デバイスは閉じています");
		let a = Te[e] ?? "不明";
		for (let o = 1; o <= r + 1; o++) {
			if (this.closed) throw Error("デバイスは閉じています");
			let r = ke(this.counter++, e, t), s = q(), c = new Promise((t) => {
				let r = setTimeout(() => {
					this.pending.delete(e), t(null);
				}, n);
				this.pending.set(e, (e) => {
					clearTimeout(r), t(e);
				});
			});
			i || this.log("out", `→ ${H(e)} ${a}${o > 1 ? `（再送 ${o - 1}）` : ""}`, r.slice(0, 10 + Math.min(t.length, 8)));
			try {
				await this.hid.sendReport(F.RUMBLE_AND_SUBCOMMAND, r);
			} catch (t) {
				throw this.pending.delete(e), this.log("error", `sendReport に失敗: ${t.message}`), t;
			}
			let l = await c;
			if (l) {
				let t = {
					subcommand: e,
					ack: l.ack,
					ok: Le(l.ack),
					reply: l.reply,
					roundTripMs: q() - s,
					attempts: o
				};
				return i && t.ok || this.log(t.ok ? "in" : "warn", `← ${H(e)} ${t.ok ? "ACK" : "NACK"} ${H(l.ack)}（${t.roundTripMs.toFixed(0)}ms）`, l.reply.slice(0, 24)), t;
			}
			this.log("warn", `${H(e)} の応答が ${n}ms 以内に来ませんでした`);
		}
		let o = /* @__PURE__ */ Error(`${H(e)} ${a}: 応答なし`);
		throw o.subcommand = e, this.log("error", o.message), o;
	}
	async readSpi(e, t) {
		let n = new Uint8Array(t);
		for (let r = 0; r < t; r += 29) {
			let i = Math.min(29, t - r), a = await this.sendSubcommand(L.SPI_FLASH_READ, je(e + r, i), { quiet: !0 });
			if (!a.ok) throw Error(`SPI ${H(e + r)} の読み出しが拒否されました`);
			let o = ze(a.reply);
			if (o.address !== e + r) throw Error(`SPIの応答アドレスが違います: ${o.address.toString(16)}`);
			n.set(o.data.slice(0, i), r);
		}
		return this.log("in", `SPI ${"0x" + e.toString(16)} から ${t}バイト読みました`, n), n;
	}
	async requestDeviceInfo() {
		let e = await this.sendSubcommand(L.REQUEST_DEVICE_INFO);
		return this.deviceInfo = Re(e.reply), this.changed(), this.deviceInfo;
	}
	setInputMode(e) {
		return this.sendSubcommand(L.SET_INPUT_REPORT_MODE, [e]);
	}
	enableImu(e = !0) {
		return this.sendSubcommand(L.ENABLE_IMU, [+!!e]);
	}
	enableVibration(e = !0) {
		return this.sendSubcommand(L.ENABLE_VIBRATION, [+!!e]);
	}
	setPlayerLights(e) {
		return this.sendSubcommand(L.SET_PLAYER_LIGHTS, [e & 255]);
	}
	async rumble(e = 320, t = 160, n = .6, r = 250) {
		let i = W(e, t, n);
		await this.hid.sendReport(F.RUMBLE_ONLY, Ae(this.counter++, [...i, ...i])), this.log("out", `振動 ${e}Hz/${t}Hz 振幅${n}`), await new Promise((e) => setTimeout(e, r));
		let a = W(320, 160, 0);
		await this.hid.sendReport(F.RUMBLE_ONLY, Ae(this.counter++, [...a, ...a]));
	}
	async readCalibration() {
		let e = await this.readSpi(R.USER_STICK_L_CAL, 11), t = await this.readSpi(R.USER_STICK_R_CAL, 11), n = (e) => e[0] === z[0] && e[1] === z[1], r = null, i = null, a = "none";
		n(e) && (r = G(e.slice(2), "L")), n(t) && (i = G(t.slice(2), "R")), (r || i) && (a = "user"), r ||= G(await this.readSpi(R.FACTORY_STICK_L_CAL, 9), "L"), i ||= G(await this.readSpi(R.FACTORY_STICK_R_CAL, 9), "R"), a === "none" && (r || i) && (a = "factory"), this.stickCal = {
			L: r,
			R: i,
			source: a
		};
		let o = await this.readSpi(R.USER_IMU_CAL, 26), s = null;
		return n(o) && (s = Ke(o.slice(2)), s && (this.imuCalSource = "user")), s || (s = Ke(await this.readSpi(R.FACTORY_IMU_CAL, 24)), this.imuCalSource = s ? "factory" : "none"), this.imuCal = s, this.changed(), this.stillAccel.reset(), this.accelWarned = !1, {
			stick: this.stickCal,
			imu: this.imuCal
		};
	}
	async initialize(e = 1) {
		let t = [
			{
				key: "info",
				label: "デバイス情報（0x02）",
				run: async () => {
					let e = await this.requestDeviceInfo();
					return `${e.typeLabel} / FW ${e.firmware} / MAC ${e.mac}`;
				}
			},
			{
				key: "cal",
				label: "キャリブレーション読み出し（0x10 SPI）",
				run: async () => {
					let e = await this.readCalibration();
					return `スティック: ${this.stickCal.source} / IMU: ${this.imuCalSource}${e.imu ? "" : "（既定値を使用）"}`;
				}
			},
			{
				key: "mode",
				label: "標準フルモードへ（0x03 30）",
				run: async () => this.expectAck(await this.setInputMode(I.FULL))
			},
			{
				key: "imu",
				label: "IMUを有効化（0x40 01）",
				run: async () => this.expectAck(await this.enableImu(!0))
			},
			{
				key: "vib",
				label: "振動を有効化（0x48 01）",
				run: async () => this.expectAck(await this.enableVibration(!0))
			},
			{
				key: "lights",
				label: "プレイヤーランプ（0x30）",
				run: async () => this.expectAck(await this.setPlayerLights(1 << Math.max(0, Math.min(3, e - 1)) & 15))
			}
		], n = [];
		this.initResults = n, this.imuWatch = !1;
		for (let e of t) {
			let t = q();
			try {
				let r = await e.run();
				n.push({
					key: e.key,
					label: e.label,
					ok: !0,
					detail: r,
					ms: q() - t
				});
			} catch (r) {
				n.push({
					key: e.key,
					label: e.label,
					ok: !1,
					detail: r.message,
					ms: q() - t
				});
			}
			this.changed();
		}
		return this.imuZeroSince = null, this.imuWatch = !0, n;
	}
	expectAck(e) {
		if (!e.ok) throw Error(`NACK (${H(e.ack)})`);
		return `ACK ${H(e.ack)} / ${e.roundTripMs.toFixed(0)}ms${e.attempts > 1 ? ` / 再送${e.attempts - 1}回` : ""}`;
	}
	exportRawLog() {
		return {
			device: {
				productName: this.hid.productName,
				vendorId: this.hid.vendorId,
				productId: this.hid.productId,
				kind: this.kind,
				virtual: this.virtual,
				deviceInfo: this.deviceInfo,
				stickCal: this.stickCal,
				imuCal: this.imuCal
			},
			exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
			reports: this.rawLog.toArray().map((e) => ({
				t: Math.round(e.t * 10) / 10,
				id: e.reportId,
				hex: De(e.bytes)
			}))
		};
	}
}, at = (e) => `motion-lab.axis.${e}`;
function ot(e) {
	try {
		let t = localStorage.getItem(at(e.kind));
		t && (e.axisMap = JSON.parse(t));
	} catch {}
}
function st(e, t) {
	if (e.axisMap = t, !e.virtual) try {
		localStorage.setItem(at(e.kind), JSON.stringify(t));
	} catch {}
}
function ct(e, t) {
	let n = (e) => Math.hypot(e[0], e[1], e[2]), r = n(e), i = n(t);
	if (Math.abs(r - 1) > .25 || Math.abs(i - 1) > .25) return {
		ok: !1,
		reason: `加速度の大きさが1Gになっていません（平置き${r.toFixed(2)}G、持ち上げ${i.toFixed(2)}G）。机に置いて止めていてもこう出る場合は、Stage 5の「加速度」と「|a|」の値を開発側に伝えてください。`
	};
	let a = e.map((e) => e / r), o = [
		0,
		1,
		2
	].reduce((e, t) => Math.abs(a[t]) > Math.abs(a[e]) ? t : e, 0);
	if (Math.abs(a[o]) < .85) return {
		ok: !1,
		reason: "平らに置かれていないようです。机などの平らな所に置いてください。"
	};
	let s = a[o] > 0 ? 1 : -1, c = t.map((e) => e / i).map((e, t) => e - a[t]), l = [
		0,
		1,
		2
	].filter((e) => e !== o), u = Math.abs(c[l[0]]) >= Math.abs(c[l[1]]) ? l[0] : l[1];
	if (Math.abs(c[u]) < .2) return {
		ok: !1,
		reason: "傾きが小さいようです。奥にしたい側を、もう少し（20〜40°ほど）持ち上げてください。"
	};
	let d = c[u] > 0 ? 1 : -1, f = l.find((e) => e !== u), p = (e, t) => [
		0,
		1,
		2
	].map((n) => n === e ? t : 0), m = p(u, d), h = p(o, s), g = [
		m[1] * h[2] - m[2] * h[1],
		m[2] * h[0] - m[0] * h[2],
		m[0] * h[1] - m[1] * h[0]
	][f] > 0 ? 1 : -1;
	return {
		ok: !0,
		map: {
			order: [
				f,
				u,
				o
			],
			sign: [
				g,
				d,
				s
			]
		}
	};
}
// src/joycon/VirtualJoyCon.ts
var lt = {
	dropRate: 0,
	latencyMs: 8,
	gyroNoise: .25,
	accelNoise: .004,
	gyroBias: [
		.9,
		-.6,
		.35
	]
}, ut = {
	accelOrigin: [
		-120,
		85,
		40
	],
	accelSensitivity: [
		16390,
		16370,
		16400
	],
	gyroOrigin: [
		14,
		-9,
		5
	],
	gyroSensitivity: [
		13360,
		13380,
		13371
	]
}, J = {
	xCenter: 2010,
	yCenter: 2085,
	xMax: 1380,
	yMax: 1420,
	xMin: 1350,
	yMin: 1390
}, Y = {
	xCenter: 2070,
	yCenter: 1995,
	xMax: 1410,
	yMax: 1360,
	xMin: 1395,
	yMin: 1405
}, dt = class {
	vendorId = N;
	productId;
	productName;
	collections = [];
	opened = !1;
	faults = {
		...lt,
		gyroBias: [...lt.gyroBias]
	};
	mount = (e) => e;
	motion = "hold";
	mode = I.SIMPLE_HID;
	imuEnabled = !1;
	vibrationEnabled = !1;
	playerLights = 0;
	spi = (/* @__PURE__ */ new Uint8Array(65536)).fill(255);
	received = [];
	pressed = /* @__PURE__ */ new Set();
	stick = {
		x: 0,
		y: 0
	};
	targetPose = [...c];
	pose = [...c];
	shakeUntil = 0;
	timer = null;
	tick = 0;
	lastSimpleKey = "";
	startedAt = 0;
	listeners = /* @__PURE__ */ new Set();
	constructor(e = "L") {
		this.productId = e === "L" ? P.JOYCON_L : P.JOYCON_R, this.productName = e === "L" ? "Joy-Con (L)" : "Joy-Con (R)", this.spi.set(qe(ut), R.FACTORY_IMU_CAL), this.spi.set(We(J, "L"), R.FACTORY_STICK_L_CAL), this.spi.set(We(Y, "R"), R.FACTORY_STICK_R_CAL), this.spi.set([
			50,
			50,
			50,
			255,
			255,
			255
		], R.BODY_COLOR);
	}
	get side() {
		return this.productId === P.JOYCON_L ? "L" : "R";
	}
	addEventListener(e, t) {
		this.listeners.add(t);
	}
	removeEventListener(e, t) {
		this.listeners.delete(t);
	}
	async open() {
		this.opened = !0, this.startedAt = performance.now(), this.timer = setInterval(() => this.loop(), 15), setTimeout(() => this.emitSimple(!0), 5);
	}
	async close() {
		this.opened = !1, this.timer && clearInterval(this.timer), this.timer = null;
	}
	async sendReport(e, t) {
		if (!this.opened) throw Error("デバイスが開かれていません");
		let n = V(t instanceof ArrayBuffer ? t : new Uint8Array(t.buffer, t.byteOffset, t.byteLength)).slice();
		this.received.push({
			reportId: e,
			bytes: n
		}), e === F.RUMBLE_AND_SUBCOMMAND && this.handleSubcommand(n[9], n.slice(10));
	}
	setButton(e, t) {
		t ? this.pressed.add(e) : this.pressed.delete(e), this.mode === I.SIMPLE_HID && this.emitSimple();
	}
	isPressed(e) {
		return this.pressed.has(e);
	}
	setStick(e, t) {
		this.stick = {
			x: Math.max(-1, Math.min(1, e)),
			y: Math.max(-1, Math.min(1, t))
		};
	}
	setPose(e, t, n = 0) {
		this.targetPose = p(e * o, t * o, n * o);
	}
	setMotion(e) {
		this.motion = e;
	}
	shake(e = 400) {
		this.shakeUntil = performance.now() + e;
	}
	dispatch(e, t) {
		let n = new Event("inputreport");
		Object.assign(n, {
			reportId: e,
			data: new DataView(t.buffer, t.byteOffset, t.byteLength)
		});
		for (let e of this.listeners) e(n);
	}
	stickBytes(e, t, n) {
		let r = Math.round(e.xCenter + (t >= 0 ? t * e.xMax : t * e.xMin)), i = Math.round(e.yCenter + (n >= 0 ? n * e.yMax : n * e.yMin));
		return [
			r & 255,
			r >> 8 & 15 | (i & 15) << 4,
			i >> 4 & 255
		];
	}
	header() {
		let e = /* @__PURE__ */ new Uint8Array(48);
		e[0] = this.tick & 255, e[1] = 142;
		let t = [
			0,
			0,
			0,
			0,
			0
		];
		for (let e of B) this.pressed.has(e.name) && (t[e.byte] |= e.mask);
		e[2] = t[2], e[3] = t[3], e[4] = t[4];
		let n = this.side === "L";
		return e.set(n ? this.stickBytes(J, this.stick.x, this.stick.y) : this.stickBytes(J, 0, 0), 5), e.set(n ? this.stickBytes(Y, 0, 0) : this.stickBytes(Y, this.stick.x, this.stick.y), 8), e[11] = 128, e;
	}
	handleSubcommand(e, t) {
		let n = 128, r = [];
		switch (e) {
			case L.REQUEST_DEVICE_INFO:
				n = 130, r = [
					4,
					51,
					this.side === "L" ? 1 : 2,
					2,
					222,
					173,
					190,
					239,
					0,
					this.side === "L" ? 1 : 2,
					1,
					1
				];
				break;
			case L.SET_INPUT_REPORT_MODE:
				this.mode = t[0];
				break;
			case L.SPI_FLASH_READ: {
				n = 144;
				let e = t[0] | t[1] << 8 | t[2] << 16 | t[3] << 24, i = t[4], a = Array.from(this.spi.slice(e, e + i));
				for (; a.length < i;) a.push(255);
				r = [
					t[0],
					t[1],
					t[2],
					t[3],
					i,
					...a
				];
				break;
			}
			case L.SET_PLAYER_LIGHTS:
				this.playerLights = t[0];
				break;
			case L.SET_HOME_LIGHT: break;
			case L.ENABLE_IMU:
				this.imuEnabled = t[0] !== 0;
				break;
			case L.SET_IMU_SENSITIVITY: break;
			case L.ENABLE_VIBRATION:
				this.vibrationEnabled = t[0] !== 0;
				break;
			default: n = 0;
		}
		Math.random() < this.faults.dropRate || setTimeout(() => {
			if (!this.opened) return;
			let t = this.header();
			t[12] = n, t[13] = e, t.set(r.slice(0, 34), 14), this.dispatch(I.SUBCOMMAND_REPLY, t);
		}, this.faults.latencyMs);
	}
	emitSimple(e = !1) {
		if (!this.opened) return;
		let t = (e) => +!!this.pressed.has(e), n = this.side === "L" ? t("Left") | t("Down") << 1 | t("Up") << 2 | t("Right") << 3 | t("SL(L)") << 4 | t("SR(L)") << 5 : t("A") | t("X") << 1 | t("B") << 2 | t("Y") << 3 | t("SL(R)") << 4 | t("SR(R)") << 5, r = t("Minus") | t("Plus") << 1 | t("LStick") << 2 | t("RStick") << 3 | t("Home") << 4 | t("Capture") << 5 | (this.side === "L" ? t("L") : t("R")) << 6 | (this.side === "L" ? t("ZL") : t("ZR")) << 7, i = `${n}-${r}`;
		(e || i !== this.lastSimpleKey) && (this.lastSimpleKey = i, this.dispatch(I.SIMPLE_HID, Uint8Array.from([
			n,
			r,
			8,
			0,
			128,
			0,
			128,
			0,
			128,
			0,
			128
		])));
	}
	nextPose(e) {
		let t = e / 1e3;
		if (this.motion === "wobble") return p(22 * o * Math.sin(t * 1.1), 16 * o * Math.sin(t * .7 + 1), 0);
		if (this.motion === "circle") return p(18 * o * Math.sin(t * 1.6), 18 * o * Math.cos(t * 1.6), 0);
		let n = this.pose, r = this.targetPose, i = n[0] * r[0] + n[1] * r[1] + n[2] * r[2] + n[3] * r[3] < 0 ? [
			-r[0],
			-r[1],
			-r[2],
			-r[3]
		] : r, a = .18;
		return l([
			n[0] + (i[0] - n[0]) * a,
			n[1] + (i[1] - n[1]) * a,
			n[2] + (i[2] - n[2]) * a,
			n[3] + (i[3] - n[3]) * a
		]);
	}
	loop() {
		if (!this.opened || (this.tick = this.tick + 3 & 255, this.mode !== I.FULL)) return;
		let e = performance.now() - this.startedAt, t = this.pose, n = this.nextPose(e);
		this.pose = n;
		let r = u(d(t), n), i = r[0] < 0 ? -1 : 1, a = [
			r[1],
			r[2],
			r[3]
		].map((e) => 2 * e * i / .015 * (180 / Math.PI)), o = this.header();
		if (this.imuEnabled) {
			let r = (e) => (Math.random() * 2 - 1) * e, i = performance.now() < this.shakeUntil;
			for (let s = 0; s < 3; s++) {
				let c = (s + 1) / 3, u = g(l([
					t[0] + (n[0] - t[0]) * c,
					t[1] + (n[1] - t[1]) * c,
					t[2] + (n[2] - t[2]) * c,
					t[3] + (n[3] - t[3]) * c
				])), d = i ? Math.sin(e / 18 + s) * 1.8 : 0, f = [
					u[0] + r(this.faults.accelNoise) + d,
					u[1] + r(this.faults.accelNoise),
					u[2] + r(this.faults.accelNoise)
				], p = [
					0,
					1,
					2
				].map((e) => a[e] + this.faults.gyroBias[e] + r(this.faults.gyroNoise)), m = Ye({
					accel: this.mount(f),
					gyro: this.mount(p)
				}, ut), h = 12 + s * 12, _ = (e, t) => {
					let n = t < 0 ? t + 65536 : t;
					o[e] = n & 255, o[e + 1] = n >> 8 & 255;
				};
				m.accel.forEach((e, t) => _(h + t * 2, e)), m.gyro.forEach((e, t) => _(h + 6 + t * 2, e));
			}
		}
		this.dispatch(I.FULL, o);
	}
};
// src/joycon/hub.ts
function X() {
	return typeof window > "u" ? {
		ok: !1,
		reason: "no-webhid",
		message: "ブラウザ外です"
	} : window.isSecureContext ? "hid" in navigator ? window.top === window.self ? { ok: !0 } : {
		ok: !1,
		reason: "iframe",
		message: "iframeの中ではWebHIDが無効なことがあります。新しいタブで開いてください。"
	} : {
		ok: !1,
		reason: "no-webhid",
		message: "このブラウザはWebHIDに対応していません。PCのChrome / Edge（バージョン89以降）で開いてください。Safari・Firefox・iOSのブラウザは未対応です。"
	} : {
		ok: !1,
		reason: "insecure",
		message: "WebHIDはHTTPSか localhost でしか使えません。"
	};
}
var ft = class {
	devices = [];
	events = new A(100);
	version = 0;
	listeners = /* @__PURE__ */ new Set();
	addedListeners = /* @__PURE__ */ new Set();
	watching = !1;
	onDeviceAdded(e) {
		return this.addedListeners.add(e), () => {
			this.addedListeners.delete(e);
		};
	}
	subscribe = (e) => (this.listeners.add(e), () => {
		this.listeners.delete(e);
	});
	getVersion = () => this.version;
	changed() {
		this.version++;
		for (let e of this.listeners) e();
	}
	log(e, t) {
		this.events.push({
			t: Date.now(),
			level: e,
			message: t
		}), this.changed();
	}
	watch() {
		!this.watching && X().ok && (this.watching = !0, navigator.hid.addEventListener("connect", (e) => {
			this.log("info", `OSが接続を通知: ${e.device.productName}（許可済みのため自動で開きます）`), this.add(e.device);
		}), navigator.hid.addEventListener("disconnect", (e) => {
			let t = this.devices.find((t) => t.hid === e.device);
			this.log("warn", `OSが切断を通知: ${e.device.productName}`), t && (t.markDisconnected(), this.devices = this.devices.filter((e) => e !== t), this.changed());
		}));
	}
	async request() {
		let e = X();
		if (!e.ok) return this.log("error", e.message), [];
		this.watch(), this.log("info", "navigator.hid.requestDevice({ filters: [{ vendorId: 0x057E }] }) を呼びます");
		let t = [];
		try {
			t = await navigator.hid.requestDevice({ filters: [{ vendorId: N }] });
		} catch (e) {
			return this.log("error", `requestDevice が失敗: ${e.message}`), [];
		}
		if (t.length === 0) return this.log("warn", "デバイスが選ばれませんでした。一覧に出ないときは、OSのBluetooth設定でJoy-Conがペアリング済みか確認してください。"), [];
		let n = [];
		for (let e of t) {
			let t = await this.add(e);
			t && n.push(t);
		}
		return n;
	}
	async restore() {
		if (!X().ok) return [];
		this.watch();
		let e = (await navigator.hid.getDevices()).filter((e) => e.vendorId === N);
		this.log("info", `許可済みのデバイス: ${e.length}台`);
		let t = [];
		for (let n of e) {
			let e = await this.add(n);
			e && t.push(e);
		}
		return t;
	}
	async add(e, t = {}) {
		let n = this.devices.find((t) => t.hid === e);
		if (n) return n;
		let r = new it(e, t);
		r.virtual || ot(r);
		try {
			await r.open();
		} catch (t) {
			let n = t.message;
			return this.log("error", `${e.productName} を開けませんでした: ${n}。他のタブやアプリ（Steamなど）が掴んでいないか確認してください。`), null;
		}
		this.devices = [...this.devices, r], this.log("info", `${r.label} を開きました`);
		for (let e of this.addedListeners) e(r);
		return this.changed(), r;
	}
	addVirtual(e) {
		let t = new dt(e);
		return this.add(t, { virtual: !0 });
	}
	async remove(e) {
		await e.close(), this.devices = this.devices.filter((t) => t !== e), this.log("info", `${e.label} を閉じました`), this.changed();
	}
}, pt = new ft();
// src/plugins/joycon.ts
function mt(e = {}) {
	let t = {
		hub: e.hub ?? pt,
		tilt: e.tilt ?? "imu"
	}, n = /* @__PURE__ */ new WeakMap(), r = /* @__PURE__ */ new WeakMap(), i = (e) => {
		let t = r.get(e);
		return t && t.axis === JSON.stringify(e.axisMap) ? t.g : null;
	}, a = (e) => ({
		id: e.id,
		kind: e.virtual ? "virtual" : "joycon",
		label: e.label,
		capabilities: [
			"tilt",
			"stick",
			"buttons",
			"orientation",
			"angularVelocity",
			"acceleration",
			"swing",
			"rumble"
		],
		priority: 50,
		isSupported: () => ({ ok: !0 }),
		isAvailable: () => !e.closed,
		status: () => ({ status: e.closed ? "idle" : "connected" }),
		subscribe: (t) => e.subscribe(t),
		describe: () => t.tilt === "imu" ? "ボタン面を上にして平らに持ち、傾ける。A/→/R/ZR/L/ZL で決定、B/↓ でキャンセル、+/− でメニュー" : "スティックで傾き。A/→/R/ZR/L/ZL で決定",
		read({ settings: n }) {
			let r = e.latestStandard;
			if (!r) return null;
			let a = r.buttons, o = {
				primary: a.A || a.Right || a.R || a.ZR || a.L || a.ZL,
				secondary: a.B || a.Down,
				tertiary: a.X || a.Up || a.Y || a.Left,
				menu: a.Plus || a.Minus
			}, s = e.sticks(), c = e.hasLeftStick ? s?.left : s?.right, l = {
				x: c?.x ?? 0,
				y: -(c?.y ?? 0)
			}, u = e.imuCorrected;
			return u ? {
				tilt: t.tilt === "stick" ? l : ue(e.filter.q, i(e), n.maxTiltDeg),
				stick: l,
				buttons: o,
				orientation: e.filter.q,
				angularVelocity: u.gyro.map((e) => e * Math.PI / 180),
				acceleration: u.accel
			} : {
				tilt: l,
				stick: l,
				buttons: o
			};
		},
		setNeutral() {
			e.imuCorrected && r.set(e, {
				g: xe(e.filter.q),
				axis: JSON.stringify(e.axisMap)
			});
		},
		hasNeutral: () => i(e) !== null,
		feedback(t, n) {
			e.closed || e.rumble(160, 320, t, n).catch(() => void 0);
		}
	});
	return {
		id: "joycon",
		options: t,
		sources() {
			return t.hub.devices.filter((e) => !e.closed).map((e) => {
				let t = n.get(e);
				return t || (t = a(e), n.set(e, t)), t;
			});
		},
		subscribe: (e) => t.hub.subscribe(e)
	};
}
// src/plugins/remotePhone.ts
var ht = "motion-sensors-";
function gt(e) {
	let t = new BroadcastChannel(e), n = null, r = null;
	return t.onmessage = (e) => n?.(e.data), queueMicrotask(() => r?.("open")), {
		send: (e) => t.postMessage(e),
		onMessage: (e) => n = e,
		onStatus: (e) => r = e,
		close: () => t.close()
	};
}
function _t(e, t) {
	let n = new e(t, { debug: 0 }), r = null, i = null, a = null;
	return n.on("open", () => a?.("open")), n.on("connection", (e) => {
		r = e, e.on("data", (e) => i?.(e)), e.on("open", () => a?.("peer-connected")), e.on("close", () => a?.("closed"));
	}), n.on("error", (e) => a?.("error", e?.type)), {
		send: (e) => {
			try {
				r?.open && r.send(e);
			} catch {}
		},
		onMessage: (e) => i = e,
		onStatus: (e) => a = e,
		close: () => n.destroy()
	};
}
function vt(e, t) {
	let n = new e(void 0, { debug: 0 }), r = null, i = null, a = null;
	return n.on("open", () => {
		r = n.connect(t, {
			reliable: !1,
			serialization: "json"
		}), r.on("open", () => a?.("peer-connected")), r.on("data", (e) => i?.(e)), r.on("close", () => a?.("closed"));
	}), n.on("error", (e) => a?.("error", e?.type)), {
		send: (e) => {
			try {
				r?.open && r.send(e);
			} catch {}
		},
		onMessage: (e) => i = e,
		onStatus: (e) => a = e,
		close: () => n.destroy()
	};
}
var yt = [
	"primary",
	"secondary",
	"tertiary",
	"menu"
];
function bt(e = 6) {
	let t = "";
	for (let n = 0; n < e; n++) t += "abcdefghjkmnpqrstuvwxyz23456789"[Math.floor(Math.random() * 31)];
	return t;
}
function xt(e) {
	let t = e.code ?? bt(), n = (e.idPrefix ?? "motion-sensors-") + t, r = null, i = "idle", a = "", o = null, s = null, c = 0, l = null, u = "out", d = {
		x: 0,
		y: 0
	}, f = 0, p = {}, m = {}, h = /* @__PURE__ */ new Set(), _ = () => h.forEach((e) => e()), v = () => performance.now(), y = (e) => {
		if (e && typeof e == "object") switch (f++, c = v(), e.t) {
			case "hello":
				u = e.face === "in" ? "in" : "out", i = "connected", a = "スマホがつながりました", _();
				break;
			case "s":
				Array.isArray(e.q) && e.q.length === 4 && (o = fe(e.q)), Array.isArray(e.w) && e.w.length === 3 && (s = [
					e.w[0],
					e.w[1],
					e.w[2]
				]), i !== "connected" && (i = "connected", _());
				break;
			case "cal":
				Array.isArray(e.q) && (l = g(fe(e.q))), _();
				break;
			case "tap":
				yt.includes(e.id) && (p[e.id] = v() + 150);
				break;
			case "smash":
				p.primary = v() + 150;
				break;
			case "spin":
				p.secondary = v() + 150;
				break;
			case "mv":
				d = {
					x: Math.max(-1, Math.min(1, e.x)),
					y: Math.max(-1, Math.min(1, e.y ?? 0))
				};
				break;
			case "btn": yt.includes(e.id) && (m[e.id] = !!e.down);
		}
	};
	return {
		id: `remote-${t}`,
		kind: "remote-phone",
		label: e.label ?? `スマホ（リモート ${t}）`,
		capabilities: [
			"tilt",
			"stick",
			"buttons",
			"orientation",
			"angularVelocity",
			"swing",
			"rumble"
		],
		priority: 40,
		code: t,
		channelId: n,
		get received() {
			return f;
		},
		get face() {
			return u;
		},
		isSupported: () => ({ ok: !0 }),
		isAvailable: () => i === "connected" && v() - c < 3e3,
		status: () => ({
			status: i,
			message: a
		}),
		async connect() {
			r || (i = "connecting", a = "スマホからの接続を待っています", r = e.transport(n), r.onMessage(y), r.onStatus?.((e, t) => {
				e === "error" && (i = "error", a = `接続できません（${t ?? "不明"}）`), e === "closed" && (i = "idle", a = "切断されました"), _();
			}), _());
		},
		async disconnect() {
			r?.close(), r = null, i = "idle", _();
		},
		subscribe(e) {
			return h.add(e), () => h.delete(e);
		},
		describe: () => "スマホを寝かせて傾ける。決定・サブはスマホの画面のボタン",
		read({ settings: e, now: t }) {
			return o ? {
				tilt: ue(o, l, e.maxTiltDeg),
				stick: d,
				orientation: o,
				angularVelocity: s ?? void 0,
				buttons: b(t)
			} : {
				stick: d,
				buttons: b(t)
			};
		},
		setNeutral() {
			o && (l = g(o));
		},
		hasNeutral: () => l !== null,
		feedback(e) {
			r?.send({
				t: "hit",
				p: e
			});
		}
	};
	function b(e) {
		let t = (t) => !!m[t] || (p[t] ?? 0) > e;
		return {
			primary: t("primary"),
			secondary: t("secondary"),
			tertiary: t("tertiary"),
			menu: t("menu")
		};
	}
}
function St(e) {
	let t = e.transport, n = null, r = 0, i = Math.PI / 180, a = (e) => {
		if (e.beta === null && e.alpha === null) return;
		let t = de(e.alpha ?? 0, e.beta ?? 0, e.gamma ?? 0);
		n = [
			t[1],
			t[2],
			t[3],
			t[0]
		];
	}, o = (e) => {
		let a = e.rotationRate;
		a && n && (t.send({
			t: "s",
			q: n,
			w: [
				(a.beta ?? 0) * i,
				(a.gamma ?? 0) * i,
				(a.alpha ?? 0) * i
			],
			ts: performance.now()
		}), r++);
	};
	return t.onMessage((t) => {
		t.t === "hit" && (e.onFeedback ? e.onFeedback(t.p) : navigator.vibrate && navigator.vibrate(t.p > .8 ? 30 : 14));
	}), {
		get sent() {
			return r;
		},
		get hasOrientation() {
			return n !== null;
		},
		async start() {
			let n = window.DeviceMotionEvent, r = window.DeviceOrientationEvent;
			if (t.send({
				t: "hello",
				face: e.face ?? "out"
			}), typeof n?.requestPermission == "function" && await n.requestPermission() !== "granted") throw Error("動きのセンサーが許可されていません");
			if (typeof r?.requestPermission == "function" && await r.requestPermission() !== "granted") throw Error("向きのセンサーが許可されていません");
			window.addEventListener("deviceorientation", a), window.addEventListener("devicemotion", o);
		},
		stop() {
			window.removeEventListener("deviceorientation", a), window.removeEventListener("devicemotion", o), t.close();
		},
		calibrate() {
			n && t.send({
				t: "cal",
				q: n,
				face: e.face ?? "out"
			});
		},
		tap(e) {
			t.send({
				t: "tap",
				id: e
			});
		},
		button(e, n) {
			t.send({
				t: "btn",
				id: e,
				down: n
			});
		},
		move(e, n) {
			t.send({
				t: "mv",
				x: e,
				y: n
			});
		},
		sendPose(e, i = [
			0,
			0,
			0
		]) {
			n = [
				e[1],
				e[2],
				e[3],
				e[0]
			], t.send({
				t: "s",
				q: n,
				w: i
			}), r++;
		}
	};
}
// src/plugins/camera.ts
var Z = {
	NOSE: 0,
	L_SHOULDER: 11,
	R_SHOULDER: 12,
	L_ELBOW: 13,
	R_ELBOW: 14,
	L_WRIST: 15,
	R_WRIST: 16
}, Q = {
	hand: "right",
	reach: 1.1,
	aspect: 16 / 9
}, Ct = (e) => ({
	x: e === "right" ? .45 : -.45,
	y: .9
});
function $(e, t = Q) {
	let n = e[Z.L_SHOULDER], r = e[Z.R_SHOULDER], i = e[t.hand === "right" ? Z.R_WRIST : Z.L_WRIST];
	if (!n || !r || !i) return null;
	let a = t.aspect, o = Math.hypot((n.x - r.x) * a, n.y - r.y);
	if (o < .001) return null;
	let s = (n.x + r.x) / 2, c = (n.y + r.y) / 2, l = Math.min(n.visibility ?? 1, r.visibility ?? 1, i.visibility ?? 1);
	return {
		rel: {
			x: -(i.x - s) * a / o,
			y: (i.y - c) / o
		},
		confidence: l
	};
}
function wt(e, t, n = Q) {
	let r = $(e, n);
	if (!r) return null;
	let i = t ?? Ct(n.hand), a = {
		x: s((r.rel.x - i.x) / n.reach, -1, 1),
		y: s((r.rel.y - i.y) / n.reach, -1, 1)
	}, o = e[Z.NOSE], c = e[Z.L_WRIST], l = e[Z.R_WRIST];
	return {
		pointer: a,
		tilt: a,
		buttons: { primary: !!(o && c && l && c.y < o.y && l.y < o.y && (c.visibility ?? 1) > .5 && (l.visibility ?? 1) > .5) },
		confidence: r.confidence
	};
}
function Tt(e, t = {}) {
	let n = t.hand ?? "right", r = t.aspect ?? 16 / 9, i = .18, a = .5, o = .45, s = Array.from({ length: 33 }, () => ({
		x: .5,
		y: .5,
		visibility: .2
	}));
	s[Z.L_SHOULDER] = {
		x: a + i / 2 / r,
		y: o,
		visibility: 1
	}, s[Z.R_SHOULDER] = {
		x: a - i / 2 / r,
		y: o,
		visibility: 1
	}, s[Z.NOSE] = {
		x: a,
		y: o - i * .9,
		visibility: 1
	};
	let c = (e) => ({
		x: a - e.x * i / r,
		y: o + e.y * i,
		visibility: 1
	}), l = t.raiseBoth ? {
		x: n === "right" ? -.6 : .6,
		y: -1.4
	} : {
		x: n === "right" ? -.5 : .5,
		y: 1.6
	}, u = t.raiseBoth ? {
		x: e.x,
		y: -1.4
	} : e;
	return s[n === "right" ? Z.R_WRIST : Z.L_WRIST] = c(u), s[n === "right" ? Z.L_WRIST : Z.R_WRIST] = c(l), s[Z.R_ELBOW] = c({
		x: (n === "right" ? u.x : l.x) * .6 - .2,
		y: ((n === "right" ? u.y : l.y) + .2) / 2
	}), s[Z.L_ELBOW] = c({
		x: (n === "left" ? u.x : l.x) * .6 + .2,
		y: ((n === "left" ? u.y : l.y) + .2) / 2
	}), s;
}
var Et = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14", Dt = {
	lite: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
	full: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task"
};
function Ot(e = {}) {
	let t = {
		...Q,
		...e
	}, n = "idle", r = "", i = e.video ?? null, a = null, o = null, s = null, c = 0, l = null, u = !1, d = !1, f = 0, p = [], m = /* @__PURE__ */ new Set(), h = () => m.forEach((e) => e()), g = (e) => {
		s = e;
		let t = performance.now();
		for (c = t, p.push(t); p.length && p[0] < t - 1e3;) p.shift();
		f = p.length;
	}, _ = () => {
		if (!d || !i || !o) return;
		try {
			if (i.readyState >= 2) {
				let e = o.detectForVideo(i, performance.now());
				g(e.landmarks?.[0] ?? null);
			}
		} catch {}
		let e = i;
		e.requestVideoFrameCallback ? e.requestVideoFrameCallback(_) : requestAnimationFrame(_);
	};
	return {
		id: "camera",
		kind: "camera",
		label: "カメラ（骨格）",
		capabilities: [
			"tilt",
			"pointer",
			"buttons",
			"swing"
		],
		priority: 35,
		options: t,
		get video() {
			return i;
		},
		get landmarks() {
			return s;
		},
		get fps() {
			return f;
		},
		get simulated() {
			return u;
		},
		isSupported: () => typeof navigator > "u" || !navigator.mediaDevices?.getUserMedia ? {
			ok: !1,
			reason: "カメラのAPIがありません（HTTPSで開いてください）"
		} : { ok: !0 },
		isAvailable: () => n === "connected" && (u || performance.now() - c < 1e3),
		status: () => ({
			status: n,
			message: r
		}),
		subscribe(e) {
			return m.add(e), () => m.delete(e);
		},
		describe: () => `${t.hand === "right" ? "右" : "左"}手を動かすと傾き・位置になる。両手を頭の上に上げると決定。速く振ると swing`,
		simulate() {
			u = !0, n = "connected", r = "仮想カメラ（骨格を画面で動かす）", h();
		},
		pushLandmarks(e) {
			g(e);
		},
		async connect() {
			if (!(n === "connecting" || n === "connected" && !u)) {
				u = !1, n = "connecting", r = "カメラと骨格の認識モデルを読み込み中…", h();
				try {
					let s = e.loadVision ? await e.loadVision() : await import(
						/* @vite-ignore */
						`${Et}/vision_bundle.mjs`
), c = await s.FilesetResolver.forVisionTasks(e.wasmBase ?? `${Et}/wasm`), l = (t) => s.PoseLandmarker.createFromOptions(c, {
						baseOptions: {
							modelAssetPath: e.modelUrl ?? Dt[e.model ?? "lite"],
							delegate: t
						},
						runningMode: "VIDEO",
						numPoses: 1
					});
					try {
						o = await l("GPU");
					} catch {
						o = await l("CPU");
					}
					a = await navigator.mediaDevices.getUserMedia({
						video: {
							width: { ideal: 960 },
							height: { ideal: 540 },
							facingMode: "user"
						},
						audio: !1
					}), i || (i = document.createElement("video"), i.muted = !0, i.playsInline = !0), i.srcObject = a, await i.play(), i.videoWidth && i.videoHeight && (t.aspect = i.videoWidth / i.videoHeight), d = !0, n = "connected", r = "", _();
				} catch (e) {
					n = "error";
					let t = e?.name;
					r = t === "NotAllowedError" ? "カメラが許可されていません" : `カメラを使えませんでした（${e?.message ?? t}）`;
				}
				h();
			}
		},
		async disconnect() {
			d = !1, a?.getTracks().forEach((e) => e.stop()), a = null, o?.close(), o = null, u = !1, s = null, n = "idle", h();
		},
		read() {
			return s ? wt(s, l, t) : null;
		},
		setNeutral() {
			let e = s ? $(s, t) : null;
			e && (l = e.rel);
		},
		hasNeutral: () => l !== null
	};
}
// src/joycon/index.ts
var kt = /* @__PURE__ */ t({
	BUTTONS: () => B,
	DEFAULT_FAULTS: () => lt,
	DEFAULT_IMU_CAL: () => K,
	DEFAULT_STICK_CAL: () => Be,
	FULL_REPORT_INTERVAL_MS: () => 15,
	IDENTITY_AXIS_MAP: () => Xe,
	IMU_SAMPLES_PER_REPORT: () => 3,
	IMU_SAMPLE_DT: () => et,
	INPUT_REPORT: () => I,
	INPUT_REPORT_LABEL: () => we,
	JoyConDevice: () => it,
	JoyConHub: () => ft,
	KIND_LABEL: () => Ce,
	NEUTRAL_RUMBLE: () => Ee,
	NINTENDO_VENDOR_ID: () => N,
	OUTPUT_REPORT: () => F,
	OUTPUT_REPORT_LENGTH: () => 48,
	PRODUCT_ID: () => P,
	SPI: () => R,
	SPI_READ_MAX: () => 29,
	SUBCOMMAND: () => L,
	SUBCOMMAND_LABEL: () => Te,
	USER_CAL_MAGIC: () => z,
	VIRTUAL_IMU_CAL: () => ut,
	VIRTUAL_STICK_CAL_L: () => J,
	VIRTUAL_STICK_CAL_R: () => Y,
	VirtualJoyCon: () => dt,
	applyAxisMap: () => Ze,
	applyStickCalibration: () => Ge,
	buildRumbleReport: () => Ae,
	buildSubcommandReport: () => ke,
	convertImu: () => Je,
	decodeImuCalibration: () => Ke,
	decodeStickCalibration: () => G,
	detectHidSupport: () => X,
	encodeImuCalibration: () => qe,
	encodeImuRaw: () => Ye,
	encodeRumble: () => W,
	encodeStickCalibration: () => We,
	fitAxisMap: () => ct,
	hex: () => De,
	hexByte: () => H,
	isAck: () => Le,
	joyConHub: () => pt,
	kindFromProductId: () => Se,
	loadAxisMap: () => ot,
	pack12bit9: () => He,
	parseButtons: () => Ne,
	parseDeviceInfo: () => Re,
	parseHex: () => Oe,
	parseImu: () => Fe,
	parseInputReport: () => Ie,
	parseSpiReadReply: () => ze,
	parseStick: () => Me,
	saveAxisMap: () => st,
	spiReadArgs: () => je,
	toBytes: () => V,
	unpack12bit9: () => Ve
});
// src/index.ts
function At(e) {
	let t = ie(e), n = mt();
	return t.use(n), t.use(ve()), t.use(be()), t.use(ge()), {
		hub: t,
		joycon: n
	};
}
export { r as BUTTON_IDS, ae as DEFAULT_LATERAL_AIM_OPTIONS, Q as DEFAULT_POSE_MAP, ht as DEFAULT_REMOTE_ID_PREFIX, a as DEFAULT_SETTINGS, o as DEG, x as GyroBiasEstimator, c as IDENTITY_QUAT, ft as JoyConHub, se as LateralAim, S as LowPass, C as LowPass2, y as MadgwickFilter, re as MotionHub, i as NO_BUTTONS, Z as POSE, pe as ReportRateMeter, A as RingBuffer, k as SWING_FULL_POINTER, O as SWING_FULL_RAD_S, me as StillAccelMeter, te as SwingDetector, n as VERSION, gt as broadcastChannelTransport, Ot as cameraPlugin, s as clamp, At as createDefaultHub, ie as createMotionHub, St as createRemoteController, X as detectHidSupport, be as deviceMotionPlugin, ct as fitAxisMap, ve as gamepadProvider, g as gravityInSensor, pt as joyConHub, kt as joycon, mt as joyconProvider, ge as keyboardPlugin, ot as loadAxisMap, bt as newPairCode, le as parseImuRecording, vt as peerJsClientTransport, _t as peerJsHostTransport, j as phoneSensors, M as phoneTiltScreen, wt as poseToReading, d as qConj, f as qFromAxisAngle, p as qFromEuler, _ as qFromGravity, u as qMul, l as qNormalize, h as qRotate, m as qToEuler, de as quatFromDeviceOrientation, fe as quatFromXYZW, w as radialDeadzone, xt as remotePhonePlugin, T as responseCurve, st as saveAxisMap, ye as screenAngle, Tt as syntheticPose, E as tiltFromGravity, ue as tiltFromOrientation, ce as trackLateralAim, v as vLen, $ as wristRelative };

