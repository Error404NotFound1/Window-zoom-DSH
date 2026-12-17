'use strict';

window.__ModuleLoader__.load({
  id: '@local/window-zoom',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    let createPortal = null;
    try {
      createPortal = require('react-dom').createPortal;
    } catch {
      createPortal = null;
    }
    const NAMESPACE = 'window-zoom';
    const STORAGE_KEY = 'dsh.window-zoom.percent';
    const PRESETS = Object.freeze([50, 67, 75, 80, 90, 100, 110, 125, 150, 175, 200]);
    const MODIFIERS = Object.freeze(['control', 'alt', 'shift', 'meta']);
    const COORDINATE_NAMES = Object.freeze([
      'clientX', 'clientY', 'pageX', 'pageY', 'offsetX', 'offsetY',
      'movementX', 'movementY', 'x', 'y',
    ]);
    const DICTIONARIES = {
      en: {
        increase: 'Increase interface zoom',
        decrease: 'Decrease interface zoom',
        reset: 'Reset interface zoom',
        zoom: 'Interface zoom',
        maximum: 'Maximum zoom',
        minimum: 'Minimum zoom',
      },
      zh: {
        increase: '增大界面缩放',
        decrease: '减小界面缩放',
        reset: '重置界面缩放',
        zoom: '界面缩放',
        maximum: '已到最大缩放',
        minimum: '已到最小缩放',
      },
    };
    const COMMANDS = Object.freeze([
      Object.freeze({
        id: 'windowZoom.increase',
        labelKey: 'increase',
        code: 'ArrowUp',
        run: (engine) => engine.increase(),
      }),
      Object.freeze({
        id: 'windowZoom.decrease',
        labelKey: 'decrease',
        code: 'ArrowDown',
        run: (engine) => engine.decrease(),
      }),
      Object.freeze({
        id: 'windowZoom.reset',
        labelKey: 'reset',
        code: 'Digit0',
        run: (engine) => engine.reset(),
      }),
    ]);
    const HUD_STYLE = Object.freeze({
      padding: '7px 14px',
      borderRadius: 999,
      border: '1px solid var(--dsw-alias-border-l2)',
      background: 'var(--dsw-alias-bg-overlay)',
      color: 'var(--dsw-alias-label-primary)',
      boxShadow: '0 8px 24px rgba(0, 0, 0, 0.18)',
      fontFamily: 'inherit',
      fontSize: 13,
      fontWeight: 600,
      lineHeight: 1.35,
      fontVariantNumeric: 'tabular-nums',
      whiteSpace: 'nowrap',
      pointerEvents: 'none',
      userSelect: 'none',
    });
    const HUD_LAYER_STYLE = Object.freeze({
      position: 'fixed',
      inset: 0,
      zIndex: 2000,
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'flex-start',
      boxSizing: 'border-box',
      pointerEvents: 'none',
      userSelect: 'none',
    });
    const HUD_SR_STYLE = Object.freeze({
      position: 'absolute',
      width: 1,
      height: 1,
      padding: 0,
      margin: -1,
      overflow: 'hidden',
      clip: 'rect(0, 0, 0, 0)',
      clipPath: 'inset(50%)',
      whiteSpace: 'nowrap',
      border: 0,
    });

    function findDescriptor(target, key) {
      let object = target;
      while (object) {
        const descriptor = Object.getOwnPropertyDescriptor(object, key);
        if (descriptor) return descriptor;
        object = Object.getPrototypeOf(object);
      }
      return undefined;
    }

    function snapToPreset(value) {
      let best = PRESETS[0];
      let distance = Math.abs(value - best);
      for (const candidate of PRESETS) {
        const nextDistance = Math.abs(value - candidate);
        if (nextDistance < distance) {
          best = candidate;
          distance = nextDistance;
        }
      }
      return best;
    }

    function nextPreset(value, direction) {
      const index = PRESETS.indexOf(value);
      if (index === -1) return value;
      const next = index + direction;
      return next < 0 || next >= PRESETS.length ? value : PRESETS[next];
    }

    function readStoredPercent() {
      try {
        const stored = window.localStorage.getItem(STORAGE_KEY);
        if (stored !== null && stored.trim() !== '') {
          const value = Number(stored);
          if (Number.isFinite(value)) return snapToPreset(value);
        }
      } catch {
        // Use the default when storage is unavailable.
      }
      return 100;
    }

    function storePercent(value) {
      try {
        window.localStorage.setItem(STORAGE_KEY, String(value));
      } catch {
        // Storage is best-effort.
      }
    }

    function detectPlatform() {
      const root = document.documentElement;
      const desktop = root && root.dataset ? root.dataset.platform : undefined;
      const device = desktop !== undefined ? desktop : navigator.platform;
      return /darwin|mac|iphone|ipad/iu.test(device || '')
        ? 'macos'
        : /win/iu.test(device || '') ? 'windows' : 'linux';
    }

    function createStatusStore() {
      let status = null;
      let timer = 0;
      const listeners = new Set();
      const emit = () => {
        for (const listener of [...listeners]) listener(status);
      };
      return {
        subscribe(listener) {
          listeners.add(listener);
          return () => {
            listeners.delete(listener);
          };
        },
        get() {
          return status;
        },
        show(next) {
          status = next;
          emit();
          window.clearTimeout(timer);
          timer = window.setTimeout(() => {
            status = null;
            timer = 0;
            emit();
          }, 1400);
        },
        dispose() {
          window.clearTimeout(timer);
          timer = 0;
          listeners.clear();
          status = null;
        },
      };
    }

    function createEngine(getSidebarRight) {
      let percent = readStoredPercent();
      let scale = percent / 100;
      let disposed = false;
      let body = null;
      let bodyMounted = false;
      let savedBodyZoom = '';
      let bodyZoomApplied = false;
      let shimsInstalled = false;
      let shimRestorers = [];
      let readyListener = null;
      let rightbarWasOpen = false;
      let rightbarAutoClosed = false;
      let rightbarTimer = null;

      function notifyResize() {
        window.dispatchEvent(new Event('resize'));
      }

      function applyBodyZoom() {
        if (!body) return;
        if (percent === 100) {
          if (bodyZoomApplied) {
            body.style.zoom = savedBodyZoom;
            bodyZoomApplied = false;
          }
          return;
        }
        body.style.zoom = String(percent / 100);
        bodyZoomApplied = true;
      }

      function mountBody() {
        if (disposed || bodyMounted || !document.body) return;
        body = document.body;
        savedBodyZoom = body.style.zoom;
        bodyMounted = true;
        applyBodyZoom();
        if (percent !== 100) notifyResize();
      }

      function scaleRect(rect) {
        const x = rect.x / scale;
        const y = rect.y / scale;
        const width = rect.width / scale;
        const height = rect.height / scale;
        if (typeof DOMRect === 'function') return new DOMRect(x, y, width, height);
        return {
          x, y, width, height,
          top: y, left: x, right: x + width, bottom: y + height,
          toJSON() {
            return {
              x, y, width, height,
              top: y, left: x, right: x + width, bottom: y + height,
            };
          },
        };
      }

      function scaleRectList(list) {
        const rects = [];
        for (let index = 0; index < list.length; index += 1) {
          rects.push(scaleRect(list[index]));
        }
        const prototype = Object.getPrototypeOf(list);
        const result = prototype ? Object.create(prototype) : {};
        for (let index = 0; index < rects.length; index += 1) {
          Object.defineProperty(result, index, {
            value: rects[index],
            enumerable: true,
            configurable: true,
          });
        }
        Object.defineProperty(result, 'length', { value: rects.length });
        Object.defineProperty(result, 'item', {
          value(index) {
            return index >= 0 && index < rects.length ? rects[index] : null;
          },
          enumerable: true,
          configurable: true,
        });
        Object.defineProperty(result, Symbol.iterator, {
          value() {
            return rects[Symbol.iterator]();
          },
          configurable: true,
        });
        return result;
      }

      function patchMethod(target, name, createWrapper) {
        const descriptor = Object.getOwnPropertyDescriptor(target, name);
        if (!descriptor || typeof descriptor.value !== 'function' || !descriptor.configurable) return;
        const original = descriptor.value;
        const wrapper = createWrapper(original);
        try {
          Object.defineProperty(target, name, { ...descriptor, value: wrapper });
        } catch {
          return;
        }
        shimRestorers.push(() => {
          const current = Object.getOwnPropertyDescriptor(target, name);
          if (current && current.value === wrapper) {
            Object.defineProperty(target, name, descriptor);
          }
        });
      }

      function patchVirtualGetter(target, name, transform) {
        const descriptor = findDescriptor(target, name);
        if (!descriptor || typeof descriptor.get !== 'function' || !descriptor.configurable) return;
        const own = Object.getOwnPropertyDescriptor(target, name);
        if (own && !own.configurable) return;
        const original = descriptor.get;
        const replacement = function () {
          const value = original.call(this);
          if (scale === 1 || typeof value !== 'number' || !Number.isFinite(value)) return value;
          return transform(value);
        };
        try {
          Object.defineProperty(target, name, {
            configurable: true,
            enumerable: descriptor.enumerable,
            get: replacement,
          });
        } catch {
          return;
        }
        shimRestorers.push(() => {
          const current = Object.getOwnPropertyDescriptor(target, name);
          if (!current || current.get !== replacement) return;
          if (own) Object.defineProperty(target, name, own);
          else delete target[name];
        });
      }

      function patchCoordinateGetter(target, name) {
        const descriptor = Object.getOwnPropertyDescriptor(target, name);
        if (!descriptor || typeof descriptor.get !== 'function' || !descriptor.configurable) return;
        const original = descriptor.get;
        const replacement = function () {
          const value = original.call(this);
          if (scale === 1 || this.isTrusted !== true
            || typeof value !== 'number' || !Number.isFinite(value)) return value;
          return value / scale;
        };
        try {
          Object.defineProperty(target, name, { ...descriptor, get: replacement });
        } catch {
          return;
        }
        shimRestorers.push(() => {
          const current = Object.getOwnPropertyDescriptor(target, name);
          if (current && current.get === replacement) {
            Object.defineProperty(target, name, descriptor);
          }
        });
      }

      function patchDocumentPointMethod(name) {
        const descriptor = Object.getOwnPropertyDescriptor(Document.prototype, name);
        if (!descriptor || typeof descriptor.value !== 'function' || !descriptor.configurable) return;
        const original = descriptor.value;
        const wrapper = function (...args) {
          if (scale !== 1 && Number.isFinite(args[0]) && Number.isFinite(args[1])) {
            args[0] *= scale;
            args[1] *= scale;
          }
          return original.apply(this, args);
        };
        try {
          Object.defineProperty(Document.prototype, name, { ...descriptor, value: wrapper });
        } catch {
          return;
        }
        shimRestorers.push(() => {
          const current = Object.getOwnPropertyDescriptor(Document.prototype, name);
          if (current && current.value === wrapper) {
            Object.defineProperty(Document.prototype, name, descriptor);
          }
        });
      }

      function installShims() {
        if (shimsInstalled) return;
        shimsInstalled = true;

        patchVirtualGetter(window, 'innerWidth', (value) => value / scale);
        patchVirtualGetter(window, 'innerHeight', (value) => value / scale);
        patchVirtualGetter(window, 'devicePixelRatio', (value) => value * scale);

        const root = document.documentElement;
        if (root) {
          patchVirtualGetter(root, 'clientWidth', (value) => value / scale);
          patchVirtualGetter(root, 'clientHeight', (value) => value / scale);
        }

        const viewport = window.visualViewport;
        if (viewport) {
          patchVirtualGetter(viewport, 'width', (value) => value / scale);
          patchVirtualGetter(viewport, 'height', (value) => value / scale);
        }

        patchMethod(Element.prototype, 'getBoundingClientRect', (original) => function () {
          const rect = original.call(this);
          return scale === 1 ? rect : scaleRect(rect);
        });
        patchMethod(Element.prototype, 'getClientRects', (original) => function () {
          const list = original.call(this);
          return scale === 1 ? list : scaleRectList(list);
        });

        if (typeof Range === 'function') {
          patchMethod(Range.prototype, 'getBoundingClientRect', (original) => function () {
            const rect = original.call(this);
            return scale === 1 ? rect : scaleRect(rect);
          });
          patchMethod(Range.prototype, 'getClientRects', (original) => function () {
            const list = original.call(this);
            return scale === 1 ? list : scaleRectList(list);
          });
        }

        const mouseTargets = [];
        if (typeof MouseEvent === 'function') mouseTargets.push(MouseEvent.prototype);
        if (typeof PointerEvent === 'function' && !mouseTargets.includes(PointerEvent.prototype)) {
          mouseTargets.push(PointerEvent.prototype);
        }
        for (const target of mouseTargets) {
          for (const name of COORDINATE_NAMES) patchCoordinateGetter(target, name);
        }

        for (const name of ['elementFromPoint', 'elementsFromPoint', 'caretRangeFromPoint', 'caretPositionFromPoint']) {
          patchDocumentPointMethod(name);
        }
      }

      function removeShims() {
        if (!shimsInstalled) return;
        shimsInstalled = false;
        const restorers = shimRestorers;
        shimRestorers = [];
        for (let index = restorers.length - 1; index >= 0; index -= 1) {
          try {
            restorers[index]();
          } catch {
            // Keep restoring the remaining hooks.
          }
        }
      }

      function getLeftSidebarWidth() {
        const bottom = document.querySelector('[data-shell-bottom]');
        const frame = bottom && bottom.parentElement;
        if (!frame) return 0;
        const columns = window.getComputedStyle(frame).gridTemplateColumns;
        const first = Number.parseFloat(String(columns).split(' ')[0]);
        return Number.isFinite(first) ? first : 0;
      }

      function rightbarFits() {
        return window.innerWidth - getLeftSidebarWidth() - 400 >= 300;
      }

      function rememberRightbarState(sidebarRight) {
        if (!sidebarRight) return;
        if (sidebarRight.isExpanded()) {
          rightbarWasOpen = true;
          rightbarAutoClosed = false;
        } else if (!rightbarAutoClosed) {
          rightbarWasOpen = false;
        }
      }

      function restoreRightbar(sidebarRight) {
        if (!sidebarRight || sidebarRight.isExpanded() || !rightbarWasOpen || !rightbarFits()) return;
        const active = document.activeElement;
        try {
          sidebarRight.toggleExpanded();
        } catch {
          return;
        }
        rightbarAutoClosed = false;
        if (active && active !== document.body && typeof active.focus === 'function') {
          window.setTimeout(() => {
            if (active.isConnected) active.focus({ preventScroll: true });
          }, 0);
        }
      }

      function scheduleRightbarRestore() {
        if (rightbarTimer !== null) window.clearTimeout(rightbarTimer);
        let attempts = 0;
        const check = () => {
          rightbarTimer = null;
          if (disposed) return;
          const sidebarRight = getSidebarRight && getSidebarRight();
          if (!sidebarRight) return;
          if (!sidebarRight.isExpanded() && rightbarWasOpen) rightbarAutoClosed = true;
          restoreRightbar(sidebarRight);
          attempts += 1;
          if (attempts < 2) {
            rightbarTimer = window.setTimeout(check, 300);
          }
        };
        rightbarTimer = window.setTimeout(check, 180);
      }

      function setPercent(next, kind) {
        const normalized = snapToPreset(next);
        const previous = percent;
        if (normalized === percent) {
          return {
            percent,
            previous,
            changed: false,
            kind,
            limit: kind === 'increase' ? 'max' : kind === 'decrease' ? 'min' : null,
          };
        }
        const sidebarRight = getSidebarRight && getSidebarRight();
        rememberRightbarState(sidebarRight);
        percent = normalized;
        scale = percent / 100;
        if (percent === 100) {
          applyBodyZoom();
          removeShims();
        } else {
          if (!shimsInstalled) installShims();
          applyBodyZoom();
        }
        storePercent(percent);
        notifyResize();
        scheduleRightbarRestore();
        return { percent, previous, changed: true, kind, limit: null };
      }

      function install() {
        if (percent !== 100) installShims();
        if (document.body) {
          mountBody();
        } else if (document.readyState === 'loading') {
          readyListener = () => {
            readyListener = null;
            mountBody();
          };
          document.addEventListener('DOMContentLoaded', readyListener, { once: true });
        }
      }

      function dispose() {
        if (disposed) return;
        disposed = true;
        if (readyListener) {
          document.removeEventListener('DOMContentLoaded', readyListener);
          readyListener = null;
        }
        if (rightbarTimer !== null) {
          window.clearTimeout(rightbarTimer);
          rightbarTimer = null;
        }
        const wasZoomed = percent !== 100;
        if (body && bodyMounted) {
          if (bodyZoomApplied) {
            body.style.zoom = savedBodyZoom;
            bodyZoomApplied = false;
          }
          bodyMounted = false;
        }
        removeShims();
        if (wasZoomed) notifyResize();
      }

      return {
        install,
        dispose,
        increase() {
          return setPercent(nextPreset(percent, 1), 'increase');
        },
        decrease() {
          return setPercent(nextPreset(percent, -1), 'decrease');
        },
        reset() {
          return setPercent(100, 'reset');
        },
      };
    }

    return {
      apply(ctx) {
        let engine = null;
        let sidebarRight = null;
        let platform = detectPlatform();
        const statusStore = createStatusStore();

        function runCommand(command) {
          if (!engine) return;
          const result = command.run(engine);
          if (!result) return;
          statusStore.show({ percent: result.percent, limit: result.limit });
        }

        function matchesPrimaryModifier(meta, control, alt, shift) {
          const primary = platform === 'macos' ? meta : control;
          const secondary = platform === 'macos' ? control : meta;
          return primary && !secondary && !alt && !shift;
        }

        function onKeyDown(event) {
          if (event.isComposing || event.keyCode === 229 || event.defaultPrevented) return;
          const command = COMMANDS.find((item) => item.code === event.code);
          if (command === undefined) return;
          if (!matchesPrimaryModifier(event.metaKey, event.ctrlKey, event.altKey, event.shiftKey)) return;
          event.preventDefault();
          event.stopImmediatePropagation();
          runCommand(command);
        }

        ctx.inject(['sidebarRight'], (sidebarScope) => {
          sidebarRight = sidebarScope.sidebarRight;
          sidebarScope.effect(() => () => {
            sidebarRight = null;
          }, 'window-zoom: sidebar right');
        });

        ctx.effect(() => {
          engine = createEngine(() => sidebarRight);
          engine.install();
          return () => {
            if (engine) engine.dispose();
            engine = null;
          };
        }, 'window-zoom: engine');

        ctx.effect(() => () => statusStore.dispose(), 'window-zoom: hud state');

        ctx.effect(() => {
          window.addEventListener('keydown', onKeyDown, true);
          return () => {
            window.removeEventListener('keydown', onKeyDown, true);
          };
        }, 'window-zoom: direct input');

        ctx.inject(['locale'], (localeScope) => {
          localeScope.effect(() => localeScope.locale.register(NAMESPACE, DICTIONARIES), 'window-zoom: locale');
          const t = localeScope.locale.bind(NAMESPACE);

          localeScope.inject(['slots'], (slotScope) => {
            function Hud() {
              const status = React.useSyncExternalStore(statusStore.subscribe, statusStore.get);
              const [announcement, setAnnouncement] = React.useState('');
              const percent = status === null ? 100 : status.percent;
              const scale = percent / 100;
              const text = status === null ? '' : `${t(status.limit === 'max' ? 'maximum'
                : status.limit === 'min' ? 'minimum' : 'zoom')} ${status.percent}%`;

              React.useEffect(() => {
                if (status === null) {
                  setAnnouncement('');
                  return undefined;
                }
                const timer = window.setTimeout(() => setAnnouncement(text), 250);
                return () => window.clearTimeout(timer);
              }, [status, text]);

              const layer = h('div', {
                style: { ...HUD_LAYER_STYLE, paddingTop: `${14 / scale}px` },
              },
                h('div', {
                  role: 'status',
                  'aria-live': 'polite',
                  'aria-atomic': 'true',
                  style: HUD_SR_STYLE,
                }, announcement),
                status === null ? null : h('div', {
                  'aria-hidden': 'true',
                  style: { ...HUD_STYLE, zoom: String(1 / scale) },
                }, text),
              );

              if (createPortal && document.body) return createPortal(layer, document.body);
              return layer;
            }

            slotScope.slots.inject('shell.overlay', () => slotScope.slots.register({
              name: 'shell.overlay',
              id: 'window-zoom.hud',
              order: 50,
            }, Hud));
          });

          localeScope.inject(['shortcuts'], (shortcutScope) => {
            platform = shortcutScope.shortcuts.platform;
            const combinations = COMMANDS.map((command) => {
              const binding = { code: command.code, modifiers: ['primary'] };
              const described = shortcutScope.shortcuts.describeBinding(binding);
              shortcutScope.effect(() => shortcutScope.shortcuts.registerFixed({
                id: command.id,
                label: () => t(command.labelKey),
                keys: described.keys,
                bindings: [binding],
                group: 'application',
              }), `window-zoom: ${command.id}`);
              return { command, binding: described.binding };
            });

            shortcutScope.effect(() => shortcutScope.shortcuts.observeFixedInput((input) => {
              if (input.type !== 'keydown') return;
              const { gesture } = input;
              if (gesture.composing || gesture.defaultPrevented) return;
              const command = COMMANDS.find((item) => item.code === gesture.code);
              if (command === undefined) return;
              const combination = combinations.find((item) => item.command === command);
              if (!combination || !combination.binding) return;
              if (!MODIFIERS.every((modifier) => gesture[modifier] === combination.binding.modifiers.includes(modifier))) return;
              input.consume();
              runCommand(command);
            }), 'window-zoom: input');
          });
        });
      },
    };
  },
});
