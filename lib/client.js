window.__ModuleLoader__.load({
	id: "dsh-prompt-enhance",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		let react = require("react");

		//#region styles
		/** Class prefix owned by this plugin. */
		const CSS = `
		.dsh-pe-btn{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;padding:0;margin:0;border:none;border-radius:999px;background:transparent;color:var(--dsw-alias-label-secondary,inherit);cursor:pointer;transition:background-color .16s,color .16s;flex:none}
		.dsh-pe-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.06));color:var(--dsw-alias-label-primary,inherit)}
		.dsh-pe-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,currentColor);outline-offset:2px}
		.dsh-pe-btn:disabled{cursor:not-allowed;opacity:.4;color:var(--dsw-alias-label-quaternary,rgba(128,128,128,.75))}
		.dsh-pe-btn[data-pending="true"]:disabled{cursor:progress;opacity:1;color:var(--dsw-alias-brand-primary,inherit)}
		.dsh-pe-btn[data-state="enhanced"]{color:var(--dsw-alias-brand-primary,currentColor)}
		.dsh-pe-btn[data-state="error"]{color:var(--dsw-alias-label-danger,#e5484d)}
		.dsh-pe-spin{animation:dsh-pe-rotate .9s linear infinite}
		@keyframes dsh-pe-rotate{to{transform:rotate(360deg)}}
		.dsh-pe-page{display:flex;flex-direction:column;gap:12px;max-width:760px;color:var(--dsw-alias-label-primary,inherit)}
		.dsh-pe-title{margin:0;font-size:18px;font-weight:600}
		.dsh-pe-intro{margin:0;font-size:13px;line-height:20px;color:var(--dsw-alias-label-tertiary,inherit)}
		.dsh-pe-rows{display:flex;flex-direction:column;border:.5px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));border-radius:12px;overflow:hidden}
		.dsh-pe-row{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:12px 14px}
		.dsh-pe-row+.dsh-pe-row{border-top:.5px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1))}
		.dsh-pe-rowText{display:flex;flex-direction:column;gap:3px;min-width:0}
		.dsh-pe-label{font-size:13px;font-weight:500;line-height:20px}
		.dsh-pe-hint{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,inherit)}
		.dsh-pe-warn{color:var(--dsw-alias-label-danger,#e5484d)}
		.dsh-pe-control{flex:none;display:flex;align-items:center}
		.dsh-pe-input{width:220px;height:30px;padding:0 9px;font:inherit;font-size:13px;color:inherit;background:var(--dsw-alias-interactive-bg,rgba(0,0,0,.03));border:.5px solid var(--dsw-alias-border-l2,rgba(0,0,0,.12));border-radius:8px}
		.dsh-pe-input:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,currentColor);outline-offset:1px}
		.dsh-pe-number{width:140px}
		.dsh-pe-switch{position:relative;width:44px;height:24px;padding:0;border:none;border-radius:999px;background:rgba(128,134,148,.45);cursor:pointer;transition:background-color .18s ease,box-shadow .18s ease}
		.dsh-pe-switch:hover:not(:disabled){background:rgba(128,134,148,.6)}
		.dsh-pe-switch:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#4c82f7);outline-offset:2px}
		.dsh-pe-switch[data-on="true"]{background:#4c82f7}
		.dsh-pe-switch[data-on="true"]:hover:not(:disabled){background:#3f73ea}
		.dsh-pe-switch:disabled{cursor:not-allowed;opacity:.5}
		.dsh-pe-knob{position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:999px;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.28);transition:transform .18s ease}
		.dsh-pe-switch[data-on="true"] .dsh-pe-knob{transform:translateX(20px)}
		.dsh-pe-usage{display:flex;flex-direction:column;gap:6px;padding:12px 14px;border:.5px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));border-radius:12px}
		.dsh-pe-usageActions{display:flex;gap:14px;margin-top:2px}
		.dsh-pe-textBtn{padding:0;border:none;background:none;font:inherit;font-size:12px;color:var(--dsw-alias-brand-primary,#3b82f6);cursor:pointer}
		.dsh-pe-textBtn:disabled{cursor:default;opacity:.55}
		.dsh-pe-note{margin:0}
		.dsh-pe-select{width:220px;height:30px;padding:0 26px 0 9px;font:inherit;font-size:13px;color:inherit;background:var(--dsw-alias-interactive-bg,rgba(0,0,0,.03));border:.5px solid var(--dsw-alias-border-l2,rgba(0,0,0,.12));border-radius:8px;appearance:none;cursor:pointer}
		.dsh-pe-select:hover:not(:disabled){border-color:var(--dsw-alias-border-l3,rgba(0,0,0,.2))}
		.dsh-pe-select:disabled{cursor:not-allowed;opacity:.55}
		.dsh-pe-usageCards{display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));gap:8px;margin-top:4px}
		.dsh-pe-card{display:flex;flex-direction:column;gap:2px;padding:8px 10px;border-radius:10px;background:var(--dsw-alias-interactive-bg,rgba(0,0,0,.035))}
		.dsh-pe-cardLabel{font-size:12px;line-height:16px;color:var(--dsw-alias-label-tertiary,inherit)}
		.dsh-pe-cardValue{font-size:16px;font-weight:600;line-height:22px;font-variant-numeric:tabular-nums}
		.dsh-pe-models{display:flex;flex-direction:column;gap:3px}
		.dsh-pe-modelRow{display:flex;justify-content:space-between;gap:12px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,inherit)}
		.dsh-pe-modelName{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:var(--dsw-font-mono,ui-monospace,monospace)}
		.dsh-pe-usageFoot{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,inherit)}
		`;
		/** Install the stylesheet once per page. */
		function installStyles() {
			if (typeof document === "undefined") return;
			if (document.getElementById("dsh-prompt-enhance-style") !== null) return;
			const style = document.createElement("style");
			style.id = "dsh-prompt-enhance-style";
			style.textContent = CSS;
			document.head.appendChild(style);
		}
		//#endregion

		//#region copy
		/** Localized labels, mirroring the source product's own strings. */
		const COPY = {
			zh: {
				tooltip: "增强提示词",
				enhancing: "增强中…",
				revert: "恢复原文",
				failed: "增强失败",
				tooLong: (limit) => `超出 ${limit} 字符上限`,
				off: "提示词增强已关闭",
				needText: "先输入内容再增强",
				usage: (input, output) => `累计 ↑${input} ↓${output}`,
			},
			en: {
				tooltip: "Enhance prompt",
				enhancing: "Enhancing…",
				revert: "Revert to original",
				failed: "Enhance failed",
				tooLong: (limit) => `Over the ${limit}-character limit`,
				off: "Prompt enhancement is switched off",
				needText: "Type something to enhance",
				usage: (input, output) => `total ↑${input} ↓${output}`,
			},
		};
		/** Pick the copy table for the page language. */
		function copy() {
			const lang = typeof navigator === "undefined" ? "en" : String(navigator.language || "en").toLowerCase();
			return lang.startsWith("zh") ? COPY.zh : COPY.en;
		}
		/** Carry a user-facing message on the error object so the catch can tell it apart. */
		function localized(message) {
			const error = new Error(message);
			error.localized = true;
			return error;
		}
		/** Compact token figure: 812 → "812", 12_345 → "12.3k". */
		function formatTokens(value) {
			const n = Math.max(0, Math.round(Number(value) || 0));
			return n < 1000 ? String(n) : `${(n / 1000).toFixed(n < 10000 ? 1 : 0)}k`;
		}
		//#endregion

		//#region faces
		/** Route that runs one enhancement. */
		const ROUTE = "/api/dsh-prompt-enhance/enhance";
		/** Route that reports live settings and accumulated token totals. */
		const STATE_ROUTE = "/api/dsh-prompt-enhance/state";
		/** Draft poll interval: the fallback when the composer store stays quiet. */
		const POLL_MS = 500;
		/** Wait this long before retrying a session scope that was not ready yet. */
		const RESOLVE_RETRY_MS = 1500;
		/** Give up on a silent host after this long instead of spinning forever. */
		/** Transport ceiling for one enhancement; the Host enforces its own cap below this. */
		const CLIENT_TIMEOUT_MS = 130000;
		/** The poll route for a running enhancement. */
		const STATUS_ROUTE = "/api/dsh-prompt-enhance/enhance-status";
		/** A kickoff request only hands back a job id, so its ceiling is short. */
		const START_TIMEOUT_MS = 20000;
		/** One poll is a tiny read; a slow one is retried on the next tick. */
		const STATUS_TIMEOUT_MS = 10000;
		/** Transport retries after a dropped connection, before the click is called a failure. */
		const TRANSPORT_RETRIES = 2;
		/** Drafts up to this length travel as a query string instead of a POST body. */
		const GET_MAX_CHARS = 6000;
		/**
		* The `fetch` this module was handed at load time.
		*
		* Peer plugins install their own `window.fetch` wrapper after the boot graph
		* runs, and a wrapper that mangles unknown routes turns our click into an
		* `AbortError` that never reaches the Host. Keeping a private reference to the
		* original function is the difference between "the button works" and "the
		* button spins".
		*/
		const nativeFetch = typeof globalThis.fetch === "function" ? globalThis.fetch.bind(globalThis) : void 0;

		/**
		* Native XHR pieces captured at module load. Peer plugins patch
		* `XMLHttpRequest.prototype` after boot; a call through a patched method can be
		* swallowed silently, which is exactly the "request that never arrives"
		* symptom. Holding the originals keeps our transport independent of them.
		*/
		const NativeXhr = globalThis.XMLHttpRequest;
		const nativeXhrOpen = NativeXhr?.prototype?.open;
		const nativeXhrSend = NativeXhr?.prototype?.send;
		const nativeXhrSetHeader = NativeXhr?.prototype?.setRequestHeader;
		/**
		* Last transport failure, kept only for the `?pe=debug` tooltip: the tooltip
		* itself stays short, but a developer needs the actual error to tell a 404
		* from a refused connection.
		*/
		let lastErrorText = "";
		/** Last transport outcome, shown only under `?pe=debug`. */
		let lastTransport = "";
		/** A settings read that never answers must not outlive the click that asked. */
		const STATE_TIMEOUT_MS = 8000;
		/** How long an error stays on the button before it turns neutral again. */
		const ERROR_MS = 4000;
		/** Config defaults, used until the host's state arrives. */
		const DEFAULT_STATE = {
			enabled: true,
			maxInputChars: 8000,
			usageInTooltip: true,
			showWhenEmpty: false,
			processing: false,
			totals: { calls: 0, inputTokens: 0, outputTokens: 0 },
		};
		/** Per-session faces, so a re-render reuses one store identity. */
		const faces = /* @__PURE__ */ new Map();
		/**
		* Whether a session is mid-turn right now. `uiSession.sessionStatus` is the
		* Client's own root source for that fact (the one the composer's stop
		* button reads), so the button agrees with the rest of the composer.
		* @param ctx - browser plugin context.
		* @param sessionId - the session to ask about.
		* @returns true while the session runs a turn or waits on an interaction.
		*/
		function readProcessing(ctx, sessionId) {
			try {
				const status = ctx.get("uiSession")?.sessionStatus?.getSnapshot?.();
				if (status === undefined || status === null) return false;
				const row = typeof status.get === "function" ? status.get(sessionId) : status[sessionId];
				return row?.running === true || row?.pendingInteraction !== undefined;
			} catch {
				return false;
			}
		}
		/** Draft text captured before an enhancement, per session (the revert target). */
		const originals = /* @__PURE__ */ new Map();
		/** The enhanced text actually written into the draft, per session. */
		const enhancedTexts = /* @__PURE__ */ new Map();
		/**
		* Whether that enhanced text has landed in the composer yet. Until it has,
		* the draft still holds the pre-enhancement text and must not be mistaken
		* for a user edit.
		*/
		const enhancedSettled = /* @__PURE__ */ new Map();
		/**
		* Build the store behind one session's button: the live draft from the
		* composer input shell, the host's settings, and the request state.
		* @param ctx - browser plugin context.
		* @param sessionId - the session the composer belongs to.
		* @returns the face the view renders.
		*/
		function faceFor(ctx, sessionId) {
			const cached = faces.get(sessionId);
			if (cached !== void 0) return cached;
			let shell;
			let unresolved = false;
			let poller;
			let errorTimer;
			let statusUnsub;
			let stateUnsub;
			let retryTimer;
			let reading = false;
			let snapshot = {
				draft: "",
				ready: false,
				pending: false,
				enhanced: originals.has(sessionId),
				error: "",
				...DEFAULT_STATE,
			};
			const listeners = /* @__PURE__ */ new Set();
			const emit = () => {
				for (const listener of listeners) {
					try {
						listener();
					} catch {}
				}
			};
			const patch = (next) => {
				let changed = false;
				for (const key of Object.keys(next)) {
					if (snapshot[key] !== next[key]) {
						changed = true;
						break;
					}
				}
				if (!changed) return;
				snapshot = {
					...snapshot,
					...next
				};
				emit();
			};
			/** Show one transient message, then hand the button back to its idle label. */
			const flashError = (message) => {
				patch({ error: message });
				if (errorTimer !== void 0) clearTimeout(errorTimer);
				errorTimer = setTimeout(() => {
					errorTimer = void 0;
					if (!snapshot.pending) patch({ error: "" });
				}, ERROR_MS);
			};
			/**
			* Fold one host `state` payload into the snapshot. Shared by the network
			* read and by the settings-page broadcast, so both paths agree.
			* @param payload - the `{config, usage}` body the host returns.
			*/
			const applyStatePayload = (payload) => {
				if (payload === undefined || payload === null) return;
				const config = payload.config;
				if (config === undefined || config === null) return;
				const usage = payload.usage;
				patch({
					enabled: config.enabled !== false,
					maxInputChars: Number.isFinite(config.maxInputChars) ? config.maxInputChars : DEFAULT_STATE.maxInputChars,
					usageInTooltip: config.usageInTooltip !== false,
					showWhenEmpty: config.showWhenEmpty === true,
					// A payload without a ledger (a settings-only broadcast) must not
					// reset totals the button already shows.
					...(usage === undefined ? {} : {
						totals: {
							calls: Number(usage.calls) || 0,
							inputTokens: Number(usage.inputTokens) || 0,
							outputTokens: Number(usage.outputTokens) || 0
						}
					})
				});
			};
			/** Pull the host's live settings and accumulated totals. */
			const refreshState = async () => {
				try {
					const response = await nativeFetch(STATE_ROUTE, {
					method: "GET",
					signal: typeof AbortSignal?.timeout === "function" ? AbortSignal.timeout(STATE_TIMEOUT_MS) : void 0
				});
					const payload = await response.json().catch(() => void 0);
					applyStatePayload(payload);
				} catch {}
			};
			/**
			* The shell this session is rendering right now. A new turn tears the old one
			* down and builds another, so this is asked again on every read rather than
			* cached: a cached shell goes silent and the button freezes on an empty draft.
			*/
			const shellNow = () => {
				const actx = ctx.sessions.scope(sessionId);
				if (actx === void 0) throw new Error("no session scope");
				const conversation = actx.get("conversation");
				if (conversation === void 0) throw new Error("no conversation service");
				return conversation.input.for(actx);
			};
			/** Adopt one shell and follow its draft store; the previous store is released. */
			const rebind = (next) => {
				if (shell !== void 0 && shell !== next && stateUnsub !== void 0) {
					try {
						stateUnsub();
					} catch {}
					stateUnsub = void 0;
				}
				shell = next;
				// The draft is the one value that must not wait for a poll: the button
				// appearing on the first keystroke is the visible promise.
				try {
					const store = next.state;
					if (stateUnsub === void 0 && typeof store?.subscribe === "function") stateUnsub = store.subscribe(read);
				} catch {}
				read();
			};
			const readOnce = () => {
				try {
					const live = shellNow();
					if (live !== shell) rebind(live);
					const state = shell.state.getSnapshot();
					const draft = typeof state?.draft === "string" ? state.draft : "";
					const processing = readProcessing(ctx, sessionId);
					// Once the enhanced text has landed, the first edit by the user
					// retires it: reverting then would replace what they just typed.
					let dropped = false;
					const landing = enhancedTexts.get(sessionId);
					if (landing !== void 0) {
						const edited = enhancedSettled.get(sessionId) === true ? draft !== landing : draft !== originals.get(sessionId) && draft !== landing;
						if (!edited && enhancedSettled.get(sessionId) !== true && draft === landing) enhancedSettled.set(sessionId, true);
						if (edited) {
							originals.delete(sessionId);
							enhancedTexts.delete(sessionId);
							enhancedSettled.delete(sessionId);
							dropped = true;
						}
					}
					if (!snapshot.ready || draft !== snapshot.draft || processing !== snapshot.processing || dropped) patch({
						draft,
						ready: true,
						processing,
						...(dropped ? { enhanced: false } : {})
					});
				} catch (error) {
					console.warn("[prompt-enhance] read failed", error);
				}
			};
			/**
			* Read once, with a re-entry guard: the composer store notifies synchronously
			* from `setDraft`, and an unguarded read there would recurse through the
			* listeners.
			*/
			const read = () => {
				if (reading) return;
				reading = true;
				try {
					readOnce();
				} finally {
					reading = false;
				}
			};
			/** Poll as a backstop for stores that stay silent across a shell swap. */
			const startPolling = () => {
				if (poller !== void 0) return;
				poller = setInterval(read, POLL_MS);
				if (typeof poller?.unref === "function") poller.unref();
			};
			/** Attach to the live composer; a session mid-teardown retries shortly. */
			const resolve = () => {
				if (unresolved) return shell;
				try {
					rebind(shellNow());
					startPolling();
					// The turn starting or ending is the one state change a 0.5s poll
					// would show late; the status store pushes it now.
					try {
						const status = ctx.get("uiSession")?.sessionStatus;
						if (status !== void 0) statusUnsub = status.subscribe(read);
					} catch {}
				} catch (error) {
					console.warn("[prompt-enhance] resolve failed", error);
					// The session scope can be mid-teardown on the first render; retry
					// shortly instead of hiding the button for the session's lifetime.
					unresolved = true;
					if (retryTimer !== void 0) clearTimeout(retryTimer);
					retryTimer = setTimeout(() => {
						retryTimer = void 0;
						unresolved = false;
						// Heal without a remount: the composer may not have existed on
						// the first render of the session.
						try {
							resolve();
							read();
						} catch {}
					}, RESOLVE_RETRY_MS);
					if (typeof retryTimer?.unref === "function") retryTimer.unref();
				}
				return shell;
			};
			/** Run one enhancement for this session's current draft. */
			const inflight = /* @__PURE__ */ new Set();
			/** Run one enhancement for this session's current draft. */
			const enhance = async () => {
				if (inflight.has(sessionId)) return;
				resolve();
				read();
				if (shell === void 0 || snapshot.pending) return;
				const labels = copy();
				const text = String(shell?.state.getSnapshot()?.draft ?? snapshot.draft).trim();
				if (text.length === 0) return;
				if (snapshot.enabled !== true) {
					flashError(labels.off);
					return;
				}
				if (text.length > snapshot.maxInputChars) {
					flashError(labels.tooLong(snapshot.maxInputChars));
					return;
				}
				inflight.add(sessionId);
				lastErrorText = "";
				patch({
					pending: true,
					error: ""
				});
				// Settings refresh runs alongside the request: a hung GET must never
				// keep the button spinning, and the click uses what is already known.
				void refreshState();
				try {
					// The job id is chosen here and rides a POST body together with the
					// draft: a page layer that owns its request queue can swallow a
					// cross-plugin `fetch`, and on this page a query string, a custom header
					// and an unregistered path segment all fail to get an answer.
					// No query string, no header, no path segment: on this page those are the
					// shapes that never get an answer. A POST body is the one carrier that
					// works, and the job id travels in it so the poll below can find the job
					// even when the kickoff itself is queued behind peer long-polls.
					const job = newJobId();
					void xhrJson(ROUTE, {
						method: "POST",
						body: JSON.stringify({ job, text }),
						timeoutMs: 0
					}).catch(() => {
						// Some pages drop a body but pass a query: one retry, different shape.
						void xhrJson(`${ROUTE}?job=${encodeURIComponent(job)}&text=${encodeDraft(text)}`, {
							method: "GET",
							timeoutMs: 0
						}).catch(() => {});
					});
					const pollMs = POLL_MS;
					// The Host runs the call as a job, so every request here is a short one:
					// a busy page cannot strand the answer in a long-held connection.
					const deadline = Date.now() + CLIENT_TIMEOUT_MS;
					const pause = pollMs;
					let payload;
					for (;;) {
						await new Promise((done) => setTimeout(done, pause));
						if (Date.now() > deadline) throw new Error(labels.failed);
						let polled;
						try {
							polled = await xhrJson(STATUS_ROUTE, {
								method: "POST",
								body: JSON.stringify({ job }),
								timeoutMs: STATUS_TIMEOUT_MS
							});
						} catch {
							polled = await xhrJson(`${STATUS_ROUTE}?job=${encodeURIComponent(job)}`, {
								method: "GET",
								timeoutMs: STATUS_TIMEOUT_MS
							});
						}
						const progress = polled.payload;
						if (progress === void 0) continue;
						if (progress.ok !== true) throw enhanceFailure(progress, labels);
						if (progress.state === "running") continue;
						payload = progress.payload;
						if (payload === void 0) throw new Error(labels.failed);
						if (payload.ok !== true) throw enhanceFailure(payload, labels);
						break;
					}
					if (payload === void 0) throw new Error(labels.failed);
					if (payload.ok !== true) {
						// Only the two outcomes the user can act on get their own wording;
						// provider internals stay in the console instead of the tooltip.
						if (payload.code === "input_too_long") throw localized(labels.tooLong(payload.limit ?? snapshot.maxInputChars));
						if (payload.code === "disabled") throw localized(labels.off);
						if (typeof payload.message === "string") console.warn("[prompt-enhance]", payload.message);
						throw new Error(labels.failed);
					}
					if (typeof payload.text !== "string" || payload.text.trim().length === 0) throw new Error(labels.failed);
					const enhanced = payload.text.trim();
					originals.set(sessionId, text);
					enhancedTexts.set(sessionId, enhanced);
					enhancedSettled.delete(sessionId);
					patch({
						enhanced: true,
						error: "",
						...(payload.totals === void 0 ? {} : {
							totals: {
								calls: Number(payload.totals.calls) || 0,
								inputTokens: Number(payload.totals.inputTokens) || 0,
								outputTokens: Number(payload.totals.outputTokens) || 0
							}
						})
					});
					// Write straight through the shell this read holds: the composer
					// adopts the text on its next tick.
					const target = shell;
					if (target === void 0) throw new Error("composer shell is gone");
					target.setDraft(enhanced);
				} catch (error) {
					lastErrorText = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
					const message = error instanceof Error && error.localized === true ? error.message : copy().failed;
					if (error instanceof Error && error.localized !== true) console.warn("[prompt-enhance] enhance failed", error);
					flashError(message);
				} finally {
					inflight.delete(sessionId);
					// Whatever happened above, the button must never stay spinning.
					if (snapshot.pending) patch({ pending: false });
				}
			};

			/** Restore the draft captured before the last enhancement. */
			const revert = () => {
				const input = resolve();
				const original = originals.get(sessionId);
				if (input === void 0 || original === void 0) return;
				originals.delete(sessionId);
				enhancedTexts.delete(sessionId);
				enhancedSettled.delete(sessionId);
				setTimeout(() => {
					try {
						input.setDraft(original);
					} catch {}
				}, 0);
				patch({
					enhanced: false,
					error: ""
				});
			};
			const face = {
				sessionId,
				getSnapshot: () => snapshot,
				subscribe: (listener) => {
					listeners.add(listener);
					// A late mount (the slot renders on first paint of the composer)
					// resolves right here, so the first keystroke is not lost.
					if (!snapshot.ready) queueMicrotask(() => {
						try {
							resolve();
							read();
						} catch {}
					});
					return () => {
						listeners.delete(listener);
					};
				},
				/** Fold a settings change the settings page just made. */
				applyState: applyStatePayload,
				refreshState,
				enhance,
				revert,
				dispose: () => {
					try {
						if (poller !== void 0) clearInterval(poller);
					} catch {}
					try {
						if (errorTimer !== void 0) clearTimeout(errorTimer);
					} catch {}
					try {
						statusUnsub?.();
					} catch {}
					try {
						stateUnsub?.();
					} catch {}
					try {
						if (retryTimer !== void 0) clearTimeout(retryTimer);
					} catch {}
					statusUnsub = void 0;
					stateUnsub = void 0;
					retryTimer = void 0;
					reading = false;
					poller = void 0;
					errorTimer = void 0;
					shell = void 0;
					unresolved = false;
					listeners.clear();
					faces.delete(sessionId);
				}
			};
			faces.set(sessionId, face);
			void refreshState();
			return face;
		}
		/**
		* Push a settings change to every mounted composer at once: the settings
		* page saves a value, and the buttons already on screen must reflect it
		* without waiting for a session switch or a reload.
		* @param payload - `{config, usage}` in the shape the host returns.
		* @param except - session id to skip (the page's own bookkeeping).
		*/
		function broadcastState(payload, except) {
			for (const [sessionId, face] of faces) {
				if (sessionId === except) continue;
				try {
					face.applyState(payload);
				} catch {}
			}
		}
		//#endregion

		//#region view
		/** Sparkle glyph (the enhancement affordance). */
		function SparkleIcon() {
			return react.createElement("svg", {
				width: 16,
				height: 16,
				viewBox: "0 0 24 24",
				fill: "none",
				stroke: "currentColor",
				strokeWidth: 1.7,
				strokeLinecap: "round",
				strokeLinejoin: "round",
				"aria-hidden": "true"
			}, react.createElement("path", { d: "M11 3.5l1.7 4.1 4.1 1.7-4.1 1.7L11 15.1 9.3 11 5.2 9.3l4.1-1.7z" }), react.createElement("path", { d: "M17.6 14.4l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z" }));
		}
		/** Revert glyph (shown after a successful enhancement). */
		function RevertIcon() {
			return react.createElement("svg", {
				width: 16,
				height: 16,
				viewBox: "0 0 24 24",
				fill: "none",
				stroke: "currentColor",
				strokeWidth: 1.7,
				strokeLinecap: "round",
				strokeLinejoin: "round",
				"aria-hidden": "true"
			}, react.createElement("path", { d: "M3 3v6h6" }), react.createElement("path", { d: "M3.5 13a8.5 8.5 0 1 0 2.2-8.4L3 9" }));
		}
		/** Busy glyph. */
		function SpinnerIcon() {
			return react.createElement("svg", {
				className: "dsh-pe-spin",
				width: 16,
				height: 16,
				viewBox: "0 0 24 24",
				fill: "none",
				stroke: "currentColor",
				strokeWidth: 2,
				strokeLinecap: "round",
				"aria-hidden": "true"
			}, react.createElement("path", { d: "M12 3a9 9 0 0 1 9 9", opacity: 1 }), react.createElement("circle", { cx: 12, cy: 12, r: 9, opacity: .2 }));
		}
		/**
		* The tooltip text: the state label, plus the accumulated token totals
		* when the host settings ask for them.
		* @param snapshot - the face snapshot.
		* @param labels - the active copy table.
		* @returns the tooltip string.
		*/
		function tooltipText(snapshot, labels) {
			const state = snapshot.pending ? labels.enhancing : snapshot.enhanced ? labels.revert : labels.tooltip;
			if (snapshot.error.length > 0) return snapshot.error;
			if (!snapshot.usageInTooltip || snapshot.totals.calls <= 0) return state;
			return `${state} · ${labels.usage(formatTokens(snapshot.totals.inputTokens), formatTokens(snapshot.totals.outputTokens))}`;
		}
		/**
		* The composer enhance button: one circular ghost control in the tool row
		* left of the model selector, hidden while the draft is empty unless the
		* settings say otherwise.
		* @param face - the session face injected by the slot.
		* @returns the button, or null when the button should stay hidden.
		*/
		function EnhanceButton(face) {
			const snapshot = react.useSyncExternalStore(face.subscribe, face.getSnapshot);
			const labels = copy();
			const hasText = snapshot.draft.trim().length > 0;
			// Draft mode off (the default): the button appears with content, and
			// also while a turn runs — the composer hides its tool row then, so an
			// empty composer would otherwise take the affordance away exactly when
			// the next prompt is being written.
			// Draft mode on: the button is always there, greyed out until there is
			// something to enhance.
			const alwaysVisible = snapshot.showWhenEmpty;
			if (!snapshot.enabled) return null;
			if (!snapshot.ready) return null;
			if (!alwaysVisible && !hasText && !snapshot.processing && !snapshot.pending && !snapshot.enhanced) return null;
			const state = snapshot.error.length > 0 ? "error" : snapshot.pending ? "pending" : snapshot.enhanced ? "enhanced" : "idle";
			const label = snapshot.error.length > 0 || hasText || snapshot.enhanced
				? tooltipText(snapshot, labels)
				: labels.needText;
			const disabled = snapshot.pending || (!hasText && !snapshot.enhanced);
			// `?pe=debug` puts the button's own view of the draft into its tooltip:
			// the only way to see what a mounted button reads without a console.
			const debugOn = typeof location !== "undefined" && String(location.search).includes("pe=debug");
			const title = debugOn ? `${label} [d${snapshot.draft.length} r${snapshot.ready ? 1 : 0} p${snapshot.pending ? 1 : 0} s${snapshot.showWhenEmpty ? 1 : 0} en${snapshot.enabled ? 1 : 0} m${snapshot.maxInputChars} e${snapshot.error.length}${lastErrorText === "" ? "" : ` err:${lastErrorText.slice(0, 90)}`}${lastTransport === "" ? "" : ` t:${lastTransport}`}]` : label;
			const onClick = () => {
				if (disabled) return;
				if (snapshot.enhanced) face.revert();
				else void face.enhance();
			};
			return react.createElement("button", {
				type: "button",
				className: "dsh-pe-btn",
				"data-state": state,
				"data-pending": snapshot.pending ? "true" : "false",
				"data-processing": snapshot.processing ? "true" : "false",
				disabled,
				title,
				"aria-label": title,
				"aria-disabled": disabled ? "true" : "false",
				onClick
			}, snapshot.pending ? react.createElement(SpinnerIcon) : snapshot.enhanced ? react.createElement(RevertIcon) : react.createElement(SparkleIcon));
		}
		//#endregion

		//#region settings page
		/** Route the settings page reads and writes. */
		const SETTINGS = "/api/dsh-prompt-enhance/settings";
		/** Route the settings page reads the ledger from. */
		const STATE = "/api/dsh-prompt-enhance/state";
		/** Route the ledger reset posts to. */
		const RESET = "/api/dsh-prompt-enhance/usage/reset";
		/** Last successful settings read, so reopening the page paints at once. */
		let cachedSettings;
		/** Last successful ledger read, paired with {@link cachedSettings}. */
		let cachedUsage;
		/**
		* Field descriptors in page order. `kind` picks the control; the bounds
		* mirror the schema in `lib/config.js`, which the Host enforces anyway.
		*/
		const FIELDS = [
			{ key: "enabled", kind: "boolean", zh: "启用增强按钮", en: "Enable the enhance button", zhHint: "关闭后输入框不再出现该按钮，也不会调用模型", enHint: "Off hides the composer button and stops all model calls" },
			{ key: "provider", kind: "provider", zh: "模型供应方", en: "Provider", zhHint: "选择已配置的 API 供应方 id；留空表示沿用当前会话的模型", enHint: "An API provider id configured in this deployment; empty follows the session's model", zhPlaceholder: "留空 = 沿用当前会话", enPlaceholder: "empty = session model" },
			{ key: "model", kind: "model", zh: "模型", en: "Model", zhHint: "所选供应方下的模型 id；留空表示沿用当前会话的模型", enHint: "A model id under that provider; empty follows the session's model", zhPlaceholder: "留空 = 沿用当前会话", enPlaceholder: "empty = session model" },
			{ key: "maxInputChars", kind: "number", zh: "输入字符上限", en: "Input character limit", zhHint: "1–200000，超过时直接提示，不调用模型", enHint: "1–200000; over the limit the click is refused without a model call", min: 1, max: 200000, step: 100 },
			{ key: "maxOutputChars", kind: "number", zh: "输出字符上限", en: "Output character limit", zhHint: "0 表示不限制，否则 1–8000", enHint: "0 disables the cap, otherwise 1–8000", min: 0, max: 8000, step: 50 },
			{ key: "timeoutMs", kind: "number", zh: "请求超时（毫秒）", en: "Request timeout (ms)", zhHint: "5000–600000", enHint: "5000–600000", min: 5000, max: 600000, step: 5000 },
			{ key: "trackUsage", kind: "boolean", zh: "记录 token 用量", en: "Record token usage", zhHint: "写入本地账本，累计输入 / 输出", enHint: "Writes a local ledger of input and output tokens" },
			{ key: "usageInTooltip", kind: "boolean", zh: "悬停显示累计用量", en: "Show totals in the tooltip", zhHint: "在按钮提示里追加「累计 ↑输入 ↓输出」", enHint: "Appends the running totals to the button tooltip" },
			{ key: "showWhenEmpty", kind: "boolean", zh: "草稿模式：空输入也显示按钮", en: "Draft mode: keep the button on an empty draft", zhHint: "关闭：有文字才出现（处理中无文字也会出现）；开启：按钮常驻，无文字时置灰", enHint: "Off: appears with text, and during a running turn even when empty. On: always shown, greyed out while empty" },
		];
		/** Copy for the settings page. */
		const PAGE_COPY = {
			zh: {
				nav: "增强提示词",
				title: "增强提示词",
				intro: "输入框右侧的星芒按钮把草稿改写成更适合交给模型的提示词。以下设置即时生效：改完下一次点击就按新值执行，不需要重启。",
				loading: "读取设置…",
				unavailable: "当前部署没有组合 Host 设置服务，这里只能查看，无法保存。",
				saving: "保存中…",
				saved: "已保存",
				savedWarn: (reason) => `已保存，但${reason}`,
				conflict: "设置已被其他地方修改，已重新载入，请重试。",
				failed: "保存失败",
				usageTitle: "累计用量",
				usageEmpty: "还没有调用记录。",
				usageUnknown: "用量读取失败，点「重新读取」再试。",
				usageLine: (calls, input, output) => `${calls} 次调用 · 输入 ${input} · 输出 ${output} tokens`,
				cardCalls: "调用次数",
				cardInput: "输入 tokens",
				cardOutput: "输出 tokens",
				cardTotal: "合计 tokens",
				cardFailures: "失败",
				updatedAt: (time) => `最后记录 ${time}`,
				byModel: "按模型",
				providerUnknown: (value) => `「${value}」不在当前部署的供应方列表里`,
				modelUnknown: (value) => `「${value}」不在该供应方的模型列表里`,
				providerEmpty: "当前部署没有报告可用的供应方，可直接填写 id",
				sessionHint: (provider, model) => `当前会话：${provider}/${model}`,
				invalidNumber: "这里要填数字；已恢复原来的值。",
				saveFailed: (reason) => `保存失败：${reason}`,
				reset: "清零统计",
				resetting: "清零中…",
				resetDone: "统计已清零",
				reload: "重新读取",
				followSession: "当前会话",
			},
			en: {
				nav: "Prompt enhance",
				title: "Prompt enhance",
				intro: "The sparkle button beside the composer rewrites a draft into a prompt the model handles better. Settings apply immediately: the next click uses them, no restart needed.",
				loading: "Reading settings…",
				unavailable: "This deployment composes no Host settings service, so this page cannot save.",
				saving: "Saving…",
				saved: "Saved",
				savedWarn: (reason) => `Saved, with a caveat: ${reason}`,
				conflict: "Settings changed elsewhere; reloaded — try again.",
				failed: "Save failed",
				usageTitle: "Usage so far",
				usageEmpty: "No calls recorded yet.",
				usageUnknown: "Usage could not be read; press Reload to retry.",
				usageLine: (calls, input, output) => `${calls} calls · ${input} in · ${output} out tokens`,
				cardCalls: "Calls",
				cardInput: "Input tokens",
				cardOutput: "Output tokens",
				cardTotal: "Total tokens",
				cardFailures: "Failed",
				updatedAt: (time) => `Last call ${time}`,
				byModel: "By model",
				providerUnknown: (value) => `"${value}" is not among this deployment's providers`,
				modelUnknown: (value) => `"${value}" is not among that provider's models`,
				providerEmpty: "This deployment reports no providers; type an id instead",
				sessionHint: (provider, model) => `Session: ${provider}/${model}`,
				invalidNumber: "This field takes a number; the stored value was kept.",
				saveFailed: (reason) => `Save failed: ${reason}`,
				reset: "Reset totals",
				resetting: "Resetting…",
				resetDone: "Totals cleared",
				reload: "Reload",
				followSession: "session",
			},
		};
		/** The page dictionary for the active locale. */
		function pageCopy() {
			try {
				const language = globalThis.document?.documentElement?.lang ?? globalThis.navigator?.language ?? "zh";
				return String(language).toLowerCase().startsWith("en") ? PAGE_COPY.en : PAGE_COPY.zh;
			} catch {
				return PAGE_COPY.zh;
			}
		}
		/**
		* Mint a job id the host will accept: 4–64 url-safe characters.
		* @returns a fresh id for one enhancement.
		*/
		function newJobId() {
			const crypto = globalThis.crypto;
			if (typeof crypto?.randomUUID === "function") return crypto.randomUUID();
			return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
		}

		/**
		* Pack a draft for a header: UTF-8 → base64 → base64url.
		* @param text - the draft as typed.
		* @returns a header-safe string.
		*/
		function encodeDraft(text) {
			const bytes = new TextEncoder().encode(text);
			let binary = "";
			for (const byte of bytes) binary += String.fromCharCode(byte);
			return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
		}

		/** Turn a failed payload into the message the tooltip should show. */
		function enhanceFailure(payload, labels) {
			if (payload.code === "input_too_long") return localized(labels.tooLong(payload.limit));
			if (payload.code === "disabled") return localized(labels.off);
			if (typeof payload.message === "string" && payload.message !== "") console.warn("[prompt-enhance]", payload.message);
			return new Error(labels.failed);
		}
		/**
		* One JSON round-trip over XMLHttpRequest.
		*
		* The enhance call uses this instead of `fetch` on purpose: a browser-side layer
		* that owns its own request queue can drop a cross-plugin `fetch` and surface it
		* as an `AbortError` that never reaches the Host. XHR is a separate transport.
		* @param url - same-origin route.
		* @param options - method, optional JSON body, timeout in ms.
		* @returns the parsed body plus the HTTP status.
		*/
		function xhrJson(url, options = {}) {
			const method = options.method ?? "GET";
			const timeoutMs = options.timeoutMs === void 0 ? START_TIMEOUT_MS : options.timeoutMs;
			return new Promise((resolve, reject) => {
				const xhr = new NativeXhr();
				nativeXhrOpen.call(xhr, method, url, true);
				xhr.timeout = timeoutMs;
				nativeXhrSetHeader.call(xhr, "accept", "application/json");
				if (options.body !== void 0) nativeXhrSetHeader.call(xhr, "content-type", "application/json");
				for (const [name, value] of Object.entries(options.headers ?? {})) nativeXhrSetHeader.call(xhr, name, String(value));
				xhr.onload = () => {
					lastTransport = `${method} ${url.slice(0, 48)} -> ${xhr.status}`;
					let payload;
					try {
						payload = JSON.parse(xhr.responseText);
					} catch {
						payload = void 0;
					}
					resolve({
						ok: xhr.status >= 200 && xhr.status < 300,
						status: xhr.status,
						payload
					});
				};
				xhr.onerror = () => {
					lastTransport = `${method} ${url.slice(0, 48)} -> network error`;
					reject(new Error(`transport error (status ${xhr.status})`));
				};
				xhr.ontimeout = () => {
					lastTransport = `${method} ${url.slice(0, 48)} -> timeout`;
					reject(new Error(`transport timeout after ${timeoutMs}ms`));
				};
				xhr.onabort = () => reject(new Error("transport aborted"));
				nativeXhrSend.call(xhr, options.body ?? null);
			});
		}

		/** One JSON round-trip over a route. */
		async function callJson(url, init) {
			const response = await nativeFetch(url, { credentials: "same-origin", ...init });
			let payload = undefined;
			try {
				payload = await response.json();
			} catch {}
			return { ok: response.ok, status: response.status, payload };
		}
		/**
		* Normalize the Host's ledger report. The Host answers with flat totals
		* (`calls`, `inputTokens`, …); older builds nested them under `totals`, so
		* both shapes are read here and the page never renders a false zero.
		* @param usage - whatever the route returned.
		* @returns normalized totals, or undefined when nothing was read.
		*/
		function usageShape(usage) {
			if (usage === undefined || usage === null || typeof usage !== "object") return undefined;
			const nested = usage.totals !== null && typeof usage.totals === "object" ? usage.totals : {};
			const pick = (key) => {
				const value = Number(usage[key] ?? nested[key]);
				return Number.isFinite(value) && value > 0 ? Math.round(value) : 0;
			};
			const byModel = usage.byModel !== null && typeof usage.byModel === "object" ? usage.byModel : {};
			const models = Object.entries(byModel).map(([name, entry]) => ({
				name,
				calls: Math.max(0, Math.round(Number(entry?.calls) || 0)),
				inputTokens: Math.max(0, Math.round(Number(entry?.inputTokens) || 0)),
				outputTokens: Math.max(0, Math.round(Number(entry?.outputTokens) || 0))
			})).sort((left, right) => right.calls - left.calls);
			return {
				calls: pick("calls"),
				failures: pick("failures"),
				inputTokens: pick("inputTokens"),
				outputTokens: pick("outputTokens"),
				updatedAt: typeof usage.updatedAt === "string" ? usage.updatedAt : "",
				models
			};
		}
		/** Provider ids the deployment reported, for the datalist and the checks. */
		function providerIds(providers) {
			return Array.isArray(providers) ? providers.map((entry) => String(entry?.id ?? "")).filter((id) => id.length > 0) : [];
		}
		/** Model ids under one provider, or every reported model when the provider is unknown. */
		function modelIds(providers, provider) {
			if (!Array.isArray(providers)) return [];
			const rows = provider.length > 0 ? providers.filter((entry) => entry?.id === provider) : providers;
			const ids = new Set();
			for (const entry of rows) for (const model of Array.isArray(entry?.models) ? entry.models : []) {
				const id = String(model?.id ?? "");
				if (id.length > 0) ids.add(id);
			}
			return [...ids];
		}
		/** One labelled figure in the usage grid. */
		function usageCard(label, value) {
			return react.createElement("div", { className: "dsh-pe-card", key: label },
				react.createElement("div", { className: "dsh-pe-cardLabel" }, label),
				react.createElement("div", { className: "dsh-pe-cardValue" }, value));
		}
		/**
		* The settings section: one row per {@link FIELDS} entry, a save on every
		* change, and the ledger with its reset. Rendered by the Settings shell, so
		* it only mounts when the user opens it.
		* @param props - nothing this page needs; the shell may pass `close`.
		*/
		function SettingsPage() {
			const copy = pageCopy();
			const [state, setState] = react.useState(() => cachedSettings === undefined
				? { status: "loading", value: {}, revision: undefined, usage: undefined, providers: [], session: undefined, writable: true, reason: "" }
				: { status: "ready", value: cachedSettings.value, revision: cachedSettings.revision, usage: cachedUsage, providers: cachedSettings.providers ?? [], session: cachedSettings.session, writable: cachedSettings.writable, reason: "" });
			const [note, setNote] = react.useState("");
			const [busy, setBusy] = react.useState(false);
			/** Text and number fields edit locally and commit on blur or Enter. */
			const [edits, setEdits] = react.useState({});
			const load = react.useCallback(async () => {
				let settings = { ok: false, status: 0, payload: undefined };
				let live = { ok: false, status: 0, payload: undefined };
				try {
					[settings, live] = await Promise.all([callJson(SETTINGS), callJson(STATE)]);
				} catch (error) {
					console.warn("[dsh-pe] settings load threw", error);
					setState({ status: "error", value: {}, revision: undefined, usage: undefined, providers: [], session: undefined, writable: false, reason: String(error?.message ?? error) });
					return;
				}
				const usage = live.ok ? live.payload.usage : undefined;
				if (!settings.ok || settings.payload?.ok === false) {
					setState({
						status: "error",
						value: settings.payload?.value ?? {},
						revision: settings.payload?.revision,
						usage,
						providers: settings.payload?.providers ?? [],
						session: settings.payload?.session,
						writable: false,
						reason: settings.payload?.message ?? `HTTP ${settings.status}`
					});
					return;
				}
				const next = {
					value: settings.payload.value ?? {},
					revision: settings.payload.revision,
					providers: settings.payload.providers ?? [],
					session: settings.payload.session,
					writable: settings.payload.available !== false
				};
				setState({ status: "ready", ...next, usage, reason: "" });
				cachedSettings = next;
				cachedUsage = usage;
				// The composer buttons are already mounted; hand them the new
				// configuration now instead of waiting for their next read.
				broadcastState({ config: next.value, usage });
			}, []);
			react.useEffect(() => {
				void load();
			}, [load]);
			const save = react.useCallback(async (key, value) => {
				setBusy(true);
				setNote(copy.saving);
				const result = await callJson(SETTINGS, {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({ values: { [key]: value }, revision: state.revision })
				});
				setBusy(false);
				if (result.ok && result.payload?.ok !== false) {
					setState((previous) => ({
						...previous,
						status: "ready",
						value: result.payload.value ?? previous.value,
						revision: result.payload.revision ?? previous.revision,
						providers: result.payload.providers ?? previous.providers,
						session: result.payload.session ?? previous.session
					}));
					cachedSettings = {
						value: result.payload.value ?? state.value,
						revision: result.payload.revision ?? state.revision,
						providers: result.payload.providers ?? state.providers,
						session: result.payload.session ?? state.session,
						writable: state.writable
					};
					const soft = result.payload?.warning;
					broadcastState({ config: result.payload.value ?? state.value, usage: state.usage });
					setNote(soft?.code === "unknown_model" && typeof soft.value === "string"
						? copy.savedWarn(copy.modelUnknown(soft.value))
						: copy.saved);
					return;
				}
				if (result.status === 409) {
					await load();
					setNote(copy.conflict);
					return;
				}
				// Name the offending value in the page's language instead of echoing
				// the host's English validation message.
				const code = result.payload?.code;
				const detail = result.payload?.value;
				let why = result.payload?.message ?? `HTTP ${result.status}`;
				if (code === "unknown_provider" && typeof detail === "string") why = copy.providerUnknown(detail);
				else if (code === "unknown_model" && typeof detail === "string") why = copy.modelUnknown(detail);
				setNote(copy.saveFailed(why));
			}, [copy, load, state]);
			const reset = react.useCallback(async () => {
				setBusy(true);
				setNote(copy.resetting);
				const result = await callJson(RESET, { method: "POST" });
				setBusy(false);
				if (result.ok) {
					const next = result.payload?.usage;
					setState((previous) => ({ ...previous, usage: next }));
					cachedUsage = next;
					broadcastState({ config: cachedSettings?.value ?? {}, usage: next });
					setNote(copy.resetDone);
					return;
				}
				setNote(copy.saveFailed(result.payload?.message ?? `HTTP ${result.status}`));
			}, [copy]);
			/**
			 * Write one edited field back to the host. Comparing against the stored
			 * value keeps a no-op blur free, and a number field refuses a blank or
			 * non-numeric entry locally instead of posting it.
			 */
			const commit = react.useCallback(async (field, raw) => {
				if (!Object.hasOwn(edits, field.key)) return;
				const drop = () => setEdits((previous) => {
					if (!Object.hasOwn(previous, field.key)) return previous;
					const next = { ...previous };
					delete next[field.key];
					return next;
				});
				const stored = state.value?.[field.key];
				if (field.kind === "number") {
					const text = String(raw ?? "").trim();
					const parsed = Number(text);
					if (text.length === 0 || !Number.isFinite(parsed)) {
						setNote(copy.invalidNumber);
						drop();
						return;
					}
					if (parsed === stored) {
						drop();
						return;
					}
					await save(field.key, parsed);
					drop();
					return;
				}
				const text = String(raw ?? "").trim();
				if (text === (typeof stored === "string" ? stored.trim() : "")) {
					drop();
					return;
				}
				await save(field.key, text);
				drop();
			}, [copy.invalidNumber, edits, save, state.value]);
			if (state.status === "loading") {
				return react.createElement("section", { className: "dsh-pe-page" }, react.createElement("p", { className: "dsh-pe-hint" }, copy.loading));
			}
			const english = copy === PAGE_COPY.en;
			const providers = Array.isArray(state.providers) ? state.providers : [];
			const knownProviders = providerIds(providers);
			const providerValue = typeof state.value?.provider === "string" ? state.value.provider.trim() : "";
			const modelValue = typeof state.value?.model === "string" ? state.value.model.trim() : "";
			const knownModels = modelIds(providers, providerValue);
			const rows = FIELDS.map((field) => {
				const stored = state.value?.[field.key];
				const value = Object.hasOwn(edits, field.key) ? edits[field.key] : stored;
				const label = (english ? field.en : field.zh) ?? field.key;
				const hint = english ? field.enHint : field.zhHint;
				const placeholder = english ? field.enPlaceholder : field.zhPlaceholder;
				const disabled = busy || !state.writable;
				let warn = "";
				/** A note, not a violation: styled as a hint rather than a warning. */
				let soft = false;
				let control;
				if (field.kind === "boolean") {
					control = react.createElement("button", {
						type: "button",
						role: "switch",
						"aria-checked": value === true,
						className: "dsh-pe-switch",
						"data-on": value === true ? "true" : "false",
						"aria-label": label,
						title: label,
						disabled,
						onClick: () => void save(field.key, value !== true)
					}, react.createElement("span", { className: "dsh-pe-knob" }));
				} else if (field.kind === "number") {
					control = react.createElement("input", {
						type: "number",
						className: "dsh-pe-input dsh-pe-number",
						value: typeof value === "number" ? String(value) : typeof value === "string" ? value : "",
						min: field.min,
						max: field.max,
						step: field.step,
						disabled,
						onChange: (event) => setEdits((previous) => ({ ...previous, [field.key]: event.target.value })),
						onBlur: (event) => void commit(field, event.target.value),
						onKeyDown: (event) => {
							if (event.key !== "Enter") return;
							event.preventDefault();
							void commit(field, event.currentTarget.value);
						}
					});
				} else {
					// Provider and model accept only ids this deployment reports; the
					// datalist suggests them and a mismatch is named under the row, so
					// "what goes here" is answered by the field itself, not the README.
					if (field.key === "provider" && knownProviders.length > 0 && providerValue.length > 0 && !knownProviders.includes(providerValue)) warn = copy.providerUnknown(providerValue);
					if (field.key === "provider" && knownProviders.length === 0) {
						warn = copy.providerEmpty;
						soft = true;
					}
					if (field.key === "model" && knownModels.length > 0 && modelValue.length > 0 && !knownModels.includes(modelValue)) warn = copy.modelUnknown(modelValue);
					control = react.createElement("input", {
						type: "text",
						className: "dsh-pe-input",
						value: typeof value === "string" ? value : "",
						placeholder: placeholder ?? "",
						list: field.key === "provider" ? "dsh-pe-providers" : field.key === "model" ? "dsh-pe-models" : undefined,
						disabled,
						onChange: (event) => setEdits((previous) => ({ ...previous, [field.key]: event.target.value })),
						onBlur: (event) => void commit(field, event.target.value),
						onKeyDown: (event) => {
							if (event.key !== "Enter") return;
							event.preventDefault();
							void commit(field, event.currentTarget.value);
						}
					});
				}
				const extra = warn.length > 0
					? react.createElement("div", { className: soft ? "dsh-pe-hint" : "dsh-pe-hint dsh-pe-warn" }, warn)
					: null;
				return react.createElement("div", { className: "dsh-pe-row", key: field.key },
					react.createElement("div", { className: "dsh-pe-rowText" },
						react.createElement("div", { className: "dsh-pe-label" }, label),
						hint === undefined ? null : react.createElement("div", { className: "dsh-pe-hint" }, hint),
						extra),
					react.createElement("div", { className: "dsh-pe-control" }, control));
			});
			const usage = usageShape(state.usage);
			const session = state.session;
			const sessionLine = session !== undefined && typeof session?.provider === "string" && session.provider.length > 0
				? react.createElement("div", { className: "dsh-pe-hint" }, copy.sessionHint(session.provider, String(session.model ?? "")))
				: null;
			let usageBody;
			if (usage === undefined) usageBody = react.createElement("div", { className: "dsh-pe-hint dsh-pe-warn" }, copy.usageUnknown);
			else if (usage.calls === 0) usageBody = react.createElement("div", { className: "dsh-pe-hint" }, copy.usageEmpty);
			else usageBody = react.createElement(react.Fragment, null,
				react.createElement("div", { className: "dsh-pe-usageCards" },
					usageCard(copy.cardCalls, String(usage.calls)),
					usageCard(copy.cardInput, formatTokens(usage.inputTokens)),
					usageCard(copy.cardOutput, formatTokens(usage.outputTokens)),
					usageCard(copy.cardTotal, formatTokens(usage.inputTokens + usage.outputTokens)),
					usage.failures > 0 ? usageCard(copy.cardFailures, String(usage.failures)) : null),
				usage.models.length === 0 ? null : react.createElement("div", { className: "dsh-pe-models" },
					react.createElement("div", { className: "dsh-pe-usageFoot" }, copy.byModel),
					...usage.models.slice(0, 5).map((entry) => react.createElement("div", { className: "dsh-pe-modelRow", key: entry.name },
						react.createElement("span", { className: "dsh-pe-modelName", title: entry.name }, entry.name),
						react.createElement("span", null, `${entry.calls} · ↑${formatTokens(entry.inputTokens)} ↓${formatTokens(entry.outputTokens)}`)))),
				usage.updatedAt.length === 0 ? null : react.createElement("div", { className: "dsh-pe-usageFoot" }, copy.updatedAt(usage.updatedAt.replace("T", " ").slice(0, 19))));
			return react.createElement("section", { className: "dsh-pe-page" },
				react.createElement("h2", { className: "dsh-pe-title" }, copy.title),
				react.createElement("p", { className: "dsh-pe-intro" }, copy.intro),
				sessionLine,
				state.status === "error" ? react.createElement("p", { className: "dsh-pe-hint dsh-pe-warn" }, `${copy.failed}: ${state.reason}`) : null,
				state.writable ? null : react.createElement("p", { className: "dsh-pe-hint dsh-pe-warn" }, copy.unavailable),
				react.createElement("div", { className: "dsh-pe-rows" }, rows),
				react.createElement("datalist", { id: "dsh-pe-providers" }, knownProviders.map((id) => react.createElement("option", { key: id, value: id }))),
				react.createElement("datalist", { id: "dsh-pe-models" }, knownModels.map((id) => react.createElement("option", { key: id, value: id }))),
				react.createElement("div", { className: "dsh-pe-usage" },
					react.createElement("div", { className: "dsh-pe-label" }, copy.usageTitle),
					usageBody,
					react.createElement("div", { className: "dsh-pe-usageActions" },
						react.createElement("button", { type: "button", className: "dsh-pe-textBtn", disabled: busy, onClick: () => void reset() }, copy.reset),
						react.createElement("button", { type: "button", className: "dsh-pe-textBtn", disabled: busy, onClick: () => void load() }, copy.reload))),
				note === "" ? null : react.createElement("p", { className: "dsh-pe-hint dsh-pe-note" }, note));
		}
		//#endregion

		/** Warm the cache at plugin load so the page does not start on a spinner. */
		async function prefetchSettings() {
			try {
				const settings = await callJson(SETTINGS);
				const live = await callJson(STATE);
				if (settings.ok && settings.payload?.ok !== false) {
					cachedSettings = {
						value: settings.payload.value ?? {},
						revision: settings.payload.revision,
						providers: settings.payload.providers ?? [],
						session: settings.payload.session,
						writable: settings.payload.available !== false
					};
					cachedUsage = live.ok ? live.payload.usage : undefined;
				}
			} catch (error) {
				console.warn("[dsh-pe] settings prefetch failed", error);
			}
		}
		const inject = ["slots", "sessions", "uiSession"];
		/** One frozen snapshot for the empty face: `getSnapshot` must stay referentially stable. */
		const EMPTY_SNAPSHOT = Object.freeze({
			draft: "",
			ready: false,
			pending: false,
			enhanced: false,
			error: "",
			...DEFAULT_STATE
		});
		/** Empty face handed to the slot before a session is known. */
		const EMPTY_FACE = {
			sessionId: "",
			getSnapshot: () => EMPTY_SNAPSHOT,
			subscribe: () => () => {},
			refreshState: () => Promise.resolve(),
			enhance: () => {},
			revert: () => {},
			dispose: () => {}
		};
		/**
		* Claim the composer tool row and serve the button there.
		* @param ctx - browser plugin context.
		*/
		function apply(ctx) {
			try {
				installStyles();
			} catch {}
			try {
				ctx.slots.inject("conversation.input.right", () => {
					try {
						const unregister = ctx.slots.register({
							name: "conversation.input.right",
							id: "prompt-enhance",
							order: 14,
							inject: (sessionId) => {
								if (typeof sessionId !== "string" || sessionId.length === 0) return EMPTY_FACE;
								const face = faceFor(ctx, sessionId);
								void face.refreshState();
								return face;
							}
						}, EnhanceButton);
						return () => {
							unregister();
						};
					} catch {
						return () => {};
					}
				});
			} catch {}
			try {
				ctx.slots.inject("settings.section", () => {
					try {
						const unregister = ctx.slots.register({
							name: "settings.section",
							id: "prompt-enhance",
							order: 45,
							label: () => pageCopy().nav,
							inject: () => ({})
						}, SettingsPage);
						return () => {
							unregister();
						};
					} catch {
						return () => {};
					}
				});
			} catch {}
			void prefetchSettings();
		}

		exports.name = "prompt-enhance";
		exports.inject = inject;
		exports.apply = apply;
		exports.SettingsPage = SettingsPage;
		exports.FIELDS = FIELDS;
		exports.EnhanceButton = EnhanceButton;
		exports.faceFor = faceFor;
		exports.tooltipText = tooltipText;
		exports.formatTokens = formatTokens;
		exports.publishSettings = broadcastState;

		return module.exports;
	}
});
