(() => {
  var __create = Object.create;
  var __getProtoOf = Object.getPrototypeOf;
  var __defProp = Object.defineProperty;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  function __accessProp(key) {
    return this[key];
  }
  var __toESMCache_node;
  var __toESMCache_esm;
  var __toESM = (mod, isNodeMode, target) => {
    var canCache = mod != null && typeof mod === "object";
    if (canCache) {
      var cache = isNodeMode ? __toESMCache_node ??= new WeakMap : __toESMCache_esm ??= new WeakMap;
      var cached = cache.get(mod);
      if (cached)
        return cached;
    }
    target = mod != null ? __create(__getProtoOf(mod)) : {};
    const to = isNodeMode || !mod || !mod.__esModule || !__hasOwnProp.call(mod, "default") ? __defProp(target, "default", { value: mod, enumerable: true }) : target;
    if (mod && typeof mod === "object" || typeof mod === "function") {
      for (let key of __getOwnPropNames(mod))
        if (!__hasOwnProp.call(to, key))
          __defProp(to, key, {
            get: __accessProp.bind(mod, key),
            enumerable: true
          });
    }
    if (canCache)
      cache.set(mod, to);
    return to;
  };
  var __commonJS = (cb, mod) => () => (mod || cb((mod = { exports: {} }).exports, mod), mod.exports);

  // node_modules/scheduler/cjs/scheduler.production.js
  var require_scheduler_production = __commonJS(function(exports) {
    "use strict";
    function push(heap, node) {
      var index = heap.length;
      heap.push(node);
      a:
        for (;0 < index; ) {
          var parentIndex = index - 1 >>> 1, parent = heap[parentIndex];
          if (0 < compare(parent, node))
            heap[parentIndex] = node, heap[index] = parent, index = parentIndex;
          else
            break a;
        }
    }
    function peek(heap) {
      return heap.length === 0 ? null : heap[0];
    }
    function pop(heap) {
      if (heap.length === 0)
        return null;
      var first = heap[0], last = heap.pop();
      if (last !== first) {
        heap[0] = last;
        a:
          for (var index = 0, length = heap.length, halfLength = length >>> 1;index < halfLength; ) {
            var leftIndex = 2 * (index + 1) - 1, left = heap[leftIndex], rightIndex = leftIndex + 1, right = heap[rightIndex];
            if (0 > compare(left, last))
              rightIndex < length && 0 > compare(right, left) ? (heap[index] = right, heap[rightIndex] = last, index = rightIndex) : (heap[index] = left, heap[leftIndex] = last, index = leftIndex);
            else if (rightIndex < length && 0 > compare(right, last))
              heap[index] = right, heap[rightIndex] = last, index = rightIndex;
            else
              break a;
          }
      }
      return first;
    }
    function compare(a, b) {
      var diff = a.sortIndex - b.sortIndex;
      return diff !== 0 ? diff : a.id - b.id;
    }
    exports.unstable_now = undefined;
    if (typeof performance === "object" && typeof performance.now === "function") {
      localPerformance = performance;
      exports.unstable_now = function() {
        return localPerformance.now();
      };
    } else {
      localDate = Date, initialTime = localDate.now();
      exports.unstable_now = function() {
        return localDate.now() - initialTime;
      };
    }
    var localPerformance;
    var localDate;
    var initialTime;
    var taskQueue = [];
    var timerQueue = [];
    var taskIdCounter = 1;
    var currentTask = null;
    var currentPriorityLevel = 3;
    var isPerformingWork = false;
    var isHostCallbackScheduled = false;
    var isHostTimeoutScheduled = false;
    var needsPaint = false;
    var localSetTimeout = typeof setTimeout === "function" ? setTimeout : null;
    var localClearTimeout = typeof clearTimeout === "function" ? clearTimeout : null;
    var localSetImmediate = typeof setImmediate !== "undefined" ? setImmediate : null;
    function advanceTimers(currentTime) {
      for (var timer = peek(timerQueue);timer !== null; ) {
        if (timer.callback === null)
          pop(timerQueue);
        else if (timer.startTime <= currentTime)
          pop(timerQueue), timer.sortIndex = timer.expirationTime, push(taskQueue, timer);
        else
          break;
        timer = peek(timerQueue);
      }
    }
    function handleTimeout(currentTime) {
      isHostTimeoutScheduled = false;
      advanceTimers(currentTime);
      if (!isHostCallbackScheduled)
        if (peek(taskQueue) !== null)
          isHostCallbackScheduled = true, isMessageLoopRunning || (isMessageLoopRunning = true, schedulePerformWorkUntilDeadline());
        else {
          var firstTimer = peek(timerQueue);
          firstTimer !== null && requestHostTimeout(handleTimeout, firstTimer.startTime - currentTime);
        }
    }
    var isMessageLoopRunning = false;
    var taskTimeoutID = -1;
    var frameInterval = 5;
    var startTime = -1;
    function shouldYieldToHost() {
      return needsPaint ? true : exports.unstable_now() - startTime < frameInterval ? false : true;
    }
    function performWorkUntilDeadline() {
      needsPaint = false;
      if (isMessageLoopRunning) {
        var currentTime = exports.unstable_now();
        startTime = currentTime;
        var hasMoreWork = true;
        try {
          a: {
            isHostCallbackScheduled = false;
            isHostTimeoutScheduled && (isHostTimeoutScheduled = false, localClearTimeout(taskTimeoutID), taskTimeoutID = -1);
            isPerformingWork = true;
            var previousPriorityLevel = currentPriorityLevel;
            try {
              b: {
                advanceTimers(currentTime);
                for (currentTask = peek(taskQueue);currentTask !== null && !(currentTask.expirationTime > currentTime && shouldYieldToHost()); ) {
                  var callback = currentTask.callback;
                  if (typeof callback === "function") {
                    currentTask.callback = null;
                    currentPriorityLevel = currentTask.priorityLevel;
                    var continuationCallback = callback(currentTask.expirationTime <= currentTime);
                    currentTime = exports.unstable_now();
                    if (typeof continuationCallback === "function") {
                      currentTask.callback = continuationCallback;
                      advanceTimers(currentTime);
                      hasMoreWork = true;
                      break b;
                    }
                    currentTask === peek(taskQueue) && pop(taskQueue);
                    advanceTimers(currentTime);
                  } else
                    pop(taskQueue);
                  currentTask = peek(taskQueue);
                }
                if (currentTask !== null)
                  hasMoreWork = true;
                else {
                  var firstTimer = peek(timerQueue);
                  firstTimer !== null && requestHostTimeout(handleTimeout, firstTimer.startTime - currentTime);
                  hasMoreWork = false;
                }
              }
              break a;
            } finally {
              currentTask = null, currentPriorityLevel = previousPriorityLevel, isPerformingWork = false;
            }
            hasMoreWork = undefined;
          }
        } finally {
          hasMoreWork ? schedulePerformWorkUntilDeadline() : isMessageLoopRunning = false;
        }
      }
    }
    var schedulePerformWorkUntilDeadline;
    if (typeof localSetImmediate === "function")
      schedulePerformWorkUntilDeadline = function() {
        localSetImmediate(performWorkUntilDeadline);
      };
    else if (typeof MessageChannel !== "undefined") {
      channel = new MessageChannel, port = channel.port2;
      channel.port1.onmessage = performWorkUntilDeadline;
      schedulePerformWorkUntilDeadline = function() {
        port.postMessage(null);
      };
    } else
      schedulePerformWorkUntilDeadline = function() {
        localSetTimeout(performWorkUntilDeadline, 0);
      };
    var channel;
    var port;
    function requestHostTimeout(callback, ms) {
      taskTimeoutID = localSetTimeout(function() {
        callback(exports.unstable_now());
      }, ms);
    }
    exports.unstable_IdlePriority = 5;
    exports.unstable_ImmediatePriority = 1;
    exports.unstable_LowPriority = 4;
    exports.unstable_NormalPriority = 3;
    exports.unstable_Profiling = null;
    exports.unstable_UserBlockingPriority = 2;
    exports.unstable_cancelCallback = function(task) {
      task.callback = null;
    };
    exports.unstable_forceFrameRate = function(fps) {
      0 > fps || 125 < fps ? console.error("forceFrameRate takes a positive int between 0 and 125, forcing frame rates higher than 125 fps is not supported") : frameInterval = 0 < fps ? Math.floor(1000 / fps) : 5;
    };
    exports.unstable_getCurrentPriorityLevel = function() {
      return currentPriorityLevel;
    };
    exports.unstable_next = function(eventHandler) {
      switch (currentPriorityLevel) {
        case 1:
        case 2:
        case 3:
          var priorityLevel = 3;
          break;
        default:
          priorityLevel = currentPriorityLevel;
      }
      var previousPriorityLevel = currentPriorityLevel;
      currentPriorityLevel = priorityLevel;
      try {
        return eventHandler();
      } finally {
        currentPriorityLevel = previousPriorityLevel;
      }
    };
    exports.unstable_requestPaint = function() {
      needsPaint = true;
    };
    exports.unstable_runWithPriority = function(priorityLevel, eventHandler) {
      switch (priorityLevel) {
        case 1:
        case 2:
        case 3:
        case 4:
        case 5:
          break;
        default:
          priorityLevel = 3;
      }
      var previousPriorityLevel = currentPriorityLevel;
      currentPriorityLevel = priorityLevel;
      try {
        return eventHandler();
      } finally {
        currentPriorityLevel = previousPriorityLevel;
      }
    };
    exports.unstable_scheduleCallback = function(priorityLevel, callback, options) {
      var currentTime = exports.unstable_now();
      typeof options === "object" && options !== null ? (options = options.delay, options = typeof options === "number" && 0 < options ? currentTime + options : currentTime) : options = currentTime;
      switch (priorityLevel) {
        case 1:
          var timeout = -1;
          break;
        case 2:
          timeout = 250;
          break;
        case 5:
          timeout = 1073741823;
          break;
        case 4:
          timeout = 1e4;
          break;
        default:
          timeout = 5000;
      }
      timeout = options + timeout;
      priorityLevel = {
        id: taskIdCounter++,
        callback,
        priorityLevel,
        startTime: options,
        expirationTime: timeout,
        sortIndex: -1
      };
      options > currentTime ? (priorityLevel.sortIndex = options, push(timerQueue, priorityLevel), peek(taskQueue) === null && priorityLevel === peek(timerQueue) && (isHostTimeoutScheduled ? (localClearTimeout(taskTimeoutID), taskTimeoutID = -1) : isHostTimeoutScheduled = true, requestHostTimeout(handleTimeout, options - currentTime))) : (priorityLevel.sortIndex = timeout, push(taskQueue, priorityLevel), isHostCallbackScheduled || isPerformingWork || (isHostCallbackScheduled = true, isMessageLoopRunning || (isMessageLoopRunning = true, schedulePerformWorkUntilDeadline())));
      return priorityLevel;
    };
    exports.unstable_shouldYield = shouldYieldToHost;
    exports.unstable_wrapCallback = function(callback) {
      var parentPriorityLevel = currentPriorityLevel;
      return function() {
        var previousPriorityLevel = currentPriorityLevel;
        currentPriorityLevel = parentPriorityLevel;
        try {
          return callback.apply(this, arguments);
        } finally {
          currentPriorityLevel = previousPriorityLevel;
        }
      };
    };
  });

  // node_modules/scheduler/index.js
  var require_scheduler = __commonJS(function(exports, module) {
    "use strict";
    if (true) {
      module.exports = require_scheduler_production();
    }
  });

  // node_modules/react/cjs/react.production.js
  var require_react_production = __commonJS(function(exports) {
    "use strict";
    var REACT_ELEMENT_TYPE = Symbol.for("react.transitional.element");
    var REACT_PORTAL_TYPE = Symbol.for("react.portal");
    var REACT_FRAGMENT_TYPE = Symbol.for("react.fragment");
    var REACT_STRICT_MODE_TYPE = Symbol.for("react.strict_mode");
    var REACT_PROFILER_TYPE = Symbol.for("react.profiler");
    var REACT_CONSUMER_TYPE = Symbol.for("react.consumer");
    var REACT_CONTEXT_TYPE = Symbol.for("react.context");
    var REACT_FORWARD_REF_TYPE = Symbol.for("react.forward_ref");
    var REACT_SUSPENSE_TYPE = Symbol.for("react.suspense");
    var REACT_MEMO_TYPE = Symbol.for("react.memo");
    var REACT_LAZY_TYPE = Symbol.for("react.lazy");
    var REACT_ACTIVITY_TYPE = Symbol.for("react.activity");
    var MAYBE_ITERATOR_SYMBOL = Symbol.iterator;
    function getIteratorFn(maybeIterable) {
      if (maybeIterable === null || typeof maybeIterable !== "object")
        return null;
      maybeIterable = MAYBE_ITERATOR_SYMBOL && maybeIterable[MAYBE_ITERATOR_SYMBOL] || maybeIterable["@@iterator"];
      return typeof maybeIterable === "function" ? maybeIterable : null;
    }
    var ReactNoopUpdateQueue = {
      isMounted: function() {
        return false;
      },
      enqueueForceUpdate: function() {},
      enqueueReplaceState: function() {},
      enqueueSetState: function() {}
    };
    var assign = Object.assign;
    var emptyObject = {};
    function Component(props, context, updater) {
      this.props = props;
      this.context = context;
      this.refs = emptyObject;
      this.updater = updater || ReactNoopUpdateQueue;
    }
    Component.prototype.isReactComponent = {};
    Component.prototype.setState = function(partialState, callback) {
      if (typeof partialState !== "object" && typeof partialState !== "function" && partialState != null)
        throw Error("takes an object of state variables to update or a function which returns an object of state variables.");
      this.updater.enqueueSetState(this, partialState, callback, "setState");
    };
    Component.prototype.forceUpdate = function(callback) {
      this.updater.enqueueForceUpdate(this, callback, "forceUpdate");
    };
    function ComponentDummy() {}
    ComponentDummy.prototype = Component.prototype;
    function PureComponent(props, context, updater) {
      this.props = props;
      this.context = context;
      this.refs = emptyObject;
      this.updater = updater || ReactNoopUpdateQueue;
    }
    var pureComponentPrototype = PureComponent.prototype = new ComponentDummy;
    pureComponentPrototype.constructor = PureComponent;
    assign(pureComponentPrototype, Component.prototype);
    pureComponentPrototype.isPureReactComponent = true;
    var isArrayImpl = Array.isArray;
    function noop() {}
    var ReactSharedInternals = { H: null, A: null, T: null, S: null };
    var hasOwnProperty = Object.prototype.hasOwnProperty;
    function ReactElement(type, key, props) {
      var refProp = props.ref;
      return {
        $$typeof: REACT_ELEMENT_TYPE,
        type,
        key,
        ref: refProp !== undefined ? refProp : null,
        props
      };
    }
    function cloneAndReplaceKey(oldElement, newKey) {
      return ReactElement(oldElement.type, newKey, oldElement.props);
    }
    function isValidElement(object) {
      return typeof object === "object" && object !== null && object.$$typeof === REACT_ELEMENT_TYPE;
    }
    function escape(key) {
      var escaperLookup = { "=": "=0", ":": "=2" };
      return "$" + key.replace(/[=:]/g, function(match) {
        return escaperLookup[match];
      });
    }
    var userProvidedKeyEscapeRegex = /\/+/g;
    function getElementKey(element, index) {
      return typeof element === "object" && element !== null && element.key != null ? escape("" + element.key) : index.toString(36);
    }
    function resolveThenable(thenable) {
      switch (thenable.status) {
        case "fulfilled":
          return thenable.value;
        case "rejected":
          throw thenable.reason;
        default:
          switch (typeof thenable.status === "string" ? thenable.then(noop, noop) : (thenable.status = "pending", thenable.then(function(fulfilledValue) {
            thenable.status === "pending" && (thenable.status = "fulfilled", thenable.value = fulfilledValue);
          }, function(error) {
            thenable.status === "pending" && (thenable.status = "rejected", thenable.reason = error);
          })), thenable.status) {
            case "fulfilled":
              return thenable.value;
            case "rejected":
              throw thenable.reason;
          }
      }
      throw thenable;
    }
    function mapIntoArray(children, array, escapedPrefix, nameSoFar, callback) {
      var type = typeof children;
      if (type === "undefined" || type === "boolean")
        children = null;
      var invokeCallback = false;
      if (children === null)
        invokeCallback = true;
      else
        switch (type) {
          case "bigint":
          case "string":
          case "number":
            invokeCallback = true;
            break;
          case "object":
            switch (children.$$typeof) {
              case REACT_ELEMENT_TYPE:
              case REACT_PORTAL_TYPE:
                invokeCallback = true;
                break;
              case REACT_LAZY_TYPE:
                return invokeCallback = children._init, mapIntoArray(invokeCallback(children._payload), array, escapedPrefix, nameSoFar, callback);
            }
        }
      if (invokeCallback)
        return callback = callback(children), invokeCallback = nameSoFar === "" ? "." + getElementKey(children, 0) : nameSoFar, isArrayImpl(callback) ? (escapedPrefix = "", invokeCallback != null && (escapedPrefix = invokeCallback.replace(userProvidedKeyEscapeRegex, "$&/") + "/"), mapIntoArray(callback, array, escapedPrefix, "", function(c) {
          return c;
        })) : callback != null && (isValidElement(callback) && (callback = cloneAndReplaceKey(callback, escapedPrefix + (callback.key == null || children && children.key === callback.key ? "" : ("" + callback.key).replace(userProvidedKeyEscapeRegex, "$&/") + "/") + invokeCallback)), array.push(callback)), 1;
      invokeCallback = 0;
      var nextNamePrefix = nameSoFar === "" ? "." : nameSoFar + ":";
      if (isArrayImpl(children))
        for (var i = 0;i < children.length; i++)
          nameSoFar = children[i], type = nextNamePrefix + getElementKey(nameSoFar, i), invokeCallback += mapIntoArray(nameSoFar, array, escapedPrefix, type, callback);
      else if (i = getIteratorFn(children), typeof i === "function")
        for (children = i.call(children), i = 0;!(nameSoFar = children.next()).done; )
          nameSoFar = nameSoFar.value, type = nextNamePrefix + getElementKey(nameSoFar, i++), invokeCallback += mapIntoArray(nameSoFar, array, escapedPrefix, type, callback);
      else if (type === "object") {
        if (typeof children.then === "function")
          return mapIntoArray(resolveThenable(children), array, escapedPrefix, nameSoFar, callback);
        array = String(children);
        throw Error("Objects are not valid as a React child (found: " + (array === "[object Object]" ? "object with keys {" + Object.keys(children).join(", ") + "}" : array) + "). If you meant to render a collection of children, use an array instead.");
      }
      return invokeCallback;
    }
    function mapChildren(children, func, context) {
      if (children == null)
        return children;
      var result = [], count = 0;
      mapIntoArray(children, result, "", "", function(child) {
        return func.call(context, child, count++);
      });
      return result;
    }
    function lazyInitializer(payload) {
      if (payload._status === -1) {
        var ctor = payload._result;
        ctor = ctor();
        ctor.then(function(moduleObject) {
          if (payload._status === 0 || payload._status === -1)
            payload._status = 1, payload._result = moduleObject;
        }, function(error) {
          if (payload._status === 0 || payload._status === -1)
            payload._status = 2, payload._result = error;
        });
        payload._status === -1 && (payload._status = 0, payload._result = ctor);
      }
      if (payload._status === 1)
        return payload._result.default;
      throw payload._result;
    }
    var reportGlobalError = typeof reportError === "function" ? reportError : function(error) {
      if (typeof window === "object" && typeof window.ErrorEvent === "function") {
        var event = new window.ErrorEvent("error", {
          bubbles: true,
          cancelable: true,
          message: typeof error === "object" && error !== null && typeof error.message === "string" ? String(error.message) : String(error),
          error
        });
        if (!window.dispatchEvent(event))
          return;
      } else if (typeof process === "object" && typeof process.emit === "function") {
        process.emit("uncaughtException", error);
        return;
      }
      console.error(error);
    };
    var Children = {
      map: mapChildren,
      forEach: function(children, forEachFunc, forEachContext) {
        mapChildren(children, function() {
          forEachFunc.apply(this, arguments);
        }, forEachContext);
      },
      count: function(children) {
        var n = 0;
        mapChildren(children, function() {
          n++;
        });
        return n;
      },
      toArray: function(children) {
        return mapChildren(children, function(child) {
          return child;
        }) || [];
      },
      only: function(children) {
        if (!isValidElement(children))
          throw Error("React.Children.only expected to receive a single React element child.");
        return children;
      }
    };
    exports.Activity = REACT_ACTIVITY_TYPE;
    exports.Children = Children;
    exports.Component = Component;
    exports.Fragment = REACT_FRAGMENT_TYPE;
    exports.Profiler = REACT_PROFILER_TYPE;
    exports.PureComponent = PureComponent;
    exports.StrictMode = REACT_STRICT_MODE_TYPE;
    exports.Suspense = REACT_SUSPENSE_TYPE;
    exports.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE = ReactSharedInternals;
    exports.__COMPILER_RUNTIME = {
      __proto__: null,
      c: function(size) {
        return ReactSharedInternals.H.useMemoCache(size);
      }
    };
    exports.cache = function(fn) {
      return function() {
        return fn.apply(null, arguments);
      };
    };
    exports.cacheSignal = function() {
      return null;
    };
    exports.cloneElement = function(element, config, children) {
      if (element === null || element === undefined)
        throw Error("The argument must be a React element, but you passed " + element + ".");
      var props = assign({}, element.props), key = element.key;
      if (config != null)
        for (propName in config.key !== undefined && (key = "" + config.key), config)
          !hasOwnProperty.call(config, propName) || propName === "key" || propName === "__self" || propName === "__source" || propName === "ref" && config.ref === undefined || (props[propName] = config[propName]);
      var propName = arguments.length - 2;
      if (propName === 1)
        props.children = children;
      else if (1 < propName) {
        for (var childArray = Array(propName), i = 0;i < propName; i++)
          childArray[i] = arguments[i + 2];
        props.children = childArray;
      }
      return ReactElement(element.type, key, props);
    };
    exports.createContext = function(defaultValue) {
      defaultValue = {
        $$typeof: REACT_CONTEXT_TYPE,
        _currentValue: defaultValue,
        _currentValue2: defaultValue,
        _threadCount: 0,
        Provider: null,
        Consumer: null
      };
      defaultValue.Provider = defaultValue;
      defaultValue.Consumer = {
        $$typeof: REACT_CONSUMER_TYPE,
        _context: defaultValue
      };
      return defaultValue;
    };
    exports.createElement = function(type, config, children) {
      var propName, props = {}, key = null;
      if (config != null)
        for (propName in config.key !== undefined && (key = "" + config.key), config)
          hasOwnProperty.call(config, propName) && propName !== "key" && propName !== "__self" && propName !== "__source" && (props[propName] = config[propName]);
      var childrenLength = arguments.length - 2;
      if (childrenLength === 1)
        props.children = children;
      else if (1 < childrenLength) {
        for (var childArray = Array(childrenLength), i = 0;i < childrenLength; i++)
          childArray[i] = arguments[i + 2];
        props.children = childArray;
      }
      if (type && type.defaultProps)
        for (propName in childrenLength = type.defaultProps, childrenLength)
          props[propName] === undefined && (props[propName] = childrenLength[propName]);
      return ReactElement(type, key, props);
    };
    exports.createRef = function() {
      return { current: null };
    };
    exports.forwardRef = function(render) {
      return { $$typeof: REACT_FORWARD_REF_TYPE, render };
    };
    exports.isValidElement = isValidElement;
    exports.lazy = function(ctor) {
      return {
        $$typeof: REACT_LAZY_TYPE,
        _payload: { _status: -1, _result: ctor },
        _init: lazyInitializer
      };
    };
    exports.memo = function(type, compare) {
      return {
        $$typeof: REACT_MEMO_TYPE,
        type,
        compare: compare === undefined ? null : compare
      };
    };
    exports.startTransition = function(scope) {
      var prevTransition = ReactSharedInternals.T, currentTransition = {};
      ReactSharedInternals.T = currentTransition;
      try {
        var returnValue = scope(), onStartTransitionFinish = ReactSharedInternals.S;
        onStartTransitionFinish !== null && onStartTransitionFinish(currentTransition, returnValue);
        typeof returnValue === "object" && returnValue !== null && typeof returnValue.then === "function" && returnValue.then(noop, reportGlobalError);
      } catch (error) {
        reportGlobalError(error);
      } finally {
        prevTransition !== null && currentTransition.types !== null && (prevTransition.types = currentTransition.types), ReactSharedInternals.T = prevTransition;
      }
    };
    exports.unstable_useCacheRefresh = function() {
      return ReactSharedInternals.H.useCacheRefresh();
    };
    exports.use = function(usable) {
      return ReactSharedInternals.H.use(usable);
    };
    exports.useActionState = function(action, initialState, permalink) {
      return ReactSharedInternals.H.useActionState(action, initialState, permalink);
    };
    exports.useCallback = function(callback, deps) {
      return ReactSharedInternals.H.useCallback(callback, deps);
    };
    exports.useContext = function(Context) {
      return ReactSharedInternals.H.useContext(Context);
    };
    exports.useDebugValue = function() {};
    exports.useDeferredValue = function(value, initialValue) {
      return ReactSharedInternals.H.useDeferredValue(value, initialValue);
    };
    exports.useEffect = function(create, deps) {
      return ReactSharedInternals.H.useEffect(create, deps);
    };
    exports.useEffectEvent = function(callback) {
      return ReactSharedInternals.H.useEffectEvent(callback);
    };
    exports.useId = function() {
      return ReactSharedInternals.H.useId();
    };
    exports.useImperativeHandle = function(ref, create, deps) {
      return ReactSharedInternals.H.useImperativeHandle(ref, create, deps);
    };
    exports.useInsertionEffect = function(create, deps) {
      return ReactSharedInternals.H.useInsertionEffect(create, deps);
    };
    exports.useLayoutEffect = function(create, deps) {
      return ReactSharedInternals.H.useLayoutEffect(create, deps);
    };
    exports.useMemo = function(create, deps) {
      return ReactSharedInternals.H.useMemo(create, deps);
    };
    exports.useOptimistic = function(passthrough, reducer) {
      return ReactSharedInternals.H.useOptimistic(passthrough, reducer);
    };
    exports.useReducer = function(reducer, initialArg, init) {
      return ReactSharedInternals.H.useReducer(reducer, initialArg, init);
    };
    exports.useRef = function(initialValue) {
      return ReactSharedInternals.H.useRef(initialValue);
    };
    exports.useState = function(initialState) {
      return ReactSharedInternals.H.useState(initialState);
    };
    exports.useSyncExternalStore = function(subscribe, getSnapshot, getServerSnapshot) {
      return ReactSharedInternals.H.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
    };
    exports.useTransition = function() {
      return ReactSharedInternals.H.useTransition();
    };
    exports.version = "19.2.8";
  });

  // node_modules/react/index.js
  var require_react = __commonJS(function(exports, module) {
    "use strict";
    if (true) {
      module.exports = require_react_production();
    }
  });

  // node_modules/react-dom/cjs/react-dom.production.js
  var require_react_dom_production = __commonJS(function(exports) {
    "use strict";
    var React = require_react();
    function formatProdErrorMessage(code) {
      var url = "https://react.dev/errors/" + code;
      if (1 < arguments.length) {
        url += "?args[]=" + encodeURIComponent(arguments[1]);
        for (var i = 2;i < arguments.length; i++)
          url += "&args[]=" + encodeURIComponent(arguments[i]);
      }
      return "Minified React error #" + code + "; visit " + url + " for the full message or use the non-minified dev environment for full errors and additional helpful warnings.";
    }
    function noop() {}
    var Internals = {
      d: {
        f: noop,
        r: function() {
          throw Error(formatProdErrorMessage(522));
        },
        D: noop,
        C: noop,
        L: noop,
        m: noop,
        X: noop,
        S: noop,
        M: noop
      },
      p: 0,
      findDOMNode: null
    };
    var REACT_PORTAL_TYPE = Symbol.for("react.portal");
    function createPortal$1(children, containerInfo, implementation) {
      var key = 3 < arguments.length && arguments[3] !== undefined ? arguments[3] : null;
      return {
        $$typeof: REACT_PORTAL_TYPE,
        key: key == null ? null : "" + key,
        children,
        containerInfo,
        implementation
      };
    }
    var ReactSharedInternals = React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
    function getCrossOriginStringAs(as, input) {
      if (as === "font")
        return "";
      if (typeof input === "string")
        return input === "use-credentials" ? input : "";
    }
    exports.__DOM_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE = Internals;
    exports.createPortal = function(children, container) {
      var key = 2 < arguments.length && arguments[2] !== undefined ? arguments[2] : null;
      if (!container || container.nodeType !== 1 && container.nodeType !== 9 && container.nodeType !== 11)
        throw Error(formatProdErrorMessage(299));
      return createPortal$1(children, container, null, key);
    };
    exports.flushSync = function(fn) {
      var previousTransition = ReactSharedInternals.T, previousUpdatePriority = Internals.p;
      try {
        if (ReactSharedInternals.T = null, Internals.p = 2, fn)
          return fn();
      } finally {
        ReactSharedInternals.T = previousTransition, Internals.p = previousUpdatePriority, Internals.d.f();
      }
    };
    exports.preconnect = function(href, options) {
      typeof href === "string" && (options ? (options = options.crossOrigin, options = typeof options === "string" ? options === "use-credentials" ? options : "" : undefined) : options = null, Internals.d.C(href, options));
    };
    exports.prefetchDNS = function(href) {
      typeof href === "string" && Internals.d.D(href);
    };
    exports.preinit = function(href, options) {
      if (typeof href === "string" && options && typeof options.as === "string") {
        var as = options.as, crossOrigin = getCrossOriginStringAs(as, options.crossOrigin), integrity = typeof options.integrity === "string" ? options.integrity : undefined, fetchPriority = typeof options.fetchPriority === "string" ? options.fetchPriority : undefined;
        as === "style" ? Internals.d.S(href, typeof options.precedence === "string" ? options.precedence : undefined, {
          crossOrigin,
          integrity,
          fetchPriority
        }) : as === "script" && Internals.d.X(href, {
          crossOrigin,
          integrity,
          fetchPriority,
          nonce: typeof options.nonce === "string" ? options.nonce : undefined
        });
      }
    };
    exports.preinitModule = function(href, options) {
      if (typeof href === "string")
        if (typeof options === "object" && options !== null) {
          if (options.as == null || options.as === "script") {
            var crossOrigin = getCrossOriginStringAs(options.as, options.crossOrigin);
            Internals.d.M(href, {
              crossOrigin,
              integrity: typeof options.integrity === "string" ? options.integrity : undefined,
              nonce: typeof options.nonce === "string" ? options.nonce : undefined
            });
          }
        } else
          options == null && Internals.d.M(href);
    };
    exports.preload = function(href, options) {
      if (typeof href === "string" && typeof options === "object" && options !== null && typeof options.as === "string") {
        var as = options.as, crossOrigin = getCrossOriginStringAs(as, options.crossOrigin);
        Internals.d.L(href, as, {
          crossOrigin,
          integrity: typeof options.integrity === "string" ? options.integrity : undefined,
          nonce: typeof options.nonce === "string" ? options.nonce : undefined,
          type: typeof options.type === "string" ? options.type : undefined,
          fetchPriority: typeof options.fetchPriority === "string" ? options.fetchPriority : undefined,
          referrerPolicy: typeof options.referrerPolicy === "string" ? options.referrerPolicy : undefined,
          imageSrcSet: typeof options.imageSrcSet === "string" ? options.imageSrcSet : undefined,
          imageSizes: typeof options.imageSizes === "string" ? options.imageSizes : undefined,
          media: typeof options.media === "string" ? options.media : undefined
        });
      }
    };
    exports.preloadModule = function(href, options) {
      if (typeof href === "string")
        if (options) {
          var crossOrigin = getCrossOriginStringAs(options.as, options.crossOrigin);
          Internals.d.m(href, {
            as: typeof options.as === "string" && options.as !== "script" ? options.as : undefined,
            crossOrigin,
            integrity: typeof options.integrity === "string" ? options.integrity : undefined
          });
        } else
          Internals.d.m(href);
    };
    exports.requestFormReset = function(form) {
      Internals.d.r(form);
    };
    exports.unstable_batchedUpdates = function(fn, a) {
      return fn(a);
    };
    exports.useFormState = function(action, initialState, permalink) {
      return ReactSharedInternals.H.useFormState(action, initialState, permalink);
    };
    exports.useFormStatus = function() {
      return ReactSharedInternals.H.useHostTransitionStatus();
    };
    exports.version = "19.2.8";
  });

  // node_modules/react-dom/index.js
  var require_react_dom = __commonJS(function(exports, module) {
    "use strict";
    function checkDCE() {
      if (typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ === "undefined" || typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE !== "function") {
        return;
      }
      if (false) {}
      try {
        __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(checkDCE);
      } catch (err) {
        console.error(err);
      }
    }
    if (true) {
      checkDCE();
      module.exports = require_react_dom_production();
    }
  });

  // node_modules/react-dom/cjs/react-dom-client.production.js
  var require_react_dom_client_production = __commonJS(function(exports) {
    "use strict";
    var Scheduler = require_scheduler();
    var React = require_react();
    var ReactDOM = require_react_dom();
    function formatProdErrorMessage(code) {
      var url = "https://react.dev/errors/" + code;
      if (1 < arguments.length) {
        url += "?args[]=" + encodeURIComponent(arguments[1]);
        for (var i = 2;i < arguments.length; i++)
          url += "&args[]=" + encodeURIComponent(arguments[i]);
      }
      return "Minified React error #" + code + "; visit " + url + " for the full message or use the non-minified dev environment for full errors and additional helpful warnings.";
    }
    function isValidContainer(node) {
      return !(!node || node.nodeType !== 1 && node.nodeType !== 9 && node.nodeType !== 11);
    }
    function getNearestMountedFiber(fiber) {
      var node = fiber, nearestMounted = fiber;
      if (fiber.alternate)
        for (;node.return; )
          node = node.return;
      else {
        fiber = node;
        do
          node = fiber, (node.flags & 4098) !== 0 && (nearestMounted = node.return), fiber = node.return;
        while (fiber);
      }
      return node.tag === 3 ? nearestMounted : null;
    }
    function getSuspenseInstanceFromFiber(fiber) {
      if (fiber.tag === 13) {
        var suspenseState = fiber.memoizedState;
        suspenseState === null && (fiber = fiber.alternate, fiber !== null && (suspenseState = fiber.memoizedState));
        if (suspenseState !== null)
          return suspenseState.dehydrated;
      }
      return null;
    }
    function getActivityInstanceFromFiber(fiber) {
      if (fiber.tag === 31) {
        var activityState = fiber.memoizedState;
        activityState === null && (fiber = fiber.alternate, fiber !== null && (activityState = fiber.memoizedState));
        if (activityState !== null)
          return activityState.dehydrated;
      }
      return null;
    }
    function assertIsMounted(fiber) {
      if (getNearestMountedFiber(fiber) !== fiber)
        throw Error(formatProdErrorMessage(188));
    }
    function findCurrentFiberUsingSlowPath(fiber) {
      var alternate = fiber.alternate;
      if (!alternate) {
        alternate = getNearestMountedFiber(fiber);
        if (alternate === null)
          throw Error(formatProdErrorMessage(188));
        return alternate !== fiber ? null : fiber;
      }
      for (var a = fiber, b = alternate;; ) {
        var parentA = a.return;
        if (parentA === null)
          break;
        var parentB = parentA.alternate;
        if (parentB === null) {
          b = parentA.return;
          if (b !== null) {
            a = b;
            continue;
          }
          break;
        }
        if (parentA.child === parentB.child) {
          for (parentB = parentA.child;parentB; ) {
            if (parentB === a)
              return assertIsMounted(parentA), fiber;
            if (parentB === b)
              return assertIsMounted(parentA), alternate;
            parentB = parentB.sibling;
          }
          throw Error(formatProdErrorMessage(188));
        }
        if (a.return !== b.return)
          a = parentA, b = parentB;
        else {
          for (var didFindChild = false, child$0 = parentA.child;child$0; ) {
            if (child$0 === a) {
              didFindChild = true;
              a = parentA;
              b = parentB;
              break;
            }
            if (child$0 === b) {
              didFindChild = true;
              b = parentA;
              a = parentB;
              break;
            }
            child$0 = child$0.sibling;
          }
          if (!didFindChild) {
            for (child$0 = parentB.child;child$0; ) {
              if (child$0 === a) {
                didFindChild = true;
                a = parentB;
                b = parentA;
                break;
              }
              if (child$0 === b) {
                didFindChild = true;
                b = parentB;
                a = parentA;
                break;
              }
              child$0 = child$0.sibling;
            }
            if (!didFindChild)
              throw Error(formatProdErrorMessage(189));
          }
        }
        if (a.alternate !== b)
          throw Error(formatProdErrorMessage(190));
      }
      if (a.tag !== 3)
        throw Error(formatProdErrorMessage(188));
      return a.stateNode.current === a ? fiber : alternate;
    }
    function findCurrentHostFiberImpl(node) {
      var tag = node.tag;
      if (tag === 5 || tag === 26 || tag === 27 || tag === 6)
        return node;
      for (node = node.child;node !== null; ) {
        tag = findCurrentHostFiberImpl(node);
        if (tag !== null)
          return tag;
        node = node.sibling;
      }
      return null;
    }
    var assign = Object.assign;
    var REACT_LEGACY_ELEMENT_TYPE = Symbol.for("react.element");
    var REACT_ELEMENT_TYPE = Symbol.for("react.transitional.element");
    var REACT_PORTAL_TYPE = Symbol.for("react.portal");
    var REACT_FRAGMENT_TYPE = Symbol.for("react.fragment");
    var REACT_STRICT_MODE_TYPE = Symbol.for("react.strict_mode");
    var REACT_PROFILER_TYPE = Symbol.for("react.profiler");
    var REACT_CONSUMER_TYPE = Symbol.for("react.consumer");
    var REACT_CONTEXT_TYPE = Symbol.for("react.context");
    var REACT_FORWARD_REF_TYPE = Symbol.for("react.forward_ref");
    var REACT_SUSPENSE_TYPE = Symbol.for("react.suspense");
    var REACT_SUSPENSE_LIST_TYPE = Symbol.for("react.suspense_list");
    var REACT_MEMO_TYPE = Symbol.for("react.memo");
    var REACT_LAZY_TYPE = Symbol.for("react.lazy");
    Symbol.for("react.scope");
    var REACT_ACTIVITY_TYPE = Symbol.for("react.activity");
    Symbol.for("react.legacy_hidden");
    Symbol.for("react.tracing_marker");
    var REACT_MEMO_CACHE_SENTINEL = Symbol.for("react.memo_cache_sentinel");
    Symbol.for("react.view_transition");
    var MAYBE_ITERATOR_SYMBOL = Symbol.iterator;
    function getIteratorFn(maybeIterable) {
      if (maybeIterable === null || typeof maybeIterable !== "object")
        return null;
      maybeIterable = MAYBE_ITERATOR_SYMBOL && maybeIterable[MAYBE_ITERATOR_SYMBOL] || maybeIterable["@@iterator"];
      return typeof maybeIterable === "function" ? maybeIterable : null;
    }
    var REACT_CLIENT_REFERENCE = Symbol.for("react.client.reference");
    function getComponentNameFromType(type) {
      if (type == null)
        return null;
      if (typeof type === "function")
        return type.$$typeof === REACT_CLIENT_REFERENCE ? null : type.displayName || type.name || null;
      if (typeof type === "string")
        return type;
      switch (type) {
        case REACT_FRAGMENT_TYPE:
          return "Fragment";
        case REACT_PROFILER_TYPE:
          return "Profiler";
        case REACT_STRICT_MODE_TYPE:
          return "StrictMode";
        case REACT_SUSPENSE_TYPE:
          return "Suspense";
        case REACT_SUSPENSE_LIST_TYPE:
          return "SuspenseList";
        case REACT_ACTIVITY_TYPE:
          return "Activity";
      }
      if (typeof type === "object")
        switch (type.$$typeof) {
          case REACT_PORTAL_TYPE:
            return "Portal";
          case REACT_CONTEXT_TYPE:
            return type.displayName || "Context";
          case REACT_CONSUMER_TYPE:
            return (type._context.displayName || "Context") + ".Consumer";
          case REACT_FORWARD_REF_TYPE:
            var innerType = type.render;
            type = type.displayName;
            type || (type = innerType.displayName || innerType.name || "", type = type !== "" ? "ForwardRef(" + type + ")" : "ForwardRef");
            return type;
          case REACT_MEMO_TYPE:
            return innerType = type.displayName || null, innerType !== null ? innerType : getComponentNameFromType(type.type) || "Memo";
          case REACT_LAZY_TYPE:
            innerType = type._payload;
            type = type._init;
            try {
              return getComponentNameFromType(type(innerType));
            } catch (x) {}
        }
      return null;
    }
    var isArrayImpl = Array.isArray;
    var ReactSharedInternals = React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
    var ReactDOMSharedInternals = ReactDOM.__DOM_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
    var sharedNotPendingObject = {
      pending: false,
      data: null,
      method: null,
      action: null
    };
    var valueStack = [];
    var index = -1;
    function createCursor(defaultValue) {
      return { current: defaultValue };
    }
    function pop(cursor) {
      0 > index || (cursor.current = valueStack[index], valueStack[index] = null, index--);
    }
    function push(cursor, value) {
      index++;
      valueStack[index] = cursor.current;
      cursor.current = value;
    }
    var contextStackCursor = createCursor(null);
    var contextFiberStackCursor = createCursor(null);
    var rootInstanceStackCursor = createCursor(null);
    var hostTransitionProviderCursor = createCursor(null);
    function pushHostContainer(fiber, nextRootInstance) {
      push(rootInstanceStackCursor, nextRootInstance);
      push(contextFiberStackCursor, fiber);
      push(contextStackCursor, null);
      switch (nextRootInstance.nodeType) {
        case 9:
        case 11:
          fiber = (fiber = nextRootInstance.documentElement) ? (fiber = fiber.namespaceURI) ? getOwnHostContext(fiber) : 0 : 0;
          break;
        default:
          if (fiber = nextRootInstance.tagName, nextRootInstance = nextRootInstance.namespaceURI)
            nextRootInstance = getOwnHostContext(nextRootInstance), fiber = getChildHostContextProd(nextRootInstance, fiber);
          else
            switch (fiber) {
              case "svg":
                fiber = 1;
                break;
              case "math":
                fiber = 2;
                break;
              default:
                fiber = 0;
            }
      }
      pop(contextStackCursor);
      push(contextStackCursor, fiber);
    }
    function popHostContainer() {
      pop(contextStackCursor);
      pop(contextFiberStackCursor);
      pop(rootInstanceStackCursor);
    }
    function pushHostContext(fiber) {
      fiber.memoizedState !== null && push(hostTransitionProviderCursor, fiber);
      var context = contextStackCursor.current;
      var JSCompiler_inline_result = getChildHostContextProd(context, fiber.type);
      context !== JSCompiler_inline_result && (push(contextFiberStackCursor, fiber), push(contextStackCursor, JSCompiler_inline_result));
    }
    function popHostContext(fiber) {
      contextFiberStackCursor.current === fiber && (pop(contextStackCursor), pop(contextFiberStackCursor));
      hostTransitionProviderCursor.current === fiber && (pop(hostTransitionProviderCursor), HostTransitionContext._currentValue = sharedNotPendingObject);
    }
    var prefix;
    var suffix;
    function describeBuiltInComponentFrame(name) {
      if (prefix === undefined)
        try {
          throw Error();
        } catch (x) {
          var match = x.stack.trim().match(/\n( *(at )?)/);
          prefix = match && match[1] || "";
          suffix = -1 < x.stack.indexOf(`
    at`) ? " (<anonymous>)" : -1 < x.stack.indexOf("@") ? "@unknown:0:0" : "";
        }
      return `
` + prefix + name + suffix;
    }
    var reentry = false;
    function describeNativeComponentFrame(fn, construct) {
      if (!fn || reentry)
        return "";
      reentry = true;
      var previousPrepareStackTrace = Error.prepareStackTrace;
      Error.prepareStackTrace = undefined;
      try {
        var RunInRootFrame = {
          DetermineComponentFrameRoot: function() {
            try {
              if (construct) {
                var Fake = function() {
                  throw Error();
                };
                Object.defineProperty(Fake.prototype, "props", {
                  set: function() {
                    throw Error();
                  }
                });
                if (typeof Reflect === "object" && Reflect.construct) {
                  try {
                    Reflect.construct(Fake, []);
                  } catch (x) {
                    var control = x;
                  }
                  Reflect.construct(fn, [], Fake);
                } else {
                  try {
                    Fake.call();
                  } catch (x$1) {
                    control = x$1;
                  }
                  fn.call(Fake.prototype);
                }
              } else {
                try {
                  throw Error();
                } catch (x$2) {
                  control = x$2;
                }
                (Fake = fn()) && typeof Fake.catch === "function" && Fake.catch(function() {});
              }
            } catch (sample) {
              if (sample && control && typeof sample.stack === "string")
                return [sample.stack, control.stack];
            }
            return [null, null];
          }
        };
        RunInRootFrame.DetermineComponentFrameRoot.displayName = "DetermineComponentFrameRoot";
        var namePropDescriptor = Object.getOwnPropertyDescriptor(RunInRootFrame.DetermineComponentFrameRoot, "name");
        namePropDescriptor && namePropDescriptor.configurable && Object.defineProperty(RunInRootFrame.DetermineComponentFrameRoot, "name", { value: "DetermineComponentFrameRoot" });
        var _RunInRootFrame$Deter = RunInRootFrame.DetermineComponentFrameRoot(), sampleStack = _RunInRootFrame$Deter[0], controlStack = _RunInRootFrame$Deter[1];
        if (sampleStack && controlStack) {
          var sampleLines = sampleStack.split(`
`), controlLines = controlStack.split(`
`);
          for (namePropDescriptor = RunInRootFrame = 0;RunInRootFrame < sampleLines.length && !sampleLines[RunInRootFrame].includes("DetermineComponentFrameRoot"); )
            RunInRootFrame++;
          for (;namePropDescriptor < controlLines.length && !controlLines[namePropDescriptor].includes("DetermineComponentFrameRoot"); )
            namePropDescriptor++;
          if (RunInRootFrame === sampleLines.length || namePropDescriptor === controlLines.length)
            for (RunInRootFrame = sampleLines.length - 1, namePropDescriptor = controlLines.length - 1;1 <= RunInRootFrame && 0 <= namePropDescriptor && sampleLines[RunInRootFrame] !== controlLines[namePropDescriptor]; )
              namePropDescriptor--;
          for (;1 <= RunInRootFrame && 0 <= namePropDescriptor; RunInRootFrame--, namePropDescriptor--)
            if (sampleLines[RunInRootFrame] !== controlLines[namePropDescriptor]) {
              if (RunInRootFrame !== 1 || namePropDescriptor !== 1) {
                do
                  if (RunInRootFrame--, namePropDescriptor--, 0 > namePropDescriptor || sampleLines[RunInRootFrame] !== controlLines[namePropDescriptor]) {
                    var frame = `
` + sampleLines[RunInRootFrame].replace(" at new ", " at ");
                    fn.displayName && frame.includes("<anonymous>") && (frame = frame.replace("<anonymous>", fn.displayName));
                    return frame;
                  }
                while (1 <= RunInRootFrame && 0 <= namePropDescriptor);
              }
              break;
            }
        }
      } finally {
        reentry = false, Error.prepareStackTrace = previousPrepareStackTrace;
      }
      return (previousPrepareStackTrace = fn ? fn.displayName || fn.name : "") ? describeBuiltInComponentFrame(previousPrepareStackTrace) : "";
    }
    function describeFiber(fiber, childFiber) {
      switch (fiber.tag) {
        case 26:
        case 27:
        case 5:
          return describeBuiltInComponentFrame(fiber.type);
        case 16:
          return describeBuiltInComponentFrame("Lazy");
        case 13:
          return fiber.child !== childFiber && childFiber !== null ? describeBuiltInComponentFrame("Suspense Fallback") : describeBuiltInComponentFrame("Suspense");
        case 19:
          return describeBuiltInComponentFrame("SuspenseList");
        case 0:
        case 15:
          return describeNativeComponentFrame(fiber.type, false);
        case 11:
          return describeNativeComponentFrame(fiber.type.render, false);
        case 1:
          return describeNativeComponentFrame(fiber.type, true);
        case 31:
          return describeBuiltInComponentFrame("Activity");
        default:
          return "";
      }
    }
    function getStackByFiberInDevAndProd(workInProgress) {
      try {
        var info = "", previous = null;
        do
          info += describeFiber(workInProgress, previous), previous = workInProgress, workInProgress = workInProgress.return;
        while (workInProgress);
        return info;
      } catch (x) {
        return `
Error generating stack: ` + x.message + `
` + x.stack;
      }
    }
    var hasOwnProperty = Object.prototype.hasOwnProperty;
    var scheduleCallback$3 = Scheduler.unstable_scheduleCallback;
    var cancelCallback$1 = Scheduler.unstable_cancelCallback;
    var shouldYield = Scheduler.unstable_shouldYield;
    var requestPaint = Scheduler.unstable_requestPaint;
    var now = Scheduler.unstable_now;
    var getCurrentPriorityLevel = Scheduler.unstable_getCurrentPriorityLevel;
    var ImmediatePriority = Scheduler.unstable_ImmediatePriority;
    var UserBlockingPriority = Scheduler.unstable_UserBlockingPriority;
    var NormalPriority$1 = Scheduler.unstable_NormalPriority;
    var LowPriority = Scheduler.unstable_LowPriority;
    var IdlePriority = Scheduler.unstable_IdlePriority;
    var log$1 = Scheduler.log;
    var unstable_setDisableYieldValue = Scheduler.unstable_setDisableYieldValue;
    var rendererID = null;
    var injectedHook = null;
    function setIsStrictModeForDevtools(newIsStrictMode) {
      typeof log$1 === "function" && unstable_setDisableYieldValue(newIsStrictMode);
      if (injectedHook && typeof injectedHook.setStrictMode === "function")
        try {
          injectedHook.setStrictMode(rendererID, newIsStrictMode);
        } catch (err) {}
    }
    var clz32 = Math.clz32 ? Math.clz32 : clz32Fallback;
    var log = Math.log;
    var LN2 = Math.LN2;
    function clz32Fallback(x) {
      x >>>= 0;
      return x === 0 ? 32 : 31 - (log(x) / LN2 | 0) | 0;
    }
    var nextTransitionUpdateLane = 256;
    var nextTransitionDeferredLane = 262144;
    var nextRetryLane = 4194304;
    function getHighestPriorityLanes(lanes) {
      var pendingSyncLanes = lanes & 42;
      if (pendingSyncLanes !== 0)
        return pendingSyncLanes;
      switch (lanes & -lanes) {
        case 1:
          return 1;
        case 2:
          return 2;
        case 4:
          return 4;
        case 8:
          return 8;
        case 16:
          return 16;
        case 32:
          return 32;
        case 64:
          return 64;
        case 128:
          return 128;
        case 256:
        case 512:
        case 1024:
        case 2048:
        case 4096:
        case 8192:
        case 16384:
        case 32768:
        case 65536:
        case 131072:
          return lanes & 261888;
        case 262144:
        case 524288:
        case 1048576:
        case 2097152:
          return lanes & 3932160;
        case 4194304:
        case 8388608:
        case 16777216:
        case 33554432:
          return lanes & 62914560;
        case 67108864:
          return 67108864;
        case 134217728:
          return 134217728;
        case 268435456:
          return 268435456;
        case 536870912:
          return 536870912;
        case 1073741824:
          return 0;
        default:
          return lanes;
      }
    }
    function getNextLanes(root, wipLanes, rootHasPendingCommit) {
      var pendingLanes = root.pendingLanes;
      if (pendingLanes === 0)
        return 0;
      var nextLanes = 0, suspendedLanes = root.suspendedLanes, pingedLanes = root.pingedLanes;
      root = root.warmLanes;
      var nonIdlePendingLanes = pendingLanes & 134217727;
      nonIdlePendingLanes !== 0 ? (pendingLanes = nonIdlePendingLanes & ~suspendedLanes, pendingLanes !== 0 ? nextLanes = getHighestPriorityLanes(pendingLanes) : (pingedLanes &= nonIdlePendingLanes, pingedLanes !== 0 ? nextLanes = getHighestPriorityLanes(pingedLanes) : rootHasPendingCommit || (rootHasPendingCommit = nonIdlePendingLanes & ~root, rootHasPendingCommit !== 0 && (nextLanes = getHighestPriorityLanes(rootHasPendingCommit))))) : (nonIdlePendingLanes = pendingLanes & ~suspendedLanes, nonIdlePendingLanes !== 0 ? nextLanes = getHighestPriorityLanes(nonIdlePendingLanes) : pingedLanes !== 0 ? nextLanes = getHighestPriorityLanes(pingedLanes) : rootHasPendingCommit || (rootHasPendingCommit = pendingLanes & ~root, rootHasPendingCommit !== 0 && (nextLanes = getHighestPriorityLanes(rootHasPendingCommit))));
      return nextLanes === 0 ? 0 : wipLanes !== 0 && wipLanes !== nextLanes && (wipLanes & suspendedLanes) === 0 && (suspendedLanes = nextLanes & -nextLanes, rootHasPendingCommit = wipLanes & -wipLanes, suspendedLanes >= rootHasPendingCommit || suspendedLanes === 32 && (rootHasPendingCommit & 4194048) !== 0) ? wipLanes : nextLanes;
    }
    function checkIfRootIsPrerendering(root, renderLanes) {
      return (root.pendingLanes & ~(root.suspendedLanes & ~root.pingedLanes) & renderLanes) === 0;
    }
    function computeExpirationTime(lane, currentTime) {
      switch (lane) {
        case 1:
        case 2:
        case 4:
        case 8:
        case 64:
          return currentTime + 250;
        case 16:
        case 32:
        case 128:
        case 256:
        case 512:
        case 1024:
        case 2048:
        case 4096:
        case 8192:
        case 16384:
        case 32768:
        case 65536:
        case 131072:
        case 262144:
        case 524288:
        case 1048576:
        case 2097152:
          return currentTime + 5000;
        case 4194304:
        case 8388608:
        case 16777216:
        case 33554432:
          return -1;
        case 67108864:
        case 134217728:
        case 268435456:
        case 536870912:
        case 1073741824:
          return -1;
        default:
          return -1;
      }
    }
    function claimNextRetryLane() {
      var lane = nextRetryLane;
      nextRetryLane <<= 1;
      (nextRetryLane & 62914560) === 0 && (nextRetryLane = 4194304);
      return lane;
    }
    function createLaneMap(initial) {
      for (var laneMap = [], i = 0;31 > i; i++)
        laneMap.push(initial);
      return laneMap;
    }
    function markRootUpdated$1(root, updateLane) {
      root.pendingLanes |= updateLane;
      updateLane !== 268435456 && (root.suspendedLanes = 0, root.pingedLanes = 0, root.warmLanes = 0);
    }
    function markRootFinished(root, finishedLanes, remainingLanes, spawnedLane, updatedLanes, suspendedRetryLanes) {
      var previouslyPendingLanes = root.pendingLanes;
      root.pendingLanes = remainingLanes;
      root.suspendedLanes = 0;
      root.pingedLanes = 0;
      root.warmLanes = 0;
      root.expiredLanes &= remainingLanes;
      root.entangledLanes &= remainingLanes;
      root.errorRecoveryDisabledLanes &= remainingLanes;
      root.shellSuspendCounter = 0;
      var { entanglements, expirationTimes, hiddenUpdates } = root;
      for (remainingLanes = previouslyPendingLanes & ~remainingLanes;0 < remainingLanes; ) {
        var index$7 = 31 - clz32(remainingLanes), lane = 1 << index$7;
        entanglements[index$7] = 0;
        expirationTimes[index$7] = -1;
        var hiddenUpdatesForLane = hiddenUpdates[index$7];
        if (hiddenUpdatesForLane !== null)
          for (hiddenUpdates[index$7] = null, index$7 = 0;index$7 < hiddenUpdatesForLane.length; index$7++) {
            var update = hiddenUpdatesForLane[index$7];
            update !== null && (update.lane &= -536870913);
          }
        remainingLanes &= ~lane;
      }
      spawnedLane !== 0 && markSpawnedDeferredLane(root, spawnedLane, 0);
      suspendedRetryLanes !== 0 && updatedLanes === 0 && root.tag !== 0 && (root.suspendedLanes |= suspendedRetryLanes & ~(previouslyPendingLanes & ~finishedLanes));
    }
    function markSpawnedDeferredLane(root, spawnedLane, entangledLanes) {
      root.pendingLanes |= spawnedLane;
      root.suspendedLanes &= ~spawnedLane;
      var spawnedLaneIndex = 31 - clz32(spawnedLane);
      root.entangledLanes |= spawnedLane;
      root.entanglements[spawnedLaneIndex] = root.entanglements[spawnedLaneIndex] | 1073741824 | entangledLanes & 261930;
    }
    function markRootEntangled(root, entangledLanes) {
      var rootEntangledLanes = root.entangledLanes |= entangledLanes;
      for (root = root.entanglements;rootEntangledLanes; ) {
        var index$8 = 31 - clz32(rootEntangledLanes), lane = 1 << index$8;
        lane & entangledLanes | root[index$8] & entangledLanes && (root[index$8] |= entangledLanes);
        rootEntangledLanes &= ~lane;
      }
    }
    function getBumpedLaneForHydration(root, renderLanes) {
      var renderLane = renderLanes & -renderLanes;
      renderLane = (renderLane & 42) !== 0 ? 1 : getBumpedLaneForHydrationByLane(renderLane);
      return (renderLane & (root.suspendedLanes | renderLanes)) !== 0 ? 0 : renderLane;
    }
    function getBumpedLaneForHydrationByLane(lane) {
      switch (lane) {
        case 2:
          lane = 1;
          break;
        case 8:
          lane = 4;
          break;
        case 32:
          lane = 16;
          break;
        case 256:
        case 512:
        case 1024:
        case 2048:
        case 4096:
        case 8192:
        case 16384:
        case 32768:
        case 65536:
        case 131072:
        case 262144:
        case 524288:
        case 1048576:
        case 2097152:
        case 4194304:
        case 8388608:
        case 16777216:
        case 33554432:
          lane = 128;
          break;
        case 268435456:
          lane = 134217728;
          break;
        default:
          lane = 0;
      }
      return lane;
    }
    function lanesToEventPriority(lanes) {
      lanes &= -lanes;
      return 2 < lanes ? 8 < lanes ? (lanes & 134217727) !== 0 ? 32 : 268435456 : 8 : 2;
    }
    function resolveUpdatePriority() {
      var updatePriority = ReactDOMSharedInternals.p;
      if (updatePriority !== 0)
        return updatePriority;
      updatePriority = window.event;
      return updatePriority === undefined ? 32 : getEventPriority(updatePriority.type);
    }
    function runWithPriority(priority, fn) {
      var previousPriority = ReactDOMSharedInternals.p;
      try {
        return ReactDOMSharedInternals.p = priority, fn();
      } finally {
        ReactDOMSharedInternals.p = previousPriority;
      }
    }
    var randomKey = Math.random().toString(36).slice(2);
    var internalInstanceKey = "__reactFiber$" + randomKey;
    var internalPropsKey = "__reactProps$" + randomKey;
    var internalContainerInstanceKey = "__reactContainer$" + randomKey;
    var internalEventHandlersKey = "__reactEvents$" + randomKey;
    var internalEventHandlerListenersKey = "__reactListeners$" + randomKey;
    var internalEventHandlesSetKey = "__reactHandles$" + randomKey;
    var internalRootNodeResourcesKey = "__reactResources$" + randomKey;
    var internalHoistableMarker = "__reactMarker$" + randomKey;
    function detachDeletedInstance(node) {
      delete node[internalInstanceKey];
      delete node[internalPropsKey];
      delete node[internalEventHandlersKey];
      delete node[internalEventHandlerListenersKey];
      delete node[internalEventHandlesSetKey];
    }
    function getClosestInstanceFromNode(targetNode) {
      var targetInst = targetNode[internalInstanceKey];
      if (targetInst)
        return targetInst;
      for (var parentNode = targetNode.parentNode;parentNode; ) {
        if (targetInst = parentNode[internalContainerInstanceKey] || parentNode[internalInstanceKey]) {
          parentNode = targetInst.alternate;
          if (targetInst.child !== null || parentNode !== null && parentNode.child !== null)
            for (targetNode = getParentHydrationBoundary(targetNode);targetNode !== null; ) {
              if (parentNode = targetNode[internalInstanceKey])
                return parentNode;
              targetNode = getParentHydrationBoundary(targetNode);
            }
          return targetInst;
        }
        targetNode = parentNode;
        parentNode = targetNode.parentNode;
      }
      return null;
    }
    function getInstanceFromNode(node) {
      if (node = node[internalInstanceKey] || node[internalContainerInstanceKey]) {
        var tag = node.tag;
        if (tag === 5 || tag === 6 || tag === 13 || tag === 31 || tag === 26 || tag === 27 || tag === 3)
          return node;
      }
      return null;
    }
    function getNodeFromInstance(inst) {
      var tag = inst.tag;
      if (tag === 5 || tag === 26 || tag === 27 || tag === 6)
        return inst.stateNode;
      throw Error(formatProdErrorMessage(33));
    }
    function getResourcesFromRoot(root) {
      var resources = root[internalRootNodeResourcesKey];
      resources || (resources = root[internalRootNodeResourcesKey] = { hoistableStyles: new Map, hoistableScripts: new Map });
      return resources;
    }
    function markNodeAsHoistable(node) {
      node[internalHoistableMarker] = true;
    }
    var allNativeEvents = new Set;
    var registrationNameDependencies = {};
    function registerTwoPhaseEvent(registrationName, dependencies) {
      registerDirectEvent(registrationName, dependencies);
      registerDirectEvent(registrationName + "Capture", dependencies);
    }
    function registerDirectEvent(registrationName, dependencies) {
      registrationNameDependencies[registrationName] = dependencies;
      for (registrationName = 0;registrationName < dependencies.length; registrationName++)
        allNativeEvents.add(dependencies[registrationName]);
    }
    var VALID_ATTRIBUTE_NAME_REGEX = RegExp("^[:A-Z_a-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD][:A-Z_a-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD\\-.0-9\\u00B7\\u0300-\\u036F\\u203F-\\u2040]*$");
    var illegalAttributeNameCache = {};
    var validatedAttributeNameCache = {};
    function isAttributeNameSafe(attributeName) {
      if (hasOwnProperty.call(validatedAttributeNameCache, attributeName))
        return true;
      if (hasOwnProperty.call(illegalAttributeNameCache, attributeName))
        return false;
      if (VALID_ATTRIBUTE_NAME_REGEX.test(attributeName))
        return validatedAttributeNameCache[attributeName] = true;
      illegalAttributeNameCache[attributeName] = true;
      return false;
    }
    function setValueForAttribute(node, name, value) {
      if (isAttributeNameSafe(name))
        if (value === null)
          node.removeAttribute(name);
        else {
          switch (typeof value) {
            case "undefined":
            case "function":
            case "symbol":
              node.removeAttribute(name);
              return;
            case "boolean":
              var prefix$10 = name.toLowerCase().slice(0, 5);
              if (prefix$10 !== "data-" && prefix$10 !== "aria-") {
                node.removeAttribute(name);
                return;
              }
          }
          node.setAttribute(name, "" + value);
        }
    }
    function setValueForKnownAttribute(node, name, value) {
      if (value === null)
        node.removeAttribute(name);
      else {
        switch (typeof value) {
          case "undefined":
          case "function":
          case "symbol":
          case "boolean":
            node.removeAttribute(name);
            return;
        }
        node.setAttribute(name, "" + value);
      }
    }
    function setValueForNamespacedAttribute(node, namespace, name, value) {
      if (value === null)
        node.removeAttribute(name);
      else {
        switch (typeof value) {
          case "undefined":
          case "function":
          case "symbol":
          case "boolean":
            node.removeAttribute(name);
            return;
        }
        node.setAttributeNS(namespace, name, "" + value);
      }
    }
    function getToStringValue(value) {
      switch (typeof value) {
        case "bigint":
        case "boolean":
        case "number":
        case "string":
        case "undefined":
          return value;
        case "object":
          return value;
        default:
          return "";
      }
    }
    function isCheckable(elem) {
      var type = elem.type;
      return (elem = elem.nodeName) && elem.toLowerCase() === "input" && (type === "checkbox" || type === "radio");
    }
    function trackValueOnNode(node, valueField, currentValue) {
      var descriptor = Object.getOwnPropertyDescriptor(node.constructor.prototype, valueField);
      if (!node.hasOwnProperty(valueField) && typeof descriptor !== "undefined" && typeof descriptor.get === "function" && typeof descriptor.set === "function") {
        var { get, set } = descriptor;
        Object.defineProperty(node, valueField, {
          configurable: true,
          get: function() {
            return get.call(this);
          },
          set: function(value) {
            currentValue = "" + value;
            set.call(this, value);
          }
        });
        Object.defineProperty(node, valueField, {
          enumerable: descriptor.enumerable
        });
        return {
          getValue: function() {
            return currentValue;
          },
          setValue: function(value) {
            currentValue = "" + value;
          },
          stopTracking: function() {
            node._valueTracker = null;
            delete node[valueField];
          }
        };
      }
    }
    function track(node) {
      if (!node._valueTracker) {
        var valueField = isCheckable(node) ? "checked" : "value";
        node._valueTracker = trackValueOnNode(node, valueField, "" + node[valueField]);
      }
    }
    function updateValueIfChanged(node) {
      if (!node)
        return false;
      var tracker = node._valueTracker;
      if (!tracker)
        return true;
      var lastValue = tracker.getValue();
      var value = "";
      node && (value = isCheckable(node) ? node.checked ? "true" : "false" : node.value);
      node = value;
      return node !== lastValue ? (tracker.setValue(node), true) : false;
    }
    function getActiveElement(doc) {
      doc = doc || (typeof document !== "undefined" ? document : undefined);
      if (typeof doc === "undefined")
        return null;
      try {
        return doc.activeElement || doc.body;
      } catch (e) {
        return doc.body;
      }
    }
    var escapeSelectorAttributeValueInsideDoubleQuotesRegex = /[\n"\\]/g;
    function escapeSelectorAttributeValueInsideDoubleQuotes(value) {
      return value.replace(escapeSelectorAttributeValueInsideDoubleQuotesRegex, function(ch) {
        return "\\" + ch.charCodeAt(0).toString(16) + " ";
      });
    }
    function updateInput(element, value, defaultValue, lastDefaultValue, checked, defaultChecked, type, name) {
      element.name = "";
      type != null && typeof type !== "function" && typeof type !== "symbol" && typeof type !== "boolean" ? element.type = type : element.removeAttribute("type");
      if (value != null)
        if (type === "number") {
          if (value === 0 && element.value === "" || element.value != value)
            element.value = "" + getToStringValue(value);
        } else
          element.value !== "" + getToStringValue(value) && (element.value = "" + getToStringValue(value));
      else
        type !== "submit" && type !== "reset" || element.removeAttribute("value");
      value != null ? setDefaultValue(element, type, getToStringValue(value)) : defaultValue != null ? setDefaultValue(element, type, getToStringValue(defaultValue)) : lastDefaultValue != null && element.removeAttribute("value");
      checked == null && defaultChecked != null && (element.defaultChecked = !!defaultChecked);
      checked != null && (element.checked = checked && typeof checked !== "function" && typeof checked !== "symbol");
      name != null && typeof name !== "function" && typeof name !== "symbol" && typeof name !== "boolean" ? element.name = "" + getToStringValue(name) : element.removeAttribute("name");
    }
    function initInput(element, value, defaultValue, checked, defaultChecked, type, name, isHydrating) {
      type != null && typeof type !== "function" && typeof type !== "symbol" && typeof type !== "boolean" && (element.type = type);
      if (value != null || defaultValue != null) {
        if (!(type !== "submit" && type !== "reset" || value !== undefined && value !== null)) {
          track(element);
          return;
        }
        defaultValue = defaultValue != null ? "" + getToStringValue(defaultValue) : "";
        value = value != null ? "" + getToStringValue(value) : defaultValue;
        isHydrating || value === element.value || (element.value = value);
        element.defaultValue = value;
      }
      checked = checked != null ? checked : defaultChecked;
      checked = typeof checked !== "function" && typeof checked !== "symbol" && !!checked;
      element.checked = isHydrating ? element.checked : !!checked;
      element.defaultChecked = !!checked;
      name != null && typeof name !== "function" && typeof name !== "symbol" && typeof name !== "boolean" && (element.name = name);
      track(element);
    }
    function setDefaultValue(node, type, value) {
      type === "number" && getActiveElement(node.ownerDocument) === node || node.defaultValue === "" + value || (node.defaultValue = "" + value);
    }
    function updateOptions(node, multiple, propValue, setDefaultSelected) {
      node = node.options;
      if (multiple) {
        multiple = {};
        for (var i = 0;i < propValue.length; i++)
          multiple["$" + propValue[i]] = true;
        for (propValue = 0;propValue < node.length; propValue++)
          i = multiple.hasOwnProperty("$" + node[propValue].value), node[propValue].selected !== i && (node[propValue].selected = i), i && setDefaultSelected && (node[propValue].defaultSelected = true);
      } else {
        propValue = "" + getToStringValue(propValue);
        multiple = null;
        for (i = 0;i < node.length; i++) {
          if (node[i].value === propValue) {
            node[i].selected = true;
            setDefaultSelected && (node[i].defaultSelected = true);
            return;
          }
          multiple !== null || node[i].disabled || (multiple = node[i]);
        }
        multiple !== null && (multiple.selected = true);
      }
    }
    function updateTextarea(element, value, defaultValue) {
      if (value != null && (value = "" + getToStringValue(value), value !== element.value && (element.value = value), defaultValue == null)) {
        element.defaultValue !== value && (element.defaultValue = value);
        return;
      }
      element.defaultValue = defaultValue != null ? "" + getToStringValue(defaultValue) : "";
    }
    function initTextarea(element, value, defaultValue, children) {
      if (value == null) {
        if (children != null) {
          if (defaultValue != null)
            throw Error(formatProdErrorMessage(92));
          if (isArrayImpl(children)) {
            if (1 < children.length)
              throw Error(formatProdErrorMessage(93));
            children = children[0];
          }
          defaultValue = children;
        }
        defaultValue == null && (defaultValue = "");
        value = defaultValue;
      }
      defaultValue = getToStringValue(value);
      element.defaultValue = defaultValue;
      children = element.textContent;
      children === defaultValue && children !== "" && children !== null && (element.value = children);
      track(element);
    }
    function setTextContent(node, text) {
      if (text) {
        var firstChild = node.firstChild;
        if (firstChild && firstChild === node.lastChild && firstChild.nodeType === 3) {
          firstChild.nodeValue = text;
          return;
        }
      }
      node.textContent = text;
    }
    var unitlessNumbers = new Set("animationIterationCount aspectRatio borderImageOutset borderImageSlice borderImageWidth boxFlex boxFlexGroup boxOrdinalGroup columnCount columns flex flexGrow flexPositive flexShrink flexNegative flexOrder gridArea gridRow gridRowEnd gridRowSpan gridRowStart gridColumn gridColumnEnd gridColumnSpan gridColumnStart fontWeight lineClamp lineHeight opacity order orphans scale tabSize widows zIndex zoom fillOpacity floodOpacity stopOpacity strokeDasharray strokeDashoffset strokeMiterlimit strokeOpacity strokeWidth MozAnimationIterationCount MozBoxFlex MozBoxFlexGroup MozLineClamp msAnimationIterationCount msFlex msZoom msFlexGrow msFlexNegative msFlexOrder msFlexPositive msFlexShrink msGridColumn msGridColumnSpan msGridRow msGridRowSpan WebkitAnimationIterationCount WebkitBoxFlex WebKitBoxFlexGroup WebkitBoxOrdinalGroup WebkitColumnCount WebkitColumns WebkitFlex WebkitFlexGrow WebkitFlexPositive WebkitFlexShrink WebkitLineClamp".split(" "));
    function setValueForStyle(style, styleName, value) {
      var isCustomProperty = styleName.indexOf("--") === 0;
      value == null || typeof value === "boolean" || value === "" ? isCustomProperty ? style.setProperty(styleName, "") : styleName === "float" ? style.cssFloat = "" : style[styleName] = "" : isCustomProperty ? style.setProperty(styleName, value) : typeof value !== "number" || value === 0 || unitlessNumbers.has(styleName) ? styleName === "float" ? style.cssFloat = value : style[styleName] = ("" + value).trim() : style[styleName] = value + "px";
    }
    function setValueForStyles(node, styles, prevStyles) {
      if (styles != null && typeof styles !== "object")
        throw Error(formatProdErrorMessage(62));
      node = node.style;
      if (prevStyles != null) {
        for (var styleName in prevStyles)
          !prevStyles.hasOwnProperty(styleName) || styles != null && styles.hasOwnProperty(styleName) || (styleName.indexOf("--") === 0 ? node.setProperty(styleName, "") : styleName === "float" ? node.cssFloat = "" : node[styleName] = "");
        for (var styleName$16 in styles)
          styleName = styles[styleName$16], styles.hasOwnProperty(styleName$16) && prevStyles[styleName$16] !== styleName && setValueForStyle(node, styleName$16, styleName);
      } else
        for (var styleName$17 in styles)
          styles.hasOwnProperty(styleName$17) && setValueForStyle(node, styleName$17, styles[styleName$17]);
    }
    function isCustomElement(tagName) {
      if (tagName.indexOf("-") === -1)
        return false;
      switch (tagName) {
        case "annotation-xml":
        case "color-profile":
        case "font-face":
        case "font-face-src":
        case "font-face-uri":
        case "font-face-format":
        case "font-face-name":
        case "missing-glyph":
          return false;
        default:
          return true;
      }
    }
    var aliases = new Map([
      ["acceptCharset", "accept-charset"],
      ["htmlFor", "for"],
      ["httpEquiv", "http-equiv"],
      ["crossOrigin", "crossorigin"],
      ["accentHeight", "accent-height"],
      ["alignmentBaseline", "alignment-baseline"],
      ["arabicForm", "arabic-form"],
      ["baselineShift", "baseline-shift"],
      ["capHeight", "cap-height"],
      ["clipPath", "clip-path"],
      ["clipRule", "clip-rule"],
      ["colorInterpolation", "color-interpolation"],
      ["colorInterpolationFilters", "color-interpolation-filters"],
      ["colorProfile", "color-profile"],
      ["colorRendering", "color-rendering"],
      ["dominantBaseline", "dominant-baseline"],
      ["enableBackground", "enable-background"],
      ["fillOpacity", "fill-opacity"],
      ["fillRule", "fill-rule"],
      ["floodColor", "flood-color"],
      ["floodOpacity", "flood-opacity"],
      ["fontFamily", "font-family"],
      ["fontSize", "font-size"],
      ["fontSizeAdjust", "font-size-adjust"],
      ["fontStretch", "font-stretch"],
      ["fontStyle", "font-style"],
      ["fontVariant", "font-variant"],
      ["fontWeight", "font-weight"],
      ["glyphName", "glyph-name"],
      ["glyphOrientationHorizontal", "glyph-orientation-horizontal"],
      ["glyphOrientationVertical", "glyph-orientation-vertical"],
      ["horizAdvX", "horiz-adv-x"],
      ["horizOriginX", "horiz-origin-x"],
      ["imageRendering", "image-rendering"],
      ["letterSpacing", "letter-spacing"],
      ["lightingColor", "lighting-color"],
      ["markerEnd", "marker-end"],
      ["markerMid", "marker-mid"],
      ["markerStart", "marker-start"],
      ["overlinePosition", "overline-position"],
      ["overlineThickness", "overline-thickness"],
      ["paintOrder", "paint-order"],
      ["panose-1", "panose-1"],
      ["pointerEvents", "pointer-events"],
      ["renderingIntent", "rendering-intent"],
      ["shapeRendering", "shape-rendering"],
      ["stopColor", "stop-color"],
      ["stopOpacity", "stop-opacity"],
      ["strikethroughPosition", "strikethrough-position"],
      ["strikethroughThickness", "strikethrough-thickness"],
      ["strokeDasharray", "stroke-dasharray"],
      ["strokeDashoffset", "stroke-dashoffset"],
      ["strokeLinecap", "stroke-linecap"],
      ["strokeLinejoin", "stroke-linejoin"],
      ["strokeMiterlimit", "stroke-miterlimit"],
      ["strokeOpacity", "stroke-opacity"],
      ["strokeWidth", "stroke-width"],
      ["textAnchor", "text-anchor"],
      ["textDecoration", "text-decoration"],
      ["textRendering", "text-rendering"],
      ["transformOrigin", "transform-origin"],
      ["underlinePosition", "underline-position"],
      ["underlineThickness", "underline-thickness"],
      ["unicodeBidi", "unicode-bidi"],
      ["unicodeRange", "unicode-range"],
      ["unitsPerEm", "units-per-em"],
      ["vAlphabetic", "v-alphabetic"],
      ["vHanging", "v-hanging"],
      ["vIdeographic", "v-ideographic"],
      ["vMathematical", "v-mathematical"],
      ["vectorEffect", "vector-effect"],
      ["vertAdvY", "vert-adv-y"],
      ["vertOriginX", "vert-origin-x"],
      ["vertOriginY", "vert-origin-y"],
      ["wordSpacing", "word-spacing"],
      ["writingMode", "writing-mode"],
      ["xmlnsXlink", "xmlns:xlink"],
      ["xHeight", "x-height"]
    ]);
    var isJavaScriptProtocol = /^[\u0000-\u001F ]*j[\r\n\t]*a[\r\n\t]*v[\r\n\t]*a[\r\n\t]*s[\r\n\t]*c[\r\n\t]*r[\r\n\t]*i[\r\n\t]*p[\r\n\t]*t[\r\n\t]*:/i;
    function sanitizeURL(url) {
      return isJavaScriptProtocol.test("" + url) ? "javascript:throw new Error('React has blocked a javascript: URL as a security precaution.')" : url;
    }
    function noop$1() {}
    var currentReplayingEvent = null;
    function getEventTarget(nativeEvent) {
      nativeEvent = nativeEvent.target || nativeEvent.srcElement || window;
      nativeEvent.correspondingUseElement && (nativeEvent = nativeEvent.correspondingUseElement);
      return nativeEvent.nodeType === 3 ? nativeEvent.parentNode : nativeEvent;
    }
    var restoreTarget = null;
    var restoreQueue = null;
    function restoreStateOfTarget(target) {
      var internalInstance = getInstanceFromNode(target);
      if (internalInstance && (target = internalInstance.stateNode)) {
        var props = target[internalPropsKey] || null;
        a:
          switch (target = internalInstance.stateNode, internalInstance.type) {
            case "input":
              updateInput(target, props.value, props.defaultValue, props.defaultValue, props.checked, props.defaultChecked, props.type, props.name);
              internalInstance = props.name;
              if (props.type === "radio" && internalInstance != null) {
                for (props = target;props.parentNode; )
                  props = props.parentNode;
                props = props.querySelectorAll('input[name="' + escapeSelectorAttributeValueInsideDoubleQuotes("" + internalInstance) + '"][type="radio"]');
                for (internalInstance = 0;internalInstance < props.length; internalInstance++) {
                  var otherNode = props[internalInstance];
                  if (otherNode !== target && otherNode.form === target.form) {
                    var otherProps = otherNode[internalPropsKey] || null;
                    if (!otherProps)
                      throw Error(formatProdErrorMessage(90));
                    updateInput(otherNode, otherProps.value, otherProps.defaultValue, otherProps.defaultValue, otherProps.checked, otherProps.defaultChecked, otherProps.type, otherProps.name);
                  }
                }
                for (internalInstance = 0;internalInstance < props.length; internalInstance++)
                  otherNode = props[internalInstance], otherNode.form === target.form && updateValueIfChanged(otherNode);
              }
              break a;
            case "textarea":
              updateTextarea(target, props.value, props.defaultValue);
              break a;
            case "select":
              internalInstance = props.value, internalInstance != null && updateOptions(target, !!props.multiple, internalInstance, false);
          }
      }
    }
    var isInsideEventHandler = false;
    function batchedUpdates$1(fn, a, b) {
      if (isInsideEventHandler)
        return fn(a, b);
      isInsideEventHandler = true;
      try {
        var JSCompiler_inline_result = fn(a);
        return JSCompiler_inline_result;
      } finally {
        if (isInsideEventHandler = false, restoreTarget !== null || restoreQueue !== null) {
          if (flushSyncWork$1(), restoreTarget && (a = restoreTarget, fn = restoreQueue, restoreQueue = restoreTarget = null, restoreStateOfTarget(a), fn))
            for (a = 0;a < fn.length; a++)
              restoreStateOfTarget(fn[a]);
        }
      }
    }
    function getListener(inst, registrationName) {
      var stateNode = inst.stateNode;
      if (stateNode === null)
        return null;
      var props = stateNode[internalPropsKey] || null;
      if (props === null)
        return null;
      stateNode = props[registrationName];
      a:
        switch (registrationName) {
          case "onClick":
          case "onClickCapture":
          case "onDoubleClick":
          case "onDoubleClickCapture":
          case "onMouseDown":
          case "onMouseDownCapture":
          case "onMouseMove":
          case "onMouseMoveCapture":
          case "onMouseUp":
          case "onMouseUpCapture":
          case "onMouseEnter":
            (props = !props.disabled) || (inst = inst.type, props = !(inst === "button" || inst === "input" || inst === "select" || inst === "textarea"));
            inst = !props;
            break a;
          default:
            inst = false;
        }
      if (inst)
        return null;
      if (stateNode && typeof stateNode !== "function")
        throw Error(formatProdErrorMessage(231, registrationName, typeof stateNode));
      return stateNode;
    }
    var canUseDOM = !(typeof window === "undefined" || typeof window.document === "undefined" || typeof window.document.createElement === "undefined");
    var passiveBrowserEventsSupported = false;
    if (canUseDOM)
      try {
        options = {};
        Object.defineProperty(options, "passive", {
          get: function() {
            passiveBrowserEventsSupported = true;
          }
        });
        window.addEventListener("test", options, options);
        window.removeEventListener("test", options, options);
      } catch (e) {
        passiveBrowserEventsSupported = false;
      }
    var options;
    var root = null;
    var startText = null;
    var fallbackText = null;
    function getData() {
      if (fallbackText)
        return fallbackText;
      var start, startValue = startText, startLength = startValue.length, end, endValue = "value" in root ? root.value : root.textContent, endLength = endValue.length;
      for (start = 0;start < startLength && startValue[start] === endValue[start]; start++)
        ;
      var minEnd = startLength - start;
      for (end = 1;end <= minEnd && startValue[startLength - end] === endValue[endLength - end]; end++)
        ;
      return fallbackText = endValue.slice(start, 1 < end ? 1 - end : undefined);
    }
    function getEventCharCode(nativeEvent) {
      var keyCode = nativeEvent.keyCode;
      "charCode" in nativeEvent ? (nativeEvent = nativeEvent.charCode, nativeEvent === 0 && keyCode === 13 && (nativeEvent = 13)) : nativeEvent = keyCode;
      nativeEvent === 10 && (nativeEvent = 13);
      return 32 <= nativeEvent || nativeEvent === 13 ? nativeEvent : 0;
    }
    function functionThatReturnsTrue() {
      return true;
    }
    function functionThatReturnsFalse() {
      return false;
    }
    function createSyntheticEvent(Interface) {
      function SyntheticBaseEvent(reactName, reactEventType, targetInst, nativeEvent, nativeEventTarget) {
        this._reactName = reactName;
        this._targetInst = targetInst;
        this.type = reactEventType;
        this.nativeEvent = nativeEvent;
        this.target = nativeEventTarget;
        this.currentTarget = null;
        for (var propName in Interface)
          Interface.hasOwnProperty(propName) && (reactName = Interface[propName], this[propName] = reactName ? reactName(nativeEvent) : nativeEvent[propName]);
        this.isDefaultPrevented = (nativeEvent.defaultPrevented != null ? nativeEvent.defaultPrevented : nativeEvent.returnValue === false) ? functionThatReturnsTrue : functionThatReturnsFalse;
        this.isPropagationStopped = functionThatReturnsFalse;
        return this;
      }
      assign(SyntheticBaseEvent.prototype, {
        preventDefault: function() {
          this.defaultPrevented = true;
          var event = this.nativeEvent;
          event && (event.preventDefault ? event.preventDefault() : typeof event.returnValue !== "unknown" && (event.returnValue = false), this.isDefaultPrevented = functionThatReturnsTrue);
        },
        stopPropagation: function() {
          var event = this.nativeEvent;
          event && (event.stopPropagation ? event.stopPropagation() : typeof event.cancelBubble !== "unknown" && (event.cancelBubble = true), this.isPropagationStopped = functionThatReturnsTrue);
        },
        persist: function() {},
        isPersistent: functionThatReturnsTrue
      });
      return SyntheticBaseEvent;
    }
    var EventInterface = {
      eventPhase: 0,
      bubbles: 0,
      cancelable: 0,
      timeStamp: function(event) {
        return event.timeStamp || Date.now();
      },
      defaultPrevented: 0,
      isTrusted: 0
    };
    var SyntheticEvent = createSyntheticEvent(EventInterface);
    var UIEventInterface = assign({}, EventInterface, { view: 0, detail: 0 });
    var SyntheticUIEvent = createSyntheticEvent(UIEventInterface);
    var lastMovementX;
    var lastMovementY;
    var lastMouseEvent;
    var MouseEventInterface = assign({}, UIEventInterface, {
      screenX: 0,
      screenY: 0,
      clientX: 0,
      clientY: 0,
      pageX: 0,
      pageY: 0,
      ctrlKey: 0,
      shiftKey: 0,
      altKey: 0,
      metaKey: 0,
      getModifierState: getEventModifierState,
      button: 0,
      buttons: 0,
      relatedTarget: function(event) {
        return event.relatedTarget === undefined ? event.fromElement === event.srcElement ? event.toElement : event.fromElement : event.relatedTarget;
      },
      movementX: function(event) {
        if ("movementX" in event)
          return event.movementX;
        event !== lastMouseEvent && (lastMouseEvent && event.type === "mousemove" ? (lastMovementX = event.screenX - lastMouseEvent.screenX, lastMovementY = event.screenY - lastMouseEvent.screenY) : lastMovementY = lastMovementX = 0, lastMouseEvent = event);
        return lastMovementX;
      },
      movementY: function(event) {
        return "movementY" in event ? event.movementY : lastMovementY;
      }
    });
    var SyntheticMouseEvent = createSyntheticEvent(MouseEventInterface);
    var DragEventInterface = assign({}, MouseEventInterface, { dataTransfer: 0 });
    var SyntheticDragEvent = createSyntheticEvent(DragEventInterface);
    var FocusEventInterface = assign({}, UIEventInterface, { relatedTarget: 0 });
    var SyntheticFocusEvent = createSyntheticEvent(FocusEventInterface);
    var AnimationEventInterface = assign({}, EventInterface, {
      animationName: 0,
      elapsedTime: 0,
      pseudoElement: 0
    });
    var SyntheticAnimationEvent = createSyntheticEvent(AnimationEventInterface);
    var ClipboardEventInterface = assign({}, EventInterface, {
      clipboardData: function(event) {
        return "clipboardData" in event ? event.clipboardData : window.clipboardData;
      }
    });
    var SyntheticClipboardEvent = createSyntheticEvent(ClipboardEventInterface);
    var CompositionEventInterface = assign({}, EventInterface, { data: 0 });
    var SyntheticCompositionEvent = createSyntheticEvent(CompositionEventInterface);
    var normalizeKey = {
      Esc: "Escape",
      Spacebar: " ",
      Left: "ArrowLeft",
      Up: "ArrowUp",
      Right: "ArrowRight",
      Down: "ArrowDown",
      Del: "Delete",
      Win: "OS",
      Menu: "ContextMenu",
      Apps: "ContextMenu",
      Scroll: "ScrollLock",
      MozPrintableKey: "Unidentified"
    };
    var translateToKey = {
      8: "Backspace",
      9: "Tab",
      12: "Clear",
      13: "Enter",
      16: "Shift",
      17: "Control",
      18: "Alt",
      19: "Pause",
      20: "CapsLock",
      27: "Escape",
      32: " ",
      33: "PageUp",
      34: "PageDown",
      35: "End",
      36: "Home",
      37: "ArrowLeft",
      38: "ArrowUp",
      39: "ArrowRight",
      40: "ArrowDown",
      45: "Insert",
      46: "Delete",
      112: "F1",
      113: "F2",
      114: "F3",
      115: "F4",
      116: "F5",
      117: "F6",
      118: "F7",
      119: "F8",
      120: "F9",
      121: "F10",
      122: "F11",
      123: "F12",
      144: "NumLock",
      145: "ScrollLock",
      224: "Meta"
    };
    var modifierKeyToProp = {
      Alt: "altKey",
      Control: "ctrlKey",
      Meta: "metaKey",
      Shift: "shiftKey"
    };
    function modifierStateGetter(keyArg) {
      var nativeEvent = this.nativeEvent;
      return nativeEvent.getModifierState ? nativeEvent.getModifierState(keyArg) : (keyArg = modifierKeyToProp[keyArg]) ? !!nativeEvent[keyArg] : false;
    }
    function getEventModifierState() {
      return modifierStateGetter;
    }
    var KeyboardEventInterface = assign({}, UIEventInterface, {
      key: function(nativeEvent) {
        if (nativeEvent.key) {
          var key = normalizeKey[nativeEvent.key] || nativeEvent.key;
          if (key !== "Unidentified")
            return key;
        }
        return nativeEvent.type === "keypress" ? (nativeEvent = getEventCharCode(nativeEvent), nativeEvent === 13 ? "Enter" : String.fromCharCode(nativeEvent)) : nativeEvent.type === "keydown" || nativeEvent.type === "keyup" ? translateToKey[nativeEvent.keyCode] || "Unidentified" : "";
      },
      code: 0,
      location: 0,
      ctrlKey: 0,
      shiftKey: 0,
      altKey: 0,
      metaKey: 0,
      repeat: 0,
      locale: 0,
      getModifierState: getEventModifierState,
      charCode: function(event) {
        return event.type === "keypress" ? getEventCharCode(event) : 0;
      },
      keyCode: function(event) {
        return event.type === "keydown" || event.type === "keyup" ? event.keyCode : 0;
      },
      which: function(event) {
        return event.type === "keypress" ? getEventCharCode(event) : event.type === "keydown" || event.type === "keyup" ? event.keyCode : 0;
      }
    });
    var SyntheticKeyboardEvent = createSyntheticEvent(KeyboardEventInterface);
    var PointerEventInterface = assign({}, MouseEventInterface, {
      pointerId: 0,
      width: 0,
      height: 0,
      pressure: 0,
      tangentialPressure: 0,
      tiltX: 0,
      tiltY: 0,
      twist: 0,
      pointerType: 0,
      isPrimary: 0
    });
    var SyntheticPointerEvent = createSyntheticEvent(PointerEventInterface);
    var TouchEventInterface = assign({}, UIEventInterface, {
      touches: 0,
      targetTouches: 0,
      changedTouches: 0,
      altKey: 0,
      metaKey: 0,
      ctrlKey: 0,
      shiftKey: 0,
      getModifierState: getEventModifierState
    });
    var SyntheticTouchEvent = createSyntheticEvent(TouchEventInterface);
    var TransitionEventInterface = assign({}, EventInterface, {
      propertyName: 0,
      elapsedTime: 0,
      pseudoElement: 0
    });
    var SyntheticTransitionEvent = createSyntheticEvent(TransitionEventInterface);
    var WheelEventInterface = assign({}, MouseEventInterface, {
      deltaX: function(event) {
        return "deltaX" in event ? event.deltaX : "wheelDeltaX" in event ? -event.wheelDeltaX : 0;
      },
      deltaY: function(event) {
        return "deltaY" in event ? event.deltaY : "wheelDeltaY" in event ? -event.wheelDeltaY : "wheelDelta" in event ? -event.wheelDelta : 0;
      },
      deltaZ: 0,
      deltaMode: 0
    });
    var SyntheticWheelEvent = createSyntheticEvent(WheelEventInterface);
    var ToggleEventInterface = assign({}, EventInterface, {
      newState: 0,
      oldState: 0
    });
    var SyntheticToggleEvent = createSyntheticEvent(ToggleEventInterface);
    var END_KEYCODES = [9, 13, 27, 32];
    var canUseCompositionEvent = canUseDOM && "CompositionEvent" in window;
    var documentMode = null;
    canUseDOM && "documentMode" in document && (documentMode = document.documentMode);
    var canUseTextInputEvent = canUseDOM && "TextEvent" in window && !documentMode;
    var useFallbackCompositionData = canUseDOM && (!canUseCompositionEvent || documentMode && 8 < documentMode && 11 >= documentMode);
    var SPACEBAR_CHAR = String.fromCharCode(32);
    var hasSpaceKeypress = false;
    function isFallbackCompositionEnd(domEventName, nativeEvent) {
      switch (domEventName) {
        case "keyup":
          return END_KEYCODES.indexOf(nativeEvent.keyCode) !== -1;
        case "keydown":
          return nativeEvent.keyCode !== 229;
        case "keypress":
        case "mousedown":
        case "focusout":
          return true;
        default:
          return false;
      }
    }
    function getDataFromCustomEvent(nativeEvent) {
      nativeEvent = nativeEvent.detail;
      return typeof nativeEvent === "object" && "data" in nativeEvent ? nativeEvent.data : null;
    }
    var isComposing = false;
    function getNativeBeforeInputChars(domEventName, nativeEvent) {
      switch (domEventName) {
        case "compositionend":
          return getDataFromCustomEvent(nativeEvent);
        case "keypress":
          if (nativeEvent.which !== 32)
            return null;
          hasSpaceKeypress = true;
          return SPACEBAR_CHAR;
        case "textInput":
          return domEventName = nativeEvent.data, domEventName === SPACEBAR_CHAR && hasSpaceKeypress ? null : domEventName;
        default:
          return null;
      }
    }
    function getFallbackBeforeInputChars(domEventName, nativeEvent) {
      if (isComposing)
        return domEventName === "compositionend" || !canUseCompositionEvent && isFallbackCompositionEnd(domEventName, nativeEvent) ? (domEventName = getData(), fallbackText = startText = root = null, isComposing = false, domEventName) : null;
      switch (domEventName) {
        case "paste":
          return null;
        case "keypress":
          if (!(nativeEvent.ctrlKey || nativeEvent.altKey || nativeEvent.metaKey) || nativeEvent.ctrlKey && nativeEvent.altKey) {
            if (nativeEvent.char && 1 < nativeEvent.char.length)
              return nativeEvent.char;
            if (nativeEvent.which)
              return String.fromCharCode(nativeEvent.which);
          }
          return null;
        case "compositionend":
          return useFallbackCompositionData && nativeEvent.locale !== "ko" ? null : nativeEvent.data;
        default:
          return null;
      }
    }
    var supportedInputTypes = {
      color: true,
      date: true,
      datetime: true,
      "datetime-local": true,
      email: true,
      month: true,
      number: true,
      password: true,
      range: true,
      search: true,
      tel: true,
      text: true,
      time: true,
      url: true,
      week: true
    };
    function isTextInputElement(elem) {
      var nodeName = elem && elem.nodeName && elem.nodeName.toLowerCase();
      return nodeName === "input" ? !!supportedInputTypes[elem.type] : nodeName === "textarea" ? true : false;
    }
    function createAndAccumulateChangeEvent(dispatchQueue, inst, nativeEvent, target) {
      restoreTarget ? restoreQueue ? restoreQueue.push(target) : restoreQueue = [target] : restoreTarget = target;
      inst = accumulateTwoPhaseListeners(inst, "onChange");
      0 < inst.length && (nativeEvent = new SyntheticEvent("onChange", "change", null, nativeEvent, target), dispatchQueue.push({ event: nativeEvent, listeners: inst }));
    }
    var activeElement$1 = null;
    var activeElementInst$1 = null;
    function runEventInBatch(dispatchQueue) {
      processDispatchQueue(dispatchQueue, 0);
    }
    function getInstIfValueChanged(targetInst) {
      var targetNode = getNodeFromInstance(targetInst);
      if (updateValueIfChanged(targetNode))
        return targetInst;
    }
    function getTargetInstForChangeEvent(domEventName, targetInst) {
      if (domEventName === "change")
        return targetInst;
    }
    var isInputEventSupported = false;
    if (canUseDOM) {
      if (canUseDOM) {
        isSupported$jscomp$inline_427 = "oninput" in document;
        if (!isSupported$jscomp$inline_427) {
          element$jscomp$inline_428 = document.createElement("div");
          element$jscomp$inline_428.setAttribute("oninput", "return;");
          isSupported$jscomp$inline_427 = typeof element$jscomp$inline_428.oninput === "function";
        }
        JSCompiler_inline_result$jscomp$286 = isSupported$jscomp$inline_427;
      } else
        JSCompiler_inline_result$jscomp$286 = false;
      isInputEventSupported = JSCompiler_inline_result$jscomp$286 && (!document.documentMode || 9 < document.documentMode);
    }
    var JSCompiler_inline_result$jscomp$286;
    var isSupported$jscomp$inline_427;
    var element$jscomp$inline_428;
    function stopWatchingForValueChange() {
      activeElement$1 && (activeElement$1.detachEvent("onpropertychange", handlePropertyChange), activeElementInst$1 = activeElement$1 = null);
    }
    function handlePropertyChange(nativeEvent) {
      if (nativeEvent.propertyName === "value" && getInstIfValueChanged(activeElementInst$1)) {
        var dispatchQueue = [];
        createAndAccumulateChangeEvent(dispatchQueue, activeElementInst$1, nativeEvent, getEventTarget(nativeEvent));
        batchedUpdates$1(runEventInBatch, dispatchQueue);
      }
    }
    function handleEventsForInputEventPolyfill(domEventName, target, targetInst) {
      domEventName === "focusin" ? (stopWatchingForValueChange(), activeElement$1 = target, activeElementInst$1 = targetInst, activeElement$1.attachEvent("onpropertychange", handlePropertyChange)) : domEventName === "focusout" && stopWatchingForValueChange();
    }
    function getTargetInstForInputEventPolyfill(domEventName) {
      if (domEventName === "selectionchange" || domEventName === "keyup" || domEventName === "keydown")
        return getInstIfValueChanged(activeElementInst$1);
    }
    function getTargetInstForClickEvent(domEventName, targetInst) {
      if (domEventName === "click")
        return getInstIfValueChanged(targetInst);
    }
    function getTargetInstForInputOrChangeEvent(domEventName, targetInst) {
      if (domEventName === "input" || domEventName === "change")
        return getInstIfValueChanged(targetInst);
    }
    function is(x, y) {
      return x === y && (x !== 0 || 1 / x === 1 / y) || x !== x && y !== y;
    }
    var objectIs = typeof Object.is === "function" ? Object.is : is;
    function shallowEqual(objA, objB) {
      if (objectIs(objA, objB))
        return true;
      if (typeof objA !== "object" || objA === null || typeof objB !== "object" || objB === null)
        return false;
      var keysA = Object.keys(objA), keysB = Object.keys(objB);
      if (keysA.length !== keysB.length)
        return false;
      for (keysB = 0;keysB < keysA.length; keysB++) {
        var currentKey = keysA[keysB];
        if (!hasOwnProperty.call(objB, currentKey) || !objectIs(objA[currentKey], objB[currentKey]))
          return false;
      }
      return true;
    }
    function getLeafNode(node) {
      for (;node && node.firstChild; )
        node = node.firstChild;
      return node;
    }
    function getNodeForCharacterOffset(root, offset) {
      var node = getLeafNode(root);
      root = 0;
      for (var nodeEnd;node; ) {
        if (node.nodeType === 3) {
          nodeEnd = root + node.textContent.length;
          if (root <= offset && nodeEnd >= offset)
            return { node, offset: offset - root };
          root = nodeEnd;
        }
        a: {
          for (;node; ) {
            if (node.nextSibling) {
              node = node.nextSibling;
              break a;
            }
            node = node.parentNode;
          }
          node = undefined;
        }
        node = getLeafNode(node);
      }
    }
    function containsNode(outerNode, innerNode) {
      return outerNode && innerNode ? outerNode === innerNode ? true : outerNode && outerNode.nodeType === 3 ? false : innerNode && innerNode.nodeType === 3 ? containsNode(outerNode, innerNode.parentNode) : "contains" in outerNode ? outerNode.contains(innerNode) : outerNode.compareDocumentPosition ? !!(outerNode.compareDocumentPosition(innerNode) & 16) : false : false;
    }
    function getActiveElementDeep(containerInfo) {
      containerInfo = containerInfo != null && containerInfo.ownerDocument != null && containerInfo.ownerDocument.defaultView != null ? containerInfo.ownerDocument.defaultView : window;
      for (var element = getActiveElement(containerInfo.document);element instanceof containerInfo.HTMLIFrameElement; ) {
        try {
          var JSCompiler_inline_result = typeof element.contentWindow.location.href === "string";
        } catch (err) {
          JSCompiler_inline_result = false;
        }
        if (JSCompiler_inline_result)
          containerInfo = element.contentWindow;
        else
          break;
        element = getActiveElement(containerInfo.document);
      }
      return element;
    }
    function hasSelectionCapabilities(elem) {
      var nodeName = elem && elem.nodeName && elem.nodeName.toLowerCase();
      return nodeName && (nodeName === "input" && (elem.type === "text" || elem.type === "search" || elem.type === "tel" || elem.type === "url" || elem.type === "password") || nodeName === "textarea" || elem.contentEditable === "true");
    }
    var skipSelectionChangeEvent = canUseDOM && "documentMode" in document && 11 >= document.documentMode;
    var activeElement = null;
    var activeElementInst = null;
    var lastSelection = null;
    var mouseDown = false;
    function constructSelectEvent(dispatchQueue, nativeEvent, nativeEventTarget) {
      var doc = nativeEventTarget.window === nativeEventTarget ? nativeEventTarget.document : nativeEventTarget.nodeType === 9 ? nativeEventTarget : nativeEventTarget.ownerDocument;
      mouseDown || activeElement == null || activeElement !== getActiveElement(doc) || (doc = activeElement, ("selectionStart" in doc) && hasSelectionCapabilities(doc) ? doc = { start: doc.selectionStart, end: doc.selectionEnd } : (doc = (doc.ownerDocument && doc.ownerDocument.defaultView || window).getSelection(), doc = {
        anchorNode: doc.anchorNode,
        anchorOffset: doc.anchorOffset,
        focusNode: doc.focusNode,
        focusOffset: doc.focusOffset
      }), lastSelection && shallowEqual(lastSelection, doc) || (lastSelection = doc, doc = accumulateTwoPhaseListeners(activeElementInst, "onSelect"), 0 < doc.length && (nativeEvent = new SyntheticEvent("onSelect", "select", null, nativeEvent, nativeEventTarget), dispatchQueue.push({ event: nativeEvent, listeners: doc }), nativeEvent.target = activeElement)));
    }
    function makePrefixMap(styleProp, eventName) {
      var prefixes = {};
      prefixes[styleProp.toLowerCase()] = eventName.toLowerCase();
      prefixes["Webkit" + styleProp] = "webkit" + eventName;
      prefixes["Moz" + styleProp] = "moz" + eventName;
      return prefixes;
    }
    var vendorPrefixes = {
      animationend: makePrefixMap("Animation", "AnimationEnd"),
      animationiteration: makePrefixMap("Animation", "AnimationIteration"),
      animationstart: makePrefixMap("Animation", "AnimationStart"),
      transitionrun: makePrefixMap("Transition", "TransitionRun"),
      transitionstart: makePrefixMap("Transition", "TransitionStart"),
      transitioncancel: makePrefixMap("Transition", "TransitionCancel"),
      transitionend: makePrefixMap("Transition", "TransitionEnd")
    };
    var prefixedEventNames = {};
    var style = {};
    canUseDOM && (style = document.createElement("div").style, ("AnimationEvent" in window) || (delete vendorPrefixes.animationend.animation, delete vendorPrefixes.animationiteration.animation, delete vendorPrefixes.animationstart.animation), ("TransitionEvent" in window) || delete vendorPrefixes.transitionend.transition);
    function getVendorPrefixedEventName(eventName) {
      if (prefixedEventNames[eventName])
        return prefixedEventNames[eventName];
      if (!vendorPrefixes[eventName])
        return eventName;
      var prefixMap = vendorPrefixes[eventName], styleProp;
      for (styleProp in prefixMap)
        if (prefixMap.hasOwnProperty(styleProp) && styleProp in style)
          return prefixedEventNames[eventName] = prefixMap[styleProp];
      return eventName;
    }
    var ANIMATION_END = getVendorPrefixedEventName("animationend");
    var ANIMATION_ITERATION = getVendorPrefixedEventName("animationiteration");
    var ANIMATION_START = getVendorPrefixedEventName("animationstart");
    var TRANSITION_RUN = getVendorPrefixedEventName("transitionrun");
    var TRANSITION_START = getVendorPrefixedEventName("transitionstart");
    var TRANSITION_CANCEL = getVendorPrefixedEventName("transitioncancel");
    var TRANSITION_END = getVendorPrefixedEventName("transitionend");
    var topLevelEventsToReactNames = new Map;
    var simpleEventPluginEvents = "abort auxClick beforeToggle cancel canPlay canPlayThrough click close contextMenu copy cut drag dragEnd dragEnter dragExit dragLeave dragOver dragStart drop durationChange emptied encrypted ended error gotPointerCapture input invalid keyDown keyPress keyUp load loadedData loadedMetadata loadStart lostPointerCapture mouseDown mouseMove mouseOut mouseOver mouseUp paste pause play playing pointerCancel pointerDown pointerMove pointerOut pointerOver pointerUp progress rateChange reset resize seeked seeking stalled submit suspend timeUpdate touchCancel touchEnd touchStart volumeChange scroll toggle touchMove waiting wheel".split(" ");
    simpleEventPluginEvents.push("scrollEnd");
    function registerSimpleEvent(domEventName, reactName) {
      topLevelEventsToReactNames.set(domEventName, reactName);
      registerTwoPhaseEvent(reactName, [domEventName]);
    }
    var reportGlobalError = typeof reportError === "function" ? reportError : function(error) {
      if (typeof window === "object" && typeof window.ErrorEvent === "function") {
        var event = new window.ErrorEvent("error", {
          bubbles: true,
          cancelable: true,
          message: typeof error === "object" && error !== null && typeof error.message === "string" ? String(error.message) : String(error),
          error
        });
        if (!window.dispatchEvent(event))
          return;
      } else if (typeof process === "object" && typeof process.emit === "function") {
        process.emit("uncaughtException", error);
        return;
      }
      console.error(error);
    };
    var concurrentQueues = [];
    var concurrentQueuesIndex = 0;
    var concurrentlyUpdatedLanes = 0;
    function finishQueueingConcurrentUpdates() {
      for (var endIndex = concurrentQueuesIndex, i = concurrentlyUpdatedLanes = concurrentQueuesIndex = 0;i < endIndex; ) {
        var fiber = concurrentQueues[i];
        concurrentQueues[i++] = null;
        var queue = concurrentQueues[i];
        concurrentQueues[i++] = null;
        var update = concurrentQueues[i];
        concurrentQueues[i++] = null;
        var lane = concurrentQueues[i];
        concurrentQueues[i++] = null;
        if (queue !== null && update !== null) {
          var pending = queue.pending;
          pending === null ? update.next = update : (update.next = pending.next, pending.next = update);
          queue.pending = update;
        }
        lane !== 0 && markUpdateLaneFromFiberToRoot(fiber, update, lane);
      }
    }
    function enqueueUpdate$1(fiber, queue, update, lane) {
      concurrentQueues[concurrentQueuesIndex++] = fiber;
      concurrentQueues[concurrentQueuesIndex++] = queue;
      concurrentQueues[concurrentQueuesIndex++] = update;
      concurrentQueues[concurrentQueuesIndex++] = lane;
      concurrentlyUpdatedLanes |= lane;
      fiber.lanes |= lane;
      fiber = fiber.alternate;
      fiber !== null && (fiber.lanes |= lane);
    }
    function enqueueConcurrentHookUpdate(fiber, queue, update, lane) {
      enqueueUpdate$1(fiber, queue, update, lane);
      return getRootForUpdatedFiber(fiber);
    }
    function enqueueConcurrentRenderForLane(fiber, lane) {
      enqueueUpdate$1(fiber, null, null, lane);
      return getRootForUpdatedFiber(fiber);
    }
    function markUpdateLaneFromFiberToRoot(sourceFiber, update, lane) {
      sourceFiber.lanes |= lane;
      var alternate = sourceFiber.alternate;
      alternate !== null && (alternate.lanes |= lane);
      for (var isHidden = false, parent = sourceFiber.return;parent !== null; )
        parent.childLanes |= lane, alternate = parent.alternate, alternate !== null && (alternate.childLanes |= lane), parent.tag === 22 && (sourceFiber = parent.stateNode, sourceFiber === null || sourceFiber._visibility & 1 || (isHidden = true)), sourceFiber = parent, parent = parent.return;
      return sourceFiber.tag === 3 ? (parent = sourceFiber.stateNode, isHidden && update !== null && (isHidden = 31 - clz32(lane), sourceFiber = parent.hiddenUpdates, alternate = sourceFiber[isHidden], alternate === null ? sourceFiber[isHidden] = [update] : alternate.push(update), update.lane = lane | 536870912), parent) : null;
    }
    function getRootForUpdatedFiber(sourceFiber) {
      if (50 < nestedUpdateCount)
        throw nestedUpdateCount = 0, rootWithNestedUpdates = null, Error(formatProdErrorMessage(185));
      for (var parent = sourceFiber.return;parent !== null; )
        sourceFiber = parent, parent = sourceFiber.return;
      return sourceFiber.tag === 3 ? sourceFiber.stateNode : null;
    }
    var emptyContextObject = {};
    function FiberNode(tag, pendingProps, key, mode) {
      this.tag = tag;
      this.key = key;
      this.sibling = this.child = this.return = this.stateNode = this.type = this.elementType = null;
      this.index = 0;
      this.refCleanup = this.ref = null;
      this.pendingProps = pendingProps;
      this.dependencies = this.memoizedState = this.updateQueue = this.memoizedProps = null;
      this.mode = mode;
      this.subtreeFlags = this.flags = 0;
      this.deletions = null;
      this.childLanes = this.lanes = 0;
      this.alternate = null;
    }
    function createFiberImplClass(tag, pendingProps, key, mode) {
      return new FiberNode(tag, pendingProps, key, mode);
    }
    function shouldConstruct(Component) {
      Component = Component.prototype;
      return !(!Component || !Component.isReactComponent);
    }
    function createWorkInProgress(current, pendingProps) {
      var workInProgress = current.alternate;
      workInProgress === null ? (workInProgress = createFiberImplClass(current.tag, pendingProps, current.key, current.mode), workInProgress.elementType = current.elementType, workInProgress.type = current.type, workInProgress.stateNode = current.stateNode, workInProgress.alternate = current, current.alternate = workInProgress) : (workInProgress.pendingProps = pendingProps, workInProgress.type = current.type, workInProgress.flags = 0, workInProgress.subtreeFlags = 0, workInProgress.deletions = null);
      workInProgress.flags = current.flags & 65011712;
      workInProgress.childLanes = current.childLanes;
      workInProgress.lanes = current.lanes;
      workInProgress.child = current.child;
      workInProgress.memoizedProps = current.memoizedProps;
      workInProgress.memoizedState = current.memoizedState;
      workInProgress.updateQueue = current.updateQueue;
      pendingProps = current.dependencies;
      workInProgress.dependencies = pendingProps === null ? null : { lanes: pendingProps.lanes, firstContext: pendingProps.firstContext };
      workInProgress.sibling = current.sibling;
      workInProgress.index = current.index;
      workInProgress.ref = current.ref;
      workInProgress.refCleanup = current.refCleanup;
      return workInProgress;
    }
    function resetWorkInProgress(workInProgress, renderLanes) {
      workInProgress.flags &= 65011714;
      var current = workInProgress.alternate;
      current === null ? (workInProgress.childLanes = 0, workInProgress.lanes = renderLanes, workInProgress.child = null, workInProgress.subtreeFlags = 0, workInProgress.memoizedProps = null, workInProgress.memoizedState = null, workInProgress.updateQueue = null, workInProgress.dependencies = null, workInProgress.stateNode = null) : (workInProgress.childLanes = current.childLanes, workInProgress.lanes = current.lanes, workInProgress.child = current.child, workInProgress.subtreeFlags = 0, workInProgress.deletions = null, workInProgress.memoizedProps = current.memoizedProps, workInProgress.memoizedState = current.memoizedState, workInProgress.updateQueue = current.updateQueue, workInProgress.type = current.type, renderLanes = current.dependencies, workInProgress.dependencies = renderLanes === null ? null : {
        lanes: renderLanes.lanes,
        firstContext: renderLanes.firstContext
      });
      return workInProgress;
    }
    function createFiberFromTypeAndProps(type, key, pendingProps, owner, mode, lanes) {
      var fiberTag = 0;
      owner = type;
      if (typeof type === "function")
        shouldConstruct(type) && (fiberTag = 1);
      else if (typeof type === "string")
        fiberTag = isHostHoistableType(type, pendingProps, contextStackCursor.current) ? 26 : type === "html" || type === "head" || type === "body" ? 27 : 5;
      else
        a:
          switch (type) {
            case REACT_ACTIVITY_TYPE:
              return type = createFiberImplClass(31, pendingProps, key, mode), type.elementType = REACT_ACTIVITY_TYPE, type.lanes = lanes, type;
            case REACT_FRAGMENT_TYPE:
              return createFiberFromFragment(pendingProps.children, mode, lanes, key);
            case REACT_STRICT_MODE_TYPE:
              fiberTag = 8;
              mode |= 24;
              break;
            case REACT_PROFILER_TYPE:
              return type = createFiberImplClass(12, pendingProps, key, mode | 2), type.elementType = REACT_PROFILER_TYPE, type.lanes = lanes, type;
            case REACT_SUSPENSE_TYPE:
              return type = createFiberImplClass(13, pendingProps, key, mode), type.elementType = REACT_SUSPENSE_TYPE, type.lanes = lanes, type;
            case REACT_SUSPENSE_LIST_TYPE:
              return type = createFiberImplClass(19, pendingProps, key, mode), type.elementType = REACT_SUSPENSE_LIST_TYPE, type.lanes = lanes, type;
            default:
              if (typeof type === "object" && type !== null)
                switch (type.$$typeof) {
                  case REACT_CONTEXT_TYPE:
                    fiberTag = 10;
                    break a;
                  case REACT_CONSUMER_TYPE:
                    fiberTag = 9;
                    break a;
                  case REACT_FORWARD_REF_TYPE:
                    fiberTag = 11;
                    break a;
                  case REACT_MEMO_TYPE:
                    fiberTag = 14;
                    break a;
                  case REACT_LAZY_TYPE:
                    fiberTag = 16;
                    owner = null;
                    break a;
                }
              fiberTag = 29;
              pendingProps = Error(formatProdErrorMessage(130, type === null ? "null" : typeof type, ""));
              owner = null;
          }
      key = createFiberImplClass(fiberTag, pendingProps, key, mode);
      key.elementType = type;
      key.type = owner;
      key.lanes = lanes;
      return key;
    }
    function createFiberFromFragment(elements, mode, lanes, key) {
      elements = createFiberImplClass(7, elements, key, mode);
      elements.lanes = lanes;
      return elements;
    }
    function createFiberFromText(content, mode, lanes) {
      content = createFiberImplClass(6, content, null, mode);
      content.lanes = lanes;
      return content;
    }
    function createFiberFromDehydratedFragment(dehydratedNode) {
      var fiber = createFiberImplClass(18, null, null, 0);
      fiber.stateNode = dehydratedNode;
      return fiber;
    }
    function createFiberFromPortal(portal, mode, lanes) {
      mode = createFiberImplClass(4, portal.children !== null ? portal.children : [], portal.key, mode);
      mode.lanes = lanes;
      mode.stateNode = {
        containerInfo: portal.containerInfo,
        pendingChildren: null,
        implementation: portal.implementation
      };
      return mode;
    }
    var CapturedStacks = new WeakMap;
    function createCapturedValueAtFiber(value, source) {
      if (typeof value === "object" && value !== null) {
        var existing = CapturedStacks.get(value);
        if (existing !== undefined)
          return existing;
        source = {
          value,
          source,
          stack: getStackByFiberInDevAndProd(source)
        };
        CapturedStacks.set(value, source);
        return source;
      }
      return {
        value,
        source,
        stack: getStackByFiberInDevAndProd(source)
      };
    }
    var forkStack = [];
    var forkStackIndex = 0;
    var treeForkProvider = null;
    var treeForkCount = 0;
    var idStack = [];
    var idStackIndex = 0;
    var treeContextProvider = null;
    var treeContextId = 1;
    var treeContextOverflow = "";
    function pushTreeFork(workInProgress, totalChildren) {
      forkStack[forkStackIndex++] = treeForkCount;
      forkStack[forkStackIndex++] = treeForkProvider;
      treeForkProvider = workInProgress;
      treeForkCount = totalChildren;
    }
    function pushTreeId(workInProgress, totalChildren, index) {
      idStack[idStackIndex++] = treeContextId;
      idStack[idStackIndex++] = treeContextOverflow;
      idStack[idStackIndex++] = treeContextProvider;
      treeContextProvider = workInProgress;
      var baseIdWithLeadingBit = treeContextId;
      workInProgress = treeContextOverflow;
      var baseLength = 32 - clz32(baseIdWithLeadingBit) - 1;
      baseIdWithLeadingBit &= ~(1 << baseLength);
      index += 1;
      var length = 32 - clz32(totalChildren) + baseLength;
      if (30 < length) {
        var numberOfOverflowBits = baseLength - baseLength % 5;
        length = (baseIdWithLeadingBit & (1 << numberOfOverflowBits) - 1).toString(32);
        baseIdWithLeadingBit >>= numberOfOverflowBits;
        baseLength -= numberOfOverflowBits;
        treeContextId = 1 << 32 - clz32(totalChildren) + baseLength | index << baseLength | baseIdWithLeadingBit;
        treeContextOverflow = length + workInProgress;
      } else
        treeContextId = 1 << length | index << baseLength | baseIdWithLeadingBit, treeContextOverflow = workInProgress;
    }
    function pushMaterializedTreeId(workInProgress) {
      workInProgress.return !== null && (pushTreeFork(workInProgress, 1), pushTreeId(workInProgress, 1, 0));
    }
    function popTreeContext(workInProgress) {
      for (;workInProgress === treeForkProvider; )
        treeForkProvider = forkStack[--forkStackIndex], forkStack[forkStackIndex] = null, treeForkCount = forkStack[--forkStackIndex], forkStack[forkStackIndex] = null;
      for (;workInProgress === treeContextProvider; )
        treeContextProvider = idStack[--idStackIndex], idStack[idStackIndex] = null, treeContextOverflow = idStack[--idStackIndex], idStack[idStackIndex] = null, treeContextId = idStack[--idStackIndex], idStack[idStackIndex] = null;
    }
    function restoreSuspendedTreeContext(workInProgress, suspendedContext) {
      idStack[idStackIndex++] = treeContextId;
      idStack[idStackIndex++] = treeContextOverflow;
      idStack[idStackIndex++] = treeContextProvider;
      treeContextId = suspendedContext.id;
      treeContextOverflow = suspendedContext.overflow;
      treeContextProvider = workInProgress;
    }
    var hydrationParentFiber = null;
    var nextHydratableInstance = null;
    var isHydrating = false;
    var hydrationErrors = null;
    var rootOrSingletonContext = false;
    var HydrationMismatchException = Error(formatProdErrorMessage(519));
    function throwOnHydrationMismatch(fiber) {
      var error = Error(formatProdErrorMessage(418, 1 < arguments.length && arguments[1] !== undefined && arguments[1] ? "text" : "HTML", ""));
      queueHydrationError(createCapturedValueAtFiber(error, fiber));
      throw HydrationMismatchException;
    }
    function prepareToHydrateHostInstance(fiber) {
      var { stateNode: instance, type, memoizedProps: props } = fiber;
      instance[internalInstanceKey] = fiber;
      instance[internalPropsKey] = props;
      switch (type) {
        case "dialog":
          listenToNonDelegatedEvent("cancel", instance);
          listenToNonDelegatedEvent("close", instance);
          break;
        case "iframe":
        case "object":
        case "embed":
          listenToNonDelegatedEvent("load", instance);
          break;
        case "video":
        case "audio":
          for (type = 0;type < mediaEventTypes.length; type++)
            listenToNonDelegatedEvent(mediaEventTypes[type], instance);
          break;
        case "source":
          listenToNonDelegatedEvent("error", instance);
          break;
        case "img":
        case "image":
        case "link":
          listenToNonDelegatedEvent("error", instance);
          listenToNonDelegatedEvent("load", instance);
          break;
        case "details":
          listenToNonDelegatedEvent("toggle", instance);
          break;
        case "input":
          listenToNonDelegatedEvent("invalid", instance);
          initInput(instance, props.value, props.defaultValue, props.checked, props.defaultChecked, props.type, props.name, true);
          break;
        case "select":
          listenToNonDelegatedEvent("invalid", instance);
          break;
        case "textarea":
          listenToNonDelegatedEvent("invalid", instance), initTextarea(instance, props.value, props.defaultValue, props.children);
      }
      type = props.children;
      typeof type !== "string" && typeof type !== "number" && typeof type !== "bigint" || instance.textContent === "" + type || props.suppressHydrationWarning === true || checkForUnmatchedText(instance.textContent, type) ? (props.popover != null && (listenToNonDelegatedEvent("beforetoggle", instance), listenToNonDelegatedEvent("toggle", instance)), props.onScroll != null && listenToNonDelegatedEvent("scroll", instance), props.onScrollEnd != null && listenToNonDelegatedEvent("scrollend", instance), props.onClick != null && (instance.onclick = noop$1), instance = true) : instance = false;
      instance || throwOnHydrationMismatch(fiber, true);
    }
    function popToNextHostParent(fiber) {
      for (hydrationParentFiber = fiber.return;hydrationParentFiber; )
        switch (hydrationParentFiber.tag) {
          case 5:
          case 31:
          case 13:
            rootOrSingletonContext = false;
            return;
          case 27:
          case 3:
            rootOrSingletonContext = true;
            return;
          default:
            hydrationParentFiber = hydrationParentFiber.return;
        }
    }
    function popHydrationState(fiber) {
      if (fiber !== hydrationParentFiber)
        return false;
      if (!isHydrating)
        return popToNextHostParent(fiber), isHydrating = true, false;
      var tag = fiber.tag, JSCompiler_temp;
      if (JSCompiler_temp = tag !== 3 && tag !== 27) {
        if (JSCompiler_temp = tag === 5)
          JSCompiler_temp = fiber.type, JSCompiler_temp = !(JSCompiler_temp !== "form" && JSCompiler_temp !== "button") || shouldSetTextContent(fiber.type, fiber.memoizedProps);
        JSCompiler_temp = !JSCompiler_temp;
      }
      JSCompiler_temp && nextHydratableInstance && throwOnHydrationMismatch(fiber);
      popToNextHostParent(fiber);
      if (tag === 13) {
        fiber = fiber.memoizedState;
        fiber = fiber !== null ? fiber.dehydrated : null;
        if (!fiber)
          throw Error(formatProdErrorMessage(317));
        nextHydratableInstance = getNextHydratableInstanceAfterHydrationBoundary(fiber);
      } else if (tag === 31) {
        fiber = fiber.memoizedState;
        fiber = fiber !== null ? fiber.dehydrated : null;
        if (!fiber)
          throw Error(formatProdErrorMessage(317));
        nextHydratableInstance = getNextHydratableInstanceAfterHydrationBoundary(fiber);
      } else
        tag === 27 ? (tag = nextHydratableInstance, isSingletonScope(fiber.type) ? (fiber = previousHydratableOnEnteringScopedSingleton, previousHydratableOnEnteringScopedSingleton = null, nextHydratableInstance = fiber) : nextHydratableInstance = tag) : nextHydratableInstance = hydrationParentFiber ? getNextHydratable(fiber.stateNode.nextSibling) : null;
      return true;
    }
    function resetHydrationState() {
      nextHydratableInstance = hydrationParentFiber = null;
      isHydrating = false;
    }
    function upgradeHydrationErrorsToRecoverable() {
      var queuedErrors = hydrationErrors;
      queuedErrors !== null && (workInProgressRootRecoverableErrors === null ? workInProgressRootRecoverableErrors = queuedErrors : workInProgressRootRecoverableErrors.push.apply(workInProgressRootRecoverableErrors, queuedErrors), hydrationErrors = null);
      return queuedErrors;
    }
    function queueHydrationError(error) {
      hydrationErrors === null ? hydrationErrors = [error] : hydrationErrors.push(error);
    }
    var valueCursor = createCursor(null);
    var currentlyRenderingFiber$1 = null;
    var lastContextDependency = null;
    function pushProvider(providerFiber, context, nextValue) {
      push(valueCursor, context._currentValue);
      context._currentValue = nextValue;
    }
    function popProvider(context) {
      context._currentValue = valueCursor.current;
      pop(valueCursor);
    }
    function scheduleContextWorkOnParentPath(parent, renderLanes, propagationRoot) {
      for (;parent !== null; ) {
        var alternate = parent.alternate;
        (parent.childLanes & renderLanes) !== renderLanes ? (parent.childLanes |= renderLanes, alternate !== null && (alternate.childLanes |= renderLanes)) : alternate !== null && (alternate.childLanes & renderLanes) !== renderLanes && (alternate.childLanes |= renderLanes);
        if (parent === propagationRoot)
          break;
        parent = parent.return;
      }
    }
    function propagateContextChanges(workInProgress, contexts, renderLanes, forcePropagateEntireTree) {
      var fiber = workInProgress.child;
      fiber !== null && (fiber.return = workInProgress);
      for (;fiber !== null; ) {
        var list = fiber.dependencies;
        if (list !== null) {
          var nextFiber = fiber.child;
          list = list.firstContext;
          a:
            for (;list !== null; ) {
              var dependency = list;
              list = fiber;
              for (var i = 0;i < contexts.length; i++)
                if (dependency.context === contexts[i]) {
                  list.lanes |= renderLanes;
                  dependency = list.alternate;
                  dependency !== null && (dependency.lanes |= renderLanes);
                  scheduleContextWorkOnParentPath(list.return, renderLanes, workInProgress);
                  forcePropagateEntireTree || (nextFiber = null);
                  break a;
                }
              list = dependency.next;
            }
        } else if (fiber.tag === 18) {
          nextFiber = fiber.return;
          if (nextFiber === null)
            throw Error(formatProdErrorMessage(341));
          nextFiber.lanes |= renderLanes;
          list = nextFiber.alternate;
          list !== null && (list.lanes |= renderLanes);
          scheduleContextWorkOnParentPath(nextFiber, renderLanes, workInProgress);
          nextFiber = null;
        } else
          nextFiber = fiber.child;
        if (nextFiber !== null)
          nextFiber.return = fiber;
        else
          for (nextFiber = fiber;nextFiber !== null; ) {
            if (nextFiber === workInProgress) {
              nextFiber = null;
              break;
            }
            fiber = nextFiber.sibling;
            if (fiber !== null) {
              fiber.return = nextFiber.return;
              nextFiber = fiber;
              break;
            }
            nextFiber = nextFiber.return;
          }
        fiber = nextFiber;
      }
    }
    function propagateParentContextChanges(current, workInProgress, renderLanes, forcePropagateEntireTree) {
      current = null;
      for (var parent = workInProgress, isInsidePropagationBailout = false;parent !== null; ) {
        if (!isInsidePropagationBailout) {
          if ((parent.flags & 524288) !== 0)
            isInsidePropagationBailout = true;
          else if ((parent.flags & 262144) !== 0)
            break;
        }
        if (parent.tag === 10) {
          var currentParent = parent.alternate;
          if (currentParent === null)
            throw Error(formatProdErrorMessage(387));
          currentParent = currentParent.memoizedProps;
          if (currentParent !== null) {
            var context = parent.type;
            objectIs(parent.pendingProps.value, currentParent.value) || (current !== null ? current.push(context) : current = [context]);
          }
        } else if (parent === hostTransitionProviderCursor.current) {
          currentParent = parent.alternate;
          if (currentParent === null)
            throw Error(formatProdErrorMessage(387));
          currentParent.memoizedState.memoizedState !== parent.memoizedState.memoizedState && (current !== null ? current.push(HostTransitionContext) : current = [HostTransitionContext]);
        }
        parent = parent.return;
      }
      current !== null && propagateContextChanges(workInProgress, current, renderLanes, forcePropagateEntireTree);
      workInProgress.flags |= 262144;
    }
    function checkIfContextChanged(currentDependencies) {
      for (currentDependencies = currentDependencies.firstContext;currentDependencies !== null; ) {
        if (!objectIs(currentDependencies.context._currentValue, currentDependencies.memoizedValue))
          return true;
        currentDependencies = currentDependencies.next;
      }
      return false;
    }
    function prepareToReadContext(workInProgress) {
      currentlyRenderingFiber$1 = workInProgress;
      lastContextDependency = null;
      workInProgress = workInProgress.dependencies;
      workInProgress !== null && (workInProgress.firstContext = null);
    }
    function readContext(context) {
      return readContextForConsumer(currentlyRenderingFiber$1, context);
    }
    function readContextDuringReconciliation(consumer, context) {
      currentlyRenderingFiber$1 === null && prepareToReadContext(consumer);
      return readContextForConsumer(consumer, context);
    }
    function readContextForConsumer(consumer, context) {
      var value = context._currentValue;
      context = { context, memoizedValue: value, next: null };
      if (lastContextDependency === null) {
        if (consumer === null)
          throw Error(formatProdErrorMessage(308));
        lastContextDependency = context;
        consumer.dependencies = { lanes: 0, firstContext: context };
        consumer.flags |= 524288;
      } else
        lastContextDependency = lastContextDependency.next = context;
      return value;
    }
    var AbortControllerLocal = typeof AbortController !== "undefined" ? AbortController : function() {
      var listeners = [], signal = this.signal = {
        aborted: false,
        addEventListener: function(type, listener) {
          listeners.push(listener);
        }
      };
      this.abort = function() {
        signal.aborted = true;
        listeners.forEach(function(listener) {
          return listener();
        });
      };
    };
    var scheduleCallback$2 = Scheduler.unstable_scheduleCallback;
    var NormalPriority = Scheduler.unstable_NormalPriority;
    var CacheContext = {
      $$typeof: REACT_CONTEXT_TYPE,
      Consumer: null,
      Provider: null,
      _currentValue: null,
      _currentValue2: null,
      _threadCount: 0
    };
    function createCache() {
      return {
        controller: new AbortControllerLocal,
        data: new Map,
        refCount: 0
      };
    }
    function releaseCache(cache) {
      cache.refCount--;
      cache.refCount === 0 && scheduleCallback$2(NormalPriority, function() {
        cache.controller.abort();
      });
    }
    var currentEntangledListeners = null;
    var currentEntangledPendingCount = 0;
    var currentEntangledLane = 0;
    var currentEntangledActionThenable = null;
    function entangleAsyncAction(transition, thenable) {
      if (currentEntangledListeners === null) {
        var entangledListeners = currentEntangledListeners = [];
        currentEntangledPendingCount = 0;
        currentEntangledLane = requestTransitionLane();
        currentEntangledActionThenable = {
          status: "pending",
          value: undefined,
          then: function(resolve) {
            entangledListeners.push(resolve);
          }
        };
      }
      currentEntangledPendingCount++;
      thenable.then(pingEngtangledActionScope, pingEngtangledActionScope);
      return thenable;
    }
    function pingEngtangledActionScope() {
      if (--currentEntangledPendingCount === 0 && currentEntangledListeners !== null) {
        currentEntangledActionThenable !== null && (currentEntangledActionThenable.status = "fulfilled");
        var listeners = currentEntangledListeners;
        currentEntangledListeners = null;
        currentEntangledLane = 0;
        currentEntangledActionThenable = null;
        for (var i = 0;i < listeners.length; i++)
          (0, listeners[i])();
      }
    }
    function chainThenableValue(thenable, result) {
      var listeners = [], thenableWithOverride = {
        status: "pending",
        value: null,
        reason: null,
        then: function(resolve) {
          listeners.push(resolve);
        }
      };
      thenable.then(function() {
        thenableWithOverride.status = "fulfilled";
        thenableWithOverride.value = result;
        for (var i = 0;i < listeners.length; i++)
          (0, listeners[i])(result);
      }, function(error) {
        thenableWithOverride.status = "rejected";
        thenableWithOverride.reason = error;
        for (error = 0;error < listeners.length; error++)
          (0, listeners[error])(undefined);
      });
      return thenableWithOverride;
    }
    var prevOnStartTransitionFinish = ReactSharedInternals.S;
    ReactSharedInternals.S = function(transition, returnValue) {
      globalMostRecentTransitionTime = now();
      typeof returnValue === "object" && returnValue !== null && typeof returnValue.then === "function" && entangleAsyncAction(transition, returnValue);
      prevOnStartTransitionFinish !== null && prevOnStartTransitionFinish(transition, returnValue);
    };
    var resumedCache = createCursor(null);
    function peekCacheFromPool() {
      var cacheResumedFromPreviousRender = resumedCache.current;
      return cacheResumedFromPreviousRender !== null ? cacheResumedFromPreviousRender : workInProgressRoot.pooledCache;
    }
    function pushTransition(offscreenWorkInProgress, prevCachePool) {
      prevCachePool === null ? push(resumedCache, resumedCache.current) : push(resumedCache, prevCachePool.pool);
    }
    function getSuspendedCache() {
      var cacheFromPool = peekCacheFromPool();
      return cacheFromPool === null ? null : { parent: CacheContext._currentValue, pool: cacheFromPool };
    }
    var SuspenseException = Error(formatProdErrorMessage(460));
    var SuspenseyCommitException = Error(formatProdErrorMessage(474));
    var SuspenseActionException = Error(formatProdErrorMessage(542));
    var noopSuspenseyCommitThenable = { then: function() {} };
    function isThenableResolved(thenable) {
      thenable = thenable.status;
      return thenable === "fulfilled" || thenable === "rejected";
    }
    function trackUsedThenable(thenableState, thenable, index) {
      index = thenableState[index];
      index === undefined ? thenableState.push(thenable) : index !== thenable && (thenable.then(noop$1, noop$1), thenable = index);
      switch (thenable.status) {
        case "fulfilled":
          return thenable.value;
        case "rejected":
          throw thenableState = thenable.reason, checkIfUseWrappedInAsyncCatch(thenableState), thenableState;
        default:
          if (typeof thenable.status === "string")
            thenable.then(noop$1, noop$1);
          else {
            thenableState = workInProgressRoot;
            if (thenableState !== null && 100 < thenableState.shellSuspendCounter)
              throw Error(formatProdErrorMessage(482));
            thenableState = thenable;
            thenableState.status = "pending";
            thenableState.then(function(fulfilledValue) {
              if (thenable.status === "pending") {
                var fulfilledThenable = thenable;
                fulfilledThenable.status = "fulfilled";
                fulfilledThenable.value = fulfilledValue;
              }
            }, function(error) {
              if (thenable.status === "pending") {
                var rejectedThenable = thenable;
                rejectedThenable.status = "rejected";
                rejectedThenable.reason = error;
              }
            });
          }
          switch (thenable.status) {
            case "fulfilled":
              return thenable.value;
            case "rejected":
              throw thenableState = thenable.reason, checkIfUseWrappedInAsyncCatch(thenableState), thenableState;
          }
          suspendedThenable = thenable;
          throw SuspenseException;
      }
    }
    function resolveLazy(lazyType) {
      try {
        var init = lazyType._init;
        return init(lazyType._payload);
      } catch (x) {
        if (x !== null && typeof x === "object" && typeof x.then === "function")
          throw suspendedThenable = x, SuspenseException;
        throw x;
      }
    }
    var suspendedThenable = null;
    function getSuspendedThenable() {
      if (suspendedThenable === null)
        throw Error(formatProdErrorMessage(459));
      var thenable = suspendedThenable;
      suspendedThenable = null;
      return thenable;
    }
    function checkIfUseWrappedInAsyncCatch(rejectedReason) {
      if (rejectedReason === SuspenseException || rejectedReason === SuspenseActionException)
        throw Error(formatProdErrorMessage(483));
    }
    var thenableState$1 = null;
    var thenableIndexCounter$1 = 0;
    function unwrapThenable(thenable) {
      var index = thenableIndexCounter$1;
      thenableIndexCounter$1 += 1;
      thenableState$1 === null && (thenableState$1 = []);
      return trackUsedThenable(thenableState$1, thenable, index);
    }
    function coerceRef(workInProgress, element) {
      element = element.props.ref;
      workInProgress.ref = element !== undefined ? element : null;
    }
    function throwOnInvalidObjectTypeImpl(returnFiber, newChild) {
      if (newChild.$$typeof === REACT_LEGACY_ELEMENT_TYPE)
        throw Error(formatProdErrorMessage(525));
      returnFiber = Object.prototype.toString.call(newChild);
      throw Error(formatProdErrorMessage(31, returnFiber === "[object Object]" ? "object with keys {" + Object.keys(newChild).join(", ") + "}" : returnFiber));
    }
    function createChildReconciler(shouldTrackSideEffects) {
      function deleteChild(returnFiber, childToDelete) {
        if (shouldTrackSideEffects) {
          var deletions = returnFiber.deletions;
          deletions === null ? (returnFiber.deletions = [childToDelete], returnFiber.flags |= 16) : deletions.push(childToDelete);
        }
      }
      function deleteRemainingChildren(returnFiber, currentFirstChild) {
        if (!shouldTrackSideEffects)
          return null;
        for (;currentFirstChild !== null; )
          deleteChild(returnFiber, currentFirstChild), currentFirstChild = currentFirstChild.sibling;
        return null;
      }
      function mapRemainingChildren(currentFirstChild) {
        for (var existingChildren = new Map;currentFirstChild !== null; )
          currentFirstChild.key !== null ? existingChildren.set(currentFirstChild.key, currentFirstChild) : existingChildren.set(currentFirstChild.index, currentFirstChild), currentFirstChild = currentFirstChild.sibling;
        return existingChildren;
      }
      function useFiber(fiber, pendingProps) {
        fiber = createWorkInProgress(fiber, pendingProps);
        fiber.index = 0;
        fiber.sibling = null;
        return fiber;
      }
      function placeChild(newFiber, lastPlacedIndex, newIndex) {
        newFiber.index = newIndex;
        if (!shouldTrackSideEffects)
          return newFiber.flags |= 1048576, lastPlacedIndex;
        newIndex = newFiber.alternate;
        if (newIndex !== null)
          return newIndex = newIndex.index, newIndex < lastPlacedIndex ? (newFiber.flags |= 67108866, lastPlacedIndex) : newIndex;
        newFiber.flags |= 67108866;
        return lastPlacedIndex;
      }
      function placeSingleChild(newFiber) {
        shouldTrackSideEffects && newFiber.alternate === null && (newFiber.flags |= 67108866);
        return newFiber;
      }
      function updateTextNode(returnFiber, current, textContent, lanes) {
        if (current === null || current.tag !== 6)
          return current = createFiberFromText(textContent, returnFiber.mode, lanes), current.return = returnFiber, current;
        current = useFiber(current, textContent);
        current.return = returnFiber;
        return current;
      }
      function updateElement(returnFiber, current, element, lanes) {
        var elementType = element.type;
        if (elementType === REACT_FRAGMENT_TYPE)
          return updateFragment(returnFiber, current, element.props.children, lanes, element.key);
        if (current !== null && (current.elementType === elementType || typeof elementType === "object" && elementType !== null && elementType.$$typeof === REACT_LAZY_TYPE && resolveLazy(elementType) === current.type))
          return current = useFiber(current, element.props), coerceRef(current, element), current.return = returnFiber, current;
        current = createFiberFromTypeAndProps(element.type, element.key, element.props, null, returnFiber.mode, lanes);
        coerceRef(current, element);
        current.return = returnFiber;
        return current;
      }
      function updatePortal(returnFiber, current, portal, lanes) {
        if (current === null || current.tag !== 4 || current.stateNode.containerInfo !== portal.containerInfo || current.stateNode.implementation !== portal.implementation)
          return current = createFiberFromPortal(portal, returnFiber.mode, lanes), current.return = returnFiber, current;
        current = useFiber(current, portal.children || []);
        current.return = returnFiber;
        return current;
      }
      function updateFragment(returnFiber, current, fragment, lanes, key) {
        if (current === null || current.tag !== 7)
          return current = createFiberFromFragment(fragment, returnFiber.mode, lanes, key), current.return = returnFiber, current;
        current = useFiber(current, fragment);
        current.return = returnFiber;
        return current;
      }
      function createChild(returnFiber, newChild, lanes) {
        if (typeof newChild === "string" && newChild !== "" || typeof newChild === "number" || typeof newChild === "bigint")
          return newChild = createFiberFromText("" + newChild, returnFiber.mode, lanes), newChild.return = returnFiber, newChild;
        if (typeof newChild === "object" && newChild !== null) {
          switch (newChild.$$typeof) {
            case REACT_ELEMENT_TYPE:
              return lanes = createFiberFromTypeAndProps(newChild.type, newChild.key, newChild.props, null, returnFiber.mode, lanes), coerceRef(lanes, newChild), lanes.return = returnFiber, lanes;
            case REACT_PORTAL_TYPE:
              return newChild = createFiberFromPortal(newChild, returnFiber.mode, lanes), newChild.return = returnFiber, newChild;
            case REACT_LAZY_TYPE:
              return newChild = resolveLazy(newChild), createChild(returnFiber, newChild, lanes);
          }
          if (isArrayImpl(newChild) || getIteratorFn(newChild))
            return newChild = createFiberFromFragment(newChild, returnFiber.mode, lanes, null), newChild.return = returnFiber, newChild;
          if (typeof newChild.then === "function")
            return createChild(returnFiber, unwrapThenable(newChild), lanes);
          if (newChild.$$typeof === REACT_CONTEXT_TYPE)
            return createChild(returnFiber, readContextDuringReconciliation(returnFiber, newChild), lanes);
          throwOnInvalidObjectTypeImpl(returnFiber, newChild);
        }
        return null;
      }
      function updateSlot(returnFiber, oldFiber, newChild, lanes) {
        var key = oldFiber !== null ? oldFiber.key : null;
        if (typeof newChild === "string" && newChild !== "" || typeof newChild === "number" || typeof newChild === "bigint")
          return key !== null ? null : updateTextNode(returnFiber, oldFiber, "" + newChild, lanes);
        if (typeof newChild === "object" && newChild !== null) {
          switch (newChild.$$typeof) {
            case REACT_ELEMENT_TYPE:
              return newChild.key === key ? updateElement(returnFiber, oldFiber, newChild, lanes) : null;
            case REACT_PORTAL_TYPE:
              return newChild.key === key ? updatePortal(returnFiber, oldFiber, newChild, lanes) : null;
            case REACT_LAZY_TYPE:
              return newChild = resolveLazy(newChild), updateSlot(returnFiber, oldFiber, newChild, lanes);
          }
          if (isArrayImpl(newChild) || getIteratorFn(newChild))
            return key !== null ? null : updateFragment(returnFiber, oldFiber, newChild, lanes, null);
          if (typeof newChild.then === "function")
            return updateSlot(returnFiber, oldFiber, unwrapThenable(newChild), lanes);
          if (newChild.$$typeof === REACT_CONTEXT_TYPE)
            return updateSlot(returnFiber, oldFiber, readContextDuringReconciliation(returnFiber, newChild), lanes);
          throwOnInvalidObjectTypeImpl(returnFiber, newChild);
        }
        return null;
      }
      function updateFromMap(existingChildren, returnFiber, newIdx, newChild, lanes) {
        if (typeof newChild === "string" && newChild !== "" || typeof newChild === "number" || typeof newChild === "bigint")
          return existingChildren = existingChildren.get(newIdx) || null, updateTextNode(returnFiber, existingChildren, "" + newChild, lanes);
        if (typeof newChild === "object" && newChild !== null) {
          switch (newChild.$$typeof) {
            case REACT_ELEMENT_TYPE:
              return existingChildren = existingChildren.get(newChild.key === null ? newIdx : newChild.key) || null, updateElement(returnFiber, existingChildren, newChild, lanes);
            case REACT_PORTAL_TYPE:
              return existingChildren = existingChildren.get(newChild.key === null ? newIdx : newChild.key) || null, updatePortal(returnFiber, existingChildren, newChild, lanes);
            case REACT_LAZY_TYPE:
              return newChild = resolveLazy(newChild), updateFromMap(existingChildren, returnFiber, newIdx, newChild, lanes);
          }
          if (isArrayImpl(newChild) || getIteratorFn(newChild))
            return existingChildren = existingChildren.get(newIdx) || null, updateFragment(returnFiber, existingChildren, newChild, lanes, null);
          if (typeof newChild.then === "function")
            return updateFromMap(existingChildren, returnFiber, newIdx, unwrapThenable(newChild), lanes);
          if (newChild.$$typeof === REACT_CONTEXT_TYPE)
            return updateFromMap(existingChildren, returnFiber, newIdx, readContextDuringReconciliation(returnFiber, newChild), lanes);
          throwOnInvalidObjectTypeImpl(returnFiber, newChild);
        }
        return null;
      }
      function reconcileChildrenArray(returnFiber, currentFirstChild, newChildren, lanes) {
        for (var resultingFirstChild = null, previousNewFiber = null, oldFiber = currentFirstChild, newIdx = currentFirstChild = 0, nextOldFiber = null;oldFiber !== null && newIdx < newChildren.length; newIdx++) {
          oldFiber.index > newIdx ? (nextOldFiber = oldFiber, oldFiber = null) : nextOldFiber = oldFiber.sibling;
          var newFiber = updateSlot(returnFiber, oldFiber, newChildren[newIdx], lanes);
          if (newFiber === null) {
            oldFiber === null && (oldFiber = nextOldFiber);
            break;
          }
          shouldTrackSideEffects && oldFiber && newFiber.alternate === null && deleteChild(returnFiber, oldFiber);
          currentFirstChild = placeChild(newFiber, currentFirstChild, newIdx);
          previousNewFiber === null ? resultingFirstChild = newFiber : previousNewFiber.sibling = newFiber;
          previousNewFiber = newFiber;
          oldFiber = nextOldFiber;
        }
        if (newIdx === newChildren.length)
          return deleteRemainingChildren(returnFiber, oldFiber), isHydrating && pushTreeFork(returnFiber, newIdx), resultingFirstChild;
        if (oldFiber === null) {
          for (;newIdx < newChildren.length; newIdx++)
            oldFiber = createChild(returnFiber, newChildren[newIdx], lanes), oldFiber !== null && (currentFirstChild = placeChild(oldFiber, currentFirstChild, newIdx), previousNewFiber === null ? resultingFirstChild = oldFiber : previousNewFiber.sibling = oldFiber, previousNewFiber = oldFiber);
          isHydrating && pushTreeFork(returnFiber, newIdx);
          return resultingFirstChild;
        }
        for (oldFiber = mapRemainingChildren(oldFiber);newIdx < newChildren.length; newIdx++)
          nextOldFiber = updateFromMap(oldFiber, returnFiber, newIdx, newChildren[newIdx], lanes), nextOldFiber !== null && (shouldTrackSideEffects && nextOldFiber.alternate !== null && oldFiber.delete(nextOldFiber.key === null ? newIdx : nextOldFiber.key), currentFirstChild = placeChild(nextOldFiber, currentFirstChild, newIdx), previousNewFiber === null ? resultingFirstChild = nextOldFiber : previousNewFiber.sibling = nextOldFiber, previousNewFiber = nextOldFiber);
        shouldTrackSideEffects && oldFiber.forEach(function(child) {
          return deleteChild(returnFiber, child);
        });
        isHydrating && pushTreeFork(returnFiber, newIdx);
        return resultingFirstChild;
      }
      function reconcileChildrenIterator(returnFiber, currentFirstChild, newChildren, lanes) {
        if (newChildren == null)
          throw Error(formatProdErrorMessage(151));
        for (var resultingFirstChild = null, previousNewFiber = null, oldFiber = currentFirstChild, newIdx = currentFirstChild = 0, nextOldFiber = null, step = newChildren.next();oldFiber !== null && !step.done; newIdx++, step = newChildren.next()) {
          oldFiber.index > newIdx ? (nextOldFiber = oldFiber, oldFiber = null) : nextOldFiber = oldFiber.sibling;
          var newFiber = updateSlot(returnFiber, oldFiber, step.value, lanes);
          if (newFiber === null) {
            oldFiber === null && (oldFiber = nextOldFiber);
            break;
          }
          shouldTrackSideEffects && oldFiber && newFiber.alternate === null && deleteChild(returnFiber, oldFiber);
          currentFirstChild = placeChild(newFiber, currentFirstChild, newIdx);
          previousNewFiber === null ? resultingFirstChild = newFiber : previousNewFiber.sibling = newFiber;
          previousNewFiber = newFiber;
          oldFiber = nextOldFiber;
        }
        if (step.done)
          return deleteRemainingChildren(returnFiber, oldFiber), isHydrating && pushTreeFork(returnFiber, newIdx), resultingFirstChild;
        if (oldFiber === null) {
          for (;!step.done; newIdx++, step = newChildren.next())
            step = createChild(returnFiber, step.value, lanes), step !== null && (currentFirstChild = placeChild(step, currentFirstChild, newIdx), previousNewFiber === null ? resultingFirstChild = step : previousNewFiber.sibling = step, previousNewFiber = step);
          isHydrating && pushTreeFork(returnFiber, newIdx);
          return resultingFirstChild;
        }
        for (oldFiber = mapRemainingChildren(oldFiber);!step.done; newIdx++, step = newChildren.next())
          step = updateFromMap(oldFiber, returnFiber, newIdx, step.value, lanes), step !== null && (shouldTrackSideEffects && step.alternate !== null && oldFiber.delete(step.key === null ? newIdx : step.key), currentFirstChild = placeChild(step, currentFirstChild, newIdx), previousNewFiber === null ? resultingFirstChild = step : previousNewFiber.sibling = step, previousNewFiber = step);
        shouldTrackSideEffects && oldFiber.forEach(function(child) {
          return deleteChild(returnFiber, child);
        });
        isHydrating && pushTreeFork(returnFiber, newIdx);
        return resultingFirstChild;
      }
      function reconcileChildFibersImpl(returnFiber, currentFirstChild, newChild, lanes) {
        typeof newChild === "object" && newChild !== null && newChild.type === REACT_FRAGMENT_TYPE && newChild.key === null && (newChild = newChild.props.children);
        if (typeof newChild === "object" && newChild !== null) {
          switch (newChild.$$typeof) {
            case REACT_ELEMENT_TYPE:
              a: {
                for (var key = newChild.key;currentFirstChild !== null; ) {
                  if (currentFirstChild.key === key) {
                    key = newChild.type;
                    if (key === REACT_FRAGMENT_TYPE) {
                      if (currentFirstChild.tag === 7) {
                        deleteRemainingChildren(returnFiber, currentFirstChild.sibling);
                        lanes = useFiber(currentFirstChild, newChild.props.children);
                        lanes.return = returnFiber;
                        returnFiber = lanes;
                        break a;
                      }
                    } else if (currentFirstChild.elementType === key || typeof key === "object" && key !== null && key.$$typeof === REACT_LAZY_TYPE && resolveLazy(key) === currentFirstChild.type) {
                      deleteRemainingChildren(returnFiber, currentFirstChild.sibling);
                      lanes = useFiber(currentFirstChild, newChild.props);
                      coerceRef(lanes, newChild);
                      lanes.return = returnFiber;
                      returnFiber = lanes;
                      break a;
                    }
                    deleteRemainingChildren(returnFiber, currentFirstChild);
                    break;
                  } else
                    deleteChild(returnFiber, currentFirstChild);
                  currentFirstChild = currentFirstChild.sibling;
                }
                newChild.type === REACT_FRAGMENT_TYPE ? (lanes = createFiberFromFragment(newChild.props.children, returnFiber.mode, lanes, newChild.key), lanes.return = returnFiber, returnFiber = lanes) : (lanes = createFiberFromTypeAndProps(newChild.type, newChild.key, newChild.props, null, returnFiber.mode, lanes), coerceRef(lanes, newChild), lanes.return = returnFiber, returnFiber = lanes);
              }
              return placeSingleChild(returnFiber);
            case REACT_PORTAL_TYPE:
              a: {
                for (key = newChild.key;currentFirstChild !== null; ) {
                  if (currentFirstChild.key === key)
                    if (currentFirstChild.tag === 4 && currentFirstChild.stateNode.containerInfo === newChild.containerInfo && currentFirstChild.stateNode.implementation === newChild.implementation) {
                      deleteRemainingChildren(returnFiber, currentFirstChild.sibling);
                      lanes = useFiber(currentFirstChild, newChild.children || []);
                      lanes.return = returnFiber;
                      returnFiber = lanes;
                      break a;
                    } else {
                      deleteRemainingChildren(returnFiber, currentFirstChild);
                      break;
                    }
                  else
                    deleteChild(returnFiber, currentFirstChild);
                  currentFirstChild = currentFirstChild.sibling;
                }
                lanes = createFiberFromPortal(newChild, returnFiber.mode, lanes);
                lanes.return = returnFiber;
                returnFiber = lanes;
              }
              return placeSingleChild(returnFiber);
            case REACT_LAZY_TYPE:
              return newChild = resolveLazy(newChild), reconcileChildFibersImpl(returnFiber, currentFirstChild, newChild, lanes);
          }
          if (isArrayImpl(newChild))
            return reconcileChildrenArray(returnFiber, currentFirstChild, newChild, lanes);
          if (getIteratorFn(newChild)) {
            key = getIteratorFn(newChild);
            if (typeof key !== "function")
              throw Error(formatProdErrorMessage(150));
            newChild = key.call(newChild);
            return reconcileChildrenIterator(returnFiber, currentFirstChild, newChild, lanes);
          }
          if (typeof newChild.then === "function")
            return reconcileChildFibersImpl(returnFiber, currentFirstChild, unwrapThenable(newChild), lanes);
          if (newChild.$$typeof === REACT_CONTEXT_TYPE)
            return reconcileChildFibersImpl(returnFiber, currentFirstChild, readContextDuringReconciliation(returnFiber, newChild), lanes);
          throwOnInvalidObjectTypeImpl(returnFiber, newChild);
        }
        return typeof newChild === "string" && newChild !== "" || typeof newChild === "number" || typeof newChild === "bigint" ? (newChild = "" + newChild, currentFirstChild !== null && currentFirstChild.tag === 6 ? (deleteRemainingChildren(returnFiber, currentFirstChild.sibling), lanes = useFiber(currentFirstChild, newChild), lanes.return = returnFiber, returnFiber = lanes) : (deleteRemainingChildren(returnFiber, currentFirstChild), lanes = createFiberFromText(newChild, returnFiber.mode, lanes), lanes.return = returnFiber, returnFiber = lanes), placeSingleChild(returnFiber)) : deleteRemainingChildren(returnFiber, currentFirstChild);
      }
      return function(returnFiber, currentFirstChild, newChild, lanes) {
        try {
          thenableIndexCounter$1 = 0;
          var firstChildFiber = reconcileChildFibersImpl(returnFiber, currentFirstChild, newChild, lanes);
          thenableState$1 = null;
          return firstChildFiber;
        } catch (x) {
          if (x === SuspenseException || x === SuspenseActionException)
            throw x;
          var fiber = createFiberImplClass(29, x, null, returnFiber.mode);
          fiber.lanes = lanes;
          fiber.return = returnFiber;
          return fiber;
        } finally {}
      };
    }
    var reconcileChildFibers = createChildReconciler(true);
    var mountChildFibers = createChildReconciler(false);
    var hasForceUpdate = false;
    function initializeUpdateQueue(fiber) {
      fiber.updateQueue = {
        baseState: fiber.memoizedState,
        firstBaseUpdate: null,
        lastBaseUpdate: null,
        shared: { pending: null, lanes: 0, hiddenCallbacks: null },
        callbacks: null
      };
    }
    function cloneUpdateQueue(current, workInProgress) {
      current = current.updateQueue;
      workInProgress.updateQueue === current && (workInProgress.updateQueue = {
        baseState: current.baseState,
        firstBaseUpdate: current.firstBaseUpdate,
        lastBaseUpdate: current.lastBaseUpdate,
        shared: current.shared,
        callbacks: null
      });
    }
    function createUpdate(lane) {
      return { lane, tag: 0, payload: null, callback: null, next: null };
    }
    function enqueueUpdate(fiber, update, lane) {
      var updateQueue = fiber.updateQueue;
      if (updateQueue === null)
        return null;
      updateQueue = updateQueue.shared;
      if ((executionContext & 2) !== 0) {
        var pending = updateQueue.pending;
        pending === null ? update.next = update : (update.next = pending.next, pending.next = update);
        updateQueue.pending = update;
        update = getRootForUpdatedFiber(fiber);
        markUpdateLaneFromFiberToRoot(fiber, null, lane);
        return update;
      }
      enqueueUpdate$1(fiber, updateQueue, update, lane);
      return getRootForUpdatedFiber(fiber);
    }
    function entangleTransitions(root, fiber, lane) {
      fiber = fiber.updateQueue;
      if (fiber !== null && (fiber = fiber.shared, (lane & 4194048) !== 0)) {
        var queueLanes = fiber.lanes;
        queueLanes &= root.pendingLanes;
        lane |= queueLanes;
        fiber.lanes = lane;
        markRootEntangled(root, lane);
      }
    }
    function enqueueCapturedUpdate(workInProgress, capturedUpdate) {
      var queue = workInProgress.updateQueue, current = workInProgress.alternate;
      if (current !== null && (current = current.updateQueue, queue === current)) {
        var newFirst = null, newLast = null;
        queue = queue.firstBaseUpdate;
        if (queue !== null) {
          do {
            var clone = {
              lane: queue.lane,
              tag: queue.tag,
              payload: queue.payload,
              callback: null,
              next: null
            };
            newLast === null ? newFirst = newLast = clone : newLast = newLast.next = clone;
            queue = queue.next;
          } while (queue !== null);
          newLast === null ? newFirst = newLast = capturedUpdate : newLast = newLast.next = capturedUpdate;
        } else
          newFirst = newLast = capturedUpdate;
        queue = {
          baseState: current.baseState,
          firstBaseUpdate: newFirst,
          lastBaseUpdate: newLast,
          shared: current.shared,
          callbacks: current.callbacks
        };
        workInProgress.updateQueue = queue;
        return;
      }
      workInProgress = queue.lastBaseUpdate;
      workInProgress === null ? queue.firstBaseUpdate = capturedUpdate : workInProgress.next = capturedUpdate;
      queue.lastBaseUpdate = capturedUpdate;
    }
    var didReadFromEntangledAsyncAction = false;
    function suspendIfUpdateReadFromEntangledAsyncAction() {
      if (didReadFromEntangledAsyncAction) {
        var entangledActionThenable = currentEntangledActionThenable;
        if (entangledActionThenable !== null)
          throw entangledActionThenable;
      }
    }
    function processUpdateQueue(workInProgress$jscomp$0, props, instance$jscomp$0, renderLanes) {
      didReadFromEntangledAsyncAction = false;
      var queue = workInProgress$jscomp$0.updateQueue;
      hasForceUpdate = false;
      var { firstBaseUpdate, lastBaseUpdate } = queue, pendingQueue = queue.shared.pending;
      if (pendingQueue !== null) {
        queue.shared.pending = null;
        var lastPendingUpdate = pendingQueue, firstPendingUpdate = lastPendingUpdate.next;
        lastPendingUpdate.next = null;
        lastBaseUpdate === null ? firstBaseUpdate = firstPendingUpdate : lastBaseUpdate.next = firstPendingUpdate;
        lastBaseUpdate = lastPendingUpdate;
        var current = workInProgress$jscomp$0.alternate;
        current !== null && (current = current.updateQueue, pendingQueue = current.lastBaseUpdate, pendingQueue !== lastBaseUpdate && (pendingQueue === null ? current.firstBaseUpdate = firstPendingUpdate : pendingQueue.next = firstPendingUpdate, current.lastBaseUpdate = lastPendingUpdate));
      }
      if (firstBaseUpdate !== null) {
        var newState = queue.baseState;
        lastBaseUpdate = 0;
        current = firstPendingUpdate = lastPendingUpdate = null;
        pendingQueue = firstBaseUpdate;
        do {
          var updateLane = pendingQueue.lane & -536870913, isHiddenUpdate = updateLane !== pendingQueue.lane;
          if (isHiddenUpdate ? (workInProgressRootRenderLanes & updateLane) === updateLane : (renderLanes & updateLane) === updateLane) {
            updateLane !== 0 && updateLane === currentEntangledLane && (didReadFromEntangledAsyncAction = true);
            current !== null && (current = current.next = {
              lane: 0,
              tag: pendingQueue.tag,
              payload: pendingQueue.payload,
              callback: null,
              next: null
            });
            a: {
              var workInProgress = workInProgress$jscomp$0, update = pendingQueue;
              updateLane = props;
              var instance = instance$jscomp$0;
              switch (update.tag) {
                case 1:
                  workInProgress = update.payload;
                  if (typeof workInProgress === "function") {
                    newState = workInProgress.call(instance, newState, updateLane);
                    break a;
                  }
                  newState = workInProgress;
                  break a;
                case 3:
                  workInProgress.flags = workInProgress.flags & -65537 | 128;
                case 0:
                  workInProgress = update.payload;
                  updateLane = typeof workInProgress === "function" ? workInProgress.call(instance, newState, updateLane) : workInProgress;
                  if (updateLane === null || updateLane === undefined)
                    break a;
                  newState = assign({}, newState, updateLane);
                  break a;
                case 2:
                  hasForceUpdate = true;
              }
            }
            updateLane = pendingQueue.callback;
            updateLane !== null && (workInProgress$jscomp$0.flags |= 64, isHiddenUpdate && (workInProgress$jscomp$0.flags |= 8192), isHiddenUpdate = queue.callbacks, isHiddenUpdate === null ? queue.callbacks = [updateLane] : isHiddenUpdate.push(updateLane));
          } else
            isHiddenUpdate = {
              lane: updateLane,
              tag: pendingQueue.tag,
              payload: pendingQueue.payload,
              callback: pendingQueue.callback,
              next: null
            }, current === null ? (firstPendingUpdate = current = isHiddenUpdate, lastPendingUpdate = newState) : current = current.next = isHiddenUpdate, lastBaseUpdate |= updateLane;
          pendingQueue = pendingQueue.next;
          if (pendingQueue === null)
            if (pendingQueue = queue.shared.pending, pendingQueue === null)
              break;
            else
              isHiddenUpdate = pendingQueue, pendingQueue = isHiddenUpdate.next, isHiddenUpdate.next = null, queue.lastBaseUpdate = isHiddenUpdate, queue.shared.pending = null;
        } while (1);
        current === null && (lastPendingUpdate = newState);
        queue.baseState = lastPendingUpdate;
        queue.firstBaseUpdate = firstPendingUpdate;
        queue.lastBaseUpdate = current;
        firstBaseUpdate === null && (queue.shared.lanes = 0);
        workInProgressRootSkippedLanes |= lastBaseUpdate;
        workInProgress$jscomp$0.lanes = lastBaseUpdate;
        workInProgress$jscomp$0.memoizedState = newState;
      }
    }
    function callCallback(callback, context) {
      if (typeof callback !== "function")
        throw Error(formatProdErrorMessage(191, callback));
      callback.call(context);
    }
    function commitCallbacks(updateQueue, context) {
      var callbacks = updateQueue.callbacks;
      if (callbacks !== null)
        for (updateQueue.callbacks = null, updateQueue = 0;updateQueue < callbacks.length; updateQueue++)
          callCallback(callbacks[updateQueue], context);
    }
    var currentTreeHiddenStackCursor = createCursor(null);
    var prevEntangledRenderLanesCursor = createCursor(0);
    function pushHiddenContext(fiber, context) {
      fiber = entangledRenderLanes;
      push(prevEntangledRenderLanesCursor, fiber);
      push(currentTreeHiddenStackCursor, context);
      entangledRenderLanes = fiber | context.baseLanes;
    }
    function reuseHiddenContextOnStack() {
      push(prevEntangledRenderLanesCursor, entangledRenderLanes);
      push(currentTreeHiddenStackCursor, currentTreeHiddenStackCursor.current);
    }
    function popHiddenContext() {
      entangledRenderLanes = prevEntangledRenderLanesCursor.current;
      pop(currentTreeHiddenStackCursor);
      pop(prevEntangledRenderLanesCursor);
    }
    var suspenseHandlerStackCursor = createCursor(null);
    var shellBoundary = null;
    function pushPrimaryTreeSuspenseHandler(handler) {
      var current = handler.alternate;
      push(suspenseStackCursor, suspenseStackCursor.current & 1);
      push(suspenseHandlerStackCursor, handler);
      shellBoundary === null && (current === null || currentTreeHiddenStackCursor.current !== null ? shellBoundary = handler : current.memoizedState !== null && (shellBoundary = handler));
    }
    function pushDehydratedActivitySuspenseHandler(fiber) {
      push(suspenseStackCursor, suspenseStackCursor.current);
      push(suspenseHandlerStackCursor, fiber);
      shellBoundary === null && (shellBoundary = fiber);
    }
    function pushOffscreenSuspenseHandler(fiber) {
      fiber.tag === 22 ? (push(suspenseStackCursor, suspenseStackCursor.current), push(suspenseHandlerStackCursor, fiber), shellBoundary === null && (shellBoundary = fiber)) : reuseSuspenseHandlerOnStack(fiber);
    }
    function reuseSuspenseHandlerOnStack() {
      push(suspenseStackCursor, suspenseStackCursor.current);
      push(suspenseHandlerStackCursor, suspenseHandlerStackCursor.current);
    }
    function popSuspenseHandler(fiber) {
      pop(suspenseHandlerStackCursor);
      shellBoundary === fiber && (shellBoundary = null);
      pop(suspenseStackCursor);
    }
    var suspenseStackCursor = createCursor(0);
    function findFirstSuspended(row) {
      for (var node = row;node !== null; ) {
        if (node.tag === 13) {
          var state = node.memoizedState;
          if (state !== null && (state = state.dehydrated, state === null || isSuspenseInstancePending(state) || isSuspenseInstanceFallback(state)))
            return node;
        } else if (node.tag === 19 && (node.memoizedProps.revealOrder === "forwards" || node.memoizedProps.revealOrder === "backwards" || node.memoizedProps.revealOrder === "unstable_legacy-backwards" || node.memoizedProps.revealOrder === "together")) {
          if ((node.flags & 128) !== 0)
            return node;
        } else if (node.child !== null) {
          node.child.return = node;
          node = node.child;
          continue;
        }
        if (node === row)
          break;
        for (;node.sibling === null; ) {
          if (node.return === null || node.return === row)
            return null;
          node = node.return;
        }
        node.sibling.return = node.return;
        node = node.sibling;
      }
      return null;
    }
    var renderLanes = 0;
    var currentlyRenderingFiber = null;
    var currentHook = null;
    var workInProgressHook = null;
    var didScheduleRenderPhaseUpdate = false;
    var didScheduleRenderPhaseUpdateDuringThisPass = false;
    var shouldDoubleInvokeUserFnsInHooksDEV = false;
    var localIdCounter = 0;
    var thenableIndexCounter = 0;
    var thenableState = null;
    var globalClientIdCounter = 0;
    function throwInvalidHookError() {
      throw Error(formatProdErrorMessage(321));
    }
    function areHookInputsEqual(nextDeps, prevDeps) {
      if (prevDeps === null)
        return false;
      for (var i = 0;i < prevDeps.length && i < nextDeps.length; i++)
        if (!objectIs(nextDeps[i], prevDeps[i]))
          return false;
      return true;
    }
    function renderWithHooks(current, workInProgress, Component, props, secondArg, nextRenderLanes) {
      renderLanes = nextRenderLanes;
      currentlyRenderingFiber = workInProgress;
      workInProgress.memoizedState = null;
      workInProgress.updateQueue = null;
      workInProgress.lanes = 0;
      ReactSharedInternals.H = current === null || current.memoizedState === null ? HooksDispatcherOnMount : HooksDispatcherOnUpdate;
      shouldDoubleInvokeUserFnsInHooksDEV = false;
      nextRenderLanes = Component(props, secondArg);
      shouldDoubleInvokeUserFnsInHooksDEV = false;
      didScheduleRenderPhaseUpdateDuringThisPass && (nextRenderLanes = renderWithHooksAgain(workInProgress, Component, props, secondArg));
      finishRenderingHooks(current);
      return nextRenderLanes;
    }
    function finishRenderingHooks(current) {
      ReactSharedInternals.H = ContextOnlyDispatcher;
      var didRenderTooFewHooks = currentHook !== null && currentHook.next !== null;
      renderLanes = 0;
      workInProgressHook = currentHook = currentlyRenderingFiber = null;
      didScheduleRenderPhaseUpdate = false;
      thenableIndexCounter = 0;
      thenableState = null;
      if (didRenderTooFewHooks)
        throw Error(formatProdErrorMessage(300));
      current === null || didReceiveUpdate || (current = current.dependencies, current !== null && checkIfContextChanged(current) && (didReceiveUpdate = true));
    }
    function renderWithHooksAgain(workInProgress, Component, props, secondArg) {
      currentlyRenderingFiber = workInProgress;
      var numberOfReRenders = 0;
      do {
        didScheduleRenderPhaseUpdateDuringThisPass && (thenableState = null);
        thenableIndexCounter = 0;
        didScheduleRenderPhaseUpdateDuringThisPass = false;
        if (25 <= numberOfReRenders)
          throw Error(formatProdErrorMessage(301));
        numberOfReRenders += 1;
        workInProgressHook = currentHook = null;
        if (workInProgress.updateQueue != null) {
          var children = workInProgress.updateQueue;
          children.lastEffect = null;
          children.events = null;
          children.stores = null;
          children.memoCache != null && (children.memoCache.index = 0);
        }
        ReactSharedInternals.H = HooksDispatcherOnRerender;
        children = Component(props, secondArg);
      } while (didScheduleRenderPhaseUpdateDuringThisPass);
      return children;
    }
    function TransitionAwareHostComponent() {
      var dispatcher = ReactSharedInternals.H, maybeThenable = dispatcher.useState()[0];
      maybeThenable = typeof maybeThenable.then === "function" ? useThenable(maybeThenable) : maybeThenable;
      dispatcher = dispatcher.useState()[0];
      (currentHook !== null ? currentHook.memoizedState : null) !== dispatcher && (currentlyRenderingFiber.flags |= 1024);
      return maybeThenable;
    }
    function checkDidRenderIdHook() {
      var didRenderIdHook = localIdCounter !== 0;
      localIdCounter = 0;
      return didRenderIdHook;
    }
    function bailoutHooks(current, workInProgress, lanes) {
      workInProgress.updateQueue = current.updateQueue;
      workInProgress.flags &= -2053;
      current.lanes &= ~lanes;
    }
    function resetHooksOnUnwind(workInProgress) {
      if (didScheduleRenderPhaseUpdate) {
        for (workInProgress = workInProgress.memoizedState;workInProgress !== null; ) {
          var queue = workInProgress.queue;
          queue !== null && (queue.pending = null);
          workInProgress = workInProgress.next;
        }
        didScheduleRenderPhaseUpdate = false;
      }
      renderLanes = 0;
      workInProgressHook = currentHook = currentlyRenderingFiber = null;
      didScheduleRenderPhaseUpdateDuringThisPass = false;
      thenableIndexCounter = localIdCounter = 0;
      thenableState = null;
    }
    function mountWorkInProgressHook() {
      var hook = {
        memoizedState: null,
        baseState: null,
        baseQueue: null,
        queue: null,
        next: null
      };
      workInProgressHook === null ? currentlyRenderingFiber.memoizedState = workInProgressHook = hook : workInProgressHook = workInProgressHook.next = hook;
      return workInProgressHook;
    }
    function updateWorkInProgressHook() {
      if (currentHook === null) {
        var nextCurrentHook = currentlyRenderingFiber.alternate;
        nextCurrentHook = nextCurrentHook !== null ? nextCurrentHook.memoizedState : null;
      } else
        nextCurrentHook = currentHook.next;
      var nextWorkInProgressHook = workInProgressHook === null ? currentlyRenderingFiber.memoizedState : workInProgressHook.next;
      if (nextWorkInProgressHook !== null)
        workInProgressHook = nextWorkInProgressHook, currentHook = nextCurrentHook;
      else {
        if (nextCurrentHook === null) {
          if (currentlyRenderingFiber.alternate === null)
            throw Error(formatProdErrorMessage(467));
          throw Error(formatProdErrorMessage(310));
        }
        currentHook = nextCurrentHook;
        nextCurrentHook = {
          memoizedState: currentHook.memoizedState,
          baseState: currentHook.baseState,
          baseQueue: currentHook.baseQueue,
          queue: currentHook.queue,
          next: null
        };
        workInProgressHook === null ? currentlyRenderingFiber.memoizedState = workInProgressHook = nextCurrentHook : workInProgressHook = workInProgressHook.next = nextCurrentHook;
      }
      return workInProgressHook;
    }
    function createFunctionComponentUpdateQueue() {
      return { lastEffect: null, events: null, stores: null, memoCache: null };
    }
    function useThenable(thenable) {
      var index = thenableIndexCounter;
      thenableIndexCounter += 1;
      thenableState === null && (thenableState = []);
      thenable = trackUsedThenable(thenableState, thenable, index);
      index = currentlyRenderingFiber;
      (workInProgressHook === null ? index.memoizedState : workInProgressHook.next) === null && (index = index.alternate, ReactSharedInternals.H = index === null || index.memoizedState === null ? HooksDispatcherOnMount : HooksDispatcherOnUpdate);
      return thenable;
    }
    function use(usable) {
      if (usable !== null && typeof usable === "object") {
        if (typeof usable.then === "function")
          return useThenable(usable);
        if (usable.$$typeof === REACT_CONTEXT_TYPE)
          return readContext(usable);
      }
      throw Error(formatProdErrorMessage(438, String(usable)));
    }
    function useMemoCache(size) {
      var memoCache = null, updateQueue = currentlyRenderingFiber.updateQueue;
      updateQueue !== null && (memoCache = updateQueue.memoCache);
      if (memoCache == null) {
        var current = currentlyRenderingFiber.alternate;
        current !== null && (current = current.updateQueue, current !== null && (current = current.memoCache, current != null && (memoCache = {
          data: current.data.map(function(array) {
            return array.slice();
          }),
          index: 0
        })));
      }
      memoCache == null && (memoCache = { data: [], index: 0 });
      updateQueue === null && (updateQueue = createFunctionComponentUpdateQueue(), currentlyRenderingFiber.updateQueue = updateQueue);
      updateQueue.memoCache = memoCache;
      updateQueue = memoCache.data[memoCache.index];
      if (updateQueue === undefined)
        for (updateQueue = memoCache.data[memoCache.index] = Array(size), current = 0;current < size; current++)
          updateQueue[current] = REACT_MEMO_CACHE_SENTINEL;
      memoCache.index++;
      return updateQueue;
    }
    function basicStateReducer(state, action) {
      return typeof action === "function" ? action(state) : action;
    }
    function updateReducer(reducer) {
      var hook = updateWorkInProgressHook();
      return updateReducerImpl(hook, currentHook, reducer);
    }
    function updateReducerImpl(hook, current, reducer) {
      var queue = hook.queue;
      if (queue === null)
        throw Error(formatProdErrorMessage(311));
      queue.lastRenderedReducer = reducer;
      var baseQueue = hook.baseQueue, pendingQueue = queue.pending;
      if (pendingQueue !== null) {
        if (baseQueue !== null) {
          var baseFirst = baseQueue.next;
          baseQueue.next = pendingQueue.next;
          pendingQueue.next = baseFirst;
        }
        current.baseQueue = baseQueue = pendingQueue;
        queue.pending = null;
      }
      pendingQueue = hook.baseState;
      if (baseQueue === null)
        hook.memoizedState = pendingQueue;
      else {
        current = baseQueue.next;
        var newBaseQueueFirst = baseFirst = null, newBaseQueueLast = null, update = current, didReadFromEntangledAsyncAction$60 = false;
        do {
          var updateLane = update.lane & -536870913;
          if (updateLane !== update.lane ? (workInProgressRootRenderLanes & updateLane) === updateLane : (renderLanes & updateLane) === updateLane) {
            var revertLane = update.revertLane;
            if (revertLane === 0)
              newBaseQueueLast !== null && (newBaseQueueLast = newBaseQueueLast.next = {
                lane: 0,
                revertLane: 0,
                gesture: null,
                action: update.action,
                hasEagerState: update.hasEagerState,
                eagerState: update.eagerState,
                next: null
              }), updateLane === currentEntangledLane && (didReadFromEntangledAsyncAction$60 = true);
            else if ((renderLanes & revertLane) === revertLane) {
              update = update.next;
              revertLane === currentEntangledLane && (didReadFromEntangledAsyncAction$60 = true);
              continue;
            } else
              updateLane = {
                lane: 0,
                revertLane: update.revertLane,
                gesture: null,
                action: update.action,
                hasEagerState: update.hasEagerState,
                eagerState: update.eagerState,
                next: null
              }, newBaseQueueLast === null ? (newBaseQueueFirst = newBaseQueueLast = updateLane, baseFirst = pendingQueue) : newBaseQueueLast = newBaseQueueLast.next = updateLane, currentlyRenderingFiber.lanes |= revertLane, workInProgressRootSkippedLanes |= revertLane;
            updateLane = update.action;
            shouldDoubleInvokeUserFnsInHooksDEV && reducer(pendingQueue, updateLane);
            pendingQueue = update.hasEagerState ? update.eagerState : reducer(pendingQueue, updateLane);
          } else
            revertLane = {
              lane: updateLane,
              revertLane: update.revertLane,
              gesture: update.gesture,
              action: update.action,
              hasEagerState: update.hasEagerState,
              eagerState: update.eagerState,
              next: null
            }, newBaseQueueLast === null ? (newBaseQueueFirst = newBaseQueueLast = revertLane, baseFirst = pendingQueue) : newBaseQueueLast = newBaseQueueLast.next = revertLane, currentlyRenderingFiber.lanes |= updateLane, workInProgressRootSkippedLanes |= updateLane;
          update = update.next;
        } while (update !== null && update !== current);
        newBaseQueueLast === null ? baseFirst = pendingQueue : newBaseQueueLast.next = newBaseQueueFirst;
        if (!objectIs(pendingQueue, hook.memoizedState) && (didReceiveUpdate = true, didReadFromEntangledAsyncAction$60 && (reducer = currentEntangledActionThenable, reducer !== null)))
          throw reducer;
        hook.memoizedState = pendingQueue;
        hook.baseState = baseFirst;
        hook.baseQueue = newBaseQueueLast;
        queue.lastRenderedState = pendingQueue;
      }
      baseQueue === null && (queue.lanes = 0);
      return [hook.memoizedState, queue.dispatch];
    }
    function rerenderReducer(reducer) {
      var hook = updateWorkInProgressHook(), queue = hook.queue;
      if (queue === null)
        throw Error(formatProdErrorMessage(311));
      queue.lastRenderedReducer = reducer;
      var { dispatch, pending: lastRenderPhaseUpdate } = queue, newState = hook.memoizedState;
      if (lastRenderPhaseUpdate !== null) {
        queue.pending = null;
        var update = lastRenderPhaseUpdate = lastRenderPhaseUpdate.next;
        do
          newState = reducer(newState, update.action), update = update.next;
        while (update !== lastRenderPhaseUpdate);
        objectIs(newState, hook.memoizedState) || (didReceiveUpdate = true);
        hook.memoizedState = newState;
        hook.baseQueue === null && (hook.baseState = newState);
        queue.lastRenderedState = newState;
      }
      return [newState, dispatch];
    }
    function updateSyncExternalStore(subscribe, getSnapshot, getServerSnapshot) {
      var fiber = currentlyRenderingFiber, hook = updateWorkInProgressHook(), isHydrating$jscomp$0 = isHydrating;
      if (isHydrating$jscomp$0) {
        if (getServerSnapshot === undefined)
          throw Error(formatProdErrorMessage(407));
        getServerSnapshot = getServerSnapshot();
      } else
        getServerSnapshot = getSnapshot();
      var snapshotChanged = !objectIs((currentHook || hook).memoizedState, getServerSnapshot);
      snapshotChanged && (hook.memoizedState = getServerSnapshot, didReceiveUpdate = true);
      hook = hook.queue;
      updateEffect(subscribeToStore.bind(null, fiber, hook, subscribe), [
        subscribe
      ]);
      if (hook.getSnapshot !== getSnapshot || snapshotChanged || workInProgressHook !== null && workInProgressHook.memoizedState.tag & 1) {
        fiber.flags |= 2048;
        pushSimpleEffect(9, { destroy: undefined }, updateStoreInstance.bind(null, fiber, hook, getServerSnapshot, getSnapshot), null);
        if (workInProgressRoot === null)
          throw Error(formatProdErrorMessage(349));
        isHydrating$jscomp$0 || (renderLanes & 127) !== 0 || pushStoreConsistencyCheck(fiber, getSnapshot, getServerSnapshot);
      }
      return getServerSnapshot;
    }
    function pushStoreConsistencyCheck(fiber, getSnapshot, renderedSnapshot) {
      fiber.flags |= 16384;
      fiber = { getSnapshot, value: renderedSnapshot };
      getSnapshot = currentlyRenderingFiber.updateQueue;
      getSnapshot === null ? (getSnapshot = createFunctionComponentUpdateQueue(), currentlyRenderingFiber.updateQueue = getSnapshot, getSnapshot.stores = [fiber]) : (renderedSnapshot = getSnapshot.stores, renderedSnapshot === null ? getSnapshot.stores = [fiber] : renderedSnapshot.push(fiber));
    }
    function updateStoreInstance(fiber, inst, nextSnapshot, getSnapshot) {
      inst.value = nextSnapshot;
      inst.getSnapshot = getSnapshot;
      checkIfSnapshotChanged(inst) && forceStoreRerender(fiber);
    }
    function subscribeToStore(fiber, inst, subscribe) {
      return subscribe(function() {
        checkIfSnapshotChanged(inst) && forceStoreRerender(fiber);
      });
    }
    function checkIfSnapshotChanged(inst) {
      var latestGetSnapshot = inst.getSnapshot;
      inst = inst.value;
      try {
        var nextValue = latestGetSnapshot();
        return !objectIs(inst, nextValue);
      } catch (error) {
        return true;
      }
    }
    function forceStoreRerender(fiber) {
      var root = enqueueConcurrentRenderForLane(fiber, 2);
      root !== null && scheduleUpdateOnFiber(root, fiber, 2);
    }
    function mountStateImpl(initialState) {
      var hook = mountWorkInProgressHook();
      if (typeof initialState === "function") {
        var initialStateInitializer = initialState;
        initialState = initialStateInitializer();
        if (shouldDoubleInvokeUserFnsInHooksDEV) {
          setIsStrictModeForDevtools(true);
          try {
            initialStateInitializer();
          } finally {
            setIsStrictModeForDevtools(false);
          }
        }
      }
      hook.memoizedState = hook.baseState = initialState;
      hook.queue = {
        pending: null,
        lanes: 0,
        dispatch: null,
        lastRenderedReducer: basicStateReducer,
        lastRenderedState: initialState
      };
      return hook;
    }
    function updateOptimisticImpl(hook, current, passthrough, reducer) {
      hook.baseState = passthrough;
      return updateReducerImpl(hook, currentHook, typeof reducer === "function" ? reducer : basicStateReducer);
    }
    function dispatchActionState(fiber, actionQueue, setPendingState, setState, payload) {
      if (isRenderPhaseUpdate(fiber))
        throw Error(formatProdErrorMessage(485));
      fiber = actionQueue.action;
      if (fiber !== null) {
        var actionNode = {
          payload,
          action: fiber,
          next: null,
          isTransition: true,
          status: "pending",
          value: null,
          reason: null,
          listeners: [],
          then: function(listener) {
            actionNode.listeners.push(listener);
          }
        };
        ReactSharedInternals.T !== null ? setPendingState(true) : actionNode.isTransition = false;
        setState(actionNode);
        setPendingState = actionQueue.pending;
        setPendingState === null ? (actionNode.next = actionQueue.pending = actionNode, runActionStateAction(actionQueue, actionNode)) : (actionNode.next = setPendingState.next, actionQueue.pending = setPendingState.next = actionNode);
      }
    }
    function runActionStateAction(actionQueue, node) {
      var { action, payload } = node, prevState = actionQueue.state;
      if (node.isTransition) {
        var prevTransition = ReactSharedInternals.T, currentTransition = {};
        ReactSharedInternals.T = currentTransition;
        try {
          var returnValue = action(prevState, payload), onStartTransitionFinish = ReactSharedInternals.S;
          onStartTransitionFinish !== null && onStartTransitionFinish(currentTransition, returnValue);
          handleActionReturnValue(actionQueue, node, returnValue);
        } catch (error) {
          onActionError(actionQueue, node, error);
        } finally {
          prevTransition !== null && currentTransition.types !== null && (prevTransition.types = currentTransition.types), ReactSharedInternals.T = prevTransition;
        }
      } else
        try {
          prevTransition = action(prevState, payload), handleActionReturnValue(actionQueue, node, prevTransition);
        } catch (error$66) {
          onActionError(actionQueue, node, error$66);
        }
    }
    function handleActionReturnValue(actionQueue, node, returnValue) {
      returnValue !== null && typeof returnValue === "object" && typeof returnValue.then === "function" ? returnValue.then(function(nextState) {
        onActionSuccess(actionQueue, node, nextState);
      }, function(error) {
        return onActionError(actionQueue, node, error);
      }) : onActionSuccess(actionQueue, node, returnValue);
    }
    function onActionSuccess(actionQueue, actionNode, nextState) {
      actionNode.status = "fulfilled";
      actionNode.value = nextState;
      notifyActionListeners(actionNode);
      actionQueue.state = nextState;
      actionNode = actionQueue.pending;
      actionNode !== null && (nextState = actionNode.next, nextState === actionNode ? actionQueue.pending = null : (nextState = nextState.next, actionNode.next = nextState, runActionStateAction(actionQueue, nextState)));
    }
    function onActionError(actionQueue, actionNode, error) {
      var last = actionQueue.pending;
      actionQueue.pending = null;
      if (last !== null) {
        last = last.next;
        do
          actionNode.status = "rejected", actionNode.reason = error, notifyActionListeners(actionNode), actionNode = actionNode.next;
        while (actionNode !== last);
      }
      actionQueue.action = null;
    }
    function notifyActionListeners(actionNode) {
      actionNode = actionNode.listeners;
      for (var i = 0;i < actionNode.length; i++)
        (0, actionNode[i])();
    }
    function actionStateReducer(oldState, newState) {
      return newState;
    }
    function mountActionState(action, initialStateProp) {
      if (isHydrating) {
        var ssrFormState = workInProgressRoot.formState;
        if (ssrFormState !== null) {
          a: {
            var JSCompiler_inline_result = currentlyRenderingFiber;
            if (isHydrating) {
              if (nextHydratableInstance) {
                b: {
                  var JSCompiler_inline_result$jscomp$0 = nextHydratableInstance;
                  for (var inRootOrSingleton = rootOrSingletonContext;JSCompiler_inline_result$jscomp$0.nodeType !== 8; ) {
                    if (!inRootOrSingleton) {
                      JSCompiler_inline_result$jscomp$0 = null;
                      break b;
                    }
                    JSCompiler_inline_result$jscomp$0 = getNextHydratable(JSCompiler_inline_result$jscomp$0.nextSibling);
                    if (JSCompiler_inline_result$jscomp$0 === null) {
                      JSCompiler_inline_result$jscomp$0 = null;
                      break b;
                    }
                  }
                  inRootOrSingleton = JSCompiler_inline_result$jscomp$0.data;
                  JSCompiler_inline_result$jscomp$0 = inRootOrSingleton === "F!" || inRootOrSingleton === "F" ? JSCompiler_inline_result$jscomp$0 : null;
                }
                if (JSCompiler_inline_result$jscomp$0) {
                  nextHydratableInstance = getNextHydratable(JSCompiler_inline_result$jscomp$0.nextSibling);
                  JSCompiler_inline_result = JSCompiler_inline_result$jscomp$0.data === "F!";
                  break a;
                }
              }
              throwOnHydrationMismatch(JSCompiler_inline_result);
            }
            JSCompiler_inline_result = false;
          }
          JSCompiler_inline_result && (initialStateProp = ssrFormState[0]);
        }
      }
      ssrFormState = mountWorkInProgressHook();
      ssrFormState.memoizedState = ssrFormState.baseState = initialStateProp;
      JSCompiler_inline_result = {
        pending: null,
        lanes: 0,
        dispatch: null,
        lastRenderedReducer: actionStateReducer,
        lastRenderedState: initialStateProp
      };
      ssrFormState.queue = JSCompiler_inline_result;
      ssrFormState = dispatchSetState.bind(null, currentlyRenderingFiber, JSCompiler_inline_result);
      JSCompiler_inline_result.dispatch = ssrFormState;
      JSCompiler_inline_result = mountStateImpl(false);
      inRootOrSingleton = dispatchOptimisticSetState.bind(null, currentlyRenderingFiber, false, JSCompiler_inline_result.queue);
      JSCompiler_inline_result = mountWorkInProgressHook();
      JSCompiler_inline_result$jscomp$0 = {
        state: initialStateProp,
        dispatch: null,
        action,
        pending: null
      };
      JSCompiler_inline_result.queue = JSCompiler_inline_result$jscomp$0;
      ssrFormState = dispatchActionState.bind(null, currentlyRenderingFiber, JSCompiler_inline_result$jscomp$0, inRootOrSingleton, ssrFormState);
      JSCompiler_inline_result$jscomp$0.dispatch = ssrFormState;
      JSCompiler_inline_result.memoizedState = action;
      return [initialStateProp, ssrFormState, false];
    }
    function updateActionState(action) {
      var stateHook = updateWorkInProgressHook();
      return updateActionStateImpl(stateHook, currentHook, action);
    }
    function updateActionStateImpl(stateHook, currentStateHook, action) {
      currentStateHook = updateReducerImpl(stateHook, currentStateHook, actionStateReducer)[0];
      stateHook = updateReducer(basicStateReducer)[0];
      if (typeof currentStateHook === "object" && currentStateHook !== null && typeof currentStateHook.then === "function")
        try {
          var state = useThenable(currentStateHook);
        } catch (x) {
          if (x === SuspenseException)
            throw SuspenseActionException;
          throw x;
        }
      else
        state = currentStateHook;
      currentStateHook = updateWorkInProgressHook();
      var actionQueue = currentStateHook.queue, dispatch = actionQueue.dispatch;
      action !== currentStateHook.memoizedState && (currentlyRenderingFiber.flags |= 2048, pushSimpleEffect(9, { destroy: undefined }, actionStateActionEffect.bind(null, actionQueue, action), null));
      return [state, dispatch, stateHook];
    }
    function actionStateActionEffect(actionQueue, action) {
      actionQueue.action = action;
    }
    function rerenderActionState(action) {
      var stateHook = updateWorkInProgressHook(), currentStateHook = currentHook;
      if (currentStateHook !== null)
        return updateActionStateImpl(stateHook, currentStateHook, action);
      updateWorkInProgressHook();
      stateHook = stateHook.memoizedState;
      currentStateHook = updateWorkInProgressHook();
      var dispatch = currentStateHook.queue.dispatch;
      currentStateHook.memoizedState = action;
      return [stateHook, dispatch, false];
    }
    function pushSimpleEffect(tag, inst, create, deps) {
      tag = { tag, create, deps, inst, next: null };
      inst = currentlyRenderingFiber.updateQueue;
      inst === null && (inst = createFunctionComponentUpdateQueue(), currentlyRenderingFiber.updateQueue = inst);
      create = inst.lastEffect;
      create === null ? inst.lastEffect = tag.next = tag : (deps = create.next, create.next = tag, tag.next = deps, inst.lastEffect = tag);
      return tag;
    }
    function updateRef() {
      return updateWorkInProgressHook().memoizedState;
    }
    function mountEffectImpl(fiberFlags, hookFlags, create, deps) {
      var hook = mountWorkInProgressHook();
      currentlyRenderingFiber.flags |= fiberFlags;
      hook.memoizedState = pushSimpleEffect(1 | hookFlags, { destroy: undefined }, create, deps === undefined ? null : deps);
    }
    function updateEffectImpl(fiberFlags, hookFlags, create, deps) {
      var hook = updateWorkInProgressHook();
      deps = deps === undefined ? null : deps;
      var inst = hook.memoizedState.inst;
      currentHook !== null && deps !== null && areHookInputsEqual(deps, currentHook.memoizedState.deps) ? hook.memoizedState = pushSimpleEffect(hookFlags, inst, create, deps) : (currentlyRenderingFiber.flags |= fiberFlags, hook.memoizedState = pushSimpleEffect(1 | hookFlags, inst, create, deps));
    }
    function mountEffect(create, deps) {
      mountEffectImpl(8390656, 8, create, deps);
    }
    function updateEffect(create, deps) {
      updateEffectImpl(2048, 8, create, deps);
    }
    function useEffectEventImpl(payload) {
      currentlyRenderingFiber.flags |= 4;
      var componentUpdateQueue = currentlyRenderingFiber.updateQueue;
      if (componentUpdateQueue === null)
        componentUpdateQueue = createFunctionComponentUpdateQueue(), currentlyRenderingFiber.updateQueue = componentUpdateQueue, componentUpdateQueue.events = [payload];
      else {
        var events = componentUpdateQueue.events;
        events === null ? componentUpdateQueue.events = [payload] : events.push(payload);
      }
    }
    function updateEvent(callback) {
      var ref = updateWorkInProgressHook().memoizedState;
      useEffectEventImpl({ ref, nextImpl: callback });
      return function() {
        if ((executionContext & 2) !== 0)
          throw Error(formatProdErrorMessage(440));
        return ref.impl.apply(undefined, arguments);
      };
    }
    function updateInsertionEffect(create, deps) {
      return updateEffectImpl(4, 2, create, deps);
    }
    function updateLayoutEffect(create, deps) {
      return updateEffectImpl(4, 4, create, deps);
    }
    function imperativeHandleEffect(create, ref) {
      if (typeof ref === "function") {
        create = create();
        var refCleanup = ref(create);
        return function() {
          typeof refCleanup === "function" ? refCleanup() : ref(null);
        };
      }
      if (ref !== null && ref !== undefined)
        return create = create(), ref.current = create, function() {
          ref.current = null;
        };
    }
    function updateImperativeHandle(ref, create, deps) {
      deps = deps !== null && deps !== undefined ? deps.concat([ref]) : null;
      updateEffectImpl(4, 4, imperativeHandleEffect.bind(null, create, ref), deps);
    }
    function mountDebugValue() {}
    function updateCallback(callback, deps) {
      var hook = updateWorkInProgressHook();
      deps = deps === undefined ? null : deps;
      var prevState = hook.memoizedState;
      if (deps !== null && areHookInputsEqual(deps, prevState[1]))
        return prevState[0];
      hook.memoizedState = [callback, deps];
      return callback;
    }
    function updateMemo(nextCreate, deps) {
      var hook = updateWorkInProgressHook();
      deps = deps === undefined ? null : deps;
      var prevState = hook.memoizedState;
      if (deps !== null && areHookInputsEqual(deps, prevState[1]))
        return prevState[0];
      prevState = nextCreate();
      if (shouldDoubleInvokeUserFnsInHooksDEV) {
        setIsStrictModeForDevtools(true);
        try {
          nextCreate();
        } finally {
          setIsStrictModeForDevtools(false);
        }
      }
      hook.memoizedState = [prevState, deps];
      return prevState;
    }
    function mountDeferredValueImpl(hook, value, initialValue) {
      if (initialValue === undefined || (renderLanes & 1073741824) !== 0 && (workInProgressRootRenderLanes & 261930) === 0)
        return hook.memoizedState = value;
      hook.memoizedState = initialValue;
      hook = requestDeferredLane();
      currentlyRenderingFiber.lanes |= hook;
      workInProgressRootSkippedLanes |= hook;
      return initialValue;
    }
    function updateDeferredValueImpl(hook, prevValue, value, initialValue) {
      if (objectIs(value, prevValue))
        return value;
      if (currentTreeHiddenStackCursor.current !== null)
        return hook = mountDeferredValueImpl(hook, value, initialValue), objectIs(hook, prevValue) || (didReceiveUpdate = true), hook;
      if ((renderLanes & 42) === 0 || (renderLanes & 1073741824) !== 0 && (workInProgressRootRenderLanes & 261930) === 0)
        return didReceiveUpdate = true, hook.memoizedState = value;
      hook = requestDeferredLane();
      currentlyRenderingFiber.lanes |= hook;
      workInProgressRootSkippedLanes |= hook;
      return prevValue;
    }
    function startTransition(fiber, queue, pendingState, finishedState, callback) {
      var previousPriority = ReactDOMSharedInternals.p;
      ReactDOMSharedInternals.p = previousPriority !== 0 && 8 > previousPriority ? previousPriority : 8;
      var prevTransition = ReactSharedInternals.T, currentTransition = {};
      ReactSharedInternals.T = currentTransition;
      dispatchOptimisticSetState(fiber, false, queue, pendingState);
      try {
        var returnValue = callback(), onStartTransitionFinish = ReactSharedInternals.S;
        onStartTransitionFinish !== null && onStartTransitionFinish(currentTransition, returnValue);
        if (returnValue !== null && typeof returnValue === "object" && typeof returnValue.then === "function") {
          var thenableForFinishedState = chainThenableValue(returnValue, finishedState);
          dispatchSetStateInternal(fiber, queue, thenableForFinishedState, requestUpdateLane(fiber));
        } else
          dispatchSetStateInternal(fiber, queue, finishedState, requestUpdateLane(fiber));
      } catch (error) {
        dispatchSetStateInternal(fiber, queue, { then: function() {}, status: "rejected", reason: error }, requestUpdateLane());
      } finally {
        ReactDOMSharedInternals.p = previousPriority, prevTransition !== null && currentTransition.types !== null && (prevTransition.types = currentTransition.types), ReactSharedInternals.T = prevTransition;
      }
    }
    function noop() {}
    function startHostTransition(formFiber, pendingState, action, formData) {
      if (formFiber.tag !== 5)
        throw Error(formatProdErrorMessage(476));
      var queue = ensureFormComponentIsStateful(formFiber).queue;
      startTransition(formFiber, queue, pendingState, sharedNotPendingObject, action === null ? noop : function() {
        requestFormReset$1(formFiber);
        return action(formData);
      });
    }
    function ensureFormComponentIsStateful(formFiber) {
      var existingStateHook = formFiber.memoizedState;
      if (existingStateHook !== null)
        return existingStateHook;
      existingStateHook = {
        memoizedState: sharedNotPendingObject,
        baseState: sharedNotPendingObject,
        baseQueue: null,
        queue: {
          pending: null,
          lanes: 0,
          dispatch: null,
          lastRenderedReducer: basicStateReducer,
          lastRenderedState: sharedNotPendingObject
        },
        next: null
      };
      var initialResetState = {};
      existingStateHook.next = {
        memoizedState: initialResetState,
        baseState: initialResetState,
        baseQueue: null,
        queue: {
          pending: null,
          lanes: 0,
          dispatch: null,
          lastRenderedReducer: basicStateReducer,
          lastRenderedState: initialResetState
        },
        next: null
      };
      formFiber.memoizedState = existingStateHook;
      formFiber = formFiber.alternate;
      formFiber !== null && (formFiber.memoizedState = existingStateHook);
      return existingStateHook;
    }
    function requestFormReset$1(formFiber) {
      var stateHook = ensureFormComponentIsStateful(formFiber);
      stateHook.next === null && (stateHook = formFiber.alternate.memoizedState);
      dispatchSetStateInternal(formFiber, stateHook.next.queue, {}, requestUpdateLane());
    }
    function useHostTransitionStatus() {
      return readContext(HostTransitionContext);
    }
    function updateId() {
      return updateWorkInProgressHook().memoizedState;
    }
    function updateRefresh() {
      return updateWorkInProgressHook().memoizedState;
    }
    function refreshCache(fiber) {
      for (var provider = fiber.return;provider !== null; ) {
        switch (provider.tag) {
          case 24:
          case 3:
            var lane = requestUpdateLane();
            fiber = createUpdate(lane);
            var root$69 = enqueueUpdate(provider, fiber, lane);
            root$69 !== null && (scheduleUpdateOnFiber(root$69, provider, lane), entangleTransitions(root$69, provider, lane));
            provider = { cache: createCache() };
            fiber.payload = provider;
            return;
        }
        provider = provider.return;
      }
    }
    function dispatchReducerAction(fiber, queue, action) {
      var lane = requestUpdateLane();
      action = {
        lane,
        revertLane: 0,
        gesture: null,
        action,
        hasEagerState: false,
        eagerState: null,
        next: null
      };
      isRenderPhaseUpdate(fiber) ? enqueueRenderPhaseUpdate(queue, action) : (action = enqueueConcurrentHookUpdate(fiber, queue, action, lane), action !== null && (scheduleUpdateOnFiber(action, fiber, lane), entangleTransitionUpdate(action, queue, lane)));
    }
    function dispatchSetState(fiber, queue, action) {
      var lane = requestUpdateLane();
      dispatchSetStateInternal(fiber, queue, action, lane);
    }
    function dispatchSetStateInternal(fiber, queue, action, lane) {
      var update = {
        lane,
        revertLane: 0,
        gesture: null,
        action,
        hasEagerState: false,
        eagerState: null,
        next: null
      };
      if (isRenderPhaseUpdate(fiber))
        enqueueRenderPhaseUpdate(queue, update);
      else {
        var alternate = fiber.alternate;
        if (fiber.lanes === 0 && (alternate === null || alternate.lanes === 0) && (alternate = queue.lastRenderedReducer, alternate !== null))
          try {
            var currentState = queue.lastRenderedState, eagerState = alternate(currentState, action);
            update.hasEagerState = true;
            update.eagerState = eagerState;
            if (objectIs(eagerState, currentState))
              return enqueueUpdate$1(fiber, queue, update, 0), workInProgressRoot === null && finishQueueingConcurrentUpdates(), false;
          } catch (error) {} finally {}
        action = enqueueConcurrentHookUpdate(fiber, queue, update, lane);
        if (action !== null)
          return scheduleUpdateOnFiber(action, fiber, lane), entangleTransitionUpdate(action, queue, lane), true;
      }
      return false;
    }
    function dispatchOptimisticSetState(fiber, throwIfDuringRender, queue, action) {
      action = {
        lane: 2,
        revertLane: requestTransitionLane(),
        gesture: null,
        action,
        hasEagerState: false,
        eagerState: null,
        next: null
      };
      if (isRenderPhaseUpdate(fiber)) {
        if (throwIfDuringRender)
          throw Error(formatProdErrorMessage(479));
      } else
        throwIfDuringRender = enqueueConcurrentHookUpdate(fiber, queue, action, 2), throwIfDuringRender !== null && scheduleUpdateOnFiber(throwIfDuringRender, fiber, 2);
    }
    function isRenderPhaseUpdate(fiber) {
      var alternate = fiber.alternate;
      return fiber === currentlyRenderingFiber || alternate !== null && alternate === currentlyRenderingFiber;
    }
    function enqueueRenderPhaseUpdate(queue, update) {
      didScheduleRenderPhaseUpdateDuringThisPass = didScheduleRenderPhaseUpdate = true;
      var pending = queue.pending;
      pending === null ? update.next = update : (update.next = pending.next, pending.next = update);
      queue.pending = update;
    }
    function entangleTransitionUpdate(root, queue, lane) {
      if ((lane & 4194048) !== 0) {
        var queueLanes = queue.lanes;
        queueLanes &= root.pendingLanes;
        lane |= queueLanes;
        queue.lanes = lane;
        markRootEntangled(root, lane);
      }
    }
    var ContextOnlyDispatcher = {
      readContext,
      use,
      useCallback: throwInvalidHookError,
      useContext: throwInvalidHookError,
      useEffect: throwInvalidHookError,
      useImperativeHandle: throwInvalidHookError,
      useLayoutEffect: throwInvalidHookError,
      useInsertionEffect: throwInvalidHookError,
      useMemo: throwInvalidHookError,
      useReducer: throwInvalidHookError,
      useRef: throwInvalidHookError,
      useState: throwInvalidHookError,
      useDebugValue: throwInvalidHookError,
      useDeferredValue: throwInvalidHookError,
      useTransition: throwInvalidHookError,
      useSyncExternalStore: throwInvalidHookError,
      useId: throwInvalidHookError,
      useHostTransitionStatus: throwInvalidHookError,
      useFormState: throwInvalidHookError,
      useActionState: throwInvalidHookError,
      useOptimistic: throwInvalidHookError,
      useMemoCache: throwInvalidHookError,
      useCacheRefresh: throwInvalidHookError
    };
    ContextOnlyDispatcher.useEffectEvent = throwInvalidHookError;
    var HooksDispatcherOnMount = {
      readContext,
      use,
      useCallback: function(callback, deps) {
        mountWorkInProgressHook().memoizedState = [
          callback,
          deps === undefined ? null : deps
        ];
        return callback;
      },
      useContext: readContext,
      useEffect: mountEffect,
      useImperativeHandle: function(ref, create, deps) {
        deps = deps !== null && deps !== undefined ? deps.concat([ref]) : null;
        mountEffectImpl(4194308, 4, imperativeHandleEffect.bind(null, create, ref), deps);
      },
      useLayoutEffect: function(create, deps) {
        return mountEffectImpl(4194308, 4, create, deps);
      },
      useInsertionEffect: function(create, deps) {
        mountEffectImpl(4, 2, create, deps);
      },
      useMemo: function(nextCreate, deps) {
        var hook = mountWorkInProgressHook();
        deps = deps === undefined ? null : deps;
        var nextValue = nextCreate();
        if (shouldDoubleInvokeUserFnsInHooksDEV) {
          setIsStrictModeForDevtools(true);
          try {
            nextCreate();
          } finally {
            setIsStrictModeForDevtools(false);
          }
        }
        hook.memoizedState = [nextValue, deps];
        return nextValue;
      },
      useReducer: function(reducer, initialArg, init) {
        var hook = mountWorkInProgressHook();
        if (init !== undefined) {
          var initialState = init(initialArg);
          if (shouldDoubleInvokeUserFnsInHooksDEV) {
            setIsStrictModeForDevtools(true);
            try {
              init(initialArg);
            } finally {
              setIsStrictModeForDevtools(false);
            }
          }
        } else
          initialState = initialArg;
        hook.memoizedState = hook.baseState = initialState;
        reducer = {
          pending: null,
          lanes: 0,
          dispatch: null,
          lastRenderedReducer: reducer,
          lastRenderedState: initialState
        };
        hook.queue = reducer;
        reducer = reducer.dispatch = dispatchReducerAction.bind(null, currentlyRenderingFiber, reducer);
        return [hook.memoizedState, reducer];
      },
      useRef: function(initialValue) {
        var hook = mountWorkInProgressHook();
        initialValue = { current: initialValue };
        return hook.memoizedState = initialValue;
      },
      useState: function(initialState) {
        initialState = mountStateImpl(initialState);
        var queue = initialState.queue, dispatch = dispatchSetState.bind(null, currentlyRenderingFiber, queue);
        queue.dispatch = dispatch;
        return [initialState.memoizedState, dispatch];
      },
      useDebugValue: mountDebugValue,
      useDeferredValue: function(value, initialValue) {
        var hook = mountWorkInProgressHook();
        return mountDeferredValueImpl(hook, value, initialValue);
      },
      useTransition: function() {
        var stateHook = mountStateImpl(false);
        stateHook = startTransition.bind(null, currentlyRenderingFiber, stateHook.queue, true, false);
        mountWorkInProgressHook().memoizedState = stateHook;
        return [false, stateHook];
      },
      useSyncExternalStore: function(subscribe, getSnapshot, getServerSnapshot) {
        var fiber = currentlyRenderingFiber, hook = mountWorkInProgressHook();
        if (isHydrating) {
          if (getServerSnapshot === undefined)
            throw Error(formatProdErrorMessage(407));
          getServerSnapshot = getServerSnapshot();
        } else {
          getServerSnapshot = getSnapshot();
          if (workInProgressRoot === null)
            throw Error(formatProdErrorMessage(349));
          (workInProgressRootRenderLanes & 127) !== 0 || pushStoreConsistencyCheck(fiber, getSnapshot, getServerSnapshot);
        }
        hook.memoizedState = getServerSnapshot;
        var inst = { value: getServerSnapshot, getSnapshot };
        hook.queue = inst;
        mountEffect(subscribeToStore.bind(null, fiber, inst, subscribe), [
          subscribe
        ]);
        fiber.flags |= 2048;
        pushSimpleEffect(9, { destroy: undefined }, updateStoreInstance.bind(null, fiber, inst, getServerSnapshot, getSnapshot), null);
        return getServerSnapshot;
      },
      useId: function() {
        var hook = mountWorkInProgressHook(), identifierPrefix = workInProgressRoot.identifierPrefix;
        if (isHydrating) {
          var JSCompiler_inline_result = treeContextOverflow;
          var idWithLeadingBit = treeContextId;
          JSCompiler_inline_result = (idWithLeadingBit & ~(1 << 32 - clz32(idWithLeadingBit) - 1)).toString(32) + JSCompiler_inline_result;
          identifierPrefix = "_" + identifierPrefix + "R_" + JSCompiler_inline_result;
          JSCompiler_inline_result = localIdCounter++;
          0 < JSCompiler_inline_result && (identifierPrefix += "H" + JSCompiler_inline_result.toString(32));
          identifierPrefix += "_";
        } else
          JSCompiler_inline_result = globalClientIdCounter++, identifierPrefix = "_" + identifierPrefix + "r_" + JSCompiler_inline_result.toString(32) + "_";
        return hook.memoizedState = identifierPrefix;
      },
      useHostTransitionStatus,
      useFormState: mountActionState,
      useActionState: mountActionState,
      useOptimistic: function(passthrough) {
        var hook = mountWorkInProgressHook();
        hook.memoizedState = hook.baseState = passthrough;
        var queue = {
          pending: null,
          lanes: 0,
          dispatch: null,
          lastRenderedReducer: null,
          lastRenderedState: null
        };
        hook.queue = queue;
        hook = dispatchOptimisticSetState.bind(null, currentlyRenderingFiber, true, queue);
        queue.dispatch = hook;
        return [passthrough, hook];
      },
      useMemoCache,
      useCacheRefresh: function() {
        return mountWorkInProgressHook().memoizedState = refreshCache.bind(null, currentlyRenderingFiber);
      },
      useEffectEvent: function(callback) {
        var hook = mountWorkInProgressHook(), ref = { impl: callback };
        hook.memoizedState = ref;
        return function() {
          if ((executionContext & 2) !== 0)
            throw Error(formatProdErrorMessage(440));
          return ref.impl.apply(undefined, arguments);
        };
      }
    };
    var HooksDispatcherOnUpdate = {
      readContext,
      use,
      useCallback: updateCallback,
      useContext: readContext,
      useEffect: updateEffect,
      useImperativeHandle: updateImperativeHandle,
      useInsertionEffect: updateInsertionEffect,
      useLayoutEffect: updateLayoutEffect,
      useMemo: updateMemo,
      useReducer: updateReducer,
      useRef: updateRef,
      useState: function() {
        return updateReducer(basicStateReducer);
      },
      useDebugValue: mountDebugValue,
      useDeferredValue: function(value, initialValue) {
        var hook = updateWorkInProgressHook();
        return updateDeferredValueImpl(hook, currentHook.memoizedState, value, initialValue);
      },
      useTransition: function() {
        var booleanOrThenable = updateReducer(basicStateReducer)[0], start = updateWorkInProgressHook().memoizedState;
        return [
          typeof booleanOrThenable === "boolean" ? booleanOrThenable : useThenable(booleanOrThenable),
          start
        ];
      },
      useSyncExternalStore: updateSyncExternalStore,
      useId: updateId,
      useHostTransitionStatus,
      useFormState: updateActionState,
      useActionState: updateActionState,
      useOptimistic: function(passthrough, reducer) {
        var hook = updateWorkInProgressHook();
        return updateOptimisticImpl(hook, currentHook, passthrough, reducer);
      },
      useMemoCache,
      useCacheRefresh: updateRefresh
    };
    HooksDispatcherOnUpdate.useEffectEvent = updateEvent;
    var HooksDispatcherOnRerender = {
      readContext,
      use,
      useCallback: updateCallback,
      useContext: readContext,
      useEffect: updateEffect,
      useImperativeHandle: updateImperativeHandle,
      useInsertionEffect: updateInsertionEffect,
      useLayoutEffect: updateLayoutEffect,
      useMemo: updateMemo,
      useReducer: rerenderReducer,
      useRef: updateRef,
      useState: function() {
        return rerenderReducer(basicStateReducer);
      },
      useDebugValue: mountDebugValue,
      useDeferredValue: function(value, initialValue) {
        var hook = updateWorkInProgressHook();
        return currentHook === null ? mountDeferredValueImpl(hook, value, initialValue) : updateDeferredValueImpl(hook, currentHook.memoizedState, value, initialValue);
      },
      useTransition: function() {
        var booleanOrThenable = rerenderReducer(basicStateReducer)[0], start = updateWorkInProgressHook().memoizedState;
        return [
          typeof booleanOrThenable === "boolean" ? booleanOrThenable : useThenable(booleanOrThenable),
          start
        ];
      },
      useSyncExternalStore: updateSyncExternalStore,
      useId: updateId,
      useHostTransitionStatus,
      useFormState: rerenderActionState,
      useActionState: rerenderActionState,
      useOptimistic: function(passthrough, reducer) {
        var hook = updateWorkInProgressHook();
        if (currentHook !== null)
          return updateOptimisticImpl(hook, currentHook, passthrough, reducer);
        hook.baseState = passthrough;
        return [passthrough, hook.queue.dispatch];
      },
      useMemoCache,
      useCacheRefresh: updateRefresh
    };
    HooksDispatcherOnRerender.useEffectEvent = updateEvent;
    function applyDerivedStateFromProps(workInProgress, ctor, getDerivedStateFromProps, nextProps) {
      ctor = workInProgress.memoizedState;
      getDerivedStateFromProps = getDerivedStateFromProps(nextProps, ctor);
      getDerivedStateFromProps = getDerivedStateFromProps === null || getDerivedStateFromProps === undefined ? ctor : assign({}, ctor, getDerivedStateFromProps);
      workInProgress.memoizedState = getDerivedStateFromProps;
      workInProgress.lanes === 0 && (workInProgress.updateQueue.baseState = getDerivedStateFromProps);
    }
    var classComponentUpdater = {
      enqueueSetState: function(inst, payload, callback) {
        inst = inst._reactInternals;
        var lane = requestUpdateLane(), update = createUpdate(lane);
        update.payload = payload;
        callback !== undefined && callback !== null && (update.callback = callback);
        payload = enqueueUpdate(inst, update, lane);
        payload !== null && (scheduleUpdateOnFiber(payload, inst, lane), entangleTransitions(payload, inst, lane));
      },
      enqueueReplaceState: function(inst, payload, callback) {
        inst = inst._reactInternals;
        var lane = requestUpdateLane(), update = createUpdate(lane);
        update.tag = 1;
        update.payload = payload;
        callback !== undefined && callback !== null && (update.callback = callback);
        payload = enqueueUpdate(inst, update, lane);
        payload !== null && (scheduleUpdateOnFiber(payload, inst, lane), entangleTransitions(payload, inst, lane));
      },
      enqueueForceUpdate: function(inst, callback) {
        inst = inst._reactInternals;
        var lane = requestUpdateLane(), update = createUpdate(lane);
        update.tag = 2;
        callback !== undefined && callback !== null && (update.callback = callback);
        callback = enqueueUpdate(inst, update, lane);
        callback !== null && (scheduleUpdateOnFiber(callback, inst, lane), entangleTransitions(callback, inst, lane));
      }
    };
    function checkShouldComponentUpdate(workInProgress, ctor, oldProps, newProps, oldState, newState, nextContext) {
      workInProgress = workInProgress.stateNode;
      return typeof workInProgress.shouldComponentUpdate === "function" ? workInProgress.shouldComponentUpdate(newProps, newState, nextContext) : ctor.prototype && ctor.prototype.isPureReactComponent ? !shallowEqual(oldProps, newProps) || !shallowEqual(oldState, newState) : true;
    }
    function callComponentWillReceiveProps(workInProgress, instance, newProps, nextContext) {
      workInProgress = instance.state;
      typeof instance.componentWillReceiveProps === "function" && instance.componentWillReceiveProps(newProps, nextContext);
      typeof instance.UNSAFE_componentWillReceiveProps === "function" && instance.UNSAFE_componentWillReceiveProps(newProps, nextContext);
      instance.state !== workInProgress && classComponentUpdater.enqueueReplaceState(instance, instance.state, null);
    }
    function resolveClassComponentProps(Component, baseProps) {
      var newProps = baseProps;
      if ("ref" in baseProps) {
        newProps = {};
        for (var propName in baseProps)
          propName !== "ref" && (newProps[propName] = baseProps[propName]);
      }
      if (Component = Component.defaultProps) {
        newProps === baseProps && (newProps = assign({}, newProps));
        for (var propName$73 in Component)
          newProps[propName$73] === undefined && (newProps[propName$73] = Component[propName$73]);
      }
      return newProps;
    }
    function defaultOnUncaughtError(error) {
      reportGlobalError(error);
    }
    function defaultOnCaughtError(error) {
      console.error(error);
    }
    function defaultOnRecoverableError(error) {
      reportGlobalError(error);
    }
    function logUncaughtError(root, errorInfo) {
      try {
        var onUncaughtError = root.onUncaughtError;
        onUncaughtError(errorInfo.value, { componentStack: errorInfo.stack });
      } catch (e$74) {
        setTimeout(function() {
          throw e$74;
        });
      }
    }
    function logCaughtError(root, boundary, errorInfo) {
      try {
        var onCaughtError = root.onCaughtError;
        onCaughtError(errorInfo.value, {
          componentStack: errorInfo.stack,
          errorBoundary: boundary.tag === 1 ? boundary.stateNode : null
        });
      } catch (e$75) {
        setTimeout(function() {
          throw e$75;
        });
      }
    }
    function createRootErrorUpdate(root, errorInfo, lane) {
      lane = createUpdate(lane);
      lane.tag = 3;
      lane.payload = { element: null };
      lane.callback = function() {
        logUncaughtError(root, errorInfo);
      };
      return lane;
    }
    function createClassErrorUpdate(lane) {
      lane = createUpdate(lane);
      lane.tag = 3;
      return lane;
    }
    function initializeClassErrorUpdate(update, root, fiber, errorInfo) {
      var getDerivedStateFromError = fiber.type.getDerivedStateFromError;
      if (typeof getDerivedStateFromError === "function") {
        var error = errorInfo.value;
        update.payload = function() {
          return getDerivedStateFromError(error);
        };
        update.callback = function() {
          logCaughtError(root, fiber, errorInfo);
        };
      }
      var inst = fiber.stateNode;
      inst !== null && typeof inst.componentDidCatch === "function" && (update.callback = function() {
        logCaughtError(root, fiber, errorInfo);
        typeof getDerivedStateFromError !== "function" && (legacyErrorBoundariesThatAlreadyFailed === null ? legacyErrorBoundariesThatAlreadyFailed = new Set([this]) : legacyErrorBoundariesThatAlreadyFailed.add(this));
        var stack = errorInfo.stack;
        this.componentDidCatch(errorInfo.value, {
          componentStack: stack !== null ? stack : ""
        });
      });
    }
    function throwException(root, returnFiber, sourceFiber, value, rootRenderLanes) {
      sourceFiber.flags |= 32768;
      if (value !== null && typeof value === "object" && typeof value.then === "function") {
        returnFiber = sourceFiber.alternate;
        returnFiber !== null && propagateParentContextChanges(returnFiber, sourceFiber, rootRenderLanes, true);
        sourceFiber = suspenseHandlerStackCursor.current;
        if (sourceFiber !== null) {
          switch (sourceFiber.tag) {
            case 31:
            case 13:
              return shellBoundary === null ? renderDidSuspendDelayIfPossible() : sourceFiber.alternate === null && workInProgressRootExitStatus === 0 && (workInProgressRootExitStatus = 3), sourceFiber.flags &= -257, sourceFiber.flags |= 65536, sourceFiber.lanes = rootRenderLanes, value === noopSuspenseyCommitThenable ? sourceFiber.flags |= 16384 : (returnFiber = sourceFiber.updateQueue, returnFiber === null ? sourceFiber.updateQueue = new Set([value]) : returnFiber.add(value), attachPingListener(root, value, rootRenderLanes)), false;
            case 22:
              return sourceFiber.flags |= 65536, value === noopSuspenseyCommitThenable ? sourceFiber.flags |= 16384 : (returnFiber = sourceFiber.updateQueue, returnFiber === null ? (returnFiber = {
                transitions: null,
                markerInstances: null,
                retryQueue: new Set([value])
              }, sourceFiber.updateQueue = returnFiber) : (sourceFiber = returnFiber.retryQueue, sourceFiber === null ? returnFiber.retryQueue = new Set([value]) : sourceFiber.add(value)), attachPingListener(root, value, rootRenderLanes)), false;
          }
          throw Error(formatProdErrorMessage(435, sourceFiber.tag));
        }
        attachPingListener(root, value, rootRenderLanes);
        renderDidSuspendDelayIfPossible();
        return false;
      }
      if (isHydrating)
        return returnFiber = suspenseHandlerStackCursor.current, returnFiber !== null ? ((returnFiber.flags & 65536) === 0 && (returnFiber.flags |= 256), returnFiber.flags |= 65536, returnFiber.lanes = rootRenderLanes, value !== HydrationMismatchException && (root = Error(formatProdErrorMessage(422), { cause: value }), queueHydrationError(createCapturedValueAtFiber(root, sourceFiber)))) : (value !== HydrationMismatchException && (returnFiber = Error(formatProdErrorMessage(423), {
          cause: value
        }), queueHydrationError(createCapturedValueAtFiber(returnFiber, sourceFiber))), root = root.current.alternate, root.flags |= 65536, rootRenderLanes &= -rootRenderLanes, root.lanes |= rootRenderLanes, value = createCapturedValueAtFiber(value, sourceFiber), rootRenderLanes = createRootErrorUpdate(root.stateNode, value, rootRenderLanes), enqueueCapturedUpdate(root, rootRenderLanes), workInProgressRootExitStatus !== 4 && (workInProgressRootExitStatus = 2)), false;
      var wrapperError = Error(formatProdErrorMessage(520), { cause: value });
      wrapperError = createCapturedValueAtFiber(wrapperError, sourceFiber);
      workInProgressRootConcurrentErrors === null ? workInProgressRootConcurrentErrors = [wrapperError] : workInProgressRootConcurrentErrors.push(wrapperError);
      workInProgressRootExitStatus !== 4 && (workInProgressRootExitStatus = 2);
      if (returnFiber === null)
        return true;
      value = createCapturedValueAtFiber(value, sourceFiber);
      sourceFiber = returnFiber;
      do {
        switch (sourceFiber.tag) {
          case 3:
            return sourceFiber.flags |= 65536, root = rootRenderLanes & -rootRenderLanes, sourceFiber.lanes |= root, root = createRootErrorUpdate(sourceFiber.stateNode, value, root), enqueueCapturedUpdate(sourceFiber, root), false;
          case 1:
            if (returnFiber = sourceFiber.type, wrapperError = sourceFiber.stateNode, (sourceFiber.flags & 128) === 0 && (typeof returnFiber.getDerivedStateFromError === "function" || wrapperError !== null && typeof wrapperError.componentDidCatch === "function" && (legacyErrorBoundariesThatAlreadyFailed === null || !legacyErrorBoundariesThatAlreadyFailed.has(wrapperError))))
              return sourceFiber.flags |= 65536, rootRenderLanes &= -rootRenderLanes, sourceFiber.lanes |= rootRenderLanes, rootRenderLanes = createClassErrorUpdate(rootRenderLanes), initializeClassErrorUpdate(rootRenderLanes, root, sourceFiber, value), enqueueCapturedUpdate(sourceFiber, rootRenderLanes), false;
        }
        sourceFiber = sourceFiber.return;
      } while (sourceFiber !== null);
      return false;
    }
    var SelectiveHydrationException = Error(formatProdErrorMessage(461));
    var didReceiveUpdate = false;
    function reconcileChildren(current, workInProgress, nextChildren, renderLanes) {
      workInProgress.child = current === null ? mountChildFibers(workInProgress, null, nextChildren, renderLanes) : reconcileChildFibers(workInProgress, current.child, nextChildren, renderLanes);
    }
    function updateForwardRef(current, workInProgress, Component, nextProps, renderLanes) {
      Component = Component.render;
      var ref = workInProgress.ref;
      if ("ref" in nextProps) {
        var propsWithoutRef = {};
        for (var key in nextProps)
          key !== "ref" && (propsWithoutRef[key] = nextProps[key]);
      } else
        propsWithoutRef = nextProps;
      prepareToReadContext(workInProgress);
      nextProps = renderWithHooks(current, workInProgress, Component, propsWithoutRef, ref, renderLanes);
      key = checkDidRenderIdHook();
      if (current !== null && !didReceiveUpdate)
        return bailoutHooks(current, workInProgress, renderLanes), bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
      isHydrating && key && pushMaterializedTreeId(workInProgress);
      workInProgress.flags |= 1;
      reconcileChildren(current, workInProgress, nextProps, renderLanes);
      return workInProgress.child;
    }
    function updateMemoComponent(current, workInProgress, Component, nextProps, renderLanes) {
      if (current === null) {
        var type = Component.type;
        if (typeof type === "function" && !shouldConstruct(type) && type.defaultProps === undefined && Component.compare === null)
          return workInProgress.tag = 15, workInProgress.type = type, updateSimpleMemoComponent(current, workInProgress, type, nextProps, renderLanes);
        current = createFiberFromTypeAndProps(Component.type, null, nextProps, workInProgress, workInProgress.mode, renderLanes);
        current.ref = workInProgress.ref;
        current.return = workInProgress;
        return workInProgress.child = current;
      }
      type = current.child;
      if (!checkScheduledUpdateOrContext(current, renderLanes)) {
        var prevProps = type.memoizedProps;
        Component = Component.compare;
        Component = Component !== null ? Component : shallowEqual;
        if (Component(prevProps, nextProps) && current.ref === workInProgress.ref)
          return bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
      }
      workInProgress.flags |= 1;
      current = createWorkInProgress(type, nextProps);
      current.ref = workInProgress.ref;
      current.return = workInProgress;
      return workInProgress.child = current;
    }
    function updateSimpleMemoComponent(current, workInProgress, Component, nextProps, renderLanes) {
      if (current !== null) {
        var prevProps = current.memoizedProps;
        if (shallowEqual(prevProps, nextProps) && current.ref === workInProgress.ref)
          if (didReceiveUpdate = false, workInProgress.pendingProps = nextProps = prevProps, checkScheduledUpdateOrContext(current, renderLanes))
            (current.flags & 131072) !== 0 && (didReceiveUpdate = true);
          else
            return workInProgress.lanes = current.lanes, bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
      }
      return updateFunctionComponent(current, workInProgress, Component, nextProps, renderLanes);
    }
    function updateOffscreenComponent(current, workInProgress, renderLanes, nextProps) {
      var nextChildren = nextProps.children, prevState = current !== null ? current.memoizedState : null;
      current === null && workInProgress.stateNode === null && (workInProgress.stateNode = {
        _visibility: 1,
        _pendingMarkers: null,
        _retryCache: null,
        _transitions: null
      });
      if (nextProps.mode === "hidden") {
        if ((workInProgress.flags & 128) !== 0) {
          prevState = prevState !== null ? prevState.baseLanes | renderLanes : renderLanes;
          if (current !== null) {
            nextProps = workInProgress.child = current.child;
            for (nextChildren = 0;nextProps !== null; )
              nextChildren = nextChildren | nextProps.lanes | nextProps.childLanes, nextProps = nextProps.sibling;
            nextProps = nextChildren & ~prevState;
          } else
            nextProps = 0, workInProgress.child = null;
          return deferHiddenOffscreenComponent(current, workInProgress, prevState, renderLanes, nextProps);
        }
        if ((renderLanes & 536870912) !== 0)
          workInProgress.memoizedState = { baseLanes: 0, cachePool: null }, current !== null && pushTransition(workInProgress, prevState !== null ? prevState.cachePool : null), prevState !== null ? pushHiddenContext(workInProgress, prevState) : reuseHiddenContextOnStack(), pushOffscreenSuspenseHandler(workInProgress);
        else
          return nextProps = workInProgress.lanes = 536870912, deferHiddenOffscreenComponent(current, workInProgress, prevState !== null ? prevState.baseLanes | renderLanes : renderLanes, renderLanes, nextProps);
      } else
        prevState !== null ? (pushTransition(workInProgress, prevState.cachePool), pushHiddenContext(workInProgress, prevState), reuseSuspenseHandlerOnStack(workInProgress), workInProgress.memoizedState = null) : (current !== null && pushTransition(workInProgress, null), reuseHiddenContextOnStack(), reuseSuspenseHandlerOnStack(workInProgress));
      reconcileChildren(current, workInProgress, nextChildren, renderLanes);
      return workInProgress.child;
    }
    function bailoutOffscreenComponent(current, workInProgress) {
      current !== null && current.tag === 22 || workInProgress.stateNode !== null || (workInProgress.stateNode = {
        _visibility: 1,
        _pendingMarkers: null,
        _retryCache: null,
        _transitions: null
      });
      return workInProgress.sibling;
    }
    function deferHiddenOffscreenComponent(current, workInProgress, nextBaseLanes, renderLanes, remainingChildLanes) {
      var JSCompiler_inline_result = peekCacheFromPool();
      JSCompiler_inline_result = JSCompiler_inline_result === null ? null : { parent: CacheContext._currentValue, pool: JSCompiler_inline_result };
      workInProgress.memoizedState = {
        baseLanes: nextBaseLanes,
        cachePool: JSCompiler_inline_result
      };
      current !== null && pushTransition(workInProgress, null);
      reuseHiddenContextOnStack();
      pushOffscreenSuspenseHandler(workInProgress);
      current !== null && propagateParentContextChanges(current, workInProgress, renderLanes, true);
      workInProgress.childLanes = remainingChildLanes;
      return null;
    }
    function mountActivityChildren(workInProgress, nextProps) {
      nextProps = mountWorkInProgressOffscreenFiber({ mode: nextProps.mode, children: nextProps.children }, workInProgress.mode);
      nextProps.ref = workInProgress.ref;
      workInProgress.child = nextProps;
      nextProps.return = workInProgress;
      return nextProps;
    }
    function retryActivityComponentWithoutHydrating(current, workInProgress, renderLanes) {
      reconcileChildFibers(workInProgress, current.child, null, renderLanes);
      current = mountActivityChildren(workInProgress, workInProgress.pendingProps);
      current.flags |= 2;
      popSuspenseHandler(workInProgress);
      workInProgress.memoizedState = null;
      return current;
    }
    function updateActivityComponent(current, workInProgress, renderLanes) {
      var nextProps = workInProgress.pendingProps, didSuspend = (workInProgress.flags & 128) !== 0;
      workInProgress.flags &= -129;
      if (current === null) {
        if (isHydrating) {
          if (nextProps.mode === "hidden")
            return current = mountActivityChildren(workInProgress, nextProps), workInProgress.lanes = 536870912, bailoutOffscreenComponent(null, current);
          pushDehydratedActivitySuspenseHandler(workInProgress);
          (current = nextHydratableInstance) ? (current = canHydrateHydrationBoundary(current, rootOrSingletonContext), current = current !== null && current.data === "&" ? current : null, current !== null && (workInProgress.memoizedState = {
            dehydrated: current,
            treeContext: treeContextProvider !== null ? { id: treeContextId, overflow: treeContextOverflow } : null,
            retryLane: 536870912,
            hydrationErrors: null
          }, renderLanes = createFiberFromDehydratedFragment(current), renderLanes.return = workInProgress, workInProgress.child = renderLanes, hydrationParentFiber = workInProgress, nextHydratableInstance = null)) : current = null;
          if (current === null)
            throw throwOnHydrationMismatch(workInProgress);
          workInProgress.lanes = 536870912;
          return null;
        }
        return mountActivityChildren(workInProgress, nextProps);
      }
      var prevState = current.memoizedState;
      if (prevState !== null) {
        var dehydrated = prevState.dehydrated;
        pushDehydratedActivitySuspenseHandler(workInProgress);
        if (didSuspend)
          if (workInProgress.flags & 256)
            workInProgress.flags &= -257, workInProgress = retryActivityComponentWithoutHydrating(current, workInProgress, renderLanes);
          else if (workInProgress.memoizedState !== null)
            workInProgress.child = current.child, workInProgress.flags |= 128, workInProgress = null;
          else
            throw Error(formatProdErrorMessage(558));
        else if (didReceiveUpdate || propagateParentContextChanges(current, workInProgress, renderLanes, false), didSuspend = (renderLanes & current.childLanes) !== 0, didReceiveUpdate || didSuspend) {
          nextProps = workInProgressRoot;
          if (nextProps !== null && (dehydrated = getBumpedLaneForHydration(nextProps, renderLanes), dehydrated !== 0 && dehydrated !== prevState.retryLane))
            throw prevState.retryLane = dehydrated, enqueueConcurrentRenderForLane(current, dehydrated), scheduleUpdateOnFiber(nextProps, current, dehydrated), SelectiveHydrationException;
          renderDidSuspendDelayIfPossible();
          workInProgress = retryActivityComponentWithoutHydrating(current, workInProgress, renderLanes);
        } else
          current = prevState.treeContext, nextHydratableInstance = getNextHydratable(dehydrated.nextSibling), hydrationParentFiber = workInProgress, isHydrating = true, hydrationErrors = null, rootOrSingletonContext = false, current !== null && restoreSuspendedTreeContext(workInProgress, current), workInProgress = mountActivityChildren(workInProgress, nextProps), workInProgress.flags |= 4096;
        return workInProgress;
      }
      current = createWorkInProgress(current.child, {
        mode: nextProps.mode,
        children: nextProps.children
      });
      current.ref = workInProgress.ref;
      workInProgress.child = current;
      current.return = workInProgress;
      return current;
    }
    function markRef(current, workInProgress) {
      var ref = workInProgress.ref;
      if (ref === null)
        current !== null && current.ref !== null && (workInProgress.flags |= 4194816);
      else {
        if (typeof ref !== "function" && typeof ref !== "object")
          throw Error(formatProdErrorMessage(284));
        if (current === null || current.ref !== ref)
          workInProgress.flags |= 4194816;
      }
    }
    function updateFunctionComponent(current, workInProgress, Component, nextProps, renderLanes) {
      prepareToReadContext(workInProgress);
      Component = renderWithHooks(current, workInProgress, Component, nextProps, undefined, renderLanes);
      nextProps = checkDidRenderIdHook();
      if (current !== null && !didReceiveUpdate)
        return bailoutHooks(current, workInProgress, renderLanes), bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
      isHydrating && nextProps && pushMaterializedTreeId(workInProgress);
      workInProgress.flags |= 1;
      reconcileChildren(current, workInProgress, Component, renderLanes);
      return workInProgress.child;
    }
    function replayFunctionComponent(current, workInProgress, nextProps, Component, secondArg, renderLanes) {
      prepareToReadContext(workInProgress);
      workInProgress.updateQueue = null;
      nextProps = renderWithHooksAgain(workInProgress, Component, nextProps, secondArg);
      finishRenderingHooks(current);
      Component = checkDidRenderIdHook();
      if (current !== null && !didReceiveUpdate)
        return bailoutHooks(current, workInProgress, renderLanes), bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
      isHydrating && Component && pushMaterializedTreeId(workInProgress);
      workInProgress.flags |= 1;
      reconcileChildren(current, workInProgress, nextProps, renderLanes);
      return workInProgress.child;
    }
    function updateClassComponent(current, workInProgress, Component, nextProps, renderLanes) {
      prepareToReadContext(workInProgress);
      if (workInProgress.stateNode === null) {
        var context = emptyContextObject, contextType = Component.contextType;
        typeof contextType === "object" && contextType !== null && (context = readContext(contextType));
        context = new Component(nextProps, context);
        workInProgress.memoizedState = context.state !== null && context.state !== undefined ? context.state : null;
        context.updater = classComponentUpdater;
        workInProgress.stateNode = context;
        context._reactInternals = workInProgress;
        context = workInProgress.stateNode;
        context.props = nextProps;
        context.state = workInProgress.memoizedState;
        context.refs = {};
        initializeUpdateQueue(workInProgress);
        contextType = Component.contextType;
        context.context = typeof contextType === "object" && contextType !== null ? readContext(contextType) : emptyContextObject;
        context.state = workInProgress.memoizedState;
        contextType = Component.getDerivedStateFromProps;
        typeof contextType === "function" && (applyDerivedStateFromProps(workInProgress, Component, contextType, nextProps), context.state = workInProgress.memoizedState);
        typeof Component.getDerivedStateFromProps === "function" || typeof context.getSnapshotBeforeUpdate === "function" || typeof context.UNSAFE_componentWillMount !== "function" && typeof context.componentWillMount !== "function" || (contextType = context.state, typeof context.componentWillMount === "function" && context.componentWillMount(), typeof context.UNSAFE_componentWillMount === "function" && context.UNSAFE_componentWillMount(), contextType !== context.state && classComponentUpdater.enqueueReplaceState(context, context.state, null), processUpdateQueue(workInProgress, nextProps, context, renderLanes), suspendIfUpdateReadFromEntangledAsyncAction(), context.state = workInProgress.memoizedState);
        typeof context.componentDidMount === "function" && (workInProgress.flags |= 4194308);
        nextProps = true;
      } else if (current === null) {
        context = workInProgress.stateNode;
        var unresolvedOldProps = workInProgress.memoizedProps, oldProps = resolveClassComponentProps(Component, unresolvedOldProps);
        context.props = oldProps;
        var oldContext = context.context, contextType$jscomp$0 = Component.contextType;
        contextType = emptyContextObject;
        typeof contextType$jscomp$0 === "object" && contextType$jscomp$0 !== null && (contextType = readContext(contextType$jscomp$0));
        var getDerivedStateFromProps = Component.getDerivedStateFromProps;
        contextType$jscomp$0 = typeof getDerivedStateFromProps === "function" || typeof context.getSnapshotBeforeUpdate === "function";
        unresolvedOldProps = workInProgress.pendingProps !== unresolvedOldProps;
        contextType$jscomp$0 || typeof context.UNSAFE_componentWillReceiveProps !== "function" && typeof context.componentWillReceiveProps !== "function" || (unresolvedOldProps || oldContext !== contextType) && callComponentWillReceiveProps(workInProgress, context, nextProps, contextType);
        hasForceUpdate = false;
        var oldState = workInProgress.memoizedState;
        context.state = oldState;
        processUpdateQueue(workInProgress, nextProps, context, renderLanes);
        suspendIfUpdateReadFromEntangledAsyncAction();
        oldContext = workInProgress.memoizedState;
        unresolvedOldProps || oldState !== oldContext || hasForceUpdate ? (typeof getDerivedStateFromProps === "function" && (applyDerivedStateFromProps(workInProgress, Component, getDerivedStateFromProps, nextProps), oldContext = workInProgress.memoizedState), (oldProps = hasForceUpdate || checkShouldComponentUpdate(workInProgress, Component, oldProps, nextProps, oldState, oldContext, contextType)) ? (contextType$jscomp$0 || typeof context.UNSAFE_componentWillMount !== "function" && typeof context.componentWillMount !== "function" || (typeof context.componentWillMount === "function" && context.componentWillMount(), typeof context.UNSAFE_componentWillMount === "function" && context.UNSAFE_componentWillMount()), typeof context.componentDidMount === "function" && (workInProgress.flags |= 4194308)) : (typeof context.componentDidMount === "function" && (workInProgress.flags |= 4194308), workInProgress.memoizedProps = nextProps, workInProgress.memoizedState = oldContext), context.props = nextProps, context.state = oldContext, context.context = contextType, nextProps = oldProps) : (typeof context.componentDidMount === "function" && (workInProgress.flags |= 4194308), nextProps = false);
      } else {
        context = workInProgress.stateNode;
        cloneUpdateQueue(current, workInProgress);
        contextType = workInProgress.memoizedProps;
        contextType$jscomp$0 = resolveClassComponentProps(Component, contextType);
        context.props = contextType$jscomp$0;
        getDerivedStateFromProps = workInProgress.pendingProps;
        oldState = context.context;
        oldContext = Component.contextType;
        oldProps = emptyContextObject;
        typeof oldContext === "object" && oldContext !== null && (oldProps = readContext(oldContext));
        unresolvedOldProps = Component.getDerivedStateFromProps;
        (oldContext = typeof unresolvedOldProps === "function" || typeof context.getSnapshotBeforeUpdate === "function") || typeof context.UNSAFE_componentWillReceiveProps !== "function" && typeof context.componentWillReceiveProps !== "function" || (contextType !== getDerivedStateFromProps || oldState !== oldProps) && callComponentWillReceiveProps(workInProgress, context, nextProps, oldProps);
        hasForceUpdate = false;
        oldState = workInProgress.memoizedState;
        context.state = oldState;
        processUpdateQueue(workInProgress, nextProps, context, renderLanes);
        suspendIfUpdateReadFromEntangledAsyncAction();
        var newState = workInProgress.memoizedState;
        contextType !== getDerivedStateFromProps || oldState !== newState || hasForceUpdate || current !== null && current.dependencies !== null && checkIfContextChanged(current.dependencies) ? (typeof unresolvedOldProps === "function" && (applyDerivedStateFromProps(workInProgress, Component, unresolvedOldProps, nextProps), newState = workInProgress.memoizedState), (contextType$jscomp$0 = hasForceUpdate || checkShouldComponentUpdate(workInProgress, Component, contextType$jscomp$0, nextProps, oldState, newState, oldProps) || current !== null && current.dependencies !== null && checkIfContextChanged(current.dependencies)) ? (oldContext || typeof context.UNSAFE_componentWillUpdate !== "function" && typeof context.componentWillUpdate !== "function" || (typeof context.componentWillUpdate === "function" && context.componentWillUpdate(nextProps, newState, oldProps), typeof context.UNSAFE_componentWillUpdate === "function" && context.UNSAFE_componentWillUpdate(nextProps, newState, oldProps)), typeof context.componentDidUpdate === "function" && (workInProgress.flags |= 4), typeof context.getSnapshotBeforeUpdate === "function" && (workInProgress.flags |= 1024)) : (typeof context.componentDidUpdate !== "function" || contextType === current.memoizedProps && oldState === current.memoizedState || (workInProgress.flags |= 4), typeof context.getSnapshotBeforeUpdate !== "function" || contextType === current.memoizedProps && oldState === current.memoizedState || (workInProgress.flags |= 1024), workInProgress.memoizedProps = nextProps, workInProgress.memoizedState = newState), context.props = nextProps, context.state = newState, context.context = oldProps, nextProps = contextType$jscomp$0) : (typeof context.componentDidUpdate !== "function" || contextType === current.memoizedProps && oldState === current.memoizedState || (workInProgress.flags |= 4), typeof context.getSnapshotBeforeUpdate !== "function" || contextType === current.memoizedProps && oldState === current.memoizedState || (workInProgress.flags |= 1024), nextProps = false);
      }
      context = nextProps;
      markRef(current, workInProgress);
      nextProps = (workInProgress.flags & 128) !== 0;
      context || nextProps ? (context = workInProgress.stateNode, Component = nextProps && typeof Component.getDerivedStateFromError !== "function" ? null : context.render(), workInProgress.flags |= 1, current !== null && nextProps ? (workInProgress.child = reconcileChildFibers(workInProgress, current.child, null, renderLanes), workInProgress.child = reconcileChildFibers(workInProgress, null, Component, renderLanes)) : reconcileChildren(current, workInProgress, Component, renderLanes), workInProgress.memoizedState = context.state, current = workInProgress.child) : current = bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
      return current;
    }
    function mountHostRootWithoutHydrating(current, workInProgress, nextChildren, renderLanes) {
      resetHydrationState();
      workInProgress.flags |= 256;
      reconcileChildren(current, workInProgress, nextChildren, renderLanes);
      return workInProgress.child;
    }
    var SUSPENDED_MARKER = {
      dehydrated: null,
      treeContext: null,
      retryLane: 0,
      hydrationErrors: null
    };
    function mountSuspenseOffscreenState(renderLanes) {
      return { baseLanes: renderLanes, cachePool: getSuspendedCache() };
    }
    function getRemainingWorkInPrimaryTree(current, primaryTreeDidDefer, renderLanes) {
      current = current !== null ? current.childLanes & ~renderLanes : 0;
      primaryTreeDidDefer && (current |= workInProgressDeferredLane);
      return current;
    }
    function updateSuspenseComponent(current, workInProgress, renderLanes) {
      var nextProps = workInProgress.pendingProps, showFallback = false, didSuspend = (workInProgress.flags & 128) !== 0, JSCompiler_temp;
      (JSCompiler_temp = didSuspend) || (JSCompiler_temp = current !== null && current.memoizedState === null ? false : (suspenseStackCursor.current & 2) !== 0);
      JSCompiler_temp && (showFallback = true, workInProgress.flags &= -129);
      JSCompiler_temp = (workInProgress.flags & 32) !== 0;
      workInProgress.flags &= -33;
      if (current === null) {
        if (isHydrating) {
          showFallback ? pushPrimaryTreeSuspenseHandler(workInProgress) : reuseSuspenseHandlerOnStack(workInProgress);
          (current = nextHydratableInstance) ? (current = canHydrateHydrationBoundary(current, rootOrSingletonContext), current = current !== null && current.data !== "&" ? current : null, current !== null && (workInProgress.memoizedState = {
            dehydrated: current,
            treeContext: treeContextProvider !== null ? { id: treeContextId, overflow: treeContextOverflow } : null,
            retryLane: 536870912,
            hydrationErrors: null
          }, renderLanes = createFiberFromDehydratedFragment(current), renderLanes.return = workInProgress, workInProgress.child = renderLanes, hydrationParentFiber = workInProgress, nextHydratableInstance = null)) : current = null;
          if (current === null)
            throw throwOnHydrationMismatch(workInProgress);
          isSuspenseInstanceFallback(current) ? workInProgress.lanes = 32 : workInProgress.lanes = 536870912;
          return null;
        }
        var nextPrimaryChildren = nextProps.children;
        nextProps = nextProps.fallback;
        if (showFallback)
          return reuseSuspenseHandlerOnStack(workInProgress), showFallback = workInProgress.mode, nextPrimaryChildren = mountWorkInProgressOffscreenFiber({ mode: "hidden", children: nextPrimaryChildren }, showFallback), nextProps = createFiberFromFragment(nextProps, showFallback, renderLanes, null), nextPrimaryChildren.return = workInProgress, nextProps.return = workInProgress, nextPrimaryChildren.sibling = nextProps, workInProgress.child = nextPrimaryChildren, nextProps = workInProgress.child, nextProps.memoizedState = mountSuspenseOffscreenState(renderLanes), nextProps.childLanes = getRemainingWorkInPrimaryTree(current, JSCompiler_temp, renderLanes), workInProgress.memoizedState = SUSPENDED_MARKER, bailoutOffscreenComponent(null, nextProps);
        pushPrimaryTreeSuspenseHandler(workInProgress);
        return mountSuspensePrimaryChildren(workInProgress, nextPrimaryChildren);
      }
      var prevState = current.memoizedState;
      if (prevState !== null && (nextPrimaryChildren = prevState.dehydrated, nextPrimaryChildren !== null)) {
        if (didSuspend)
          workInProgress.flags & 256 ? (pushPrimaryTreeSuspenseHandler(workInProgress), workInProgress.flags &= -257, workInProgress = retrySuspenseComponentWithoutHydrating(current, workInProgress, renderLanes)) : workInProgress.memoizedState !== null ? (reuseSuspenseHandlerOnStack(workInProgress), workInProgress.child = current.child, workInProgress.flags |= 128, workInProgress = null) : (reuseSuspenseHandlerOnStack(workInProgress), nextPrimaryChildren = nextProps.fallback, showFallback = workInProgress.mode, nextProps = mountWorkInProgressOffscreenFiber({ mode: "visible", children: nextProps.children }, showFallback), nextPrimaryChildren = createFiberFromFragment(nextPrimaryChildren, showFallback, renderLanes, null), nextPrimaryChildren.flags |= 2, nextProps.return = workInProgress, nextPrimaryChildren.return = workInProgress, nextProps.sibling = nextPrimaryChildren, workInProgress.child = nextProps, reconcileChildFibers(workInProgress, current.child, null, renderLanes), nextProps = workInProgress.child, nextProps.memoizedState = mountSuspenseOffscreenState(renderLanes), nextProps.childLanes = getRemainingWorkInPrimaryTree(current, JSCompiler_temp, renderLanes), workInProgress.memoizedState = SUSPENDED_MARKER, workInProgress = bailoutOffscreenComponent(null, nextProps));
        else if (pushPrimaryTreeSuspenseHandler(workInProgress), isSuspenseInstanceFallback(nextPrimaryChildren)) {
          JSCompiler_temp = nextPrimaryChildren.nextSibling && nextPrimaryChildren.nextSibling.dataset;
          if (JSCompiler_temp)
            var digest = JSCompiler_temp.dgst;
          JSCompiler_temp = digest;
          nextProps = Error(formatProdErrorMessage(419));
          nextProps.stack = "";
          nextProps.digest = JSCompiler_temp;
          queueHydrationError({ value: nextProps, source: null, stack: null });
          workInProgress = retrySuspenseComponentWithoutHydrating(current, workInProgress, renderLanes);
        } else if (didReceiveUpdate || propagateParentContextChanges(current, workInProgress, renderLanes, false), JSCompiler_temp = (renderLanes & current.childLanes) !== 0, didReceiveUpdate || JSCompiler_temp) {
          JSCompiler_temp = workInProgressRoot;
          if (JSCompiler_temp !== null && (nextProps = getBumpedLaneForHydration(JSCompiler_temp, renderLanes), nextProps !== 0 && nextProps !== prevState.retryLane))
            throw prevState.retryLane = nextProps, enqueueConcurrentRenderForLane(current, nextProps), scheduleUpdateOnFiber(JSCompiler_temp, current, nextProps), SelectiveHydrationException;
          isSuspenseInstancePending(nextPrimaryChildren) || renderDidSuspendDelayIfPossible();
          workInProgress = retrySuspenseComponentWithoutHydrating(current, workInProgress, renderLanes);
        } else
          isSuspenseInstancePending(nextPrimaryChildren) ? (workInProgress.flags |= 192, workInProgress.child = current.child, workInProgress = null) : (current = prevState.treeContext, nextHydratableInstance = getNextHydratable(nextPrimaryChildren.nextSibling), hydrationParentFiber = workInProgress, isHydrating = true, hydrationErrors = null, rootOrSingletonContext = false, current !== null && restoreSuspendedTreeContext(workInProgress, current), workInProgress = mountSuspensePrimaryChildren(workInProgress, nextProps.children), workInProgress.flags |= 4096);
        return workInProgress;
      }
      if (showFallback)
        return reuseSuspenseHandlerOnStack(workInProgress), nextPrimaryChildren = nextProps.fallback, showFallback = workInProgress.mode, prevState = current.child, digest = prevState.sibling, nextProps = createWorkInProgress(prevState, {
          mode: "hidden",
          children: nextProps.children
        }), nextProps.subtreeFlags = prevState.subtreeFlags & 65011712, digest !== null ? nextPrimaryChildren = createWorkInProgress(digest, nextPrimaryChildren) : (nextPrimaryChildren = createFiberFromFragment(nextPrimaryChildren, showFallback, renderLanes, null), nextPrimaryChildren.flags |= 2), nextPrimaryChildren.return = workInProgress, nextProps.return = workInProgress, nextProps.sibling = nextPrimaryChildren, workInProgress.child = nextProps, bailoutOffscreenComponent(null, nextProps), nextProps = workInProgress.child, nextPrimaryChildren = current.child.memoizedState, nextPrimaryChildren === null ? nextPrimaryChildren = mountSuspenseOffscreenState(renderLanes) : (showFallback = nextPrimaryChildren.cachePool, showFallback !== null ? (prevState = CacheContext._currentValue, showFallback = showFallback.parent !== prevState ? { parent: prevState, pool: prevState } : showFallback) : showFallback = getSuspendedCache(), nextPrimaryChildren = {
          baseLanes: nextPrimaryChildren.baseLanes | renderLanes,
          cachePool: showFallback
        }), nextProps.memoizedState = nextPrimaryChildren, nextProps.childLanes = getRemainingWorkInPrimaryTree(current, JSCompiler_temp, renderLanes), workInProgress.memoizedState = SUSPENDED_MARKER, bailoutOffscreenComponent(current.child, nextProps);
      pushPrimaryTreeSuspenseHandler(workInProgress);
      renderLanes = current.child;
      current = renderLanes.sibling;
      renderLanes = createWorkInProgress(renderLanes, {
        mode: "visible",
        children: nextProps.children
      });
      renderLanes.return = workInProgress;
      renderLanes.sibling = null;
      current !== null && (JSCompiler_temp = workInProgress.deletions, JSCompiler_temp === null ? (workInProgress.deletions = [current], workInProgress.flags |= 16) : JSCompiler_temp.push(current));
      workInProgress.child = renderLanes;
      workInProgress.memoizedState = null;
      return renderLanes;
    }
    function mountSuspensePrimaryChildren(workInProgress, primaryChildren) {
      primaryChildren = mountWorkInProgressOffscreenFiber({ mode: "visible", children: primaryChildren }, workInProgress.mode);
      primaryChildren.return = workInProgress;
      return workInProgress.child = primaryChildren;
    }
    function mountWorkInProgressOffscreenFiber(offscreenProps, mode) {
      offscreenProps = createFiberImplClass(22, offscreenProps, null, mode);
      offscreenProps.lanes = 0;
      return offscreenProps;
    }
    function retrySuspenseComponentWithoutHydrating(current, workInProgress, renderLanes) {
      reconcileChildFibers(workInProgress, current.child, null, renderLanes);
      current = mountSuspensePrimaryChildren(workInProgress, workInProgress.pendingProps.children);
      current.flags |= 2;
      workInProgress.memoizedState = null;
      return current;
    }
    function scheduleSuspenseWorkOnFiber(fiber, renderLanes, propagationRoot) {
      fiber.lanes |= renderLanes;
      var alternate = fiber.alternate;
      alternate !== null && (alternate.lanes |= renderLanes);
      scheduleContextWorkOnParentPath(fiber.return, renderLanes, propagationRoot);
    }
    function initSuspenseListRenderState(workInProgress, isBackwards, tail, lastContentRow, tailMode, treeForkCount) {
      var renderState = workInProgress.memoizedState;
      renderState === null ? workInProgress.memoizedState = {
        isBackwards,
        rendering: null,
        renderingStartTime: 0,
        last: lastContentRow,
        tail,
        tailMode,
        treeForkCount
      } : (renderState.isBackwards = isBackwards, renderState.rendering = null, renderState.renderingStartTime = 0, renderState.last = lastContentRow, renderState.tail = tail, renderState.tailMode = tailMode, renderState.treeForkCount = treeForkCount);
    }
    function updateSuspenseListComponent(current, workInProgress, renderLanes) {
      var nextProps = workInProgress.pendingProps, revealOrder = nextProps.revealOrder, tailMode = nextProps.tail;
      nextProps = nextProps.children;
      var suspenseContext = suspenseStackCursor.current, shouldForceFallback = (suspenseContext & 2) !== 0;
      shouldForceFallback ? (suspenseContext = suspenseContext & 1 | 2, workInProgress.flags |= 128) : suspenseContext &= 1;
      push(suspenseStackCursor, suspenseContext);
      reconcileChildren(current, workInProgress, nextProps, renderLanes);
      nextProps = isHydrating ? treeForkCount : 0;
      if (!shouldForceFallback && current !== null && (current.flags & 128) !== 0)
        a:
          for (current = workInProgress.child;current !== null; ) {
            if (current.tag === 13)
              current.memoizedState !== null && scheduleSuspenseWorkOnFiber(current, renderLanes, workInProgress);
            else if (current.tag === 19)
              scheduleSuspenseWorkOnFiber(current, renderLanes, workInProgress);
            else if (current.child !== null) {
              current.child.return = current;
              current = current.child;
              continue;
            }
            if (current === workInProgress)
              break a;
            for (;current.sibling === null; ) {
              if (current.return === null || current.return === workInProgress)
                break a;
              current = current.return;
            }
            current.sibling.return = current.return;
            current = current.sibling;
          }
      switch (revealOrder) {
        case "forwards":
          renderLanes = workInProgress.child;
          for (revealOrder = null;renderLanes !== null; )
            current = renderLanes.alternate, current !== null && findFirstSuspended(current) === null && (revealOrder = renderLanes), renderLanes = renderLanes.sibling;
          renderLanes = revealOrder;
          renderLanes === null ? (revealOrder = workInProgress.child, workInProgress.child = null) : (revealOrder = renderLanes.sibling, renderLanes.sibling = null);
          initSuspenseListRenderState(workInProgress, false, revealOrder, renderLanes, tailMode, nextProps);
          break;
        case "backwards":
        case "unstable_legacy-backwards":
          renderLanes = null;
          revealOrder = workInProgress.child;
          for (workInProgress.child = null;revealOrder !== null; ) {
            current = revealOrder.alternate;
            if (current !== null && findFirstSuspended(current) === null) {
              workInProgress.child = revealOrder;
              break;
            }
            current = revealOrder.sibling;
            revealOrder.sibling = renderLanes;
            renderLanes = revealOrder;
            revealOrder = current;
          }
          initSuspenseListRenderState(workInProgress, true, renderLanes, null, tailMode, nextProps);
          break;
        case "together":
          initSuspenseListRenderState(workInProgress, false, null, null, undefined, nextProps);
          break;
        default:
          workInProgress.memoizedState = null;
      }
      return workInProgress.child;
    }
    function bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes) {
      current !== null && (workInProgress.dependencies = current.dependencies);
      workInProgressRootSkippedLanes |= workInProgress.lanes;
      if ((renderLanes & workInProgress.childLanes) === 0)
        if (current !== null) {
          if (propagateParentContextChanges(current, workInProgress, renderLanes, false), (renderLanes & workInProgress.childLanes) === 0)
            return null;
        } else
          return null;
      if (current !== null && workInProgress.child !== current.child)
        throw Error(formatProdErrorMessage(153));
      if (workInProgress.child !== null) {
        current = workInProgress.child;
        renderLanes = createWorkInProgress(current, current.pendingProps);
        workInProgress.child = renderLanes;
        for (renderLanes.return = workInProgress;current.sibling !== null; )
          current = current.sibling, renderLanes = renderLanes.sibling = createWorkInProgress(current, current.pendingProps), renderLanes.return = workInProgress;
        renderLanes.sibling = null;
      }
      return workInProgress.child;
    }
    function checkScheduledUpdateOrContext(current, renderLanes) {
      if ((current.lanes & renderLanes) !== 0)
        return true;
      current = current.dependencies;
      return current !== null && checkIfContextChanged(current) ? true : false;
    }
    function attemptEarlyBailoutIfNoScheduledUpdate(current, workInProgress, renderLanes) {
      switch (workInProgress.tag) {
        case 3:
          pushHostContainer(workInProgress, workInProgress.stateNode.containerInfo);
          pushProvider(workInProgress, CacheContext, current.memoizedState.cache);
          resetHydrationState();
          break;
        case 27:
        case 5:
          pushHostContext(workInProgress);
          break;
        case 4:
          pushHostContainer(workInProgress, workInProgress.stateNode.containerInfo);
          break;
        case 10:
          pushProvider(workInProgress, workInProgress.type, workInProgress.memoizedProps.value);
          break;
        case 31:
          if (workInProgress.memoizedState !== null)
            return workInProgress.flags |= 128, pushDehydratedActivitySuspenseHandler(workInProgress), null;
          break;
        case 13:
          var state$102 = workInProgress.memoizedState;
          if (state$102 !== null) {
            if (state$102.dehydrated !== null)
              return pushPrimaryTreeSuspenseHandler(workInProgress), workInProgress.flags |= 128, null;
            if ((renderLanes & workInProgress.child.childLanes) !== 0)
              return updateSuspenseComponent(current, workInProgress, renderLanes);
            pushPrimaryTreeSuspenseHandler(workInProgress);
            current = bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
            return current !== null ? current.sibling : null;
          }
          pushPrimaryTreeSuspenseHandler(workInProgress);
          break;
        case 19:
          var didSuspendBefore = (current.flags & 128) !== 0;
          state$102 = (renderLanes & workInProgress.childLanes) !== 0;
          state$102 || (propagateParentContextChanges(current, workInProgress, renderLanes, false), state$102 = (renderLanes & workInProgress.childLanes) !== 0);
          if (didSuspendBefore) {
            if (state$102)
              return updateSuspenseListComponent(current, workInProgress, renderLanes);
            workInProgress.flags |= 128;
          }
          didSuspendBefore = workInProgress.memoizedState;
          didSuspendBefore !== null && (didSuspendBefore.rendering = null, didSuspendBefore.tail = null, didSuspendBefore.lastEffect = null);
          push(suspenseStackCursor, suspenseStackCursor.current);
          if (state$102)
            break;
          else
            return null;
        case 22:
          return workInProgress.lanes = 0, updateOffscreenComponent(current, workInProgress, renderLanes, workInProgress.pendingProps);
        case 24:
          pushProvider(workInProgress, CacheContext, current.memoizedState.cache);
      }
      return bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
    }
    function beginWork(current, workInProgress, renderLanes) {
      if (current !== null)
        if (current.memoizedProps !== workInProgress.pendingProps)
          didReceiveUpdate = true;
        else {
          if (!checkScheduledUpdateOrContext(current, renderLanes) && (workInProgress.flags & 128) === 0)
            return didReceiveUpdate = false, attemptEarlyBailoutIfNoScheduledUpdate(current, workInProgress, renderLanes);
          didReceiveUpdate = (current.flags & 131072) !== 0 ? true : false;
        }
      else
        didReceiveUpdate = false, isHydrating && (workInProgress.flags & 1048576) !== 0 && pushTreeId(workInProgress, treeForkCount, workInProgress.index);
      workInProgress.lanes = 0;
      switch (workInProgress.tag) {
        case 16:
          a: {
            var props = workInProgress.pendingProps;
            current = resolveLazy(workInProgress.elementType);
            workInProgress.type = current;
            if (typeof current === "function")
              shouldConstruct(current) ? (props = resolveClassComponentProps(current, props), workInProgress.tag = 1, workInProgress = updateClassComponent(null, workInProgress, current, props, renderLanes)) : (workInProgress.tag = 0, workInProgress = updateFunctionComponent(null, workInProgress, current, props, renderLanes));
            else {
              if (current !== undefined && current !== null) {
                var $$typeof = current.$$typeof;
                if ($$typeof === REACT_FORWARD_REF_TYPE) {
                  workInProgress.tag = 11;
                  workInProgress = updateForwardRef(null, workInProgress, current, props, renderLanes);
                  break a;
                } else if ($$typeof === REACT_MEMO_TYPE) {
                  workInProgress.tag = 14;
                  workInProgress = updateMemoComponent(null, workInProgress, current, props, renderLanes);
                  break a;
                }
              }
              workInProgress = getComponentNameFromType(current) || current;
              throw Error(formatProdErrorMessage(306, workInProgress, ""));
            }
          }
          return workInProgress;
        case 0:
          return updateFunctionComponent(current, workInProgress, workInProgress.type, workInProgress.pendingProps, renderLanes);
        case 1:
          return props = workInProgress.type, $$typeof = resolveClassComponentProps(props, workInProgress.pendingProps), updateClassComponent(current, workInProgress, props, $$typeof, renderLanes);
        case 3:
          a: {
            pushHostContainer(workInProgress, workInProgress.stateNode.containerInfo);
            if (current === null)
              throw Error(formatProdErrorMessage(387));
            props = workInProgress.pendingProps;
            var prevState = workInProgress.memoizedState;
            $$typeof = prevState.element;
            cloneUpdateQueue(current, workInProgress);
            processUpdateQueue(workInProgress, props, null, renderLanes);
            var nextState = workInProgress.memoizedState;
            props = nextState.cache;
            pushProvider(workInProgress, CacheContext, props);
            props !== prevState.cache && propagateContextChanges(workInProgress, [CacheContext], renderLanes, true);
            suspendIfUpdateReadFromEntangledAsyncAction();
            props = nextState.element;
            if (prevState.isDehydrated)
              if (prevState = {
                element: props,
                isDehydrated: false,
                cache: nextState.cache
              }, workInProgress.updateQueue.baseState = prevState, workInProgress.memoizedState = prevState, workInProgress.flags & 256) {
                workInProgress = mountHostRootWithoutHydrating(current, workInProgress, props, renderLanes);
                break a;
              } else if (props !== $$typeof) {
                $$typeof = createCapturedValueAtFiber(Error(formatProdErrorMessage(424)), workInProgress);
                queueHydrationError($$typeof);
                workInProgress = mountHostRootWithoutHydrating(current, workInProgress, props, renderLanes);
                break a;
              } else {
                current = workInProgress.stateNode.containerInfo;
                switch (current.nodeType) {
                  case 9:
                    current = current.body;
                    break;
                  default:
                    current = current.nodeName === "HTML" ? current.ownerDocument.body : current;
                }
                nextHydratableInstance = getNextHydratable(current.firstChild);
                hydrationParentFiber = workInProgress;
                isHydrating = true;
                hydrationErrors = null;
                rootOrSingletonContext = true;
                renderLanes = mountChildFibers(workInProgress, null, props, renderLanes);
                for (workInProgress.child = renderLanes;renderLanes; )
                  renderLanes.flags = renderLanes.flags & -3 | 4096, renderLanes = renderLanes.sibling;
              }
            else {
              resetHydrationState();
              if (props === $$typeof) {
                workInProgress = bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
                break a;
              }
              reconcileChildren(current, workInProgress, props, renderLanes);
            }
            workInProgress = workInProgress.child;
          }
          return workInProgress;
        case 26:
          return markRef(current, workInProgress), current === null ? (renderLanes = getResource(workInProgress.type, null, workInProgress.pendingProps, null)) ? workInProgress.memoizedState = renderLanes : isHydrating || (renderLanes = workInProgress.type, current = workInProgress.pendingProps, props = getOwnerDocumentFromRootContainer(rootInstanceStackCursor.current).createElement(renderLanes), props[internalInstanceKey] = workInProgress, props[internalPropsKey] = current, setInitialProperties(props, renderLanes, current), markNodeAsHoistable(props), workInProgress.stateNode = props) : workInProgress.memoizedState = getResource(workInProgress.type, current.memoizedProps, workInProgress.pendingProps, current.memoizedState), null;
        case 27:
          return pushHostContext(workInProgress), current === null && isHydrating && (props = workInProgress.stateNode = resolveSingletonInstance(workInProgress.type, workInProgress.pendingProps, rootInstanceStackCursor.current), hydrationParentFiber = workInProgress, rootOrSingletonContext = true, $$typeof = nextHydratableInstance, isSingletonScope(workInProgress.type) ? (previousHydratableOnEnteringScopedSingleton = $$typeof, nextHydratableInstance = getNextHydratable(props.firstChild)) : nextHydratableInstance = $$typeof), reconcileChildren(current, workInProgress, workInProgress.pendingProps.children, renderLanes), markRef(current, workInProgress), current === null && (workInProgress.flags |= 4194304), workInProgress.child;
        case 5:
          if (current === null && isHydrating) {
            if ($$typeof = props = nextHydratableInstance)
              props = canHydrateInstance(props, workInProgress.type, workInProgress.pendingProps, rootOrSingletonContext), props !== null ? (workInProgress.stateNode = props, hydrationParentFiber = workInProgress, nextHydratableInstance = getNextHydratable(props.firstChild), rootOrSingletonContext = false, $$typeof = true) : $$typeof = false;
            $$typeof || throwOnHydrationMismatch(workInProgress);
          }
          pushHostContext(workInProgress);
          $$typeof = workInProgress.type;
          prevState = workInProgress.pendingProps;
          nextState = current !== null ? current.memoizedProps : null;
          props = prevState.children;
          shouldSetTextContent($$typeof, prevState) ? props = null : nextState !== null && shouldSetTextContent($$typeof, nextState) && (workInProgress.flags |= 32);
          workInProgress.memoizedState !== null && ($$typeof = renderWithHooks(current, workInProgress, TransitionAwareHostComponent, null, null, renderLanes), HostTransitionContext._currentValue = $$typeof);
          markRef(current, workInProgress);
          reconcileChildren(current, workInProgress, props, renderLanes);
          return workInProgress.child;
        case 6:
          if (current === null && isHydrating) {
            if (current = renderLanes = nextHydratableInstance)
              renderLanes = canHydrateTextInstance(renderLanes, workInProgress.pendingProps, rootOrSingletonContext), renderLanes !== null ? (workInProgress.stateNode = renderLanes, hydrationParentFiber = workInProgress, nextHydratableInstance = null, current = true) : current = false;
            current || throwOnHydrationMismatch(workInProgress);
          }
          return null;
        case 13:
          return updateSuspenseComponent(current, workInProgress, renderLanes);
        case 4:
          return pushHostContainer(workInProgress, workInProgress.stateNode.containerInfo), props = workInProgress.pendingProps, current === null ? workInProgress.child = reconcileChildFibers(workInProgress, null, props, renderLanes) : reconcileChildren(current, workInProgress, props, renderLanes), workInProgress.child;
        case 11:
          return updateForwardRef(current, workInProgress, workInProgress.type, workInProgress.pendingProps, renderLanes);
        case 7:
          return reconcileChildren(current, workInProgress, workInProgress.pendingProps, renderLanes), workInProgress.child;
        case 8:
          return reconcileChildren(current, workInProgress, workInProgress.pendingProps.children, renderLanes), workInProgress.child;
        case 12:
          return reconcileChildren(current, workInProgress, workInProgress.pendingProps.children, renderLanes), workInProgress.child;
        case 10:
          return props = workInProgress.pendingProps, pushProvider(workInProgress, workInProgress.type, props.value), reconcileChildren(current, workInProgress, props.children, renderLanes), workInProgress.child;
        case 9:
          return $$typeof = workInProgress.type._context, props = workInProgress.pendingProps.children, prepareToReadContext(workInProgress), $$typeof = readContext($$typeof), props = props($$typeof), workInProgress.flags |= 1, reconcileChildren(current, workInProgress, props, renderLanes), workInProgress.child;
        case 14:
          return updateMemoComponent(current, workInProgress, workInProgress.type, workInProgress.pendingProps, renderLanes);
        case 15:
          return updateSimpleMemoComponent(current, workInProgress, workInProgress.type, workInProgress.pendingProps, renderLanes);
        case 19:
          return updateSuspenseListComponent(current, workInProgress, renderLanes);
        case 31:
          return updateActivityComponent(current, workInProgress, renderLanes);
        case 22:
          return updateOffscreenComponent(current, workInProgress, renderLanes, workInProgress.pendingProps);
        case 24:
          return prepareToReadContext(workInProgress), props = readContext(CacheContext), current === null ? ($$typeof = peekCacheFromPool(), $$typeof === null && ($$typeof = workInProgressRoot, prevState = createCache(), $$typeof.pooledCache = prevState, prevState.refCount++, prevState !== null && ($$typeof.pooledCacheLanes |= renderLanes), $$typeof = prevState), workInProgress.memoizedState = { parent: props, cache: $$typeof }, initializeUpdateQueue(workInProgress), pushProvider(workInProgress, CacheContext, $$typeof)) : ((current.lanes & renderLanes) !== 0 && (cloneUpdateQueue(current, workInProgress), processUpdateQueue(workInProgress, null, null, renderLanes), suspendIfUpdateReadFromEntangledAsyncAction()), $$typeof = current.memoizedState, prevState = workInProgress.memoizedState, $$typeof.parent !== props ? ($$typeof = { parent: props, cache: props }, workInProgress.memoizedState = $$typeof, workInProgress.lanes === 0 && (workInProgress.memoizedState = workInProgress.updateQueue.baseState = $$typeof), pushProvider(workInProgress, CacheContext, props)) : (props = prevState.cache, pushProvider(workInProgress, CacheContext, props), props !== $$typeof.cache && propagateContextChanges(workInProgress, [CacheContext], renderLanes, true))), reconcileChildren(current, workInProgress, workInProgress.pendingProps.children, renderLanes), workInProgress.child;
        case 29:
          throw workInProgress.pendingProps;
      }
      throw Error(formatProdErrorMessage(156, workInProgress.tag));
    }
    function markUpdate(workInProgress) {
      workInProgress.flags |= 4;
    }
    function preloadInstanceAndSuspendIfNeeded(workInProgress, type, oldProps, newProps, renderLanes) {
      if (type = (workInProgress.mode & 32) !== 0)
        type = false;
      if (type) {
        if (workInProgress.flags |= 16777216, (renderLanes & 335544128) === renderLanes)
          if (workInProgress.stateNode.complete)
            workInProgress.flags |= 8192;
          else if (shouldRemainOnPreviousScreen())
            workInProgress.flags |= 8192;
          else
            throw suspendedThenable = noopSuspenseyCommitThenable, SuspenseyCommitException;
      } else
        workInProgress.flags &= -16777217;
    }
    function preloadResourceAndSuspendIfNeeded(workInProgress, resource) {
      if (resource.type !== "stylesheet" || (resource.state.loading & 4) !== 0)
        workInProgress.flags &= -16777217;
      else if (workInProgress.flags |= 16777216, !preloadResource(resource))
        if (shouldRemainOnPreviousScreen())
          workInProgress.flags |= 8192;
        else
          throw suspendedThenable = noopSuspenseyCommitThenable, SuspenseyCommitException;
    }
    function scheduleRetryEffect(workInProgress, retryQueue) {
      retryQueue !== null && (workInProgress.flags |= 4);
      workInProgress.flags & 16384 && (retryQueue = workInProgress.tag !== 22 ? claimNextRetryLane() : 536870912, workInProgress.lanes |= retryQueue, workInProgressSuspendedRetryLanes |= retryQueue);
    }
    function cutOffTailIfNeeded(renderState, hasRenderedATailFallback) {
      if (!isHydrating)
        switch (renderState.tailMode) {
          case "hidden":
            hasRenderedATailFallback = renderState.tail;
            for (var lastTailNode = null;hasRenderedATailFallback !== null; )
              hasRenderedATailFallback.alternate !== null && (lastTailNode = hasRenderedATailFallback), hasRenderedATailFallback = hasRenderedATailFallback.sibling;
            lastTailNode === null ? renderState.tail = null : lastTailNode.sibling = null;
            break;
          case "collapsed":
            lastTailNode = renderState.tail;
            for (var lastTailNode$106 = null;lastTailNode !== null; )
              lastTailNode.alternate !== null && (lastTailNode$106 = lastTailNode), lastTailNode = lastTailNode.sibling;
            lastTailNode$106 === null ? hasRenderedATailFallback || renderState.tail === null ? renderState.tail = null : renderState.tail.sibling = null : lastTailNode$106.sibling = null;
        }
    }
    function bubbleProperties(completedWork) {
      var didBailout = completedWork.alternate !== null && completedWork.alternate.child === completedWork.child, newChildLanes = 0, subtreeFlags = 0;
      if (didBailout)
        for (var child$107 = completedWork.child;child$107 !== null; )
          newChildLanes |= child$107.lanes | child$107.childLanes, subtreeFlags |= child$107.subtreeFlags & 65011712, subtreeFlags |= child$107.flags & 65011712, child$107.return = completedWork, child$107 = child$107.sibling;
      else
        for (child$107 = completedWork.child;child$107 !== null; )
          newChildLanes |= child$107.lanes | child$107.childLanes, subtreeFlags |= child$107.subtreeFlags, subtreeFlags |= child$107.flags, child$107.return = completedWork, child$107 = child$107.sibling;
      completedWork.subtreeFlags |= subtreeFlags;
      completedWork.childLanes = newChildLanes;
      return didBailout;
    }
    function completeWork(current, workInProgress, renderLanes) {
      var newProps = workInProgress.pendingProps;
      popTreeContext(workInProgress);
      switch (workInProgress.tag) {
        case 16:
        case 15:
        case 0:
        case 11:
        case 7:
        case 8:
        case 12:
        case 9:
        case 14:
          return bubbleProperties(workInProgress), null;
        case 1:
          return bubbleProperties(workInProgress), null;
        case 3:
          renderLanes = workInProgress.stateNode;
          newProps = null;
          current !== null && (newProps = current.memoizedState.cache);
          workInProgress.memoizedState.cache !== newProps && (workInProgress.flags |= 2048);
          popProvider(CacheContext);
          popHostContainer();
          renderLanes.pendingContext && (renderLanes.context = renderLanes.pendingContext, renderLanes.pendingContext = null);
          if (current === null || current.child === null)
            popHydrationState(workInProgress) ? markUpdate(workInProgress) : current === null || current.memoizedState.isDehydrated && (workInProgress.flags & 256) === 0 || (workInProgress.flags |= 1024, upgradeHydrationErrorsToRecoverable());
          bubbleProperties(workInProgress);
          return null;
        case 26:
          var { type, memoizedState: nextResource } = workInProgress;
          current === null ? (markUpdate(workInProgress), nextResource !== null ? (bubbleProperties(workInProgress), preloadResourceAndSuspendIfNeeded(workInProgress, nextResource)) : (bubbleProperties(workInProgress), preloadInstanceAndSuspendIfNeeded(workInProgress, type, null, newProps, renderLanes))) : nextResource ? nextResource !== current.memoizedState ? (markUpdate(workInProgress), bubbleProperties(workInProgress), preloadResourceAndSuspendIfNeeded(workInProgress, nextResource)) : (bubbleProperties(workInProgress), workInProgress.flags &= -16777217) : (current = current.memoizedProps, current !== newProps && markUpdate(workInProgress), bubbleProperties(workInProgress), preloadInstanceAndSuspendIfNeeded(workInProgress, type, current, newProps, renderLanes));
          return null;
        case 27:
          popHostContext(workInProgress);
          renderLanes = rootInstanceStackCursor.current;
          type = workInProgress.type;
          if (current !== null && workInProgress.stateNode != null)
            current.memoizedProps !== newProps && markUpdate(workInProgress);
          else {
            if (!newProps) {
              if (workInProgress.stateNode === null)
                throw Error(formatProdErrorMessage(166));
              bubbleProperties(workInProgress);
              return null;
            }
            current = contextStackCursor.current;
            popHydrationState(workInProgress) ? prepareToHydrateHostInstance(workInProgress, current) : (current = resolveSingletonInstance(type, newProps, renderLanes), workInProgress.stateNode = current, markUpdate(workInProgress));
          }
          bubbleProperties(workInProgress);
          return null;
        case 5:
          popHostContext(workInProgress);
          type = workInProgress.type;
          if (current !== null && workInProgress.stateNode != null)
            current.memoizedProps !== newProps && markUpdate(workInProgress);
          else {
            if (!newProps) {
              if (workInProgress.stateNode === null)
                throw Error(formatProdErrorMessage(166));
              bubbleProperties(workInProgress);
              return null;
            }
            nextResource = contextStackCursor.current;
            if (popHydrationState(workInProgress))
              prepareToHydrateHostInstance(workInProgress, nextResource);
            else {
              var ownerDocument = getOwnerDocumentFromRootContainer(rootInstanceStackCursor.current);
              switch (nextResource) {
                case 1:
                  nextResource = ownerDocument.createElementNS("http://www.w3.org/2000/svg", type);
                  break;
                case 2:
                  nextResource = ownerDocument.createElementNS("http://www.w3.org/1998/Math/MathML", type);
                  break;
                default:
                  switch (type) {
                    case "svg":
                      nextResource = ownerDocument.createElementNS("http://www.w3.org/2000/svg", type);
                      break;
                    case "math":
                      nextResource = ownerDocument.createElementNS("http://www.w3.org/1998/Math/MathML", type);
                      break;
                    case "script":
                      nextResource = ownerDocument.createElement("div");
                      nextResource.innerHTML = "<script><\/script>";
                      nextResource = nextResource.removeChild(nextResource.firstChild);
                      break;
                    case "select":
                      nextResource = typeof newProps.is === "string" ? ownerDocument.createElement("select", {
                        is: newProps.is
                      }) : ownerDocument.createElement("select");
                      newProps.multiple ? nextResource.multiple = true : newProps.size && (nextResource.size = newProps.size);
                      break;
                    default:
                      nextResource = typeof newProps.is === "string" ? ownerDocument.createElement(type, { is: newProps.is }) : ownerDocument.createElement(type);
                  }
              }
              nextResource[internalInstanceKey] = workInProgress;
              nextResource[internalPropsKey] = newProps;
              a:
                for (ownerDocument = workInProgress.child;ownerDocument !== null; ) {
                  if (ownerDocument.tag === 5 || ownerDocument.tag === 6)
                    nextResource.appendChild(ownerDocument.stateNode);
                  else if (ownerDocument.tag !== 4 && ownerDocument.tag !== 27 && ownerDocument.child !== null) {
                    ownerDocument.child.return = ownerDocument;
                    ownerDocument = ownerDocument.child;
                    continue;
                  }
                  if (ownerDocument === workInProgress)
                    break a;
                  for (;ownerDocument.sibling === null; ) {
                    if (ownerDocument.return === null || ownerDocument.return === workInProgress)
                      break a;
                    ownerDocument = ownerDocument.return;
                  }
                  ownerDocument.sibling.return = ownerDocument.return;
                  ownerDocument = ownerDocument.sibling;
                }
              workInProgress.stateNode = nextResource;
              a:
                switch (setInitialProperties(nextResource, type, newProps), type) {
                  case "button":
                  case "input":
                  case "select":
                  case "textarea":
                    newProps = !!newProps.autoFocus;
                    break a;
                  case "img":
                    newProps = true;
                    break a;
                  default:
                    newProps = false;
                }
              newProps && markUpdate(workInProgress);
            }
          }
          bubbleProperties(workInProgress);
          preloadInstanceAndSuspendIfNeeded(workInProgress, workInProgress.type, current === null ? null : current.memoizedProps, workInProgress.pendingProps, renderLanes);
          return null;
        case 6:
          if (current && workInProgress.stateNode != null)
            current.memoizedProps !== newProps && markUpdate(workInProgress);
          else {
            if (typeof newProps !== "string" && workInProgress.stateNode === null)
              throw Error(formatProdErrorMessage(166));
            current = rootInstanceStackCursor.current;
            if (popHydrationState(workInProgress)) {
              current = workInProgress.stateNode;
              renderLanes = workInProgress.memoizedProps;
              newProps = null;
              type = hydrationParentFiber;
              if (type !== null)
                switch (type.tag) {
                  case 27:
                  case 5:
                    newProps = type.memoizedProps;
                }
              current[internalInstanceKey] = workInProgress;
              current = current.nodeValue === renderLanes || newProps !== null && newProps.suppressHydrationWarning === true || checkForUnmatchedText(current.nodeValue, renderLanes) ? true : false;
              current || throwOnHydrationMismatch(workInProgress, true);
            } else
              current = getOwnerDocumentFromRootContainer(current).createTextNode(newProps), current[internalInstanceKey] = workInProgress, workInProgress.stateNode = current;
          }
          bubbleProperties(workInProgress);
          return null;
        case 31:
          renderLanes = workInProgress.memoizedState;
          if (current === null || current.memoizedState !== null) {
            newProps = popHydrationState(workInProgress);
            if (renderLanes !== null) {
              if (current === null) {
                if (!newProps)
                  throw Error(formatProdErrorMessage(318));
                current = workInProgress.memoizedState;
                current = current !== null ? current.dehydrated : null;
                if (!current)
                  throw Error(formatProdErrorMessage(557));
                current[internalInstanceKey] = workInProgress;
              } else
                resetHydrationState(), (workInProgress.flags & 128) === 0 && (workInProgress.memoizedState = null), workInProgress.flags |= 4;
              bubbleProperties(workInProgress);
              current = false;
            } else
              renderLanes = upgradeHydrationErrorsToRecoverable(), current !== null && current.memoizedState !== null && (current.memoizedState.hydrationErrors = renderLanes), current = true;
            if (!current) {
              if (workInProgress.flags & 256)
                return popSuspenseHandler(workInProgress), workInProgress;
              popSuspenseHandler(workInProgress);
              return null;
            }
            if ((workInProgress.flags & 128) !== 0)
              throw Error(formatProdErrorMessage(558));
          }
          bubbleProperties(workInProgress);
          return null;
        case 13:
          newProps = workInProgress.memoizedState;
          if (current === null || current.memoizedState !== null && current.memoizedState.dehydrated !== null) {
            type = popHydrationState(workInProgress);
            if (newProps !== null && newProps.dehydrated !== null) {
              if (current === null) {
                if (!type)
                  throw Error(formatProdErrorMessage(318));
                type = workInProgress.memoizedState;
                type = type !== null ? type.dehydrated : null;
                if (!type)
                  throw Error(formatProdErrorMessage(317));
                type[internalInstanceKey] = workInProgress;
              } else
                resetHydrationState(), (workInProgress.flags & 128) === 0 && (workInProgress.memoizedState = null), workInProgress.flags |= 4;
              bubbleProperties(workInProgress);
              type = false;
            } else
              type = upgradeHydrationErrorsToRecoverable(), current !== null && current.memoizedState !== null && (current.memoizedState.hydrationErrors = type), type = true;
            if (!type) {
              if (workInProgress.flags & 256)
                return popSuspenseHandler(workInProgress), workInProgress;
              popSuspenseHandler(workInProgress);
              return null;
            }
          }
          popSuspenseHandler(workInProgress);
          if ((workInProgress.flags & 128) !== 0)
            return workInProgress.lanes = renderLanes, workInProgress;
          renderLanes = newProps !== null;
          current = current !== null && current.memoizedState !== null;
          renderLanes && (newProps = workInProgress.child, type = null, newProps.alternate !== null && newProps.alternate.memoizedState !== null && newProps.alternate.memoizedState.cachePool !== null && (type = newProps.alternate.memoizedState.cachePool.pool), nextResource = null, newProps.memoizedState !== null && newProps.memoizedState.cachePool !== null && (nextResource = newProps.memoizedState.cachePool.pool), nextResource !== type && (newProps.flags |= 2048));
          renderLanes !== current && renderLanes && (workInProgress.child.flags |= 8192);
          scheduleRetryEffect(workInProgress, workInProgress.updateQueue);
          bubbleProperties(workInProgress);
          return null;
        case 4:
          return popHostContainer(), current === null && listenToAllSupportedEvents(workInProgress.stateNode.containerInfo), bubbleProperties(workInProgress), null;
        case 10:
          return popProvider(workInProgress.type), bubbleProperties(workInProgress), null;
        case 19:
          pop(suspenseStackCursor);
          newProps = workInProgress.memoizedState;
          if (newProps === null)
            return bubbleProperties(workInProgress), null;
          type = (workInProgress.flags & 128) !== 0;
          nextResource = newProps.rendering;
          if (nextResource === null)
            if (type)
              cutOffTailIfNeeded(newProps, false);
            else {
              if (workInProgressRootExitStatus !== 0 || current !== null && (current.flags & 128) !== 0)
                for (current = workInProgress.child;current !== null; ) {
                  nextResource = findFirstSuspended(current);
                  if (nextResource !== null) {
                    workInProgress.flags |= 128;
                    cutOffTailIfNeeded(newProps, false);
                    current = nextResource.updateQueue;
                    workInProgress.updateQueue = current;
                    scheduleRetryEffect(workInProgress, current);
                    workInProgress.subtreeFlags = 0;
                    current = renderLanes;
                    for (renderLanes = workInProgress.child;renderLanes !== null; )
                      resetWorkInProgress(renderLanes, current), renderLanes = renderLanes.sibling;
                    push(suspenseStackCursor, suspenseStackCursor.current & 1 | 2);
                    isHydrating && pushTreeFork(workInProgress, newProps.treeForkCount);
                    return workInProgress.child;
                  }
                  current = current.sibling;
                }
              newProps.tail !== null && now() > workInProgressRootRenderTargetTime && (workInProgress.flags |= 128, type = true, cutOffTailIfNeeded(newProps, false), workInProgress.lanes = 4194304);
            }
          else {
            if (!type)
              if (current = findFirstSuspended(nextResource), current !== null) {
                if (workInProgress.flags |= 128, type = true, current = current.updateQueue, workInProgress.updateQueue = current, scheduleRetryEffect(workInProgress, current), cutOffTailIfNeeded(newProps, true), newProps.tail === null && newProps.tailMode === "hidden" && !nextResource.alternate && !isHydrating)
                  return bubbleProperties(workInProgress), null;
              } else
                2 * now() - newProps.renderingStartTime > workInProgressRootRenderTargetTime && renderLanes !== 536870912 && (workInProgress.flags |= 128, type = true, cutOffTailIfNeeded(newProps, false), workInProgress.lanes = 4194304);
            newProps.isBackwards ? (nextResource.sibling = workInProgress.child, workInProgress.child = nextResource) : (current = newProps.last, current !== null ? current.sibling = nextResource : workInProgress.child = nextResource, newProps.last = nextResource);
          }
          if (newProps.tail !== null)
            return current = newProps.tail, newProps.rendering = current, newProps.tail = current.sibling, newProps.renderingStartTime = now(), current.sibling = null, renderLanes = suspenseStackCursor.current, push(suspenseStackCursor, type ? renderLanes & 1 | 2 : renderLanes & 1), isHydrating && pushTreeFork(workInProgress, newProps.treeForkCount), current;
          bubbleProperties(workInProgress);
          return null;
        case 22:
        case 23:
          return popSuspenseHandler(workInProgress), popHiddenContext(), newProps = workInProgress.memoizedState !== null, current !== null ? current.memoizedState !== null !== newProps && (workInProgress.flags |= 8192) : newProps && (workInProgress.flags |= 8192), newProps ? (renderLanes & 536870912) !== 0 && (workInProgress.flags & 128) === 0 && (bubbleProperties(workInProgress), workInProgress.subtreeFlags & 6 && (workInProgress.flags |= 8192)) : bubbleProperties(workInProgress), renderLanes = workInProgress.updateQueue, renderLanes !== null && scheduleRetryEffect(workInProgress, renderLanes.retryQueue), renderLanes = null, current !== null && current.memoizedState !== null && current.memoizedState.cachePool !== null && (renderLanes = current.memoizedState.cachePool.pool), newProps = null, workInProgress.memoizedState !== null && workInProgress.memoizedState.cachePool !== null && (newProps = workInProgress.memoizedState.cachePool.pool), newProps !== renderLanes && (workInProgress.flags |= 2048), current !== null && pop(resumedCache), null;
        case 24:
          return renderLanes = null, current !== null && (renderLanes = current.memoizedState.cache), workInProgress.memoizedState.cache !== renderLanes && (workInProgress.flags |= 2048), popProvider(CacheContext), bubbleProperties(workInProgress), null;
        case 25:
          return null;
        case 30:
          return null;
      }
      throw Error(formatProdErrorMessage(156, workInProgress.tag));
    }
    function unwindWork(current, workInProgress) {
      popTreeContext(workInProgress);
      switch (workInProgress.tag) {
        case 1:
          return current = workInProgress.flags, current & 65536 ? (workInProgress.flags = current & -65537 | 128, workInProgress) : null;
        case 3:
          return popProvider(CacheContext), popHostContainer(), current = workInProgress.flags, (current & 65536) !== 0 && (current & 128) === 0 ? (workInProgress.flags = current & -65537 | 128, workInProgress) : null;
        case 26:
        case 27:
        case 5:
          return popHostContext(workInProgress), null;
        case 31:
          if (workInProgress.memoizedState !== null) {
            popSuspenseHandler(workInProgress);
            if (workInProgress.alternate === null)
              throw Error(formatProdErrorMessage(340));
            resetHydrationState();
          }
          current = workInProgress.flags;
          return current & 65536 ? (workInProgress.flags = current & -65537 | 128, workInProgress) : null;
        case 13:
          popSuspenseHandler(workInProgress);
          current = workInProgress.memoizedState;
          if (current !== null && current.dehydrated !== null) {
            if (workInProgress.alternate === null)
              throw Error(formatProdErrorMessage(340));
            resetHydrationState();
          }
          current = workInProgress.flags;
          return current & 65536 ? (workInProgress.flags = current & -65537 | 128, workInProgress) : null;
        case 19:
          return pop(suspenseStackCursor), null;
        case 4:
          return popHostContainer(), null;
        case 10:
          return popProvider(workInProgress.type), null;
        case 22:
        case 23:
          return popSuspenseHandler(workInProgress), popHiddenContext(), current !== null && pop(resumedCache), current = workInProgress.flags, current & 65536 ? (workInProgress.flags = current & -65537 | 128, workInProgress) : null;
        case 24:
          return popProvider(CacheContext), null;
        case 25:
          return null;
        default:
          return null;
      }
    }
    function unwindInterruptedWork(current, interruptedWork) {
      popTreeContext(interruptedWork);
      switch (interruptedWork.tag) {
        case 3:
          popProvider(CacheContext);
          popHostContainer();
          break;
        case 26:
        case 27:
        case 5:
          popHostContext(interruptedWork);
          break;
        case 4:
          popHostContainer();
          break;
        case 31:
          interruptedWork.memoizedState !== null && popSuspenseHandler(interruptedWork);
          break;
        case 13:
          popSuspenseHandler(interruptedWork);
          break;
        case 19:
          pop(suspenseStackCursor);
          break;
        case 10:
          popProvider(interruptedWork.type);
          break;
        case 22:
        case 23:
          popSuspenseHandler(interruptedWork);
          popHiddenContext();
          current !== null && pop(resumedCache);
          break;
        case 24:
          popProvider(CacheContext);
      }
    }
    function commitHookEffectListMount(flags, finishedWork) {
      try {
        var updateQueue = finishedWork.updateQueue, lastEffect = updateQueue !== null ? updateQueue.lastEffect : null;
        if (lastEffect !== null) {
          var firstEffect = lastEffect.next;
          updateQueue = firstEffect;
          do {
            if ((updateQueue.tag & flags) === flags) {
              lastEffect = undefined;
              var create = updateQueue.create, inst = updateQueue.inst;
              lastEffect = create();
              inst.destroy = lastEffect;
            }
            updateQueue = updateQueue.next;
          } while (updateQueue !== firstEffect);
        }
      } catch (error) {
        captureCommitPhaseError(finishedWork, finishedWork.return, error);
      }
    }
    function commitHookEffectListUnmount(flags, finishedWork, nearestMountedAncestor$jscomp$0) {
      try {
        var updateQueue = finishedWork.updateQueue, lastEffect = updateQueue !== null ? updateQueue.lastEffect : null;
        if (lastEffect !== null) {
          var firstEffect = lastEffect.next;
          updateQueue = firstEffect;
          do {
            if ((updateQueue.tag & flags) === flags) {
              var inst = updateQueue.inst, destroy = inst.destroy;
              if (destroy !== undefined) {
                inst.destroy = undefined;
                lastEffect = finishedWork;
                var nearestMountedAncestor = nearestMountedAncestor$jscomp$0, destroy_ = destroy;
                try {
                  destroy_();
                } catch (error) {
                  captureCommitPhaseError(lastEffect, nearestMountedAncestor, error);
                }
              }
            }
            updateQueue = updateQueue.next;
          } while (updateQueue !== firstEffect);
        }
      } catch (error) {
        captureCommitPhaseError(finishedWork, finishedWork.return, error);
      }
    }
    function commitClassCallbacks(finishedWork) {
      var updateQueue = finishedWork.updateQueue;
      if (updateQueue !== null) {
        var instance = finishedWork.stateNode;
        try {
          commitCallbacks(updateQueue, instance);
        } catch (error) {
          captureCommitPhaseError(finishedWork, finishedWork.return, error);
        }
      }
    }
    function safelyCallComponentWillUnmount(current, nearestMountedAncestor, instance) {
      instance.props = resolveClassComponentProps(current.type, current.memoizedProps);
      instance.state = current.memoizedState;
      try {
        instance.componentWillUnmount();
      } catch (error) {
        captureCommitPhaseError(current, nearestMountedAncestor, error);
      }
    }
    function safelyAttachRef(current, nearestMountedAncestor) {
      try {
        var ref = current.ref;
        if (ref !== null) {
          switch (current.tag) {
            case 26:
            case 27:
            case 5:
              var instanceToUse = current.stateNode;
              break;
            case 30:
              instanceToUse = current.stateNode;
              break;
            default:
              instanceToUse = current.stateNode;
          }
          typeof ref === "function" ? current.refCleanup = ref(instanceToUse) : ref.current = instanceToUse;
        }
      } catch (error) {
        captureCommitPhaseError(current, nearestMountedAncestor, error);
      }
    }
    function safelyDetachRef(current, nearestMountedAncestor) {
      var ref = current.ref, refCleanup = current.refCleanup;
      if (ref !== null)
        if (typeof refCleanup === "function")
          try {
            refCleanup();
          } catch (error) {
            captureCommitPhaseError(current, nearestMountedAncestor, error);
          } finally {
            current.refCleanup = null, current = current.alternate, current != null && (current.refCleanup = null);
          }
        else if (typeof ref === "function")
          try {
            ref(null);
          } catch (error$140) {
            captureCommitPhaseError(current, nearestMountedAncestor, error$140);
          }
        else
          ref.current = null;
    }
    function commitHostMount(finishedWork) {
      var { type, memoizedProps: props, stateNode: instance } = finishedWork;
      try {
        a:
          switch (type) {
            case "button":
            case "input":
            case "select":
            case "textarea":
              props.autoFocus && instance.focus();
              break a;
            case "img":
              props.src ? instance.src = props.src : props.srcSet && (instance.srcset = props.srcSet);
          }
      } catch (error) {
        captureCommitPhaseError(finishedWork, finishedWork.return, error);
      }
    }
    function commitHostUpdate(finishedWork, newProps, oldProps) {
      try {
        var domElement = finishedWork.stateNode;
        updateProperties(domElement, finishedWork.type, oldProps, newProps);
        domElement[internalPropsKey] = newProps;
      } catch (error) {
        captureCommitPhaseError(finishedWork, finishedWork.return, error);
      }
    }
    function isHostParent(fiber) {
      return fiber.tag === 5 || fiber.tag === 3 || fiber.tag === 26 || fiber.tag === 27 && isSingletonScope(fiber.type) || fiber.tag === 4;
    }
    function getHostSibling(fiber) {
      a:
        for (;; ) {
          for (;fiber.sibling === null; ) {
            if (fiber.return === null || isHostParent(fiber.return))
              return null;
            fiber = fiber.return;
          }
          fiber.sibling.return = fiber.return;
          for (fiber = fiber.sibling;fiber.tag !== 5 && fiber.tag !== 6 && fiber.tag !== 18; ) {
            if (fiber.tag === 27 && isSingletonScope(fiber.type))
              continue a;
            if (fiber.flags & 2)
              continue a;
            if (fiber.child === null || fiber.tag === 4)
              continue a;
            else
              fiber.child.return = fiber, fiber = fiber.child;
          }
          if (!(fiber.flags & 2))
            return fiber.stateNode;
        }
    }
    function insertOrAppendPlacementNodeIntoContainer(node, before, parent) {
      var tag = node.tag;
      if (tag === 5 || tag === 6)
        node = node.stateNode, before ? (parent.nodeType === 9 ? parent.body : parent.nodeName === "HTML" ? parent.ownerDocument.body : parent).insertBefore(node, before) : (before = parent.nodeType === 9 ? parent.body : parent.nodeName === "HTML" ? parent.ownerDocument.body : parent, before.appendChild(node), parent = parent._reactRootContainer, parent !== null && parent !== undefined || before.onclick !== null || (before.onclick = noop$1));
      else if (tag !== 4 && (tag === 27 && isSingletonScope(node.type) && (parent = node.stateNode, before = null), node = node.child, node !== null))
        for (insertOrAppendPlacementNodeIntoContainer(node, before, parent), node = node.sibling;node !== null; )
          insertOrAppendPlacementNodeIntoContainer(node, before, parent), node = node.sibling;
    }
    function insertOrAppendPlacementNode(node, before, parent) {
      var tag = node.tag;
      if (tag === 5 || tag === 6)
        node = node.stateNode, before ? parent.insertBefore(node, before) : parent.appendChild(node);
      else if (tag !== 4 && (tag === 27 && isSingletonScope(node.type) && (parent = node.stateNode), node = node.child, node !== null))
        for (insertOrAppendPlacementNode(node, before, parent), node = node.sibling;node !== null; )
          insertOrAppendPlacementNode(node, before, parent), node = node.sibling;
    }
    function commitHostSingletonAcquisition(finishedWork) {
      var { stateNode: singleton, memoizedProps: props } = finishedWork;
      try {
        for (var type = finishedWork.type, attributes = singleton.attributes;attributes.length; )
          singleton.removeAttributeNode(attributes[0]);
        setInitialProperties(singleton, type, props);
        singleton[internalInstanceKey] = finishedWork;
        singleton[internalPropsKey] = props;
      } catch (error) {
        captureCommitPhaseError(finishedWork, finishedWork.return, error);
      }
    }
    var offscreenSubtreeIsHidden = false;
    var offscreenSubtreeWasHidden = false;
    var needsFormReset = false;
    var PossiblyWeakSet = typeof WeakSet === "function" ? WeakSet : Set;
    var nextEffect = null;
    function commitBeforeMutationEffects(root, firstChild) {
      root = root.containerInfo;
      eventsEnabled = _enabled;
      root = getActiveElementDeep(root);
      if (hasSelectionCapabilities(root)) {
        if ("selectionStart" in root)
          var JSCompiler_temp = {
            start: root.selectionStart,
            end: root.selectionEnd
          };
        else
          a: {
            JSCompiler_temp = (JSCompiler_temp = root.ownerDocument) && JSCompiler_temp.defaultView || window;
            var selection = JSCompiler_temp.getSelection && JSCompiler_temp.getSelection();
            if (selection && selection.rangeCount !== 0) {
              JSCompiler_temp = selection.anchorNode;
              var anchorOffset = selection.anchorOffset, focusNode = selection.focusNode;
              selection = selection.focusOffset;
              try {
                JSCompiler_temp.nodeType, focusNode.nodeType;
              } catch (e$20) {
                JSCompiler_temp = null;
                break a;
              }
              var length = 0, start = -1, end = -1, indexWithinAnchor = 0, indexWithinFocus = 0, node = root, parentNode = null;
              b:
                for (;; ) {
                  for (var next;; ) {
                    node !== JSCompiler_temp || anchorOffset !== 0 && node.nodeType !== 3 || (start = length + anchorOffset);
                    node !== focusNode || selection !== 0 && node.nodeType !== 3 || (end = length + selection);
                    node.nodeType === 3 && (length += node.nodeValue.length);
                    if ((next = node.firstChild) === null)
                      break;
                    parentNode = node;
                    node = next;
                  }
                  for (;; ) {
                    if (node === root)
                      break b;
                    parentNode === JSCompiler_temp && ++indexWithinAnchor === anchorOffset && (start = length);
                    parentNode === focusNode && ++indexWithinFocus === selection && (end = length);
                    if ((next = node.nextSibling) !== null)
                      break;
                    node = parentNode;
                    parentNode = node.parentNode;
                  }
                  node = next;
                }
              JSCompiler_temp = start === -1 || end === -1 ? null : { start, end };
            } else
              JSCompiler_temp = null;
          }
        JSCompiler_temp = JSCompiler_temp || { start: 0, end: 0 };
      } else
        JSCompiler_temp = null;
      selectionInformation = { focusedElem: root, selectionRange: JSCompiler_temp };
      _enabled = false;
      for (nextEffect = firstChild;nextEffect !== null; )
        if (firstChild = nextEffect, root = firstChild.child, (firstChild.subtreeFlags & 1028) !== 0 && root !== null)
          root.return = firstChild, nextEffect = root;
        else
          for (;nextEffect !== null; ) {
            firstChild = nextEffect;
            focusNode = firstChild.alternate;
            root = firstChild.flags;
            switch (firstChild.tag) {
              case 0:
                if ((root & 4) !== 0 && (root = firstChild.updateQueue, root = root !== null ? root.events : null, root !== null))
                  for (JSCompiler_temp = 0;JSCompiler_temp < root.length; JSCompiler_temp++)
                    anchorOffset = root[JSCompiler_temp], anchorOffset.ref.impl = anchorOffset.nextImpl;
                break;
              case 11:
              case 15:
                break;
              case 1:
                if ((root & 1024) !== 0 && focusNode !== null) {
                  root = undefined;
                  JSCompiler_temp = firstChild;
                  anchorOffset = focusNode.memoizedProps;
                  focusNode = focusNode.memoizedState;
                  selection = JSCompiler_temp.stateNode;
                  try {
                    var resolvedPrevProps = resolveClassComponentProps(JSCompiler_temp.type, anchorOffset);
                    root = selection.getSnapshotBeforeUpdate(resolvedPrevProps, focusNode);
                    selection.__reactInternalSnapshotBeforeUpdate = root;
                  } catch (error) {
                    captureCommitPhaseError(JSCompiler_temp, JSCompiler_temp.return, error);
                  }
                }
                break;
              case 3:
                if ((root & 1024) !== 0) {
                  if (root = firstChild.stateNode.containerInfo, JSCompiler_temp = root.nodeType, JSCompiler_temp === 9)
                    clearContainerSparingly(root);
                  else if (JSCompiler_temp === 1)
                    switch (root.nodeName) {
                      case "HEAD":
                      case "HTML":
                      case "BODY":
                        clearContainerSparingly(root);
                        break;
                      default:
                        root.textContent = "";
                    }
                }
                break;
              case 5:
              case 26:
              case 27:
              case 6:
              case 4:
              case 17:
                break;
              default:
                if ((root & 1024) !== 0)
                  throw Error(formatProdErrorMessage(163));
            }
            root = firstChild.sibling;
            if (root !== null) {
              root.return = firstChild.return;
              nextEffect = root;
              break;
            }
            nextEffect = firstChild.return;
          }
    }
    function commitLayoutEffectOnFiber(finishedRoot, current, finishedWork) {
      var flags = finishedWork.flags;
      switch (finishedWork.tag) {
        case 0:
        case 11:
        case 15:
          recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
          flags & 4 && commitHookEffectListMount(5, finishedWork);
          break;
        case 1:
          recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
          if (flags & 4)
            if (finishedRoot = finishedWork.stateNode, current === null)
              try {
                finishedRoot.componentDidMount();
              } catch (error) {
                captureCommitPhaseError(finishedWork, finishedWork.return, error);
              }
            else {
              var prevProps = resolveClassComponentProps(finishedWork.type, current.memoizedProps);
              current = current.memoizedState;
              try {
                finishedRoot.componentDidUpdate(prevProps, current, finishedRoot.__reactInternalSnapshotBeforeUpdate);
              } catch (error$139) {
                captureCommitPhaseError(finishedWork, finishedWork.return, error$139);
              }
            }
          flags & 64 && commitClassCallbacks(finishedWork);
          flags & 512 && safelyAttachRef(finishedWork, finishedWork.return);
          break;
        case 3:
          recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
          if (flags & 64 && (finishedRoot = finishedWork.updateQueue, finishedRoot !== null)) {
            current = null;
            if (finishedWork.child !== null)
              switch (finishedWork.child.tag) {
                case 27:
                case 5:
                  current = finishedWork.child.stateNode;
                  break;
                case 1:
                  current = finishedWork.child.stateNode;
              }
            try {
              commitCallbacks(finishedRoot, current);
            } catch (error) {
              captureCommitPhaseError(finishedWork, finishedWork.return, error);
            }
          }
          break;
        case 27:
          current === null && flags & 4 && commitHostSingletonAcquisition(finishedWork);
        case 26:
        case 5:
          recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
          current === null && flags & 4 && commitHostMount(finishedWork);
          flags & 512 && safelyAttachRef(finishedWork, finishedWork.return);
          break;
        case 12:
          recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
          break;
        case 31:
          recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
          flags & 4 && commitActivityHydrationCallbacks(finishedRoot, finishedWork);
          break;
        case 13:
          recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
          flags & 4 && commitSuspenseHydrationCallbacks(finishedRoot, finishedWork);
          flags & 64 && (finishedRoot = finishedWork.memoizedState, finishedRoot !== null && (finishedRoot = finishedRoot.dehydrated, finishedRoot !== null && (finishedWork = retryDehydratedSuspenseBoundary.bind(null, finishedWork), registerSuspenseInstanceRetry(finishedRoot, finishedWork))));
          break;
        case 22:
          flags = finishedWork.memoizedState !== null || offscreenSubtreeIsHidden;
          if (!flags) {
            current = current !== null && current.memoizedState !== null || offscreenSubtreeWasHidden;
            prevProps = offscreenSubtreeIsHidden;
            var prevOffscreenSubtreeWasHidden = offscreenSubtreeWasHidden;
            offscreenSubtreeIsHidden = flags;
            (offscreenSubtreeWasHidden = current) && !prevOffscreenSubtreeWasHidden ? recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, (finishedWork.subtreeFlags & 8772) !== 0) : recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
            offscreenSubtreeIsHidden = prevProps;
            offscreenSubtreeWasHidden = prevOffscreenSubtreeWasHidden;
          }
          break;
        case 30:
          break;
        default:
          recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
      }
    }
    function detachFiberAfterEffects(fiber) {
      var alternate = fiber.alternate;
      alternate !== null && (fiber.alternate = null, detachFiberAfterEffects(alternate));
      fiber.child = null;
      fiber.deletions = null;
      fiber.sibling = null;
      fiber.tag === 5 && (alternate = fiber.stateNode, alternate !== null && detachDeletedInstance(alternate));
      fiber.stateNode = null;
      fiber.return = null;
      fiber.dependencies = null;
      fiber.memoizedProps = null;
      fiber.memoizedState = null;
      fiber.pendingProps = null;
      fiber.stateNode = null;
      fiber.updateQueue = null;
    }
    var hostParent = null;
    var hostParentIsContainer = false;
    function recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, parent) {
      for (parent = parent.child;parent !== null; )
        commitDeletionEffectsOnFiber(finishedRoot, nearestMountedAncestor, parent), parent = parent.sibling;
    }
    function commitDeletionEffectsOnFiber(finishedRoot, nearestMountedAncestor, deletedFiber) {
      if (injectedHook && typeof injectedHook.onCommitFiberUnmount === "function")
        try {
          injectedHook.onCommitFiberUnmount(rendererID, deletedFiber);
        } catch (err) {}
      switch (deletedFiber.tag) {
        case 26:
          offscreenSubtreeWasHidden || safelyDetachRef(deletedFiber, nearestMountedAncestor);
          recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
          deletedFiber.memoizedState ? deletedFiber.memoizedState.count-- : deletedFiber.stateNode && (deletedFiber = deletedFiber.stateNode, deletedFiber.parentNode.removeChild(deletedFiber));
          break;
        case 27:
          offscreenSubtreeWasHidden || safelyDetachRef(deletedFiber, nearestMountedAncestor);
          var prevHostParent = hostParent, prevHostParentIsContainer = hostParentIsContainer;
          isSingletonScope(deletedFiber.type) && (hostParent = deletedFiber.stateNode, hostParentIsContainer = false);
          recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
          releaseSingletonInstance(deletedFiber.stateNode);
          hostParent = prevHostParent;
          hostParentIsContainer = prevHostParentIsContainer;
          break;
        case 5:
          offscreenSubtreeWasHidden || safelyDetachRef(deletedFiber, nearestMountedAncestor);
        case 6:
          prevHostParent = hostParent;
          prevHostParentIsContainer = hostParentIsContainer;
          hostParent = null;
          recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
          hostParent = prevHostParent;
          hostParentIsContainer = prevHostParentIsContainer;
          if (hostParent !== null)
            if (hostParentIsContainer)
              try {
                (hostParent.nodeType === 9 ? hostParent.body : hostParent.nodeName === "HTML" ? hostParent.ownerDocument.body : hostParent).removeChild(deletedFiber.stateNode);
              } catch (error) {
                captureCommitPhaseError(deletedFiber, nearestMountedAncestor, error);
              }
            else
              try {
                hostParent.removeChild(deletedFiber.stateNode);
              } catch (error) {
                captureCommitPhaseError(deletedFiber, nearestMountedAncestor, error);
              }
          break;
        case 18:
          hostParent !== null && (hostParentIsContainer ? (finishedRoot = hostParent, clearHydrationBoundary(finishedRoot.nodeType === 9 ? finishedRoot.body : finishedRoot.nodeName === "HTML" ? finishedRoot.ownerDocument.body : finishedRoot, deletedFiber.stateNode), retryIfBlockedOn(finishedRoot)) : clearHydrationBoundary(hostParent, deletedFiber.stateNode));
          break;
        case 4:
          prevHostParent = hostParent;
          prevHostParentIsContainer = hostParentIsContainer;
          hostParent = deletedFiber.stateNode.containerInfo;
          hostParentIsContainer = true;
          recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
          hostParent = prevHostParent;
          hostParentIsContainer = prevHostParentIsContainer;
          break;
        case 0:
        case 11:
        case 14:
        case 15:
          commitHookEffectListUnmount(2, deletedFiber, nearestMountedAncestor);
          offscreenSubtreeWasHidden || commitHookEffectListUnmount(4, deletedFiber, nearestMountedAncestor);
          recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
          break;
        case 1:
          offscreenSubtreeWasHidden || (safelyDetachRef(deletedFiber, nearestMountedAncestor), prevHostParent = deletedFiber.stateNode, typeof prevHostParent.componentWillUnmount === "function" && safelyCallComponentWillUnmount(deletedFiber, nearestMountedAncestor, prevHostParent));
          recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
          break;
        case 21:
          recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
          break;
        case 22:
          offscreenSubtreeWasHidden = (prevHostParent = offscreenSubtreeWasHidden) || deletedFiber.memoizedState !== null;
          recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
          offscreenSubtreeWasHidden = prevHostParent;
          break;
        default:
          recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
      }
    }
    function commitActivityHydrationCallbacks(finishedRoot, finishedWork) {
      if (finishedWork.memoizedState === null && (finishedRoot = finishedWork.alternate, finishedRoot !== null && (finishedRoot = finishedRoot.memoizedState, finishedRoot !== null))) {
        finishedRoot = finishedRoot.dehydrated;
        try {
          retryIfBlockedOn(finishedRoot);
        } catch (error) {
          captureCommitPhaseError(finishedWork, finishedWork.return, error);
        }
      }
    }
    function commitSuspenseHydrationCallbacks(finishedRoot, finishedWork) {
      if (finishedWork.memoizedState === null && (finishedRoot = finishedWork.alternate, finishedRoot !== null && (finishedRoot = finishedRoot.memoizedState, finishedRoot !== null && (finishedRoot = finishedRoot.dehydrated, finishedRoot !== null))))
        try {
          retryIfBlockedOn(finishedRoot);
        } catch (error) {
          captureCommitPhaseError(finishedWork, finishedWork.return, error);
        }
    }
    function getRetryCache(finishedWork) {
      switch (finishedWork.tag) {
        case 31:
        case 13:
        case 19:
          var retryCache = finishedWork.stateNode;
          retryCache === null && (retryCache = finishedWork.stateNode = new PossiblyWeakSet);
          return retryCache;
        case 22:
          return finishedWork = finishedWork.stateNode, retryCache = finishedWork._retryCache, retryCache === null && (retryCache = finishedWork._retryCache = new PossiblyWeakSet), retryCache;
        default:
          throw Error(formatProdErrorMessage(435, finishedWork.tag));
      }
    }
    function attachSuspenseRetryListeners(finishedWork, wakeables) {
      var retryCache = getRetryCache(finishedWork);
      wakeables.forEach(function(wakeable) {
        if (!retryCache.has(wakeable)) {
          retryCache.add(wakeable);
          var retry = resolveRetryWakeable.bind(null, finishedWork, wakeable);
          wakeable.then(retry, retry);
        }
      });
    }
    function recursivelyTraverseMutationEffects(root$jscomp$0, parentFiber) {
      var deletions = parentFiber.deletions;
      if (deletions !== null)
        for (var i = 0;i < deletions.length; i++) {
          var childToDelete = deletions[i], root = root$jscomp$0, returnFiber = parentFiber, parent = returnFiber;
          a:
            for (;parent !== null; ) {
              switch (parent.tag) {
                case 27:
                  if (isSingletonScope(parent.type)) {
                    hostParent = parent.stateNode;
                    hostParentIsContainer = false;
                    break a;
                  }
                  break;
                case 5:
                  hostParent = parent.stateNode;
                  hostParentIsContainer = false;
                  break a;
                case 3:
                case 4:
                  hostParent = parent.stateNode.containerInfo;
                  hostParentIsContainer = true;
                  break a;
              }
              parent = parent.return;
            }
          if (hostParent === null)
            throw Error(formatProdErrorMessage(160));
          commitDeletionEffectsOnFiber(root, returnFiber, childToDelete);
          hostParent = null;
          hostParentIsContainer = false;
          root = childToDelete.alternate;
          root !== null && (root.return = null);
          childToDelete.return = null;
        }
      if (parentFiber.subtreeFlags & 13886)
        for (parentFiber = parentFiber.child;parentFiber !== null; )
          commitMutationEffectsOnFiber(parentFiber, root$jscomp$0), parentFiber = parentFiber.sibling;
    }
    var currentHoistableRoot = null;
    function commitMutationEffectsOnFiber(finishedWork, root) {
      var current = finishedWork.alternate, flags = finishedWork.flags;
      switch (finishedWork.tag) {
        case 0:
        case 11:
        case 14:
        case 15:
          recursivelyTraverseMutationEffects(root, finishedWork);
          commitReconciliationEffects(finishedWork);
          flags & 4 && (commitHookEffectListUnmount(3, finishedWork, finishedWork.return), commitHookEffectListMount(3, finishedWork), commitHookEffectListUnmount(5, finishedWork, finishedWork.return));
          break;
        case 1:
          recursivelyTraverseMutationEffects(root, finishedWork);
          commitReconciliationEffects(finishedWork);
          flags & 512 && (offscreenSubtreeWasHidden || current === null || safelyDetachRef(current, current.return));
          flags & 64 && offscreenSubtreeIsHidden && (finishedWork = finishedWork.updateQueue, finishedWork !== null && (flags = finishedWork.callbacks, flags !== null && (current = finishedWork.shared.hiddenCallbacks, finishedWork.shared.hiddenCallbacks = current === null ? flags : current.concat(flags))));
          break;
        case 26:
          var hoistableRoot = currentHoistableRoot;
          recursivelyTraverseMutationEffects(root, finishedWork);
          commitReconciliationEffects(finishedWork);
          flags & 512 && (offscreenSubtreeWasHidden || current === null || safelyDetachRef(current, current.return));
          if (flags & 4) {
            var currentResource = current !== null ? current.memoizedState : null;
            flags = finishedWork.memoizedState;
            if (current === null)
              if (flags === null)
                if (finishedWork.stateNode === null) {
                  a: {
                    flags = finishedWork.type;
                    current = finishedWork.memoizedProps;
                    hoistableRoot = hoistableRoot.ownerDocument || hoistableRoot;
                    b:
                      switch (flags) {
                        case "title":
                          currentResource = hoistableRoot.getElementsByTagName("title")[0];
                          if (!currentResource || currentResource[internalHoistableMarker] || currentResource[internalInstanceKey] || currentResource.namespaceURI === "http://www.w3.org/2000/svg" || currentResource.hasAttribute("itemprop"))
                            currentResource = hoistableRoot.createElement(flags), hoistableRoot.head.insertBefore(currentResource, hoistableRoot.querySelector("head > title"));
                          setInitialProperties(currentResource, flags, current);
                          currentResource[internalInstanceKey] = finishedWork;
                          markNodeAsHoistable(currentResource);
                          flags = currentResource;
                          break a;
                        case "link":
                          var maybeNodes = getHydratableHoistableCache("link", "href", hoistableRoot).get(flags + (current.href || ""));
                          if (maybeNodes) {
                            for (var i = 0;i < maybeNodes.length; i++)
                              if (currentResource = maybeNodes[i], currentResource.getAttribute("href") === (current.href == null || current.href === "" ? null : current.href) && currentResource.getAttribute("rel") === (current.rel == null ? null : current.rel) && currentResource.getAttribute("title") === (current.title == null ? null : current.title) && currentResource.getAttribute("crossorigin") === (current.crossOrigin == null ? null : current.crossOrigin)) {
                                maybeNodes.splice(i, 1);
                                break b;
                              }
                          }
                          currentResource = hoistableRoot.createElement(flags);
                          setInitialProperties(currentResource, flags, current);
                          hoistableRoot.head.appendChild(currentResource);
                          break;
                        case "meta":
                          if (maybeNodes = getHydratableHoistableCache("meta", "content", hoistableRoot).get(flags + (current.content || ""))) {
                            for (i = 0;i < maybeNodes.length; i++)
                              if (currentResource = maybeNodes[i], currentResource.getAttribute("content") === (current.content == null ? null : "" + current.content) && currentResource.getAttribute("name") === (current.name == null ? null : current.name) && currentResource.getAttribute("property") === (current.property == null ? null : current.property) && currentResource.getAttribute("http-equiv") === (current.httpEquiv == null ? null : current.httpEquiv) && currentResource.getAttribute("charset") === (current.charSet == null ? null : current.charSet)) {
                                maybeNodes.splice(i, 1);
                                break b;
                              }
                          }
                          currentResource = hoistableRoot.createElement(flags);
                          setInitialProperties(currentResource, flags, current);
                          hoistableRoot.head.appendChild(currentResource);
                          break;
                        default:
                          throw Error(formatProdErrorMessage(468, flags));
                      }
                    currentResource[internalInstanceKey] = finishedWork;
                    markNodeAsHoistable(currentResource);
                    flags = currentResource;
                  }
                  finishedWork.stateNode = flags;
                } else
                  mountHoistable(hoistableRoot, finishedWork.type, finishedWork.stateNode);
              else
                finishedWork.stateNode = acquireResource(hoistableRoot, flags, finishedWork.memoizedProps);
            else
              currentResource !== flags ? (currentResource === null ? current.stateNode !== null && (current = current.stateNode, current.parentNode.removeChild(current)) : currentResource.count--, flags === null ? mountHoistable(hoistableRoot, finishedWork.type, finishedWork.stateNode) : acquireResource(hoistableRoot, flags, finishedWork.memoizedProps)) : flags === null && finishedWork.stateNode !== null && commitHostUpdate(finishedWork, finishedWork.memoizedProps, current.memoizedProps);
          }
          break;
        case 27:
          recursivelyTraverseMutationEffects(root, finishedWork);
          commitReconciliationEffects(finishedWork);
          flags & 512 && (offscreenSubtreeWasHidden || current === null || safelyDetachRef(current, current.return));
          current !== null && flags & 4 && commitHostUpdate(finishedWork, finishedWork.memoizedProps, current.memoizedProps);
          break;
        case 5:
          recursivelyTraverseMutationEffects(root, finishedWork);
          commitReconciliationEffects(finishedWork);
          flags & 512 && (offscreenSubtreeWasHidden || current === null || safelyDetachRef(current, current.return));
          if (finishedWork.flags & 32) {
            hoistableRoot = finishedWork.stateNode;
            try {
              setTextContent(hoistableRoot, "");
            } catch (error) {
              captureCommitPhaseError(finishedWork, finishedWork.return, error);
            }
          }
          flags & 4 && finishedWork.stateNode != null && (hoistableRoot = finishedWork.memoizedProps, commitHostUpdate(finishedWork, hoistableRoot, current !== null ? current.memoizedProps : hoistableRoot));
          flags & 1024 && (needsFormReset = true);
          break;
        case 6:
          recursivelyTraverseMutationEffects(root, finishedWork);
          commitReconciliationEffects(finishedWork);
          if (flags & 4) {
            if (finishedWork.stateNode === null)
              throw Error(formatProdErrorMessage(162));
            flags = finishedWork.memoizedProps;
            current = finishedWork.stateNode;
            try {
              current.nodeValue = flags;
            } catch (error) {
              captureCommitPhaseError(finishedWork, finishedWork.return, error);
            }
          }
          break;
        case 3:
          tagCaches = null;
          hoistableRoot = currentHoistableRoot;
          currentHoistableRoot = getHoistableRoot(root.containerInfo);
          recursivelyTraverseMutationEffects(root, finishedWork);
          currentHoistableRoot = hoistableRoot;
          commitReconciliationEffects(finishedWork);
          if (flags & 4 && current !== null && current.memoizedState.isDehydrated)
            try {
              retryIfBlockedOn(root.containerInfo);
            } catch (error) {
              captureCommitPhaseError(finishedWork, finishedWork.return, error);
            }
          needsFormReset && (needsFormReset = false, recursivelyResetForms(finishedWork));
          break;
        case 4:
          flags = currentHoistableRoot;
          currentHoistableRoot = getHoistableRoot(finishedWork.stateNode.containerInfo);
          recursivelyTraverseMutationEffects(root, finishedWork);
          commitReconciliationEffects(finishedWork);
          currentHoistableRoot = flags;
          break;
        case 12:
          recursivelyTraverseMutationEffects(root, finishedWork);
          commitReconciliationEffects(finishedWork);
          break;
        case 31:
          recursivelyTraverseMutationEffects(root, finishedWork);
          commitReconciliationEffects(finishedWork);
          flags & 4 && (flags = finishedWork.updateQueue, flags !== null && (finishedWork.updateQueue = null, attachSuspenseRetryListeners(finishedWork, flags)));
          break;
        case 13:
          recursivelyTraverseMutationEffects(root, finishedWork);
          commitReconciliationEffects(finishedWork);
          finishedWork.child.flags & 8192 && finishedWork.memoizedState !== null !== (current !== null && current.memoizedState !== null) && (globalMostRecentFallbackTime = now());
          flags & 4 && (flags = finishedWork.updateQueue, flags !== null && (finishedWork.updateQueue = null, attachSuspenseRetryListeners(finishedWork, flags)));
          break;
        case 22:
          hoistableRoot = finishedWork.memoizedState !== null;
          var wasHidden = current !== null && current.memoizedState !== null, prevOffscreenSubtreeIsHidden = offscreenSubtreeIsHidden, prevOffscreenSubtreeWasHidden = offscreenSubtreeWasHidden;
          offscreenSubtreeIsHidden = prevOffscreenSubtreeIsHidden || hoistableRoot;
          offscreenSubtreeWasHidden = prevOffscreenSubtreeWasHidden || wasHidden;
          recursivelyTraverseMutationEffects(root, finishedWork);
          offscreenSubtreeWasHidden = prevOffscreenSubtreeWasHidden;
          offscreenSubtreeIsHidden = prevOffscreenSubtreeIsHidden;
          commitReconciliationEffects(finishedWork);
          if (flags & 8192)
            a:
              for (root = finishedWork.stateNode, root._visibility = hoistableRoot ? root._visibility & -2 : root._visibility | 1, hoistableRoot && (current === null || wasHidden || offscreenSubtreeIsHidden || offscreenSubtreeWasHidden || recursivelyTraverseDisappearLayoutEffects(finishedWork)), current = null, root = finishedWork;; ) {
                if (root.tag === 5 || root.tag === 26) {
                  if (current === null) {
                    wasHidden = current = root;
                    try {
                      if (currentResource = wasHidden.stateNode, hoistableRoot)
                        maybeNodes = currentResource.style, typeof maybeNodes.setProperty === "function" ? maybeNodes.setProperty("display", "none", "important") : maybeNodes.display = "none";
                      else {
                        i = wasHidden.stateNode;
                        var styleProp = wasHidden.memoizedProps.style, display = styleProp !== undefined && styleProp !== null && styleProp.hasOwnProperty("display") ? styleProp.display : null;
                        i.style.display = display == null || typeof display === "boolean" ? "" : ("" + display).trim();
                      }
                    } catch (error) {
                      captureCommitPhaseError(wasHidden, wasHidden.return, error);
                    }
                  }
                } else if (root.tag === 6) {
                  if (current === null) {
                    wasHidden = root;
                    try {
                      wasHidden.stateNode.nodeValue = hoistableRoot ? "" : wasHidden.memoizedProps;
                    } catch (error) {
                      captureCommitPhaseError(wasHidden, wasHidden.return, error);
                    }
                  }
                } else if (root.tag === 18) {
                  if (current === null) {
                    wasHidden = root;
                    try {
                      var instance = wasHidden.stateNode;
                      hoistableRoot ? hideOrUnhideDehydratedBoundary(instance, true) : hideOrUnhideDehydratedBoundary(wasHidden.stateNode, false);
                    } catch (error) {
                      captureCommitPhaseError(wasHidden, wasHidden.return, error);
                    }
                  }
                } else if ((root.tag !== 22 && root.tag !== 23 || root.memoizedState === null || root === finishedWork) && root.child !== null) {
                  root.child.return = root;
                  root = root.child;
                  continue;
                }
                if (root === finishedWork)
                  break a;
                for (;root.sibling === null; ) {
                  if (root.return === null || root.return === finishedWork)
                    break a;
                  current === root && (current = null);
                  root = root.return;
                }
                current === root && (current = null);
                root.sibling.return = root.return;
                root = root.sibling;
              }
          flags & 4 && (flags = finishedWork.updateQueue, flags !== null && (current = flags.retryQueue, current !== null && (flags.retryQueue = null, attachSuspenseRetryListeners(finishedWork, current))));
          break;
        case 19:
          recursivelyTraverseMutationEffects(root, finishedWork);
          commitReconciliationEffects(finishedWork);
          flags & 4 && (flags = finishedWork.updateQueue, flags !== null && (finishedWork.updateQueue = null, attachSuspenseRetryListeners(finishedWork, flags)));
          break;
        case 30:
          break;
        case 21:
          break;
        default:
          recursivelyTraverseMutationEffects(root, finishedWork), commitReconciliationEffects(finishedWork);
      }
    }
    function commitReconciliationEffects(finishedWork) {
      var flags = finishedWork.flags;
      if (flags & 2) {
        try {
          for (var hostParentFiber, parentFiber = finishedWork.return;parentFiber !== null; ) {
            if (isHostParent(parentFiber)) {
              hostParentFiber = parentFiber;
              break;
            }
            parentFiber = parentFiber.return;
          }
          if (hostParentFiber == null)
            throw Error(formatProdErrorMessage(160));
          switch (hostParentFiber.tag) {
            case 27:
              var parent = hostParentFiber.stateNode, before = getHostSibling(finishedWork);
              insertOrAppendPlacementNode(finishedWork, before, parent);
              break;
            case 5:
              var parent$141 = hostParentFiber.stateNode;
              hostParentFiber.flags & 32 && (setTextContent(parent$141, ""), hostParentFiber.flags &= -33);
              var before$142 = getHostSibling(finishedWork);
              insertOrAppendPlacementNode(finishedWork, before$142, parent$141);
              break;
            case 3:
            case 4:
              var parent$143 = hostParentFiber.stateNode.containerInfo, before$144 = getHostSibling(finishedWork);
              insertOrAppendPlacementNodeIntoContainer(finishedWork, before$144, parent$143);
              break;
            default:
              throw Error(formatProdErrorMessage(161));
          }
        } catch (error) {
          captureCommitPhaseError(finishedWork, finishedWork.return, error);
        }
        finishedWork.flags &= -3;
      }
      flags & 4096 && (finishedWork.flags &= -4097);
    }
    function recursivelyResetForms(parentFiber) {
      if (parentFiber.subtreeFlags & 1024)
        for (parentFiber = parentFiber.child;parentFiber !== null; ) {
          var fiber = parentFiber;
          recursivelyResetForms(fiber);
          fiber.tag === 5 && fiber.flags & 1024 && fiber.stateNode.reset();
          parentFiber = parentFiber.sibling;
        }
    }
    function recursivelyTraverseLayoutEffects(root, parentFiber) {
      if (parentFiber.subtreeFlags & 8772)
        for (parentFiber = parentFiber.child;parentFiber !== null; )
          commitLayoutEffectOnFiber(root, parentFiber.alternate, parentFiber), parentFiber = parentFiber.sibling;
    }
    function recursivelyTraverseDisappearLayoutEffects(parentFiber) {
      for (parentFiber = parentFiber.child;parentFiber !== null; ) {
        var finishedWork = parentFiber;
        switch (finishedWork.tag) {
          case 0:
          case 11:
          case 14:
          case 15:
            commitHookEffectListUnmount(4, finishedWork, finishedWork.return);
            recursivelyTraverseDisappearLayoutEffects(finishedWork);
            break;
          case 1:
            safelyDetachRef(finishedWork, finishedWork.return);
            var instance = finishedWork.stateNode;
            typeof instance.componentWillUnmount === "function" && safelyCallComponentWillUnmount(finishedWork, finishedWork.return, instance);
            recursivelyTraverseDisappearLayoutEffects(finishedWork);
            break;
          case 27:
            releaseSingletonInstance(finishedWork.stateNode);
          case 26:
          case 5:
            safelyDetachRef(finishedWork, finishedWork.return);
            recursivelyTraverseDisappearLayoutEffects(finishedWork);
            break;
          case 22:
            finishedWork.memoizedState === null && recursivelyTraverseDisappearLayoutEffects(finishedWork);
            break;
          case 30:
            recursivelyTraverseDisappearLayoutEffects(finishedWork);
            break;
          default:
            recursivelyTraverseDisappearLayoutEffects(finishedWork);
        }
        parentFiber = parentFiber.sibling;
      }
    }
    function recursivelyTraverseReappearLayoutEffects(finishedRoot$jscomp$0, parentFiber, includeWorkInProgressEffects) {
      includeWorkInProgressEffects = includeWorkInProgressEffects && (parentFiber.subtreeFlags & 8772) !== 0;
      for (parentFiber = parentFiber.child;parentFiber !== null; ) {
        var current = parentFiber.alternate, finishedRoot = finishedRoot$jscomp$0, finishedWork = parentFiber, flags = finishedWork.flags;
        switch (finishedWork.tag) {
          case 0:
          case 11:
          case 15:
            recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, includeWorkInProgressEffects);
            commitHookEffectListMount(4, finishedWork);
            break;
          case 1:
            recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, includeWorkInProgressEffects);
            current = finishedWork;
            finishedRoot = current.stateNode;
            if (typeof finishedRoot.componentDidMount === "function")
              try {
                finishedRoot.componentDidMount();
              } catch (error) {
                captureCommitPhaseError(current, current.return, error);
              }
            current = finishedWork;
            finishedRoot = current.updateQueue;
            if (finishedRoot !== null) {
              var instance = current.stateNode;
              try {
                var hiddenCallbacks = finishedRoot.shared.hiddenCallbacks;
                if (hiddenCallbacks !== null)
                  for (finishedRoot.shared.hiddenCallbacks = null, finishedRoot = 0;finishedRoot < hiddenCallbacks.length; finishedRoot++)
                    callCallback(hiddenCallbacks[finishedRoot], instance);
              } catch (error) {
                captureCommitPhaseError(current, current.return, error);
              }
            }
            includeWorkInProgressEffects && flags & 64 && commitClassCallbacks(finishedWork);
            safelyAttachRef(finishedWork, finishedWork.return);
            break;
          case 27:
            commitHostSingletonAcquisition(finishedWork);
          case 26:
          case 5:
            recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, includeWorkInProgressEffects);
            includeWorkInProgressEffects && current === null && flags & 4 && commitHostMount(finishedWork);
            safelyAttachRef(finishedWork, finishedWork.return);
            break;
          case 12:
            recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, includeWorkInProgressEffects);
            break;
          case 31:
            recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, includeWorkInProgressEffects);
            includeWorkInProgressEffects && flags & 4 && commitActivityHydrationCallbacks(finishedRoot, finishedWork);
            break;
          case 13:
            recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, includeWorkInProgressEffects);
            includeWorkInProgressEffects && flags & 4 && commitSuspenseHydrationCallbacks(finishedRoot, finishedWork);
            break;
          case 22:
            finishedWork.memoizedState === null && recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, includeWorkInProgressEffects);
            safelyAttachRef(finishedWork, finishedWork.return);
            break;
          case 30:
            break;
          default:
            recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, includeWorkInProgressEffects);
        }
        parentFiber = parentFiber.sibling;
      }
    }
    function commitOffscreenPassiveMountEffects(current, finishedWork) {
      var previousCache = null;
      current !== null && current.memoizedState !== null && current.memoizedState.cachePool !== null && (previousCache = current.memoizedState.cachePool.pool);
      current = null;
      finishedWork.memoizedState !== null && finishedWork.memoizedState.cachePool !== null && (current = finishedWork.memoizedState.cachePool.pool);
      current !== previousCache && (current != null && current.refCount++, previousCache != null && releaseCache(previousCache));
    }
    function commitCachePassiveMountEffect(current, finishedWork) {
      current = null;
      finishedWork.alternate !== null && (current = finishedWork.alternate.memoizedState.cache);
      finishedWork = finishedWork.memoizedState.cache;
      finishedWork !== current && (finishedWork.refCount++, current != null && releaseCache(current));
    }
    function recursivelyTraversePassiveMountEffects(root, parentFiber, committedLanes, committedTransitions) {
      if (parentFiber.subtreeFlags & 10256)
        for (parentFiber = parentFiber.child;parentFiber !== null; )
          commitPassiveMountOnFiber(root, parentFiber, committedLanes, committedTransitions), parentFiber = parentFiber.sibling;
    }
    function commitPassiveMountOnFiber(finishedRoot, finishedWork, committedLanes, committedTransitions) {
      var flags = finishedWork.flags;
      switch (finishedWork.tag) {
        case 0:
        case 11:
        case 15:
          recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
          flags & 2048 && commitHookEffectListMount(9, finishedWork);
          break;
        case 1:
          recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
          break;
        case 3:
          recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
          flags & 2048 && (finishedRoot = null, finishedWork.alternate !== null && (finishedRoot = finishedWork.alternate.memoizedState.cache), finishedWork = finishedWork.memoizedState.cache, finishedWork !== finishedRoot && (finishedWork.refCount++, finishedRoot != null && releaseCache(finishedRoot)));
          break;
        case 12:
          if (flags & 2048) {
            recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
            finishedRoot = finishedWork.stateNode;
            try {
              var _finishedWork$memoize2 = finishedWork.memoizedProps, id = _finishedWork$memoize2.id, onPostCommit = _finishedWork$memoize2.onPostCommit;
              typeof onPostCommit === "function" && onPostCommit(id, finishedWork.alternate === null ? "mount" : "update", finishedRoot.passiveEffectDuration, -0);
            } catch (error) {
              captureCommitPhaseError(finishedWork, finishedWork.return, error);
            }
          } else
            recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
          break;
        case 31:
          recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
          break;
        case 13:
          recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
          break;
        case 23:
          break;
        case 22:
          _finishedWork$memoize2 = finishedWork.stateNode;
          id = finishedWork.alternate;
          finishedWork.memoizedState !== null ? _finishedWork$memoize2._visibility & 2 ? recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions) : recursivelyTraverseAtomicPassiveEffects(finishedRoot, finishedWork) : _finishedWork$memoize2._visibility & 2 ? recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions) : (_finishedWork$memoize2._visibility |= 2, recursivelyTraverseReconnectPassiveEffects(finishedRoot, finishedWork, committedLanes, committedTransitions, (finishedWork.subtreeFlags & 10256) !== 0 || false));
          flags & 2048 && commitOffscreenPassiveMountEffects(id, finishedWork);
          break;
        case 24:
          recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
          flags & 2048 && commitCachePassiveMountEffect(finishedWork.alternate, finishedWork);
          break;
        default:
          recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
      }
    }
    function recursivelyTraverseReconnectPassiveEffects(finishedRoot$jscomp$0, parentFiber, committedLanes$jscomp$0, committedTransitions$jscomp$0, includeWorkInProgressEffects) {
      includeWorkInProgressEffects = includeWorkInProgressEffects && ((parentFiber.subtreeFlags & 10256) !== 0 || false);
      for (parentFiber = parentFiber.child;parentFiber !== null; ) {
        var finishedRoot = finishedRoot$jscomp$0, finishedWork = parentFiber, committedLanes = committedLanes$jscomp$0, committedTransitions = committedTransitions$jscomp$0, flags = finishedWork.flags;
        switch (finishedWork.tag) {
          case 0:
          case 11:
          case 15:
            recursivelyTraverseReconnectPassiveEffects(finishedRoot, finishedWork, committedLanes, committedTransitions, includeWorkInProgressEffects);
            commitHookEffectListMount(8, finishedWork);
            break;
          case 23:
            break;
          case 22:
            var instance = finishedWork.stateNode;
            finishedWork.memoizedState !== null ? instance._visibility & 2 ? recursivelyTraverseReconnectPassiveEffects(finishedRoot, finishedWork, committedLanes, committedTransitions, includeWorkInProgressEffects) : recursivelyTraverseAtomicPassiveEffects(finishedRoot, finishedWork) : (instance._visibility |= 2, recursivelyTraverseReconnectPassiveEffects(finishedRoot, finishedWork, committedLanes, committedTransitions, includeWorkInProgressEffects));
            includeWorkInProgressEffects && flags & 2048 && commitOffscreenPassiveMountEffects(finishedWork.alternate, finishedWork);
            break;
          case 24:
            recursivelyTraverseReconnectPassiveEffects(finishedRoot, finishedWork, committedLanes, committedTransitions, includeWorkInProgressEffects);
            includeWorkInProgressEffects && flags & 2048 && commitCachePassiveMountEffect(finishedWork.alternate, finishedWork);
            break;
          default:
            recursivelyTraverseReconnectPassiveEffects(finishedRoot, finishedWork, committedLanes, committedTransitions, includeWorkInProgressEffects);
        }
        parentFiber = parentFiber.sibling;
      }
    }
    function recursivelyTraverseAtomicPassiveEffects(finishedRoot$jscomp$0, parentFiber) {
      if (parentFiber.subtreeFlags & 10256)
        for (parentFiber = parentFiber.child;parentFiber !== null; ) {
          var finishedRoot = finishedRoot$jscomp$0, finishedWork = parentFiber, flags = finishedWork.flags;
          switch (finishedWork.tag) {
            case 22:
              recursivelyTraverseAtomicPassiveEffects(finishedRoot, finishedWork);
              flags & 2048 && commitOffscreenPassiveMountEffects(finishedWork.alternate, finishedWork);
              break;
            case 24:
              recursivelyTraverseAtomicPassiveEffects(finishedRoot, finishedWork);
              flags & 2048 && commitCachePassiveMountEffect(finishedWork.alternate, finishedWork);
              break;
            default:
              recursivelyTraverseAtomicPassiveEffects(finishedRoot, finishedWork);
          }
          parentFiber = parentFiber.sibling;
        }
    }
    var suspenseyCommitFlag = 8192;
    function recursivelyAccumulateSuspenseyCommit(parentFiber, committedLanes, suspendedState) {
      if (parentFiber.subtreeFlags & suspenseyCommitFlag)
        for (parentFiber = parentFiber.child;parentFiber !== null; )
          accumulateSuspenseyCommitOnFiber(parentFiber, committedLanes, suspendedState), parentFiber = parentFiber.sibling;
    }
    function accumulateSuspenseyCommitOnFiber(fiber, committedLanes, suspendedState) {
      switch (fiber.tag) {
        case 26:
          recursivelyAccumulateSuspenseyCommit(fiber, committedLanes, suspendedState);
          fiber.flags & suspenseyCommitFlag && fiber.memoizedState !== null && suspendResource(suspendedState, currentHoistableRoot, fiber.memoizedState, fiber.memoizedProps);
          break;
        case 5:
          recursivelyAccumulateSuspenseyCommit(fiber, committedLanes, suspendedState);
          break;
        case 3:
        case 4:
          var previousHoistableRoot = currentHoistableRoot;
          currentHoistableRoot = getHoistableRoot(fiber.stateNode.containerInfo);
          recursivelyAccumulateSuspenseyCommit(fiber, committedLanes, suspendedState);
          currentHoistableRoot = previousHoistableRoot;
          break;
        case 22:
          fiber.memoizedState === null && (previousHoistableRoot = fiber.alternate, previousHoistableRoot !== null && previousHoistableRoot.memoizedState !== null ? (previousHoistableRoot = suspenseyCommitFlag, suspenseyCommitFlag = 16777216, recursivelyAccumulateSuspenseyCommit(fiber, committedLanes, suspendedState), suspenseyCommitFlag = previousHoistableRoot) : recursivelyAccumulateSuspenseyCommit(fiber, committedLanes, suspendedState));
          break;
        default:
          recursivelyAccumulateSuspenseyCommit(fiber, committedLanes, suspendedState);
      }
    }
    function detachAlternateSiblings(parentFiber) {
      var previousFiber = parentFiber.alternate;
      if (previousFiber !== null && (parentFiber = previousFiber.child, parentFiber !== null)) {
        previousFiber.child = null;
        do
          previousFiber = parentFiber.sibling, parentFiber.sibling = null, parentFiber = previousFiber;
        while (parentFiber !== null);
      }
    }
    function recursivelyTraversePassiveUnmountEffects(parentFiber) {
      var deletions = parentFiber.deletions;
      if ((parentFiber.flags & 16) !== 0) {
        if (deletions !== null)
          for (var i = 0;i < deletions.length; i++) {
            var childToDelete = deletions[i];
            nextEffect = childToDelete;
            commitPassiveUnmountEffectsInsideOfDeletedTree_begin(childToDelete, parentFiber);
          }
        detachAlternateSiblings(parentFiber);
      }
      if (parentFiber.subtreeFlags & 10256)
        for (parentFiber = parentFiber.child;parentFiber !== null; )
          commitPassiveUnmountOnFiber(parentFiber), parentFiber = parentFiber.sibling;
    }
    function commitPassiveUnmountOnFiber(finishedWork) {
      switch (finishedWork.tag) {
        case 0:
        case 11:
        case 15:
          recursivelyTraversePassiveUnmountEffects(finishedWork);
          finishedWork.flags & 2048 && commitHookEffectListUnmount(9, finishedWork, finishedWork.return);
          break;
        case 3:
          recursivelyTraversePassiveUnmountEffects(finishedWork);
          break;
        case 12:
          recursivelyTraversePassiveUnmountEffects(finishedWork);
          break;
        case 22:
          var instance = finishedWork.stateNode;
          finishedWork.memoizedState !== null && instance._visibility & 2 && (finishedWork.return === null || finishedWork.return.tag !== 13) ? (instance._visibility &= -3, recursivelyTraverseDisconnectPassiveEffects(finishedWork)) : recursivelyTraversePassiveUnmountEffects(finishedWork);
          break;
        default:
          recursivelyTraversePassiveUnmountEffects(finishedWork);
      }
    }
    function recursivelyTraverseDisconnectPassiveEffects(parentFiber) {
      var deletions = parentFiber.deletions;
      if ((parentFiber.flags & 16) !== 0) {
        if (deletions !== null)
          for (var i = 0;i < deletions.length; i++) {
            var childToDelete = deletions[i];
            nextEffect = childToDelete;
            commitPassiveUnmountEffectsInsideOfDeletedTree_begin(childToDelete, parentFiber);
          }
        detachAlternateSiblings(parentFiber);
      }
      for (parentFiber = parentFiber.child;parentFiber !== null; ) {
        deletions = parentFiber;
        switch (deletions.tag) {
          case 0:
          case 11:
          case 15:
            commitHookEffectListUnmount(8, deletions, deletions.return);
            recursivelyTraverseDisconnectPassiveEffects(deletions);
            break;
          case 22:
            i = deletions.stateNode;
            i._visibility & 2 && (i._visibility &= -3, recursivelyTraverseDisconnectPassiveEffects(deletions));
            break;
          default:
            recursivelyTraverseDisconnectPassiveEffects(deletions);
        }
        parentFiber = parentFiber.sibling;
      }
    }
    function commitPassiveUnmountEffectsInsideOfDeletedTree_begin(deletedSubtreeRoot, nearestMountedAncestor) {
      for (;nextEffect !== null; ) {
        var fiber = nextEffect;
        switch (fiber.tag) {
          case 0:
          case 11:
          case 15:
            commitHookEffectListUnmount(8, fiber, nearestMountedAncestor);
            break;
          case 23:
          case 22:
            if (fiber.memoizedState !== null && fiber.memoizedState.cachePool !== null) {
              var cache = fiber.memoizedState.cachePool.pool;
              cache != null && cache.refCount++;
            }
            break;
          case 24:
            releaseCache(fiber.memoizedState.cache);
        }
        cache = fiber.child;
        if (cache !== null)
          cache.return = fiber, nextEffect = cache;
        else
          a:
            for (fiber = deletedSubtreeRoot;nextEffect !== null; ) {
              cache = nextEffect;
              var sibling = cache.sibling, returnFiber = cache.return;
              detachFiberAfterEffects(cache);
              if (cache === fiber) {
                nextEffect = null;
                break a;
              }
              if (sibling !== null) {
                sibling.return = returnFiber;
                nextEffect = sibling;
                break a;
              }
              nextEffect = returnFiber;
            }
      }
    }
    var DefaultAsyncDispatcher = {
      getCacheForType: function(resourceType) {
        var cache = readContext(CacheContext), cacheForType = cache.data.get(resourceType);
        cacheForType === undefined && (cacheForType = resourceType(), cache.data.set(resourceType, cacheForType));
        return cacheForType;
      },
      cacheSignal: function() {
        return readContext(CacheContext).controller.signal;
      }
    };
    var PossiblyWeakMap = typeof WeakMap === "function" ? WeakMap : Map;
    var executionContext = 0;
    var workInProgressRoot = null;
    var workInProgress = null;
    var workInProgressRootRenderLanes = 0;
    var workInProgressSuspendedReason = 0;
    var workInProgressThrownValue = null;
    var workInProgressRootDidSkipSuspendedSiblings = false;
    var workInProgressRootIsPrerendering = false;
    var workInProgressRootDidAttachPingListener = false;
    var entangledRenderLanes = 0;
    var workInProgressRootExitStatus = 0;
    var workInProgressRootSkippedLanes = 0;
    var workInProgressRootInterleavedUpdatedLanes = 0;
    var workInProgressRootPingedLanes = 0;
    var workInProgressDeferredLane = 0;
    var workInProgressSuspendedRetryLanes = 0;
    var workInProgressRootConcurrentErrors = null;
    var workInProgressRootRecoverableErrors = null;
    var workInProgressRootDidIncludeRecursiveRenderUpdate = false;
    var globalMostRecentFallbackTime = 0;
    var globalMostRecentTransitionTime = 0;
    var workInProgressRootRenderTargetTime = Infinity;
    var workInProgressTransitions = null;
    var legacyErrorBoundariesThatAlreadyFailed = null;
    var pendingEffectsStatus = 0;
    var pendingEffectsRoot = null;
    var pendingFinishedWork = null;
    var pendingEffectsLanes = 0;
    var pendingEffectsRemainingLanes = 0;
    var pendingPassiveTransitions = null;
    var pendingRecoverableErrors = null;
    var nestedUpdateCount = 0;
    var rootWithNestedUpdates = null;
    function requestUpdateLane() {
      return (executionContext & 2) !== 0 && workInProgressRootRenderLanes !== 0 ? workInProgressRootRenderLanes & -workInProgressRootRenderLanes : ReactSharedInternals.T !== null ? requestTransitionLane() : resolveUpdatePriority();
    }
    function requestDeferredLane() {
      if (workInProgressDeferredLane === 0)
        if ((workInProgressRootRenderLanes & 536870912) === 0 || isHydrating) {
          var lane = nextTransitionDeferredLane;
          nextTransitionDeferredLane <<= 1;
          (nextTransitionDeferredLane & 3932160) === 0 && (nextTransitionDeferredLane = 262144);
          workInProgressDeferredLane = lane;
        } else
          workInProgressDeferredLane = 536870912;
      lane = suspenseHandlerStackCursor.current;
      lane !== null && (lane.flags |= 32);
      return workInProgressDeferredLane;
    }
    function scheduleUpdateOnFiber(root, fiber, lane) {
      if (root === workInProgressRoot && (workInProgressSuspendedReason === 2 || workInProgressSuspendedReason === 9) || root.cancelPendingCommit !== null)
        prepareFreshStack(root, 0), markRootSuspended(root, workInProgressRootRenderLanes, workInProgressDeferredLane, false);
      markRootUpdated$1(root, lane);
      if ((executionContext & 2) === 0 || root !== workInProgressRoot)
        root === workInProgressRoot && ((executionContext & 2) === 0 && (workInProgressRootInterleavedUpdatedLanes |= lane), workInProgressRootExitStatus === 4 && markRootSuspended(root, workInProgressRootRenderLanes, workInProgressDeferredLane, false)), ensureRootIsScheduled(root);
    }
    function performWorkOnRoot(root$jscomp$0, lanes, forceSync) {
      if ((executionContext & 6) !== 0)
        throw Error(formatProdErrorMessage(327));
      var shouldTimeSlice = !forceSync && (lanes & 127) === 0 && (lanes & root$jscomp$0.expiredLanes) === 0 || checkIfRootIsPrerendering(root$jscomp$0, lanes), exitStatus = shouldTimeSlice ? renderRootConcurrent(root$jscomp$0, lanes) : renderRootSync(root$jscomp$0, lanes, true), renderWasConcurrent = shouldTimeSlice;
      do {
        if (exitStatus === 0) {
          workInProgressRootIsPrerendering && !shouldTimeSlice && markRootSuspended(root$jscomp$0, lanes, 0, false);
          break;
        } else {
          forceSync = root$jscomp$0.current.alternate;
          if (renderWasConcurrent && !isRenderConsistentWithExternalStores(forceSync)) {
            exitStatus = renderRootSync(root$jscomp$0, lanes, false);
            renderWasConcurrent = false;
            continue;
          }
          if (exitStatus === 2) {
            renderWasConcurrent = lanes;
            if (root$jscomp$0.errorRecoveryDisabledLanes & renderWasConcurrent)
              var JSCompiler_inline_result = 0;
            else
              JSCompiler_inline_result = root$jscomp$0.pendingLanes & -536870913, JSCompiler_inline_result = JSCompiler_inline_result !== 0 ? JSCompiler_inline_result : JSCompiler_inline_result & 536870912 ? 536870912 : 0;
            if (JSCompiler_inline_result !== 0) {
              lanes = JSCompiler_inline_result;
              a: {
                var root = root$jscomp$0;
                exitStatus = workInProgressRootConcurrentErrors;
                var wasRootDehydrated = root.current.memoizedState.isDehydrated;
                wasRootDehydrated && (prepareFreshStack(root, JSCompiler_inline_result).flags |= 256);
                JSCompiler_inline_result = renderRootSync(root, JSCompiler_inline_result, false);
                if (JSCompiler_inline_result !== 2) {
                  if (workInProgressRootDidAttachPingListener && !wasRootDehydrated) {
                    root.errorRecoveryDisabledLanes |= renderWasConcurrent;
                    workInProgressRootInterleavedUpdatedLanes |= renderWasConcurrent;
                    exitStatus = 4;
                    break a;
                  }
                  renderWasConcurrent = workInProgressRootRecoverableErrors;
                  workInProgressRootRecoverableErrors = exitStatus;
                  renderWasConcurrent !== null && (workInProgressRootRecoverableErrors === null ? workInProgressRootRecoverableErrors = renderWasConcurrent : workInProgressRootRecoverableErrors.push.apply(workInProgressRootRecoverableErrors, renderWasConcurrent));
                }
                exitStatus = JSCompiler_inline_result;
              }
              renderWasConcurrent = false;
              if (exitStatus !== 2)
                continue;
            }
          }
          if (exitStatus === 1) {
            prepareFreshStack(root$jscomp$0, 0);
            markRootSuspended(root$jscomp$0, lanes, 0, true);
            break;
          }
          a: {
            shouldTimeSlice = root$jscomp$0;
            renderWasConcurrent = exitStatus;
            switch (renderWasConcurrent) {
              case 0:
              case 1:
                throw Error(formatProdErrorMessage(345));
              case 4:
                if ((lanes & 4194048) !== lanes)
                  break;
              case 6:
                markRootSuspended(shouldTimeSlice, lanes, workInProgressDeferredLane, !workInProgressRootDidSkipSuspendedSiblings);
                break a;
              case 2:
                workInProgressRootRecoverableErrors = null;
                break;
              case 3:
              case 5:
                break;
              default:
                throw Error(formatProdErrorMessage(329));
            }
            if ((lanes & 62914560) === lanes && (exitStatus = globalMostRecentFallbackTime + 300 - now(), 10 < exitStatus)) {
              markRootSuspended(shouldTimeSlice, lanes, workInProgressDeferredLane, !workInProgressRootDidSkipSuspendedSiblings);
              if (getNextLanes(shouldTimeSlice, 0, true) !== 0)
                break a;
              pendingEffectsLanes = lanes;
              shouldTimeSlice.timeoutHandle = scheduleTimeout(commitRootWhenReady.bind(null, shouldTimeSlice, forceSync, workInProgressRootRecoverableErrors, workInProgressTransitions, workInProgressRootDidIncludeRecursiveRenderUpdate, lanes, workInProgressDeferredLane, workInProgressRootInterleavedUpdatedLanes, workInProgressSuspendedRetryLanes, workInProgressRootDidSkipSuspendedSiblings, renderWasConcurrent, "Throttled", -0, 0), exitStatus);
              break a;
            }
            commitRootWhenReady(shouldTimeSlice, forceSync, workInProgressRootRecoverableErrors, workInProgressTransitions, workInProgressRootDidIncludeRecursiveRenderUpdate, lanes, workInProgressDeferredLane, workInProgressRootInterleavedUpdatedLanes, workInProgressSuspendedRetryLanes, workInProgressRootDidSkipSuspendedSiblings, renderWasConcurrent, null, -0, 0);
          }
        }
        break;
      } while (1);
      ensureRootIsScheduled(root$jscomp$0);
    }
    function commitRootWhenReady(root, finishedWork, recoverableErrors, transitions, didIncludeRenderPhaseUpdate, lanes, spawnedLane, updatedLanes, suspendedRetryLanes, didSkipSuspendedSiblings, exitStatus, suspendedCommitReason, completedRenderStartTime, completedRenderEndTime) {
      root.timeoutHandle = -1;
      suspendedCommitReason = finishedWork.subtreeFlags;
      if (suspendedCommitReason & 8192 || (suspendedCommitReason & 16785408) === 16785408) {
        suspendedCommitReason = {
          stylesheets: null,
          count: 0,
          imgCount: 0,
          imgBytes: 0,
          suspenseyImages: [],
          waitingForImages: true,
          waitingForViewTransition: false,
          unsuspend: noop$1
        };
        accumulateSuspenseyCommitOnFiber(finishedWork, lanes, suspendedCommitReason);
        var timeoutOffset = (lanes & 62914560) === lanes ? globalMostRecentFallbackTime - now() : (lanes & 4194048) === lanes ? globalMostRecentTransitionTime - now() : 0;
        timeoutOffset = waitForCommitToBeReady(suspendedCommitReason, timeoutOffset);
        if (timeoutOffset !== null) {
          pendingEffectsLanes = lanes;
          root.cancelPendingCommit = timeoutOffset(commitRoot.bind(null, root, finishedWork, lanes, recoverableErrors, transitions, didIncludeRenderPhaseUpdate, spawnedLane, updatedLanes, suspendedRetryLanes, exitStatus, suspendedCommitReason, null, completedRenderStartTime, completedRenderEndTime));
          markRootSuspended(root, lanes, spawnedLane, !didSkipSuspendedSiblings);
          return;
        }
      }
      commitRoot(root, finishedWork, lanes, recoverableErrors, transitions, didIncludeRenderPhaseUpdate, spawnedLane, updatedLanes, suspendedRetryLanes);
    }
    function isRenderConsistentWithExternalStores(finishedWork) {
      for (var node = finishedWork;; ) {
        var tag = node.tag;
        if ((tag === 0 || tag === 11 || tag === 15) && node.flags & 16384 && (tag = node.updateQueue, tag !== null && (tag = tag.stores, tag !== null)))
          for (var i = 0;i < tag.length; i++) {
            var check = tag[i], getSnapshot = check.getSnapshot;
            check = check.value;
            try {
              if (!objectIs(getSnapshot(), check))
                return false;
            } catch (error) {
              return false;
            }
          }
        tag = node.child;
        if (node.subtreeFlags & 16384 && tag !== null)
          tag.return = node, node = tag;
        else {
          if (node === finishedWork)
            break;
          for (;node.sibling === null; ) {
            if (node.return === null || node.return === finishedWork)
              return true;
            node = node.return;
          }
          node.sibling.return = node.return;
          node = node.sibling;
        }
      }
      return true;
    }
    function markRootSuspended(root, suspendedLanes, spawnedLane, didAttemptEntireTree) {
      suspendedLanes &= ~workInProgressRootPingedLanes;
      suspendedLanes &= ~workInProgressRootInterleavedUpdatedLanes;
      root.suspendedLanes |= suspendedLanes;
      root.pingedLanes &= ~suspendedLanes;
      didAttemptEntireTree && (root.warmLanes |= suspendedLanes);
      didAttemptEntireTree = root.expirationTimes;
      for (var lanes = suspendedLanes;0 < lanes; ) {
        var index$6 = 31 - clz32(lanes), lane = 1 << index$6;
        didAttemptEntireTree[index$6] = -1;
        lanes &= ~lane;
      }
      spawnedLane !== 0 && markSpawnedDeferredLane(root, spawnedLane, suspendedLanes);
    }
    function flushSyncWork$1() {
      return (executionContext & 6) === 0 ? (flushSyncWorkAcrossRoots_impl(0, false), false) : true;
    }
    function resetWorkInProgressStack() {
      if (workInProgress !== null) {
        if (workInProgressSuspendedReason === 0)
          var interruptedWork = workInProgress.return;
        else
          interruptedWork = workInProgress, lastContextDependency = currentlyRenderingFiber$1 = null, resetHooksOnUnwind(interruptedWork), thenableState$1 = null, thenableIndexCounter$1 = 0, interruptedWork = workInProgress;
        for (;interruptedWork !== null; )
          unwindInterruptedWork(interruptedWork.alternate, interruptedWork), interruptedWork = interruptedWork.return;
        workInProgress = null;
      }
    }
    function prepareFreshStack(root, lanes) {
      var timeoutHandle = root.timeoutHandle;
      timeoutHandle !== -1 && (root.timeoutHandle = -1, cancelTimeout(timeoutHandle));
      timeoutHandle = root.cancelPendingCommit;
      timeoutHandle !== null && (root.cancelPendingCommit = null, timeoutHandle());
      pendingEffectsLanes = 0;
      resetWorkInProgressStack();
      workInProgressRoot = root;
      workInProgress = timeoutHandle = createWorkInProgress(root.current, null);
      workInProgressRootRenderLanes = lanes;
      workInProgressSuspendedReason = 0;
      workInProgressThrownValue = null;
      workInProgressRootDidSkipSuspendedSiblings = false;
      workInProgressRootIsPrerendering = checkIfRootIsPrerendering(root, lanes);
      workInProgressRootDidAttachPingListener = false;
      workInProgressSuspendedRetryLanes = workInProgressDeferredLane = workInProgressRootPingedLanes = workInProgressRootInterleavedUpdatedLanes = workInProgressRootSkippedLanes = workInProgressRootExitStatus = 0;
      workInProgressRootRecoverableErrors = workInProgressRootConcurrentErrors = null;
      workInProgressRootDidIncludeRecursiveRenderUpdate = false;
      (lanes & 8) !== 0 && (lanes |= lanes & 32);
      var allEntangledLanes = root.entangledLanes;
      if (allEntangledLanes !== 0)
        for (root = root.entanglements, allEntangledLanes &= lanes;0 < allEntangledLanes; ) {
          var index$4 = 31 - clz32(allEntangledLanes), lane = 1 << index$4;
          lanes |= root[index$4];
          allEntangledLanes &= ~lane;
        }
      entangledRenderLanes = lanes;
      finishQueueingConcurrentUpdates();
      return timeoutHandle;
    }
    function handleThrow(root, thrownValue) {
      currentlyRenderingFiber = null;
      ReactSharedInternals.H = ContextOnlyDispatcher;
      thrownValue === SuspenseException || thrownValue === SuspenseActionException ? (thrownValue = getSuspendedThenable(), workInProgressSuspendedReason = 3) : thrownValue === SuspenseyCommitException ? (thrownValue = getSuspendedThenable(), workInProgressSuspendedReason = 4) : workInProgressSuspendedReason = thrownValue === SelectiveHydrationException ? 8 : thrownValue !== null && typeof thrownValue === "object" && typeof thrownValue.then === "function" ? 6 : 1;
      workInProgressThrownValue = thrownValue;
      workInProgress === null && (workInProgressRootExitStatus = 1, logUncaughtError(root, createCapturedValueAtFiber(thrownValue, root.current)));
    }
    function shouldRemainOnPreviousScreen() {
      var handler = suspenseHandlerStackCursor.current;
      return handler === null ? true : (workInProgressRootRenderLanes & 4194048) === workInProgressRootRenderLanes ? shellBoundary === null ? true : false : (workInProgressRootRenderLanes & 62914560) === workInProgressRootRenderLanes || (workInProgressRootRenderLanes & 536870912) !== 0 ? handler === shellBoundary : false;
    }
    function pushDispatcher() {
      var prevDispatcher = ReactSharedInternals.H;
      ReactSharedInternals.H = ContextOnlyDispatcher;
      return prevDispatcher === null ? ContextOnlyDispatcher : prevDispatcher;
    }
    function pushAsyncDispatcher() {
      var prevAsyncDispatcher = ReactSharedInternals.A;
      ReactSharedInternals.A = DefaultAsyncDispatcher;
      return prevAsyncDispatcher;
    }
    function renderDidSuspendDelayIfPossible() {
      workInProgressRootExitStatus = 4;
      workInProgressRootDidSkipSuspendedSiblings || (workInProgressRootRenderLanes & 4194048) !== workInProgressRootRenderLanes && suspenseHandlerStackCursor.current !== null || (workInProgressRootIsPrerendering = true);
      (workInProgressRootSkippedLanes & 134217727) === 0 && (workInProgressRootInterleavedUpdatedLanes & 134217727) === 0 || workInProgressRoot === null || markRootSuspended(workInProgressRoot, workInProgressRootRenderLanes, workInProgressDeferredLane, false);
    }
    function renderRootSync(root, lanes, shouldYieldForPrerendering) {
      var prevExecutionContext = executionContext;
      executionContext |= 2;
      var prevDispatcher = pushDispatcher(), prevAsyncDispatcher = pushAsyncDispatcher();
      if (workInProgressRoot !== root || workInProgressRootRenderLanes !== lanes)
        workInProgressTransitions = null, prepareFreshStack(root, lanes);
      lanes = false;
      var exitStatus = workInProgressRootExitStatus;
      a:
        do
          try {
            if (workInProgressSuspendedReason !== 0 && workInProgress !== null) {
              var unitOfWork = workInProgress, thrownValue = workInProgressThrownValue;
              switch (workInProgressSuspendedReason) {
                case 8:
                  resetWorkInProgressStack();
                  exitStatus = 6;
                  break a;
                case 3:
                case 2:
                case 9:
                case 6:
                  suspenseHandlerStackCursor.current === null && (lanes = true);
                  var reason = workInProgressSuspendedReason;
                  workInProgressSuspendedReason = 0;
                  workInProgressThrownValue = null;
                  throwAndUnwindWorkLoop(root, unitOfWork, thrownValue, reason);
                  if (shouldYieldForPrerendering && workInProgressRootIsPrerendering) {
                    exitStatus = 0;
                    break a;
                  }
                  break;
                default:
                  reason = workInProgressSuspendedReason, workInProgressSuspendedReason = 0, workInProgressThrownValue = null, throwAndUnwindWorkLoop(root, unitOfWork, thrownValue, reason);
              }
            }
            workLoopSync();
            exitStatus = workInProgressRootExitStatus;
            break;
          } catch (thrownValue$165) {
            handleThrow(root, thrownValue$165);
          }
        while (1);
      lanes && root.shellSuspendCounter++;
      lastContextDependency = currentlyRenderingFiber$1 = null;
      executionContext = prevExecutionContext;
      ReactSharedInternals.H = prevDispatcher;
      ReactSharedInternals.A = prevAsyncDispatcher;
      workInProgress === null && (workInProgressRoot = null, workInProgressRootRenderLanes = 0, finishQueueingConcurrentUpdates());
      return exitStatus;
    }
    function workLoopSync() {
      for (;workInProgress !== null; )
        performUnitOfWork(workInProgress);
    }
    function renderRootConcurrent(root, lanes) {
      var prevExecutionContext = executionContext;
      executionContext |= 2;
      var prevDispatcher = pushDispatcher(), prevAsyncDispatcher = pushAsyncDispatcher();
      workInProgressRoot !== root || workInProgressRootRenderLanes !== lanes ? (workInProgressTransitions = null, workInProgressRootRenderTargetTime = now() + 500, prepareFreshStack(root, lanes)) : workInProgressRootIsPrerendering = checkIfRootIsPrerendering(root, lanes);
      a:
        do
          try {
            if (workInProgressSuspendedReason !== 0 && workInProgress !== null) {
              lanes = workInProgress;
              var thrownValue = workInProgressThrownValue;
              b:
                switch (workInProgressSuspendedReason) {
                  case 1:
                    workInProgressSuspendedReason = 0;
                    workInProgressThrownValue = null;
                    throwAndUnwindWorkLoop(root, lanes, thrownValue, 1);
                    break;
                  case 2:
                  case 9:
                    if (isThenableResolved(thrownValue)) {
                      workInProgressSuspendedReason = 0;
                      workInProgressThrownValue = null;
                      replaySuspendedUnitOfWork(lanes);
                      break;
                    }
                    lanes = function() {
                      workInProgressSuspendedReason !== 2 && workInProgressSuspendedReason !== 9 || workInProgressRoot !== root || (workInProgressSuspendedReason = 7);
                      ensureRootIsScheduled(root);
                    };
                    thrownValue.then(lanes, lanes);
                    break a;
                  case 3:
                    workInProgressSuspendedReason = 7;
                    break a;
                  case 4:
                    workInProgressSuspendedReason = 5;
                    break a;
                  case 7:
                    isThenableResolved(thrownValue) ? (workInProgressSuspendedReason = 0, workInProgressThrownValue = null, replaySuspendedUnitOfWork(lanes)) : (workInProgressSuspendedReason = 0, workInProgressThrownValue = null, throwAndUnwindWorkLoop(root, lanes, thrownValue, 7));
                    break;
                  case 5:
                    var resource = null;
                    switch (workInProgress.tag) {
                      case 26:
                        resource = workInProgress.memoizedState;
                      case 5:
                      case 27:
                        var hostFiber = workInProgress;
                        if (resource ? preloadResource(resource) : hostFiber.stateNode.complete) {
                          workInProgressSuspendedReason = 0;
                          workInProgressThrownValue = null;
                          var sibling = hostFiber.sibling;
                          if (sibling !== null)
                            workInProgress = sibling;
                          else {
                            var returnFiber = hostFiber.return;
                            returnFiber !== null ? (workInProgress = returnFiber, completeUnitOfWork(returnFiber)) : workInProgress = null;
                          }
                          break b;
                        }
                    }
                    workInProgressSuspendedReason = 0;
                    workInProgressThrownValue = null;
                    throwAndUnwindWorkLoop(root, lanes, thrownValue, 5);
                    break;
                  case 6:
                    workInProgressSuspendedReason = 0;
                    workInProgressThrownValue = null;
                    throwAndUnwindWorkLoop(root, lanes, thrownValue, 6);
                    break;
                  case 8:
                    resetWorkInProgressStack();
                    workInProgressRootExitStatus = 6;
                    break a;
                  default:
                    throw Error(formatProdErrorMessage(462));
                }
            }
            workLoopConcurrentByScheduler();
            break;
          } catch (thrownValue$167) {
            handleThrow(root, thrownValue$167);
          }
        while (1);
      lastContextDependency = currentlyRenderingFiber$1 = null;
      ReactSharedInternals.H = prevDispatcher;
      ReactSharedInternals.A = prevAsyncDispatcher;
      executionContext = prevExecutionContext;
      if (workInProgress !== null)
        return 0;
      workInProgressRoot = null;
      workInProgressRootRenderLanes = 0;
      finishQueueingConcurrentUpdates();
      return workInProgressRootExitStatus;
    }
    function workLoopConcurrentByScheduler() {
      for (;workInProgress !== null && !shouldYield(); )
        performUnitOfWork(workInProgress);
    }
    function performUnitOfWork(unitOfWork) {
      var next = beginWork(unitOfWork.alternate, unitOfWork, entangledRenderLanes);
      unitOfWork.memoizedProps = unitOfWork.pendingProps;
      next === null ? completeUnitOfWork(unitOfWork) : workInProgress = next;
    }
    function replaySuspendedUnitOfWork(unitOfWork) {
      var next = unitOfWork;
      var current = next.alternate;
      switch (next.tag) {
        case 15:
        case 0:
          next = replayFunctionComponent(current, next, next.pendingProps, next.type, undefined, workInProgressRootRenderLanes);
          break;
        case 11:
          next = replayFunctionComponent(current, next, next.pendingProps, next.type.render, next.ref, workInProgressRootRenderLanes);
          break;
        case 5:
          resetHooksOnUnwind(next);
        default:
          unwindInterruptedWork(current, next), next = workInProgress = resetWorkInProgress(next, entangledRenderLanes), next = beginWork(current, next, entangledRenderLanes);
      }
      unitOfWork.memoizedProps = unitOfWork.pendingProps;
      next === null ? completeUnitOfWork(unitOfWork) : workInProgress = next;
    }
    function throwAndUnwindWorkLoop(root, unitOfWork, thrownValue, suspendedReason) {
      lastContextDependency = currentlyRenderingFiber$1 = null;
      resetHooksOnUnwind(unitOfWork);
      thenableState$1 = null;
      thenableIndexCounter$1 = 0;
      var returnFiber = unitOfWork.return;
      try {
        if (throwException(root, returnFiber, unitOfWork, thrownValue, workInProgressRootRenderLanes)) {
          workInProgressRootExitStatus = 1;
          logUncaughtError(root, createCapturedValueAtFiber(thrownValue, root.current));
          workInProgress = null;
          return;
        }
      } catch (error) {
        if (returnFiber !== null)
          throw workInProgress = returnFiber, error;
        workInProgressRootExitStatus = 1;
        logUncaughtError(root, createCapturedValueAtFiber(thrownValue, root.current));
        workInProgress = null;
        return;
      }
      if (unitOfWork.flags & 32768) {
        if (isHydrating || suspendedReason === 1)
          root = true;
        else if (workInProgressRootIsPrerendering || (workInProgressRootRenderLanes & 536870912) !== 0)
          root = false;
        else if (workInProgressRootDidSkipSuspendedSiblings = root = true, suspendedReason === 2 || suspendedReason === 9 || suspendedReason === 3 || suspendedReason === 6)
          suspendedReason = suspenseHandlerStackCursor.current, suspendedReason !== null && suspendedReason.tag === 13 && (suspendedReason.flags |= 16384);
        unwindUnitOfWork(unitOfWork, root);
      } else
        completeUnitOfWork(unitOfWork);
    }
    function completeUnitOfWork(unitOfWork) {
      var completedWork = unitOfWork;
      do {
        if ((completedWork.flags & 32768) !== 0) {
          unwindUnitOfWork(completedWork, workInProgressRootDidSkipSuspendedSiblings);
          return;
        }
        unitOfWork = completedWork.return;
        var next = completeWork(completedWork.alternate, completedWork, entangledRenderLanes);
        if (next !== null) {
          workInProgress = next;
          return;
        }
        completedWork = completedWork.sibling;
        if (completedWork !== null) {
          workInProgress = completedWork;
          return;
        }
        workInProgress = completedWork = unitOfWork;
      } while (completedWork !== null);
      workInProgressRootExitStatus === 0 && (workInProgressRootExitStatus = 5);
    }
    function unwindUnitOfWork(unitOfWork, skipSiblings) {
      do {
        var next = unwindWork(unitOfWork.alternate, unitOfWork);
        if (next !== null) {
          next.flags &= 32767;
          workInProgress = next;
          return;
        }
        next = unitOfWork.return;
        next !== null && (next.flags |= 32768, next.subtreeFlags = 0, next.deletions = null);
        if (!skipSiblings && (unitOfWork = unitOfWork.sibling, unitOfWork !== null)) {
          workInProgress = unitOfWork;
          return;
        }
        workInProgress = unitOfWork = next;
      } while (unitOfWork !== null);
      workInProgressRootExitStatus = 6;
      workInProgress = null;
    }
    function commitRoot(root, finishedWork, lanes, recoverableErrors, transitions, didIncludeRenderPhaseUpdate, spawnedLane, updatedLanes, suspendedRetryLanes) {
      root.cancelPendingCommit = null;
      do
        flushPendingEffects();
      while (pendingEffectsStatus !== 0);
      if ((executionContext & 6) !== 0)
        throw Error(formatProdErrorMessage(327));
      if (finishedWork !== null) {
        if (finishedWork === root.current)
          throw Error(formatProdErrorMessage(177));
        didIncludeRenderPhaseUpdate = finishedWork.lanes | finishedWork.childLanes;
        didIncludeRenderPhaseUpdate |= concurrentlyUpdatedLanes;
        markRootFinished(root, lanes, didIncludeRenderPhaseUpdate, spawnedLane, updatedLanes, suspendedRetryLanes);
        root === workInProgressRoot && (workInProgress = workInProgressRoot = null, workInProgressRootRenderLanes = 0);
        pendingFinishedWork = finishedWork;
        pendingEffectsRoot = root;
        pendingEffectsLanes = lanes;
        pendingEffectsRemainingLanes = didIncludeRenderPhaseUpdate;
        pendingPassiveTransitions = transitions;
        pendingRecoverableErrors = recoverableErrors;
        (finishedWork.subtreeFlags & 10256) !== 0 || (finishedWork.flags & 10256) !== 0 ? (root.callbackNode = null, root.callbackPriority = 0, scheduleCallback$1(NormalPriority$1, function() {
          flushPassiveEffects();
          return null;
        })) : (root.callbackNode = null, root.callbackPriority = 0);
        recoverableErrors = (finishedWork.flags & 13878) !== 0;
        if ((finishedWork.subtreeFlags & 13878) !== 0 || recoverableErrors) {
          recoverableErrors = ReactSharedInternals.T;
          ReactSharedInternals.T = null;
          transitions = ReactDOMSharedInternals.p;
          ReactDOMSharedInternals.p = 2;
          spawnedLane = executionContext;
          executionContext |= 4;
          try {
            commitBeforeMutationEffects(root, finishedWork, lanes);
          } finally {
            executionContext = spawnedLane, ReactDOMSharedInternals.p = transitions, ReactSharedInternals.T = recoverableErrors;
          }
        }
        pendingEffectsStatus = 1;
        flushMutationEffects();
        flushLayoutEffects();
        flushSpawnedWork();
      }
    }
    function flushMutationEffects() {
      if (pendingEffectsStatus === 1) {
        pendingEffectsStatus = 0;
        var root = pendingEffectsRoot, finishedWork = pendingFinishedWork, rootMutationHasEffect = (finishedWork.flags & 13878) !== 0;
        if ((finishedWork.subtreeFlags & 13878) !== 0 || rootMutationHasEffect) {
          rootMutationHasEffect = ReactSharedInternals.T;
          ReactSharedInternals.T = null;
          var previousPriority = ReactDOMSharedInternals.p;
          ReactDOMSharedInternals.p = 2;
          var prevExecutionContext = executionContext;
          executionContext |= 4;
          try {
            commitMutationEffectsOnFiber(finishedWork, root);
            var priorSelectionInformation = selectionInformation, curFocusedElem = getActiveElementDeep(root.containerInfo), { focusedElem: priorFocusedElem, selectionRange: priorSelectionRange } = priorSelectionInformation;
            if (curFocusedElem !== priorFocusedElem && priorFocusedElem && priorFocusedElem.ownerDocument && containsNode(priorFocusedElem.ownerDocument.documentElement, priorFocusedElem)) {
              if (priorSelectionRange !== null && hasSelectionCapabilities(priorFocusedElem)) {
                var { start, end } = priorSelectionRange;
                end === undefined && (end = start);
                if ("selectionStart" in priorFocusedElem)
                  priorFocusedElem.selectionStart = start, priorFocusedElem.selectionEnd = Math.min(end, priorFocusedElem.value.length);
                else {
                  var doc = priorFocusedElem.ownerDocument || document, win = doc && doc.defaultView || window;
                  if (win.getSelection) {
                    var selection = win.getSelection(), length = priorFocusedElem.textContent.length, start$jscomp$0 = Math.min(priorSelectionRange.start, length), end$jscomp$0 = priorSelectionRange.end === undefined ? start$jscomp$0 : Math.min(priorSelectionRange.end, length);
                    !selection.extend && start$jscomp$0 > end$jscomp$0 && (curFocusedElem = end$jscomp$0, end$jscomp$0 = start$jscomp$0, start$jscomp$0 = curFocusedElem);
                    var startMarker = getNodeForCharacterOffset(priorFocusedElem, start$jscomp$0), endMarker = getNodeForCharacterOffset(priorFocusedElem, end$jscomp$0);
                    if (startMarker && endMarker && (selection.rangeCount !== 1 || selection.anchorNode !== startMarker.node || selection.anchorOffset !== startMarker.offset || selection.focusNode !== endMarker.node || selection.focusOffset !== endMarker.offset)) {
                      var range = doc.createRange();
                      range.setStart(startMarker.node, startMarker.offset);
                      selection.removeAllRanges();
                      start$jscomp$0 > end$jscomp$0 ? (selection.addRange(range), selection.extend(endMarker.node, endMarker.offset)) : (range.setEnd(endMarker.node, endMarker.offset), selection.addRange(range));
                    }
                  }
                }
              }
              doc = [];
              for (selection = priorFocusedElem;selection = selection.parentNode; )
                selection.nodeType === 1 && doc.push({
                  element: selection,
                  left: selection.scrollLeft,
                  top: selection.scrollTop
                });
              typeof priorFocusedElem.focus === "function" && priorFocusedElem.focus();
              for (priorFocusedElem = 0;priorFocusedElem < doc.length; priorFocusedElem++) {
                var info = doc[priorFocusedElem];
                info.element.scrollLeft = info.left;
                info.element.scrollTop = info.top;
              }
            }
            _enabled = !!eventsEnabled;
            selectionInformation = eventsEnabled = null;
          } finally {
            executionContext = prevExecutionContext, ReactDOMSharedInternals.p = previousPriority, ReactSharedInternals.T = rootMutationHasEffect;
          }
        }
        root.current = finishedWork;
        pendingEffectsStatus = 2;
      }
    }
    function flushLayoutEffects() {
      if (pendingEffectsStatus === 2) {
        pendingEffectsStatus = 0;
        var root = pendingEffectsRoot, finishedWork = pendingFinishedWork, rootHasLayoutEffect = (finishedWork.flags & 8772) !== 0;
        if ((finishedWork.subtreeFlags & 8772) !== 0 || rootHasLayoutEffect) {
          rootHasLayoutEffect = ReactSharedInternals.T;
          ReactSharedInternals.T = null;
          var previousPriority = ReactDOMSharedInternals.p;
          ReactDOMSharedInternals.p = 2;
          var prevExecutionContext = executionContext;
          executionContext |= 4;
          try {
            commitLayoutEffectOnFiber(root, finishedWork.alternate, finishedWork);
          } finally {
            executionContext = prevExecutionContext, ReactDOMSharedInternals.p = previousPriority, ReactSharedInternals.T = rootHasLayoutEffect;
          }
        }
        pendingEffectsStatus = 3;
      }
    }
    function flushSpawnedWork() {
      if (pendingEffectsStatus === 4 || pendingEffectsStatus === 3) {
        pendingEffectsStatus = 0;
        requestPaint();
        var root = pendingEffectsRoot, finishedWork = pendingFinishedWork, lanes = pendingEffectsLanes, recoverableErrors = pendingRecoverableErrors;
        (finishedWork.subtreeFlags & 10256) !== 0 || (finishedWork.flags & 10256) !== 0 ? pendingEffectsStatus = 5 : (pendingEffectsStatus = 0, pendingFinishedWork = pendingEffectsRoot = null, releaseRootPooledCache(root, root.pendingLanes));
        var remainingLanes = root.pendingLanes;
        remainingLanes === 0 && (legacyErrorBoundariesThatAlreadyFailed = null);
        lanesToEventPriority(lanes);
        finishedWork = finishedWork.stateNode;
        if (injectedHook && typeof injectedHook.onCommitFiberRoot === "function")
          try {
            injectedHook.onCommitFiberRoot(rendererID, finishedWork, undefined, (finishedWork.current.flags & 128) === 128);
          } catch (err) {}
        if (recoverableErrors !== null) {
          finishedWork = ReactSharedInternals.T;
          remainingLanes = ReactDOMSharedInternals.p;
          ReactDOMSharedInternals.p = 2;
          ReactSharedInternals.T = null;
          try {
            for (var onRecoverableError = root.onRecoverableError, i = 0;i < recoverableErrors.length; i++) {
              var recoverableError = recoverableErrors[i];
              onRecoverableError(recoverableError.value, {
                componentStack: recoverableError.stack
              });
            }
          } finally {
            ReactSharedInternals.T = finishedWork, ReactDOMSharedInternals.p = remainingLanes;
          }
        }
        (pendingEffectsLanes & 3) !== 0 && flushPendingEffects();
        ensureRootIsScheduled(root);
        remainingLanes = root.pendingLanes;
        (lanes & 261930) !== 0 && (remainingLanes & 42) !== 0 ? root === rootWithNestedUpdates ? nestedUpdateCount++ : (nestedUpdateCount = 0, rootWithNestedUpdates = root) : nestedUpdateCount = 0;
        flushSyncWorkAcrossRoots_impl(0, false);
      }
    }
    function releaseRootPooledCache(root, remainingLanes) {
      (root.pooledCacheLanes &= remainingLanes) === 0 && (remainingLanes = root.pooledCache, remainingLanes != null && (root.pooledCache = null, releaseCache(remainingLanes)));
    }
    function flushPendingEffects() {
      flushMutationEffects();
      flushLayoutEffects();
      flushSpawnedWork();
      return flushPassiveEffects();
    }
    function flushPassiveEffects() {
      if (pendingEffectsStatus !== 5)
        return false;
      var root = pendingEffectsRoot, remainingLanes = pendingEffectsRemainingLanes;
      pendingEffectsRemainingLanes = 0;
      var renderPriority = lanesToEventPriority(pendingEffectsLanes), prevTransition = ReactSharedInternals.T, previousPriority = ReactDOMSharedInternals.p;
      try {
        ReactDOMSharedInternals.p = 32 > renderPriority ? 32 : renderPriority;
        ReactSharedInternals.T = null;
        renderPriority = pendingPassiveTransitions;
        pendingPassiveTransitions = null;
        var root$jscomp$0 = pendingEffectsRoot, lanes = pendingEffectsLanes;
        pendingEffectsStatus = 0;
        pendingFinishedWork = pendingEffectsRoot = null;
        pendingEffectsLanes = 0;
        if ((executionContext & 6) !== 0)
          throw Error(formatProdErrorMessage(331));
        var prevExecutionContext = executionContext;
        executionContext |= 4;
        commitPassiveUnmountOnFiber(root$jscomp$0.current);
        commitPassiveMountOnFiber(root$jscomp$0, root$jscomp$0.current, lanes, renderPriority);
        executionContext = prevExecutionContext;
        flushSyncWorkAcrossRoots_impl(0, false);
        if (injectedHook && typeof injectedHook.onPostCommitFiberRoot === "function")
          try {
            injectedHook.onPostCommitFiberRoot(rendererID, root$jscomp$0);
          } catch (err) {}
        return true;
      } finally {
        ReactDOMSharedInternals.p = previousPriority, ReactSharedInternals.T = prevTransition, releaseRootPooledCache(root, remainingLanes);
      }
    }
    function captureCommitPhaseErrorOnRoot(rootFiber, sourceFiber, error) {
      sourceFiber = createCapturedValueAtFiber(error, sourceFiber);
      sourceFiber = createRootErrorUpdate(rootFiber.stateNode, sourceFiber, 2);
      rootFiber = enqueueUpdate(rootFiber, sourceFiber, 2);
      rootFiber !== null && (markRootUpdated$1(rootFiber, 2), ensureRootIsScheduled(rootFiber));
    }
    function captureCommitPhaseError(sourceFiber, nearestMountedAncestor, error) {
      if (sourceFiber.tag === 3)
        captureCommitPhaseErrorOnRoot(sourceFiber, sourceFiber, error);
      else
        for (;nearestMountedAncestor !== null; ) {
          if (nearestMountedAncestor.tag === 3) {
            captureCommitPhaseErrorOnRoot(nearestMountedAncestor, sourceFiber, error);
            break;
          } else if (nearestMountedAncestor.tag === 1) {
            var instance = nearestMountedAncestor.stateNode;
            if (typeof nearestMountedAncestor.type.getDerivedStateFromError === "function" || typeof instance.componentDidCatch === "function" && (legacyErrorBoundariesThatAlreadyFailed === null || !legacyErrorBoundariesThatAlreadyFailed.has(instance))) {
              sourceFiber = createCapturedValueAtFiber(error, sourceFiber);
              error = createClassErrorUpdate(2);
              instance = enqueueUpdate(nearestMountedAncestor, error, 2);
              instance !== null && (initializeClassErrorUpdate(error, instance, nearestMountedAncestor, sourceFiber), markRootUpdated$1(instance, 2), ensureRootIsScheduled(instance));
              break;
            }
          }
          nearestMountedAncestor = nearestMountedAncestor.return;
        }
    }
    function attachPingListener(root, wakeable, lanes) {
      var pingCache = root.pingCache;
      if (pingCache === null) {
        pingCache = root.pingCache = new PossiblyWeakMap;
        var threadIDs = new Set;
        pingCache.set(wakeable, threadIDs);
      } else
        threadIDs = pingCache.get(wakeable), threadIDs === undefined && (threadIDs = new Set, pingCache.set(wakeable, threadIDs));
      threadIDs.has(lanes) || (workInProgressRootDidAttachPingListener = true, threadIDs.add(lanes), root = pingSuspendedRoot.bind(null, root, wakeable, lanes), wakeable.then(root, root));
    }
    function pingSuspendedRoot(root, wakeable, pingedLanes) {
      var pingCache = root.pingCache;
      pingCache !== null && pingCache.delete(wakeable);
      root.pingedLanes |= root.suspendedLanes & pingedLanes;
      root.warmLanes &= ~pingedLanes;
      workInProgressRoot === root && (workInProgressRootRenderLanes & pingedLanes) === pingedLanes && (workInProgressRootExitStatus === 4 || workInProgressRootExitStatus === 3 && (workInProgressRootRenderLanes & 62914560) === workInProgressRootRenderLanes && 300 > now() - globalMostRecentFallbackTime ? (executionContext & 2) === 0 && prepareFreshStack(root, 0) : workInProgressRootPingedLanes |= pingedLanes, workInProgressSuspendedRetryLanes === workInProgressRootRenderLanes && (workInProgressSuspendedRetryLanes = 0));
      ensureRootIsScheduled(root);
    }
    function retryTimedOutBoundary(boundaryFiber, retryLane) {
      retryLane === 0 && (retryLane = claimNextRetryLane());
      boundaryFiber = enqueueConcurrentRenderForLane(boundaryFiber, retryLane);
      boundaryFiber !== null && (markRootUpdated$1(boundaryFiber, retryLane), ensureRootIsScheduled(boundaryFiber));
    }
    function retryDehydratedSuspenseBoundary(boundaryFiber) {
      var suspenseState = boundaryFiber.memoizedState, retryLane = 0;
      suspenseState !== null && (retryLane = suspenseState.retryLane);
      retryTimedOutBoundary(boundaryFiber, retryLane);
    }
    function resolveRetryWakeable(boundaryFiber, wakeable) {
      var retryLane = 0;
      switch (boundaryFiber.tag) {
        case 31:
        case 13:
          var retryCache = boundaryFiber.stateNode;
          var suspenseState = boundaryFiber.memoizedState;
          suspenseState !== null && (retryLane = suspenseState.retryLane);
          break;
        case 19:
          retryCache = boundaryFiber.stateNode;
          break;
        case 22:
          retryCache = boundaryFiber.stateNode._retryCache;
          break;
        default:
          throw Error(formatProdErrorMessage(314));
      }
      retryCache !== null && retryCache.delete(wakeable);
      retryTimedOutBoundary(boundaryFiber, retryLane);
    }
    function scheduleCallback$1(priorityLevel, callback) {
      return scheduleCallback$3(priorityLevel, callback);
    }
    var firstScheduledRoot = null;
    var lastScheduledRoot = null;
    var didScheduleMicrotask = false;
    var mightHavePendingSyncWork = false;
    var isFlushingWork = false;
    var currentEventTransitionLane = 0;
    function ensureRootIsScheduled(root) {
      root !== lastScheduledRoot && root.next === null && (lastScheduledRoot === null ? firstScheduledRoot = lastScheduledRoot = root : lastScheduledRoot = lastScheduledRoot.next = root);
      mightHavePendingSyncWork = true;
      didScheduleMicrotask || (didScheduleMicrotask = true, scheduleImmediateRootScheduleTask());
    }
    function flushSyncWorkAcrossRoots_impl(syncTransitionLanes, onlyLegacy) {
      if (!isFlushingWork && mightHavePendingSyncWork) {
        isFlushingWork = true;
        do {
          var didPerformSomeWork = false;
          for (var root$170 = firstScheduledRoot;root$170 !== null; ) {
            if (!onlyLegacy)
              if (syncTransitionLanes !== 0) {
                var pendingLanes = root$170.pendingLanes;
                if (pendingLanes === 0)
                  var JSCompiler_inline_result = 0;
                else {
                  var suspendedLanes = root$170.suspendedLanes, pingedLanes = root$170.pingedLanes;
                  JSCompiler_inline_result = (1 << 31 - clz32(42 | syncTransitionLanes) + 1) - 1;
                  JSCompiler_inline_result &= pendingLanes & ~(suspendedLanes & ~pingedLanes);
                  JSCompiler_inline_result = JSCompiler_inline_result & 201326741 ? JSCompiler_inline_result & 201326741 | 1 : JSCompiler_inline_result ? JSCompiler_inline_result | 2 : 0;
                }
                JSCompiler_inline_result !== 0 && (didPerformSomeWork = true, performSyncWorkOnRoot(root$170, JSCompiler_inline_result));
              } else
                JSCompiler_inline_result = workInProgressRootRenderLanes, JSCompiler_inline_result = getNextLanes(root$170, root$170 === workInProgressRoot ? JSCompiler_inline_result : 0, root$170.cancelPendingCommit !== null || root$170.timeoutHandle !== -1), (JSCompiler_inline_result & 3) === 0 || checkIfRootIsPrerendering(root$170, JSCompiler_inline_result) || (didPerformSomeWork = true, performSyncWorkOnRoot(root$170, JSCompiler_inline_result));
            root$170 = root$170.next;
          }
        } while (didPerformSomeWork);
        isFlushingWork = false;
      }
    }
    function processRootScheduleInImmediateTask() {
      processRootScheduleInMicrotask();
    }
    function processRootScheduleInMicrotask() {
      mightHavePendingSyncWork = didScheduleMicrotask = false;
      var syncTransitionLanes = 0;
      currentEventTransitionLane !== 0 && shouldAttemptEagerTransition() && (syncTransitionLanes = currentEventTransitionLane);
      for (var currentTime = now(), prev = null, root = firstScheduledRoot;root !== null; ) {
        var next = root.next, nextLanes = scheduleTaskForRootDuringMicrotask(root, currentTime);
        if (nextLanes === 0)
          root.next = null, prev === null ? firstScheduledRoot = next : prev.next = next, next === null && (lastScheduledRoot = prev);
        else if (prev = root, syncTransitionLanes !== 0 || (nextLanes & 3) !== 0)
          mightHavePendingSyncWork = true;
        root = next;
      }
      pendingEffectsStatus !== 0 && pendingEffectsStatus !== 5 || flushSyncWorkAcrossRoots_impl(syncTransitionLanes, false);
      currentEventTransitionLane !== 0 && (currentEventTransitionLane = 0);
    }
    function scheduleTaskForRootDuringMicrotask(root, currentTime) {
      for (var { suspendedLanes, pingedLanes, expirationTimes } = root, lanes = root.pendingLanes & -62914561;0 < lanes; ) {
        var index$5 = 31 - clz32(lanes), lane = 1 << index$5, expirationTime = expirationTimes[index$5];
        if (expirationTime === -1) {
          if ((lane & suspendedLanes) === 0 || (lane & pingedLanes) !== 0)
            expirationTimes[index$5] = computeExpirationTime(lane, currentTime);
        } else
          expirationTime <= currentTime && (root.expiredLanes |= lane);
        lanes &= ~lane;
      }
      currentTime = workInProgressRoot;
      suspendedLanes = workInProgressRootRenderLanes;
      suspendedLanes = getNextLanes(root, root === currentTime ? suspendedLanes : 0, root.cancelPendingCommit !== null || root.timeoutHandle !== -1);
      pingedLanes = root.callbackNode;
      if (suspendedLanes === 0 || root === currentTime && (workInProgressSuspendedReason === 2 || workInProgressSuspendedReason === 9) || root.cancelPendingCommit !== null)
        return pingedLanes !== null && pingedLanes !== null && cancelCallback$1(pingedLanes), root.callbackNode = null, root.callbackPriority = 0;
      if ((suspendedLanes & 3) === 0 || checkIfRootIsPrerendering(root, suspendedLanes)) {
        currentTime = suspendedLanes & -suspendedLanes;
        if (currentTime === root.callbackPriority)
          return currentTime;
        pingedLanes !== null && cancelCallback$1(pingedLanes);
        switch (lanesToEventPriority(suspendedLanes)) {
          case 2:
          case 8:
            suspendedLanes = UserBlockingPriority;
            break;
          case 32:
            suspendedLanes = NormalPriority$1;
            break;
          case 268435456:
            suspendedLanes = IdlePriority;
            break;
          default:
            suspendedLanes = NormalPriority$1;
        }
        pingedLanes = performWorkOnRootViaSchedulerTask.bind(null, root);
        suspendedLanes = scheduleCallback$3(suspendedLanes, pingedLanes);
        root.callbackPriority = currentTime;
        root.callbackNode = suspendedLanes;
        return currentTime;
      }
      pingedLanes !== null && pingedLanes !== null && cancelCallback$1(pingedLanes);
      root.callbackPriority = 2;
      root.callbackNode = null;
      return 2;
    }
    function performWorkOnRootViaSchedulerTask(root, didTimeout) {
      if (pendingEffectsStatus !== 0 && pendingEffectsStatus !== 5)
        return root.callbackNode = null, root.callbackPriority = 0, null;
      var originalCallbackNode = root.callbackNode;
      if (flushPendingEffects() && root.callbackNode !== originalCallbackNode)
        return null;
      var workInProgressRootRenderLanes$jscomp$0 = workInProgressRootRenderLanes;
      workInProgressRootRenderLanes$jscomp$0 = getNextLanes(root, root === workInProgressRoot ? workInProgressRootRenderLanes$jscomp$0 : 0, root.cancelPendingCommit !== null || root.timeoutHandle !== -1);
      if (workInProgressRootRenderLanes$jscomp$0 === 0)
        return null;
      performWorkOnRoot(root, workInProgressRootRenderLanes$jscomp$0, didTimeout);
      scheduleTaskForRootDuringMicrotask(root, now());
      return root.callbackNode != null && root.callbackNode === originalCallbackNode ? performWorkOnRootViaSchedulerTask.bind(null, root) : null;
    }
    function performSyncWorkOnRoot(root, lanes) {
      if (flushPendingEffects())
        return null;
      performWorkOnRoot(root, lanes, true);
    }
    function scheduleImmediateRootScheduleTask() {
      scheduleMicrotask(function() {
        (executionContext & 6) !== 0 ? scheduleCallback$3(ImmediatePriority, processRootScheduleInImmediateTask) : processRootScheduleInMicrotask();
      });
    }
    function requestTransitionLane() {
      if (currentEventTransitionLane === 0) {
        var actionScopeLane = currentEntangledLane;
        actionScopeLane === 0 && (actionScopeLane = nextTransitionUpdateLane, nextTransitionUpdateLane <<= 1, (nextTransitionUpdateLane & 261888) === 0 && (nextTransitionUpdateLane = 256));
        currentEventTransitionLane = actionScopeLane;
      }
      return currentEventTransitionLane;
    }
    function coerceFormActionProp(actionProp) {
      return actionProp == null || typeof actionProp === "symbol" || typeof actionProp === "boolean" ? null : typeof actionProp === "function" ? actionProp : sanitizeURL("" + actionProp);
    }
    function createFormDataWithSubmitter(form, submitter) {
      var temp = submitter.ownerDocument.createElement("input");
      temp.name = submitter.name;
      temp.value = submitter.value;
      form.id && temp.setAttribute("form", form.id);
      submitter.parentNode.insertBefore(temp, submitter);
      form = new FormData(form);
      temp.parentNode.removeChild(temp);
      return form;
    }
    function extractEvents$1(dispatchQueue, domEventName, maybeTargetInst, nativeEvent, nativeEventTarget) {
      if (domEventName === "submit" && maybeTargetInst && maybeTargetInst.stateNode === nativeEventTarget) {
        var action = coerceFormActionProp((nativeEventTarget[internalPropsKey] || null).action), submitter = nativeEvent.submitter;
        submitter && (domEventName = (domEventName = submitter[internalPropsKey] || null) ? coerceFormActionProp(domEventName.formAction) : submitter.getAttribute("formAction"), domEventName !== null && (action = domEventName, submitter = null));
        var event = new SyntheticEvent("action", "action", null, nativeEvent, nativeEventTarget);
        dispatchQueue.push({
          event,
          listeners: [
            {
              instance: null,
              listener: function() {
                if (nativeEvent.defaultPrevented) {
                  if (currentEventTransitionLane !== 0) {
                    var formData = submitter ? createFormDataWithSubmitter(nativeEventTarget, submitter) : new FormData(nativeEventTarget);
                    startHostTransition(maybeTargetInst, {
                      pending: true,
                      data: formData,
                      method: nativeEventTarget.method,
                      action
                    }, null, formData);
                  }
                } else
                  typeof action === "function" && (event.preventDefault(), formData = submitter ? createFormDataWithSubmitter(nativeEventTarget, submitter) : new FormData(nativeEventTarget), startHostTransition(maybeTargetInst, {
                    pending: true,
                    data: formData,
                    method: nativeEventTarget.method,
                    action
                  }, action, formData));
              },
              currentTarget: nativeEventTarget
            }
          ]
        });
      }
    }
    for (i$jscomp$inline_1577 = 0;i$jscomp$inline_1577 < simpleEventPluginEvents.length; i$jscomp$inline_1577++) {
      eventName$jscomp$inline_1578 = simpleEventPluginEvents[i$jscomp$inline_1577], domEventName$jscomp$inline_1579 = eventName$jscomp$inline_1578.toLowerCase(), capitalizedEvent$jscomp$inline_1580 = eventName$jscomp$inline_1578[0].toUpperCase() + eventName$jscomp$inline_1578.slice(1);
      registerSimpleEvent(domEventName$jscomp$inline_1579, "on" + capitalizedEvent$jscomp$inline_1580);
    }
    var eventName$jscomp$inline_1578;
    var domEventName$jscomp$inline_1579;
    var capitalizedEvent$jscomp$inline_1580;
    var i$jscomp$inline_1577;
    registerSimpleEvent(ANIMATION_END, "onAnimationEnd");
    registerSimpleEvent(ANIMATION_ITERATION, "onAnimationIteration");
    registerSimpleEvent(ANIMATION_START, "onAnimationStart");
    registerSimpleEvent("dblclick", "onDoubleClick");
    registerSimpleEvent("focusin", "onFocus");
    registerSimpleEvent("focusout", "onBlur");
    registerSimpleEvent(TRANSITION_RUN, "onTransitionRun");
    registerSimpleEvent(TRANSITION_START, "onTransitionStart");
    registerSimpleEvent(TRANSITION_CANCEL, "onTransitionCancel");
    registerSimpleEvent(TRANSITION_END, "onTransitionEnd");
    registerDirectEvent("onMouseEnter", ["mouseout", "mouseover"]);
    registerDirectEvent("onMouseLeave", ["mouseout", "mouseover"]);
    registerDirectEvent("onPointerEnter", ["pointerout", "pointerover"]);
    registerDirectEvent("onPointerLeave", ["pointerout", "pointerover"]);
    registerTwoPhaseEvent("onChange", "change click focusin focusout input keydown keyup selectionchange".split(" "));
    registerTwoPhaseEvent("onSelect", "focusout contextmenu dragend focusin keydown keyup mousedown mouseup selectionchange".split(" "));
    registerTwoPhaseEvent("onBeforeInput", [
      "compositionend",
      "keypress",
      "textInput",
      "paste"
    ]);
    registerTwoPhaseEvent("onCompositionEnd", "compositionend focusout keydown keypress keyup mousedown".split(" "));
    registerTwoPhaseEvent("onCompositionStart", "compositionstart focusout keydown keypress keyup mousedown".split(" "));
    registerTwoPhaseEvent("onCompositionUpdate", "compositionupdate focusout keydown keypress keyup mousedown".split(" "));
    var mediaEventTypes = "abort canplay canplaythrough durationchange emptied encrypted ended error loadeddata loadedmetadata loadstart pause play playing progress ratechange resize seeked seeking stalled suspend timeupdate volumechange waiting".split(" ");
    var nonDelegatedEvents = new Set("beforetoggle cancel close invalid load scroll scrollend toggle".split(" ").concat(mediaEventTypes));
    function processDispatchQueue(dispatchQueue, eventSystemFlags) {
      eventSystemFlags = (eventSystemFlags & 4) !== 0;
      for (var i = 0;i < dispatchQueue.length; i++) {
        var _dispatchQueue$i = dispatchQueue[i], event = _dispatchQueue$i.event;
        _dispatchQueue$i = _dispatchQueue$i.listeners;
        a: {
          var previousInstance = undefined;
          if (eventSystemFlags)
            for (var i$jscomp$0 = _dispatchQueue$i.length - 1;0 <= i$jscomp$0; i$jscomp$0--) {
              var _dispatchListeners$i = _dispatchQueue$i[i$jscomp$0], instance = _dispatchListeners$i.instance, currentTarget = _dispatchListeners$i.currentTarget;
              _dispatchListeners$i = _dispatchListeners$i.listener;
              if (instance !== previousInstance && event.isPropagationStopped())
                break a;
              previousInstance = _dispatchListeners$i;
              event.currentTarget = currentTarget;
              try {
                previousInstance(event);
              } catch (error) {
                reportGlobalError(error);
              }
              event.currentTarget = null;
              previousInstance = instance;
            }
          else
            for (i$jscomp$0 = 0;i$jscomp$0 < _dispatchQueue$i.length; i$jscomp$0++) {
              _dispatchListeners$i = _dispatchQueue$i[i$jscomp$0];
              instance = _dispatchListeners$i.instance;
              currentTarget = _dispatchListeners$i.currentTarget;
              _dispatchListeners$i = _dispatchListeners$i.listener;
              if (instance !== previousInstance && event.isPropagationStopped())
                break a;
              previousInstance = _dispatchListeners$i;
              event.currentTarget = currentTarget;
              try {
                previousInstance(event);
              } catch (error) {
                reportGlobalError(error);
              }
              event.currentTarget = null;
              previousInstance = instance;
            }
        }
      }
    }
    function listenToNonDelegatedEvent(domEventName, targetElement) {
      var JSCompiler_inline_result = targetElement[internalEventHandlersKey];
      JSCompiler_inline_result === undefined && (JSCompiler_inline_result = targetElement[internalEventHandlersKey] = new Set);
      var listenerSetKey = domEventName + "__bubble";
      JSCompiler_inline_result.has(listenerSetKey) || (addTrappedEventListener(targetElement, domEventName, 2, false), JSCompiler_inline_result.add(listenerSetKey));
    }
    function listenToNativeEvent(domEventName, isCapturePhaseListener, target) {
      var eventSystemFlags = 0;
      isCapturePhaseListener && (eventSystemFlags |= 4);
      addTrappedEventListener(target, domEventName, eventSystemFlags, isCapturePhaseListener);
    }
    var listeningMarker = "_reactListening" + Math.random().toString(36).slice(2);
    function listenToAllSupportedEvents(rootContainerElement) {
      if (!rootContainerElement[listeningMarker]) {
        rootContainerElement[listeningMarker] = true;
        allNativeEvents.forEach(function(domEventName) {
          domEventName !== "selectionchange" && (nonDelegatedEvents.has(domEventName) || listenToNativeEvent(domEventName, false, rootContainerElement), listenToNativeEvent(domEventName, true, rootContainerElement));
        });
        var ownerDocument = rootContainerElement.nodeType === 9 ? rootContainerElement : rootContainerElement.ownerDocument;
        ownerDocument === null || ownerDocument[listeningMarker] || (ownerDocument[listeningMarker] = true, listenToNativeEvent("selectionchange", false, ownerDocument));
      }
    }
    function addTrappedEventListener(targetContainer, domEventName, eventSystemFlags, isCapturePhaseListener) {
      switch (getEventPriority(domEventName)) {
        case 2:
          var listenerWrapper = dispatchDiscreteEvent;
          break;
        case 8:
          listenerWrapper = dispatchContinuousEvent;
          break;
        default:
          listenerWrapper = dispatchEvent;
      }
      eventSystemFlags = listenerWrapper.bind(null, domEventName, eventSystemFlags, targetContainer);
      listenerWrapper = undefined;
      !passiveBrowserEventsSupported || domEventName !== "touchstart" && domEventName !== "touchmove" && domEventName !== "wheel" || (listenerWrapper = true);
      isCapturePhaseListener ? listenerWrapper !== undefined ? targetContainer.addEventListener(domEventName, eventSystemFlags, {
        capture: true,
        passive: listenerWrapper
      }) : targetContainer.addEventListener(domEventName, eventSystemFlags, true) : listenerWrapper !== undefined ? targetContainer.addEventListener(domEventName, eventSystemFlags, {
        passive: listenerWrapper
      }) : targetContainer.addEventListener(domEventName, eventSystemFlags, false);
    }
    function dispatchEventForPluginEventSystem(domEventName, eventSystemFlags, nativeEvent, targetInst$jscomp$0, targetContainer) {
      var ancestorInst = targetInst$jscomp$0;
      if ((eventSystemFlags & 1) === 0 && (eventSystemFlags & 2) === 0 && targetInst$jscomp$0 !== null)
        a:
          for (;; ) {
            if (targetInst$jscomp$0 === null)
              return;
            var nodeTag = targetInst$jscomp$0.tag;
            if (nodeTag === 3 || nodeTag === 4) {
              var container = targetInst$jscomp$0.stateNode.containerInfo;
              if (container === targetContainer)
                break;
              if (nodeTag === 4)
                for (nodeTag = targetInst$jscomp$0.return;nodeTag !== null; ) {
                  var grandTag = nodeTag.tag;
                  if ((grandTag === 3 || grandTag === 4) && nodeTag.stateNode.containerInfo === targetContainer)
                    return;
                  nodeTag = nodeTag.return;
                }
              for (;container !== null; ) {
                nodeTag = getClosestInstanceFromNode(container);
                if (nodeTag === null)
                  return;
                grandTag = nodeTag.tag;
                if (grandTag === 5 || grandTag === 6 || grandTag === 26 || grandTag === 27) {
                  targetInst$jscomp$0 = ancestorInst = nodeTag;
                  continue a;
                }
                container = container.parentNode;
              }
            }
            targetInst$jscomp$0 = targetInst$jscomp$0.return;
          }
      batchedUpdates$1(function() {
        var targetInst = ancestorInst, nativeEventTarget = getEventTarget(nativeEvent), dispatchQueue = [];
        a: {
          var reactName = topLevelEventsToReactNames.get(domEventName);
          if (reactName !== undefined) {
            var SyntheticEventCtor = SyntheticEvent, reactEventType = domEventName;
            switch (domEventName) {
              case "keypress":
                if (getEventCharCode(nativeEvent) === 0)
                  break a;
              case "keydown":
              case "keyup":
                SyntheticEventCtor = SyntheticKeyboardEvent;
                break;
              case "focusin":
                reactEventType = "focus";
                SyntheticEventCtor = SyntheticFocusEvent;
                break;
              case "focusout":
                reactEventType = "blur";
                SyntheticEventCtor = SyntheticFocusEvent;
                break;
              case "beforeblur":
              case "afterblur":
                SyntheticEventCtor = SyntheticFocusEvent;
                break;
              case "click":
                if (nativeEvent.button === 2)
                  break a;
              case "auxclick":
              case "dblclick":
              case "mousedown":
              case "mousemove":
              case "mouseup":
              case "mouseout":
              case "mouseover":
              case "contextmenu":
                SyntheticEventCtor = SyntheticMouseEvent;
                break;
              case "drag":
              case "dragend":
              case "dragenter":
              case "dragexit":
              case "dragleave":
              case "dragover":
              case "dragstart":
              case "drop":
                SyntheticEventCtor = SyntheticDragEvent;
                break;
              case "touchcancel":
              case "touchend":
              case "touchmove":
              case "touchstart":
                SyntheticEventCtor = SyntheticTouchEvent;
                break;
              case ANIMATION_END:
              case ANIMATION_ITERATION:
              case ANIMATION_START:
                SyntheticEventCtor = SyntheticAnimationEvent;
                break;
              case TRANSITION_END:
                SyntheticEventCtor = SyntheticTransitionEvent;
                break;
              case "scroll":
              case "scrollend":
                SyntheticEventCtor = SyntheticUIEvent;
                break;
              case "wheel":
                SyntheticEventCtor = SyntheticWheelEvent;
                break;
              case "copy":
              case "cut":
              case "paste":
                SyntheticEventCtor = SyntheticClipboardEvent;
                break;
              case "gotpointercapture":
              case "lostpointercapture":
              case "pointercancel":
              case "pointerdown":
              case "pointermove":
              case "pointerout":
              case "pointerover":
              case "pointerup":
                SyntheticEventCtor = SyntheticPointerEvent;
                break;
              case "toggle":
              case "beforetoggle":
                SyntheticEventCtor = SyntheticToggleEvent;
            }
            var inCapturePhase = (eventSystemFlags & 4) !== 0, accumulateTargetOnly = !inCapturePhase && (domEventName === "scroll" || domEventName === "scrollend"), reactEventName = inCapturePhase ? reactName !== null ? reactName + "Capture" : null : reactName;
            inCapturePhase = [];
            for (var instance = targetInst, lastHostComponent;instance !== null; ) {
              var _instance = instance;
              lastHostComponent = _instance.stateNode;
              _instance = _instance.tag;
              _instance !== 5 && _instance !== 26 && _instance !== 27 || lastHostComponent === null || reactEventName === null || (_instance = getListener(instance, reactEventName), _instance != null && inCapturePhase.push(createDispatchListener(instance, _instance, lastHostComponent)));
              if (accumulateTargetOnly)
                break;
              instance = instance.return;
            }
            0 < inCapturePhase.length && (reactName = new SyntheticEventCtor(reactName, reactEventType, null, nativeEvent, nativeEventTarget), dispatchQueue.push({ event: reactName, listeners: inCapturePhase }));
          }
        }
        if ((eventSystemFlags & 7) === 0) {
          a: {
            reactName = domEventName === "mouseover" || domEventName === "pointerover";
            SyntheticEventCtor = domEventName === "mouseout" || domEventName === "pointerout";
            if (reactName && nativeEvent !== currentReplayingEvent && (reactEventType = nativeEvent.relatedTarget || nativeEvent.fromElement) && (getClosestInstanceFromNode(reactEventType) || reactEventType[internalContainerInstanceKey]))
              break a;
            if (SyntheticEventCtor || reactName) {
              reactName = nativeEventTarget.window === nativeEventTarget ? nativeEventTarget : (reactName = nativeEventTarget.ownerDocument) ? reactName.defaultView || reactName.parentWindow : window;
              if (SyntheticEventCtor) {
                if (reactEventType = nativeEvent.relatedTarget || nativeEvent.toElement, SyntheticEventCtor = targetInst, reactEventType = reactEventType ? getClosestInstanceFromNode(reactEventType) : null, reactEventType !== null && (accumulateTargetOnly = getNearestMountedFiber(reactEventType), inCapturePhase = reactEventType.tag, reactEventType !== accumulateTargetOnly || inCapturePhase !== 5 && inCapturePhase !== 27 && inCapturePhase !== 6))
                  reactEventType = null;
              } else
                SyntheticEventCtor = null, reactEventType = targetInst;
              if (SyntheticEventCtor !== reactEventType) {
                inCapturePhase = SyntheticMouseEvent;
                _instance = "onMouseLeave";
                reactEventName = "onMouseEnter";
                instance = "mouse";
                if (domEventName === "pointerout" || domEventName === "pointerover")
                  inCapturePhase = SyntheticPointerEvent, _instance = "onPointerLeave", reactEventName = "onPointerEnter", instance = "pointer";
                accumulateTargetOnly = SyntheticEventCtor == null ? reactName : getNodeFromInstance(SyntheticEventCtor);
                lastHostComponent = reactEventType == null ? reactName : getNodeFromInstance(reactEventType);
                reactName = new inCapturePhase(_instance, instance + "leave", SyntheticEventCtor, nativeEvent, nativeEventTarget);
                reactName.target = accumulateTargetOnly;
                reactName.relatedTarget = lastHostComponent;
                _instance = null;
                getClosestInstanceFromNode(nativeEventTarget) === targetInst && (inCapturePhase = new inCapturePhase(reactEventName, instance + "enter", reactEventType, nativeEvent, nativeEventTarget), inCapturePhase.target = lastHostComponent, inCapturePhase.relatedTarget = accumulateTargetOnly, _instance = inCapturePhase);
                accumulateTargetOnly = _instance;
                if (SyntheticEventCtor && reactEventType)
                  b: {
                    inCapturePhase = getParent;
                    reactEventName = SyntheticEventCtor;
                    instance = reactEventType;
                    lastHostComponent = 0;
                    for (_instance = reactEventName;_instance; _instance = inCapturePhase(_instance))
                      lastHostComponent++;
                    _instance = 0;
                    for (var tempB = instance;tempB; tempB = inCapturePhase(tempB))
                      _instance++;
                    for (;0 < lastHostComponent - _instance; )
                      reactEventName = inCapturePhase(reactEventName), lastHostComponent--;
                    for (;0 < _instance - lastHostComponent; )
                      instance = inCapturePhase(instance), _instance--;
                    for (;lastHostComponent--; ) {
                      if (reactEventName === instance || instance !== null && reactEventName === instance.alternate) {
                        inCapturePhase = reactEventName;
                        break b;
                      }
                      reactEventName = inCapturePhase(reactEventName);
                      instance = inCapturePhase(instance);
                    }
                    inCapturePhase = null;
                  }
                else
                  inCapturePhase = null;
                SyntheticEventCtor !== null && accumulateEnterLeaveListenersForEvent(dispatchQueue, reactName, SyntheticEventCtor, inCapturePhase, false);
                reactEventType !== null && accumulateTargetOnly !== null && accumulateEnterLeaveListenersForEvent(dispatchQueue, accumulateTargetOnly, reactEventType, inCapturePhase, true);
              }
            }
          }
          a: {
            reactName = targetInst ? getNodeFromInstance(targetInst) : window;
            SyntheticEventCtor = reactName.nodeName && reactName.nodeName.toLowerCase();
            if (SyntheticEventCtor === "select" || SyntheticEventCtor === "input" && reactName.type === "file")
              var getTargetInstFunc = getTargetInstForChangeEvent;
            else if (isTextInputElement(reactName))
              if (isInputEventSupported)
                getTargetInstFunc = getTargetInstForInputOrChangeEvent;
              else {
                getTargetInstFunc = getTargetInstForInputEventPolyfill;
                var handleEventFunc = handleEventsForInputEventPolyfill;
              }
            else
              SyntheticEventCtor = reactName.nodeName, !SyntheticEventCtor || SyntheticEventCtor.toLowerCase() !== "input" || reactName.type !== "checkbox" && reactName.type !== "radio" ? targetInst && isCustomElement(targetInst.elementType) && (getTargetInstFunc = getTargetInstForChangeEvent) : getTargetInstFunc = getTargetInstForClickEvent;
            if (getTargetInstFunc && (getTargetInstFunc = getTargetInstFunc(domEventName, targetInst))) {
              createAndAccumulateChangeEvent(dispatchQueue, getTargetInstFunc, nativeEvent, nativeEventTarget);
              break a;
            }
            handleEventFunc && handleEventFunc(domEventName, reactName, targetInst);
            domEventName === "focusout" && targetInst && reactName.type === "number" && targetInst.memoizedProps.value != null && setDefaultValue(reactName, "number", reactName.value);
          }
          handleEventFunc = targetInst ? getNodeFromInstance(targetInst) : window;
          switch (domEventName) {
            case "focusin":
              if (isTextInputElement(handleEventFunc) || handleEventFunc.contentEditable === "true")
                activeElement = handleEventFunc, activeElementInst = targetInst, lastSelection = null;
              break;
            case "focusout":
              lastSelection = activeElementInst = activeElement = null;
              break;
            case "mousedown":
              mouseDown = true;
              break;
            case "contextmenu":
            case "mouseup":
            case "dragend":
              mouseDown = false;
              constructSelectEvent(dispatchQueue, nativeEvent, nativeEventTarget);
              break;
            case "selectionchange":
              if (skipSelectionChangeEvent)
                break;
            case "keydown":
            case "keyup":
              constructSelectEvent(dispatchQueue, nativeEvent, nativeEventTarget);
          }
          var fallbackData;
          if (canUseCompositionEvent)
            b: {
              switch (domEventName) {
                case "compositionstart":
                  var eventType = "onCompositionStart";
                  break b;
                case "compositionend":
                  eventType = "onCompositionEnd";
                  break b;
                case "compositionupdate":
                  eventType = "onCompositionUpdate";
                  break b;
              }
              eventType = undefined;
            }
          else
            isComposing ? isFallbackCompositionEnd(domEventName, nativeEvent) && (eventType = "onCompositionEnd") : domEventName === "keydown" && nativeEvent.keyCode === 229 && (eventType = "onCompositionStart");
          eventType && (useFallbackCompositionData && nativeEvent.locale !== "ko" && (isComposing || eventType !== "onCompositionStart" ? eventType === "onCompositionEnd" && isComposing && (fallbackData = getData()) : (root = nativeEventTarget, startText = ("value" in root) ? root.value : root.textContent, isComposing = true)), handleEventFunc = accumulateTwoPhaseListeners(targetInst, eventType), 0 < handleEventFunc.length && (eventType = new SyntheticCompositionEvent(eventType, domEventName, null, nativeEvent, nativeEventTarget), dispatchQueue.push({ event: eventType, listeners: handleEventFunc }), fallbackData ? eventType.data = fallbackData : (fallbackData = getDataFromCustomEvent(nativeEvent), fallbackData !== null && (eventType.data = fallbackData))));
          if (fallbackData = canUseTextInputEvent ? getNativeBeforeInputChars(domEventName, nativeEvent) : getFallbackBeforeInputChars(domEventName, nativeEvent))
            eventType = accumulateTwoPhaseListeners(targetInst, "onBeforeInput"), 0 < eventType.length && (handleEventFunc = new SyntheticCompositionEvent("onBeforeInput", "beforeinput", null, nativeEvent, nativeEventTarget), dispatchQueue.push({
              event: handleEventFunc,
              listeners: eventType
            }), handleEventFunc.data = fallbackData);
          extractEvents$1(dispatchQueue, domEventName, targetInst, nativeEvent, nativeEventTarget);
        }
        processDispatchQueue(dispatchQueue, eventSystemFlags);
      });
    }
    function createDispatchListener(instance, listener, currentTarget) {
      return {
        instance,
        listener,
        currentTarget
      };
    }
    function accumulateTwoPhaseListeners(targetFiber, reactName) {
      for (var captureName = reactName + "Capture", listeners = [];targetFiber !== null; ) {
        var _instance2 = targetFiber, stateNode = _instance2.stateNode;
        _instance2 = _instance2.tag;
        _instance2 !== 5 && _instance2 !== 26 && _instance2 !== 27 || stateNode === null || (_instance2 = getListener(targetFiber, captureName), _instance2 != null && listeners.unshift(createDispatchListener(targetFiber, _instance2, stateNode)), _instance2 = getListener(targetFiber, reactName), _instance2 != null && listeners.push(createDispatchListener(targetFiber, _instance2, stateNode)));
        if (targetFiber.tag === 3)
          return listeners;
        targetFiber = targetFiber.return;
      }
      return [];
    }
    function getParent(inst) {
      if (inst === null)
        return null;
      do
        inst = inst.return;
      while (inst && inst.tag !== 5 && inst.tag !== 27);
      return inst ? inst : null;
    }
    function accumulateEnterLeaveListenersForEvent(dispatchQueue, event, target, common, inCapturePhase) {
      for (var registrationName = event._reactName, listeners = [];target !== null && target !== common; ) {
        var _instance3 = target, alternate = _instance3.alternate, stateNode = _instance3.stateNode;
        _instance3 = _instance3.tag;
        if (alternate !== null && alternate === common)
          break;
        _instance3 !== 5 && _instance3 !== 26 && _instance3 !== 27 || stateNode === null || (alternate = stateNode, inCapturePhase ? (stateNode = getListener(target, registrationName), stateNode != null && listeners.unshift(createDispatchListener(target, stateNode, alternate))) : inCapturePhase || (stateNode = getListener(target, registrationName), stateNode != null && listeners.push(createDispatchListener(target, stateNode, alternate))));
        target = target.return;
      }
      listeners.length !== 0 && dispatchQueue.push({ event, listeners });
    }
    var NORMALIZE_NEWLINES_REGEX = /\r\n?/g;
    var NORMALIZE_NULL_AND_REPLACEMENT_REGEX = /\u0000|\uFFFD/g;
    function normalizeMarkupForTextOrAttribute(markup) {
      return (typeof markup === "string" ? markup : "" + markup).replace(NORMALIZE_NEWLINES_REGEX, `
`).replace(NORMALIZE_NULL_AND_REPLACEMENT_REGEX, "");
    }
    function checkForUnmatchedText(serverText, clientText) {
      clientText = normalizeMarkupForTextOrAttribute(clientText);
      return normalizeMarkupForTextOrAttribute(serverText) === clientText ? true : false;
    }
    function setProp(domElement, tag, key, value, props, prevValue) {
      switch (key) {
        case "children":
          typeof value === "string" ? tag === "body" || tag === "textarea" && value === "" || setTextContent(domElement, value) : (typeof value === "number" || typeof value === "bigint") && tag !== "body" && setTextContent(domElement, "" + value);
          break;
        case "className":
          setValueForKnownAttribute(domElement, "class", value);
          break;
        case "tabIndex":
          setValueForKnownAttribute(domElement, "tabindex", value);
          break;
        case "dir":
        case "role":
        case "viewBox":
        case "width":
        case "height":
          setValueForKnownAttribute(domElement, key, value);
          break;
        case "style":
          setValueForStyles(domElement, value, prevValue);
          break;
        case "data":
          if (tag !== "object") {
            setValueForKnownAttribute(domElement, "data", value);
            break;
          }
        case "src":
        case "href":
          if (value === "" && (tag !== "a" || key !== "href")) {
            domElement.removeAttribute(key);
            break;
          }
          if (value == null || typeof value === "function" || typeof value === "symbol" || typeof value === "boolean") {
            domElement.removeAttribute(key);
            break;
          }
          value = sanitizeURL("" + value);
          domElement.setAttribute(key, value);
          break;
        case "action":
        case "formAction":
          if (typeof value === "function") {
            domElement.setAttribute(key, "javascript:throw new Error('A React form was unexpectedly submitted. If you called form.submit() manually, consider using form.requestSubmit() instead. If you\\'re trying to use event.stopPropagation() in a submit event handler, consider also calling event.preventDefault().')");
            break;
          } else
            typeof prevValue === "function" && (key === "formAction" ? (tag !== "input" && setProp(domElement, tag, "name", props.name, props, null), setProp(domElement, tag, "formEncType", props.formEncType, props, null), setProp(domElement, tag, "formMethod", props.formMethod, props, null), setProp(domElement, tag, "formTarget", props.formTarget, props, null)) : (setProp(domElement, tag, "encType", props.encType, props, null), setProp(domElement, tag, "method", props.method, props, null), setProp(domElement, tag, "target", props.target, props, null)));
          if (value == null || typeof value === "symbol" || typeof value === "boolean") {
            domElement.removeAttribute(key);
            break;
          }
          value = sanitizeURL("" + value);
          domElement.setAttribute(key, value);
          break;
        case "onClick":
          value != null && (domElement.onclick = noop$1);
          break;
        case "onScroll":
          value != null && listenToNonDelegatedEvent("scroll", domElement);
          break;
        case "onScrollEnd":
          value != null && listenToNonDelegatedEvent("scrollend", domElement);
          break;
        case "dangerouslySetInnerHTML":
          if (value != null) {
            if (typeof value !== "object" || !("__html" in value))
              throw Error(formatProdErrorMessage(61));
            key = value.__html;
            if (key != null) {
              if (props.children != null)
                throw Error(formatProdErrorMessage(60));
              domElement.innerHTML = key;
            }
          }
          break;
        case "multiple":
          domElement.multiple = value && typeof value !== "function" && typeof value !== "symbol";
          break;
        case "muted":
          domElement.muted = value && typeof value !== "function" && typeof value !== "symbol";
          break;
        case "suppressContentEditableWarning":
        case "suppressHydrationWarning":
        case "defaultValue":
        case "defaultChecked":
        case "innerHTML":
        case "ref":
          break;
        case "autoFocus":
          break;
        case "xlinkHref":
          if (value == null || typeof value === "function" || typeof value === "boolean" || typeof value === "symbol") {
            domElement.removeAttribute("xlink:href");
            break;
          }
          key = sanitizeURL("" + value);
          domElement.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", key);
          break;
        case "contentEditable":
        case "spellCheck":
        case "draggable":
        case "value":
        case "autoReverse":
        case "externalResourcesRequired":
        case "focusable":
        case "preserveAlpha":
          value != null && typeof value !== "function" && typeof value !== "symbol" ? domElement.setAttribute(key, "" + value) : domElement.removeAttribute(key);
          break;
        case "inert":
        case "allowFullScreen":
        case "async":
        case "autoPlay":
        case "controls":
        case "default":
        case "defer":
        case "disabled":
        case "disablePictureInPicture":
        case "disableRemotePlayback":
        case "formNoValidate":
        case "hidden":
        case "loop":
        case "noModule":
        case "noValidate":
        case "open":
        case "playsInline":
        case "readOnly":
        case "required":
        case "reversed":
        case "scoped":
        case "seamless":
        case "itemScope":
          value && typeof value !== "function" && typeof value !== "symbol" ? domElement.setAttribute(key, "") : domElement.removeAttribute(key);
          break;
        case "capture":
        case "download":
          value === true ? domElement.setAttribute(key, "") : value !== false && value != null && typeof value !== "function" && typeof value !== "symbol" ? domElement.setAttribute(key, value) : domElement.removeAttribute(key);
          break;
        case "cols":
        case "rows":
        case "size":
        case "span":
          value != null && typeof value !== "function" && typeof value !== "symbol" && !isNaN(value) && 1 <= value ? domElement.setAttribute(key, value) : domElement.removeAttribute(key);
          break;
        case "rowSpan":
        case "start":
          value == null || typeof value === "function" || typeof value === "symbol" || isNaN(value) ? domElement.removeAttribute(key) : domElement.setAttribute(key, value);
          break;
        case "popover":
          listenToNonDelegatedEvent("beforetoggle", domElement);
          listenToNonDelegatedEvent("toggle", domElement);
          setValueForAttribute(domElement, "popover", value);
          break;
        case "xlinkActuate":
          setValueForNamespacedAttribute(domElement, "http://www.w3.org/1999/xlink", "xlink:actuate", value);
          break;
        case "xlinkArcrole":
          setValueForNamespacedAttribute(domElement, "http://www.w3.org/1999/xlink", "xlink:arcrole", value);
          break;
        case "xlinkRole":
          setValueForNamespacedAttribute(domElement, "http://www.w3.org/1999/xlink", "xlink:role", value);
          break;
        case "xlinkShow":
          setValueForNamespacedAttribute(domElement, "http://www.w3.org/1999/xlink", "xlink:show", value);
          break;
        case "xlinkTitle":
          setValueForNamespacedAttribute(domElement, "http://www.w3.org/1999/xlink", "xlink:title", value);
          break;
        case "xlinkType":
          setValueForNamespacedAttribute(domElement, "http://www.w3.org/1999/xlink", "xlink:type", value);
          break;
        case "xmlBase":
          setValueForNamespacedAttribute(domElement, "http://www.w3.org/XML/1998/namespace", "xml:base", value);
          break;
        case "xmlLang":
          setValueForNamespacedAttribute(domElement, "http://www.w3.org/XML/1998/namespace", "xml:lang", value);
          break;
        case "xmlSpace":
          setValueForNamespacedAttribute(domElement, "http://www.w3.org/XML/1998/namespace", "xml:space", value);
          break;
        case "is":
          setValueForAttribute(domElement, "is", value);
          break;
        case "innerText":
        case "textContent":
          break;
        default:
          if (!(2 < key.length) || key[0] !== "o" && key[0] !== "O" || key[1] !== "n" && key[1] !== "N")
            key = aliases.get(key) || key, setValueForAttribute(domElement, key, value);
      }
    }
    function setPropOnCustomElement(domElement, tag, key, value, props, prevValue) {
      switch (key) {
        case "style":
          setValueForStyles(domElement, value, prevValue);
          break;
        case "dangerouslySetInnerHTML":
          if (value != null) {
            if (typeof value !== "object" || !("__html" in value))
              throw Error(formatProdErrorMessage(61));
            key = value.__html;
            if (key != null) {
              if (props.children != null)
                throw Error(formatProdErrorMessage(60));
              domElement.innerHTML = key;
            }
          }
          break;
        case "children":
          typeof value === "string" ? setTextContent(domElement, value) : (typeof value === "number" || typeof value === "bigint") && setTextContent(domElement, "" + value);
          break;
        case "onScroll":
          value != null && listenToNonDelegatedEvent("scroll", domElement);
          break;
        case "onScrollEnd":
          value != null && listenToNonDelegatedEvent("scrollend", domElement);
          break;
        case "onClick":
          value != null && (domElement.onclick = noop$1);
          break;
        case "suppressContentEditableWarning":
        case "suppressHydrationWarning":
        case "innerHTML":
        case "ref":
          break;
        case "innerText":
        case "textContent":
          break;
        default:
          if (!registrationNameDependencies.hasOwnProperty(key))
            a: {
              if (key[0] === "o" && key[1] === "n" && (props = key.endsWith("Capture"), tag = key.slice(2, props ? key.length - 7 : undefined), prevValue = domElement[internalPropsKey] || null, prevValue = prevValue != null ? prevValue[key] : null, typeof prevValue === "function" && domElement.removeEventListener(tag, prevValue, props), typeof value === "function")) {
                typeof prevValue !== "function" && prevValue !== null && (key in domElement ? domElement[key] = null : domElement.hasAttribute(key) && domElement.removeAttribute(key));
                domElement.addEventListener(tag, value, props);
                break a;
              }
              key in domElement ? domElement[key] = value : value === true ? domElement.setAttribute(key, "") : setValueForAttribute(domElement, key, value);
            }
      }
    }
    function setInitialProperties(domElement, tag, props) {
      switch (tag) {
        case "div":
        case "span":
        case "svg":
        case "path":
        case "a":
        case "g":
        case "p":
        case "li":
          break;
        case "img":
          listenToNonDelegatedEvent("error", domElement);
          listenToNonDelegatedEvent("load", domElement);
          var hasSrc = false, hasSrcSet = false, propKey;
          for (propKey in props)
            if (props.hasOwnProperty(propKey)) {
              var propValue = props[propKey];
              if (propValue != null)
                switch (propKey) {
                  case "src":
                    hasSrc = true;
                    break;
                  case "srcSet":
                    hasSrcSet = true;
                    break;
                  case "children":
                  case "dangerouslySetInnerHTML":
                    throw Error(formatProdErrorMessage(137, tag));
                  default:
                    setProp(domElement, tag, propKey, propValue, props, null);
                }
            }
          hasSrcSet && setProp(domElement, tag, "srcSet", props.srcSet, props, null);
          hasSrc && setProp(domElement, tag, "src", props.src, props, null);
          return;
        case "input":
          listenToNonDelegatedEvent("invalid", domElement);
          var defaultValue = propKey = propValue = hasSrcSet = null, checked = null, defaultChecked = null;
          for (hasSrc in props)
            if (props.hasOwnProperty(hasSrc)) {
              var propValue$184 = props[hasSrc];
              if (propValue$184 != null)
                switch (hasSrc) {
                  case "name":
                    hasSrcSet = propValue$184;
                    break;
                  case "type":
                    propValue = propValue$184;
                    break;
                  case "checked":
                    checked = propValue$184;
                    break;
                  case "defaultChecked":
                    defaultChecked = propValue$184;
                    break;
                  case "value":
                    propKey = propValue$184;
                    break;
                  case "defaultValue":
                    defaultValue = propValue$184;
                    break;
                  case "children":
                  case "dangerouslySetInnerHTML":
                    if (propValue$184 != null)
                      throw Error(formatProdErrorMessage(137, tag));
                    break;
                  default:
                    setProp(domElement, tag, hasSrc, propValue$184, props, null);
                }
            }
          initInput(domElement, propKey, defaultValue, checked, defaultChecked, propValue, hasSrcSet, false);
          return;
        case "select":
          listenToNonDelegatedEvent("invalid", domElement);
          hasSrc = propValue = propKey = null;
          for (hasSrcSet in props)
            if (props.hasOwnProperty(hasSrcSet) && (defaultValue = props[hasSrcSet], defaultValue != null))
              switch (hasSrcSet) {
                case "value":
                  propKey = defaultValue;
                  break;
                case "defaultValue":
                  propValue = defaultValue;
                  break;
                case "multiple":
                  hasSrc = defaultValue;
                default:
                  setProp(domElement, tag, hasSrcSet, defaultValue, props, null);
              }
          tag = propKey;
          props = propValue;
          domElement.multiple = !!hasSrc;
          tag != null ? updateOptions(domElement, !!hasSrc, tag, false) : props != null && updateOptions(domElement, !!hasSrc, props, true);
          return;
        case "textarea":
          listenToNonDelegatedEvent("invalid", domElement);
          propKey = hasSrcSet = hasSrc = null;
          for (propValue in props)
            if (props.hasOwnProperty(propValue) && (defaultValue = props[propValue], defaultValue != null))
              switch (propValue) {
                case "value":
                  hasSrc = defaultValue;
                  break;
                case "defaultValue":
                  hasSrcSet = defaultValue;
                  break;
                case "children":
                  propKey = defaultValue;
                  break;
                case "dangerouslySetInnerHTML":
                  if (defaultValue != null)
                    throw Error(formatProdErrorMessage(91));
                  break;
                default:
                  setProp(domElement, tag, propValue, defaultValue, props, null);
              }
          initTextarea(domElement, hasSrc, hasSrcSet, propKey);
          return;
        case "option":
          for (checked in props)
            if (props.hasOwnProperty(checked) && (hasSrc = props[checked], hasSrc != null))
              switch (checked) {
                case "selected":
                  domElement.selected = hasSrc && typeof hasSrc !== "function" && typeof hasSrc !== "symbol";
                  break;
                default:
                  setProp(domElement, tag, checked, hasSrc, props, null);
              }
          return;
        case "dialog":
          listenToNonDelegatedEvent("beforetoggle", domElement);
          listenToNonDelegatedEvent("toggle", domElement);
          listenToNonDelegatedEvent("cancel", domElement);
          listenToNonDelegatedEvent("close", domElement);
          break;
        case "iframe":
        case "object":
          listenToNonDelegatedEvent("load", domElement);
          break;
        case "video":
        case "audio":
          for (hasSrc = 0;hasSrc < mediaEventTypes.length; hasSrc++)
            listenToNonDelegatedEvent(mediaEventTypes[hasSrc], domElement);
          break;
        case "image":
          listenToNonDelegatedEvent("error", domElement);
          listenToNonDelegatedEvent("load", domElement);
          break;
        case "details":
          listenToNonDelegatedEvent("toggle", domElement);
          break;
        case "embed":
        case "source":
        case "link":
          listenToNonDelegatedEvent("error", domElement), listenToNonDelegatedEvent("load", domElement);
        case "area":
        case "base":
        case "br":
        case "col":
        case "hr":
        case "keygen":
        case "meta":
        case "param":
        case "track":
        case "wbr":
        case "menuitem":
          for (defaultChecked in props)
            if (props.hasOwnProperty(defaultChecked) && (hasSrc = props[defaultChecked], hasSrc != null))
              switch (defaultChecked) {
                case "children":
                case "dangerouslySetInnerHTML":
                  throw Error(formatProdErrorMessage(137, tag));
                default:
                  setProp(domElement, tag, defaultChecked, hasSrc, props, null);
              }
          return;
        default:
          if (isCustomElement(tag)) {
            for (propValue$184 in props)
              props.hasOwnProperty(propValue$184) && (hasSrc = props[propValue$184], hasSrc !== undefined && setPropOnCustomElement(domElement, tag, propValue$184, hasSrc, props, undefined));
            return;
          }
      }
      for (defaultValue in props)
        props.hasOwnProperty(defaultValue) && (hasSrc = props[defaultValue], hasSrc != null && setProp(domElement, tag, defaultValue, hasSrc, props, null));
    }
    function updateProperties(domElement, tag, lastProps, nextProps) {
      switch (tag) {
        case "div":
        case "span":
        case "svg":
        case "path":
        case "a":
        case "g":
        case "p":
        case "li":
          break;
        case "input":
          var name = null, type = null, value = null, defaultValue = null, lastDefaultValue = null, checked = null, defaultChecked = null;
          for (propKey in lastProps) {
            var lastProp = lastProps[propKey];
            if (lastProps.hasOwnProperty(propKey) && lastProp != null)
              switch (propKey) {
                case "checked":
                  break;
                case "value":
                  break;
                case "defaultValue":
                  lastDefaultValue = lastProp;
                default:
                  nextProps.hasOwnProperty(propKey) || setProp(domElement, tag, propKey, null, nextProps, lastProp);
              }
          }
          for (var propKey$201 in nextProps) {
            var propKey = nextProps[propKey$201];
            lastProp = lastProps[propKey$201];
            if (nextProps.hasOwnProperty(propKey$201) && (propKey != null || lastProp != null))
              switch (propKey$201) {
                case "type":
                  type = propKey;
                  break;
                case "name":
                  name = propKey;
                  break;
                case "checked":
                  checked = propKey;
                  break;
                case "defaultChecked":
                  defaultChecked = propKey;
                  break;
                case "value":
                  value = propKey;
                  break;
                case "defaultValue":
                  defaultValue = propKey;
                  break;
                case "children":
                case "dangerouslySetInnerHTML":
                  if (propKey != null)
                    throw Error(formatProdErrorMessage(137, tag));
                  break;
                default:
                  propKey !== lastProp && setProp(domElement, tag, propKey$201, propKey, nextProps, lastProp);
              }
          }
          updateInput(domElement, value, defaultValue, lastDefaultValue, checked, defaultChecked, type, name);
          return;
        case "select":
          propKey = value = defaultValue = propKey$201 = null;
          for (type in lastProps)
            if (lastDefaultValue = lastProps[type], lastProps.hasOwnProperty(type) && lastDefaultValue != null)
              switch (type) {
                case "value":
                  break;
                case "multiple":
                  propKey = lastDefaultValue;
                default:
                  nextProps.hasOwnProperty(type) || setProp(domElement, tag, type, null, nextProps, lastDefaultValue);
              }
          for (name in nextProps)
            if (type = nextProps[name], lastDefaultValue = lastProps[name], nextProps.hasOwnProperty(name) && (type != null || lastDefaultValue != null))
              switch (name) {
                case "value":
                  propKey$201 = type;
                  break;
                case "defaultValue":
                  defaultValue = type;
                  break;
                case "multiple":
                  value = type;
                default:
                  type !== lastDefaultValue && setProp(domElement, tag, name, type, nextProps, lastDefaultValue);
              }
          tag = defaultValue;
          lastProps = value;
          nextProps = propKey;
          propKey$201 != null ? updateOptions(domElement, !!lastProps, propKey$201, false) : !!nextProps !== !!lastProps && (tag != null ? updateOptions(domElement, !!lastProps, tag, true) : updateOptions(domElement, !!lastProps, lastProps ? [] : "", false));
          return;
        case "textarea":
          propKey = propKey$201 = null;
          for (defaultValue in lastProps)
            if (name = lastProps[defaultValue], lastProps.hasOwnProperty(defaultValue) && name != null && !nextProps.hasOwnProperty(defaultValue))
              switch (defaultValue) {
                case "value":
                  break;
                case "children":
                  break;
                default:
                  setProp(domElement, tag, defaultValue, null, nextProps, name);
              }
          for (value in nextProps)
            if (name = nextProps[value], type = lastProps[value], nextProps.hasOwnProperty(value) && (name != null || type != null))
              switch (value) {
                case "value":
                  propKey$201 = name;
                  break;
                case "defaultValue":
                  propKey = name;
                  break;
                case "children":
                  break;
                case "dangerouslySetInnerHTML":
                  if (name != null)
                    throw Error(formatProdErrorMessage(91));
                  break;
                default:
                  name !== type && setProp(domElement, tag, value, name, nextProps, type);
              }
          updateTextarea(domElement, propKey$201, propKey);
          return;
        case "option":
          for (var propKey$217 in lastProps)
            if (propKey$201 = lastProps[propKey$217], lastProps.hasOwnProperty(propKey$217) && propKey$201 != null && !nextProps.hasOwnProperty(propKey$217))
              switch (propKey$217) {
                case "selected":
                  domElement.selected = false;
                  break;
                default:
                  setProp(domElement, tag, propKey$217, null, nextProps, propKey$201);
              }
          for (lastDefaultValue in nextProps)
            if (propKey$201 = nextProps[lastDefaultValue], propKey = lastProps[lastDefaultValue], nextProps.hasOwnProperty(lastDefaultValue) && propKey$201 !== propKey && (propKey$201 != null || propKey != null))
              switch (lastDefaultValue) {
                case "selected":
                  domElement.selected = propKey$201 && typeof propKey$201 !== "function" && typeof propKey$201 !== "symbol";
                  break;
                default:
                  setProp(domElement, tag, lastDefaultValue, propKey$201, nextProps, propKey);
              }
          return;
        case "img":
        case "link":
        case "area":
        case "base":
        case "br":
        case "col":
        case "embed":
        case "hr":
        case "keygen":
        case "meta":
        case "param":
        case "source":
        case "track":
        case "wbr":
        case "menuitem":
          for (var propKey$222 in lastProps)
            propKey$201 = lastProps[propKey$222], lastProps.hasOwnProperty(propKey$222) && propKey$201 != null && !nextProps.hasOwnProperty(propKey$222) && setProp(domElement, tag, propKey$222, null, nextProps, propKey$201);
          for (checked in nextProps)
            if (propKey$201 = nextProps[checked], propKey = lastProps[checked], nextProps.hasOwnProperty(checked) && propKey$201 !== propKey && (propKey$201 != null || propKey != null))
              switch (checked) {
                case "children":
                case "dangerouslySetInnerHTML":
                  if (propKey$201 != null)
                    throw Error(formatProdErrorMessage(137, tag));
                  break;
                default:
                  setProp(domElement, tag, checked, propKey$201, nextProps, propKey);
              }
          return;
        default:
          if (isCustomElement(tag)) {
            for (var propKey$227 in lastProps)
              propKey$201 = lastProps[propKey$227], lastProps.hasOwnProperty(propKey$227) && propKey$201 !== undefined && !nextProps.hasOwnProperty(propKey$227) && setPropOnCustomElement(domElement, tag, propKey$227, undefined, nextProps, propKey$201);
            for (defaultChecked in nextProps)
              propKey$201 = nextProps[defaultChecked], propKey = lastProps[defaultChecked], !nextProps.hasOwnProperty(defaultChecked) || propKey$201 === propKey || propKey$201 === undefined && propKey === undefined || setPropOnCustomElement(domElement, tag, defaultChecked, propKey$201, nextProps, propKey);
            return;
          }
      }
      for (var propKey$232 in lastProps)
        propKey$201 = lastProps[propKey$232], lastProps.hasOwnProperty(propKey$232) && propKey$201 != null && !nextProps.hasOwnProperty(propKey$232) && setProp(domElement, tag, propKey$232, null, nextProps, propKey$201);
      for (lastProp in nextProps)
        propKey$201 = nextProps[lastProp], propKey = lastProps[lastProp], !nextProps.hasOwnProperty(lastProp) || propKey$201 === propKey || propKey$201 == null && propKey == null || setProp(domElement, tag, lastProp, propKey$201, nextProps, propKey);
    }
    function isLikelyStaticResource(initiatorType) {
      switch (initiatorType) {
        case "css":
        case "script":
        case "font":
        case "img":
        case "image":
        case "input":
        case "link":
          return true;
        default:
          return false;
      }
    }
    function estimateBandwidth() {
      if (typeof performance.getEntriesByType === "function") {
        for (var count = 0, bits = 0, resourceEntries = performance.getEntriesByType("resource"), i = 0;i < resourceEntries.length; i++) {
          var entry = resourceEntries[i], { transferSize, initiatorType, duration } = entry;
          if (transferSize && duration && isLikelyStaticResource(initiatorType)) {
            initiatorType = 0;
            duration = entry.responseEnd;
            for (i += 1;i < resourceEntries.length; i++) {
              var overlapEntry = resourceEntries[i], overlapStartTime = overlapEntry.startTime;
              if (overlapStartTime > duration)
                break;
              var overlapTransferSize = overlapEntry.transferSize, overlapInitiatorType = overlapEntry.initiatorType;
              overlapTransferSize && isLikelyStaticResource(overlapInitiatorType) && (overlapEntry = overlapEntry.responseEnd, initiatorType += overlapTransferSize * (overlapEntry < duration ? 1 : (duration - overlapStartTime) / (overlapEntry - overlapStartTime)));
            }
            --i;
            bits += 8 * (transferSize + initiatorType) / (entry.duration / 1000);
            count++;
            if (10 < count)
              break;
          }
        }
        if (0 < count)
          return bits / count / 1e6;
      }
      return navigator.connection && (count = navigator.connection.downlink, typeof count === "number") ? count : 5;
    }
    var eventsEnabled = null;
    var selectionInformation = null;
    function getOwnerDocumentFromRootContainer(rootContainerElement) {
      return rootContainerElement.nodeType === 9 ? rootContainerElement : rootContainerElement.ownerDocument;
    }
    function getOwnHostContext(namespaceURI) {
      switch (namespaceURI) {
        case "http://www.w3.org/2000/svg":
          return 1;
        case "http://www.w3.org/1998/Math/MathML":
          return 2;
        default:
          return 0;
      }
    }
    function getChildHostContextProd(parentNamespace, type) {
      if (parentNamespace === 0)
        switch (type) {
          case "svg":
            return 1;
          case "math":
            return 2;
          default:
            return 0;
        }
      return parentNamespace === 1 && type === "foreignObject" ? 0 : parentNamespace;
    }
    function shouldSetTextContent(type, props) {
      return type === "textarea" || type === "noscript" || typeof props.children === "string" || typeof props.children === "number" || typeof props.children === "bigint" || typeof props.dangerouslySetInnerHTML === "object" && props.dangerouslySetInnerHTML !== null && props.dangerouslySetInnerHTML.__html != null;
    }
    var currentPopstateTransitionEvent = null;
    function shouldAttemptEagerTransition() {
      var event = window.event;
      if (event && event.type === "popstate") {
        if (event === currentPopstateTransitionEvent)
          return false;
        currentPopstateTransitionEvent = event;
        return true;
      }
      currentPopstateTransitionEvent = null;
      return false;
    }
    var scheduleTimeout = typeof setTimeout === "function" ? setTimeout : undefined;
    var cancelTimeout = typeof clearTimeout === "function" ? clearTimeout : undefined;
    var localPromise = typeof Promise === "function" ? Promise : undefined;
    var scheduleMicrotask = typeof queueMicrotask === "function" ? queueMicrotask : typeof localPromise !== "undefined" ? function(callback) {
      return localPromise.resolve(null).then(callback).catch(handleErrorInNextTick);
    } : scheduleTimeout;
    function handleErrorInNextTick(error) {
      setTimeout(function() {
        throw error;
      });
    }
    function isSingletonScope(type) {
      return type === "head";
    }
    function clearHydrationBoundary(parentInstance, hydrationInstance) {
      var node = hydrationInstance, depth = 0;
      do {
        var nextNode = node.nextSibling;
        parentInstance.removeChild(node);
        if (nextNode && nextNode.nodeType === 8)
          if (node = nextNode.data, node === "/$" || node === "/&") {
            if (depth === 0) {
              parentInstance.removeChild(nextNode);
              retryIfBlockedOn(hydrationInstance);
              return;
            }
            depth--;
          } else if (node === "$" || node === "$?" || node === "$~" || node === "$!" || node === "&")
            depth++;
          else if (node === "html")
            releaseSingletonInstance(parentInstance.ownerDocument.documentElement);
          else if (node === "head") {
            node = parentInstance.ownerDocument.head;
            releaseSingletonInstance(node);
            for (var node$jscomp$0 = node.firstChild;node$jscomp$0; ) {
              var nextNode$jscomp$0 = node$jscomp$0.nextSibling, nodeName = node$jscomp$0.nodeName;
              node$jscomp$0[internalHoistableMarker] || nodeName === "SCRIPT" || nodeName === "STYLE" || nodeName === "LINK" && node$jscomp$0.rel.toLowerCase() === "stylesheet" || node.removeChild(node$jscomp$0);
              node$jscomp$0 = nextNode$jscomp$0;
            }
          } else
            node === "body" && releaseSingletonInstance(parentInstance.ownerDocument.body);
        node = nextNode;
      } while (node);
      retryIfBlockedOn(hydrationInstance);
    }
    function hideOrUnhideDehydratedBoundary(suspenseInstance, isHidden) {
      var node = suspenseInstance;
      suspenseInstance = 0;
      do {
        var nextNode = node.nextSibling;
        node.nodeType === 1 ? isHidden ? (node._stashedDisplay = node.style.display, node.style.display = "none") : (node.style.display = node._stashedDisplay || "", node.getAttribute("style") === "" && node.removeAttribute("style")) : node.nodeType === 3 && (isHidden ? (node._stashedText = node.nodeValue, node.nodeValue = "") : node.nodeValue = node._stashedText || "");
        if (nextNode && nextNode.nodeType === 8)
          if (node = nextNode.data, node === "/$")
            if (suspenseInstance === 0)
              break;
            else
              suspenseInstance--;
          else
            node !== "$" && node !== "$?" && node !== "$~" && node !== "$!" || suspenseInstance++;
        node = nextNode;
      } while (node);
    }
    function clearContainerSparingly(container) {
      var nextNode = container.firstChild;
      nextNode && nextNode.nodeType === 10 && (nextNode = nextNode.nextSibling);
      for (;nextNode; ) {
        var node = nextNode;
        nextNode = nextNode.nextSibling;
        switch (node.nodeName) {
          case "HTML":
          case "HEAD":
          case "BODY":
            clearContainerSparingly(node);
            detachDeletedInstance(node);
            continue;
          case "SCRIPT":
          case "STYLE":
            continue;
          case "LINK":
            if (node.rel.toLowerCase() === "stylesheet")
              continue;
        }
        container.removeChild(node);
      }
    }
    function canHydrateInstance(instance, type, props, inRootOrSingleton) {
      for (;instance.nodeType === 1; ) {
        var anyProps = props;
        if (instance.nodeName.toLowerCase() !== type.toLowerCase()) {
          if (!inRootOrSingleton && (instance.nodeName !== "INPUT" || instance.type !== "hidden"))
            break;
        } else if (!inRootOrSingleton)
          if (type === "input" && instance.type === "hidden") {
            var name = anyProps.name == null ? null : "" + anyProps.name;
            if (anyProps.type === "hidden" && instance.getAttribute("name") === name)
              return instance;
          } else
            return instance;
        else if (!instance[internalHoistableMarker])
          switch (type) {
            case "meta":
              if (!instance.hasAttribute("itemprop"))
                break;
              return instance;
            case "link":
              name = instance.getAttribute("rel");
              if (name === "stylesheet" && instance.hasAttribute("data-precedence"))
                break;
              else if (name !== anyProps.rel || instance.getAttribute("href") !== (anyProps.href == null || anyProps.href === "" ? null : anyProps.href) || instance.getAttribute("crossorigin") !== (anyProps.crossOrigin == null ? null : anyProps.crossOrigin) || instance.getAttribute("title") !== (anyProps.title == null ? null : anyProps.title))
                break;
              return instance;
            case "style":
              if (instance.hasAttribute("data-precedence"))
                break;
              return instance;
            case "script":
              name = instance.getAttribute("src");
              if ((name !== (anyProps.src == null ? null : anyProps.src) || instance.getAttribute("type") !== (anyProps.type == null ? null : anyProps.type) || instance.getAttribute("crossorigin") !== (anyProps.crossOrigin == null ? null : anyProps.crossOrigin)) && name && instance.hasAttribute("async") && !instance.hasAttribute("itemprop"))
                break;
              return instance;
            default:
              return instance;
          }
        instance = getNextHydratable(instance.nextSibling);
        if (instance === null)
          break;
      }
      return null;
    }
    function canHydrateTextInstance(instance, text, inRootOrSingleton) {
      if (text === "")
        return null;
      for (;instance.nodeType !== 3; ) {
        if ((instance.nodeType !== 1 || instance.nodeName !== "INPUT" || instance.type !== "hidden") && !inRootOrSingleton)
          return null;
        instance = getNextHydratable(instance.nextSibling);
        if (instance === null)
          return null;
      }
      return instance;
    }
    function canHydrateHydrationBoundary(instance, inRootOrSingleton) {
      for (;instance.nodeType !== 8; ) {
        if ((instance.nodeType !== 1 || instance.nodeName !== "INPUT" || instance.type !== "hidden") && !inRootOrSingleton)
          return null;
        instance = getNextHydratable(instance.nextSibling);
        if (instance === null)
          return null;
      }
      return instance;
    }
    function isSuspenseInstancePending(instance) {
      return instance.data === "$?" || instance.data === "$~";
    }
    function isSuspenseInstanceFallback(instance) {
      return instance.data === "$!" || instance.data === "$?" && instance.ownerDocument.readyState !== "loading";
    }
    function registerSuspenseInstanceRetry(instance, callback) {
      var ownerDocument = instance.ownerDocument;
      if (instance.data === "$~")
        instance._reactRetry = callback;
      else if (instance.data !== "$?" || ownerDocument.readyState !== "loading")
        callback();
      else {
        var listener = function() {
          callback();
          ownerDocument.removeEventListener("DOMContentLoaded", listener);
        };
        ownerDocument.addEventListener("DOMContentLoaded", listener);
        instance._reactRetry = listener;
      }
    }
    function getNextHydratable(node) {
      for (;node != null; node = node.nextSibling) {
        var nodeType = node.nodeType;
        if (nodeType === 1 || nodeType === 3)
          break;
        if (nodeType === 8) {
          nodeType = node.data;
          if (nodeType === "$" || nodeType === "$!" || nodeType === "$?" || nodeType === "$~" || nodeType === "&" || nodeType === "F!" || nodeType === "F")
            break;
          if (nodeType === "/$" || nodeType === "/&")
            return null;
        }
      }
      return node;
    }
    var previousHydratableOnEnteringScopedSingleton = null;
    function getNextHydratableInstanceAfterHydrationBoundary(hydrationInstance) {
      hydrationInstance = hydrationInstance.nextSibling;
      for (var depth = 0;hydrationInstance; ) {
        if (hydrationInstance.nodeType === 8) {
          var data = hydrationInstance.data;
          if (data === "/$" || data === "/&") {
            if (depth === 0)
              return getNextHydratable(hydrationInstance.nextSibling);
            depth--;
          } else
            data !== "$" && data !== "$!" && data !== "$?" && data !== "$~" && data !== "&" || depth++;
        }
        hydrationInstance = hydrationInstance.nextSibling;
      }
      return null;
    }
    function getParentHydrationBoundary(targetInstance) {
      targetInstance = targetInstance.previousSibling;
      for (var depth = 0;targetInstance; ) {
        if (targetInstance.nodeType === 8) {
          var data = targetInstance.data;
          if (data === "$" || data === "$!" || data === "$?" || data === "$~" || data === "&") {
            if (depth === 0)
              return targetInstance;
            depth--;
          } else
            data !== "/$" && data !== "/&" || depth++;
        }
        targetInstance = targetInstance.previousSibling;
      }
      return null;
    }
    function resolveSingletonInstance(type, props, rootContainerInstance) {
      props = getOwnerDocumentFromRootContainer(rootContainerInstance);
      switch (type) {
        case "html":
          type = props.documentElement;
          if (!type)
            throw Error(formatProdErrorMessage(452));
          return type;
        case "head":
          type = props.head;
          if (!type)
            throw Error(formatProdErrorMessage(453));
          return type;
        case "body":
          type = props.body;
          if (!type)
            throw Error(formatProdErrorMessage(454));
          return type;
        default:
          throw Error(formatProdErrorMessage(451));
      }
    }
    function releaseSingletonInstance(instance) {
      for (var attributes = instance.attributes;attributes.length; )
        instance.removeAttributeNode(attributes[0]);
      detachDeletedInstance(instance);
    }
    var preloadPropsMap = new Map;
    var preconnectsSet = new Set;
    function getHoistableRoot(container) {
      return typeof container.getRootNode === "function" ? container.getRootNode() : container.nodeType === 9 ? container : container.ownerDocument;
    }
    var previousDispatcher = ReactDOMSharedInternals.d;
    ReactDOMSharedInternals.d = {
      f: flushSyncWork,
      r: requestFormReset,
      D: prefetchDNS,
      C: preconnect,
      L: preload,
      m: preloadModule,
      X: preinitScript,
      S: preinitStyle,
      M: preinitModuleScript
    };
    function flushSyncWork() {
      var previousWasRendering = previousDispatcher.f(), wasRendering = flushSyncWork$1();
      return previousWasRendering || wasRendering;
    }
    function requestFormReset(form) {
      var formInst = getInstanceFromNode(form);
      formInst !== null && formInst.tag === 5 && formInst.type === "form" ? requestFormReset$1(formInst) : previousDispatcher.r(form);
    }
    var globalDocument = typeof document === "undefined" ? null : document;
    function preconnectAs(rel, href, crossOrigin) {
      var ownerDocument = globalDocument;
      if (ownerDocument && typeof href === "string" && href) {
        var limitedEscapedHref = escapeSelectorAttributeValueInsideDoubleQuotes(href);
        limitedEscapedHref = 'link[rel="' + rel + '"][href="' + limitedEscapedHref + '"]';
        typeof crossOrigin === "string" && (limitedEscapedHref += '[crossorigin="' + crossOrigin + '"]');
        preconnectsSet.has(limitedEscapedHref) || (preconnectsSet.add(limitedEscapedHref), rel = { rel, crossOrigin, href }, ownerDocument.querySelector(limitedEscapedHref) === null && (href = ownerDocument.createElement("link"), setInitialProperties(href, "link", rel), markNodeAsHoistable(href), ownerDocument.head.appendChild(href)));
      }
    }
    function prefetchDNS(href) {
      previousDispatcher.D(href);
      preconnectAs("dns-prefetch", href, null);
    }
    function preconnect(href, crossOrigin) {
      previousDispatcher.C(href, crossOrigin);
      preconnectAs("preconnect", href, crossOrigin);
    }
    function preload(href, as, options) {
      previousDispatcher.L(href, as, options);
      var ownerDocument = globalDocument;
      if (ownerDocument && href && as) {
        var preloadSelector = 'link[rel="preload"][as="' + escapeSelectorAttributeValueInsideDoubleQuotes(as) + '"]';
        as === "image" ? options && options.imageSrcSet ? (preloadSelector += '[imagesrcset="' + escapeSelectorAttributeValueInsideDoubleQuotes(options.imageSrcSet) + '"]', typeof options.imageSizes === "string" && (preloadSelector += '[imagesizes="' + escapeSelectorAttributeValueInsideDoubleQuotes(options.imageSizes) + '"]')) : preloadSelector += '[href="' + escapeSelectorAttributeValueInsideDoubleQuotes(href) + '"]' : preloadSelector += '[href="' + escapeSelectorAttributeValueInsideDoubleQuotes(href) + '"]';
        var key = preloadSelector;
        switch (as) {
          case "style":
            key = getStyleKey(href);
            break;
          case "script":
            key = getScriptKey(href);
        }
        preloadPropsMap.has(key) || (href = assign({
          rel: "preload",
          href: as === "image" && options && options.imageSrcSet ? undefined : href,
          as
        }, options), preloadPropsMap.set(key, href), ownerDocument.querySelector(preloadSelector) !== null || as === "style" && ownerDocument.querySelector(getStylesheetSelectorFromKey(key)) || as === "script" && ownerDocument.querySelector(getScriptSelectorFromKey(key)) || (as = ownerDocument.createElement("link"), setInitialProperties(as, "link", href), markNodeAsHoistable(as), ownerDocument.head.appendChild(as)));
      }
    }
    function preloadModule(href, options) {
      previousDispatcher.m(href, options);
      var ownerDocument = globalDocument;
      if (ownerDocument && href) {
        var as = options && typeof options.as === "string" ? options.as : "script", preloadSelector = 'link[rel="modulepreload"][as="' + escapeSelectorAttributeValueInsideDoubleQuotes(as) + '"][href="' + escapeSelectorAttributeValueInsideDoubleQuotes(href) + '"]', key = preloadSelector;
        switch (as) {
          case "audioworklet":
          case "paintworklet":
          case "serviceworker":
          case "sharedworker":
          case "worker":
          case "script":
            key = getScriptKey(href);
        }
        if (!preloadPropsMap.has(key) && (href = assign({ rel: "modulepreload", href }, options), preloadPropsMap.set(key, href), ownerDocument.querySelector(preloadSelector) === null)) {
          switch (as) {
            case "audioworklet":
            case "paintworklet":
            case "serviceworker":
            case "sharedworker":
            case "worker":
            case "script":
              if (ownerDocument.querySelector(getScriptSelectorFromKey(key)))
                return;
          }
          as = ownerDocument.createElement("link");
          setInitialProperties(as, "link", href);
          markNodeAsHoistable(as);
          ownerDocument.head.appendChild(as);
        }
      }
    }
    function preinitStyle(href, precedence, options) {
      previousDispatcher.S(href, precedence, options);
      var ownerDocument = globalDocument;
      if (ownerDocument && href) {
        var styles = getResourcesFromRoot(ownerDocument).hoistableStyles, key = getStyleKey(href);
        precedence = precedence || "default";
        var resource = styles.get(key);
        if (!resource) {
          var state = { loading: 0, preload: null };
          if (resource = ownerDocument.querySelector(getStylesheetSelectorFromKey(key)))
            state.loading = 5;
          else {
            href = assign({ rel: "stylesheet", href, "data-precedence": precedence }, options);
            (options = preloadPropsMap.get(key)) && adoptPreloadPropsForStylesheet(href, options);
            var link = resource = ownerDocument.createElement("link");
            markNodeAsHoistable(link);
            setInitialProperties(link, "link", href);
            link._p = new Promise(function(resolve, reject) {
              link.onload = resolve;
              link.onerror = reject;
            });
            link.addEventListener("load", function() {
              state.loading |= 1;
            });
            link.addEventListener("error", function() {
              state.loading |= 2;
            });
            state.loading |= 4;
            insertStylesheet(resource, precedence, ownerDocument);
          }
          resource = {
            type: "stylesheet",
            instance: resource,
            count: 1,
            state
          };
          styles.set(key, resource);
        }
      }
    }
    function preinitScript(src, options) {
      previousDispatcher.X(src, options);
      var ownerDocument = globalDocument;
      if (ownerDocument && src) {
        var scripts = getResourcesFromRoot(ownerDocument).hoistableScripts, key = getScriptKey(src), resource = scripts.get(key);
        resource || (resource = ownerDocument.querySelector(getScriptSelectorFromKey(key)), resource || (src = assign({ src, async: true }, options), (options = preloadPropsMap.get(key)) && adoptPreloadPropsForScript(src, options), resource = ownerDocument.createElement("script"), markNodeAsHoistable(resource), setInitialProperties(resource, "link", src), ownerDocument.head.appendChild(resource)), resource = {
          type: "script",
          instance: resource,
          count: 1,
          state: null
        }, scripts.set(key, resource));
      }
    }
    function preinitModuleScript(src, options) {
      previousDispatcher.M(src, options);
      var ownerDocument = globalDocument;
      if (ownerDocument && src) {
        var scripts = getResourcesFromRoot(ownerDocument).hoistableScripts, key = getScriptKey(src), resource = scripts.get(key);
        resource || (resource = ownerDocument.querySelector(getScriptSelectorFromKey(key)), resource || (src = assign({ src, async: true, type: "module" }, options), (options = preloadPropsMap.get(key)) && adoptPreloadPropsForScript(src, options), resource = ownerDocument.createElement("script"), markNodeAsHoistable(resource), setInitialProperties(resource, "link", src), ownerDocument.head.appendChild(resource)), resource = {
          type: "script",
          instance: resource,
          count: 1,
          state: null
        }, scripts.set(key, resource));
      }
    }
    function getResource(type, currentProps, pendingProps, currentResource) {
      var JSCompiler_inline_result = (JSCompiler_inline_result = rootInstanceStackCursor.current) ? getHoistableRoot(JSCompiler_inline_result) : null;
      if (!JSCompiler_inline_result)
        throw Error(formatProdErrorMessage(446));
      switch (type) {
        case "meta":
        case "title":
          return null;
        case "style":
          return typeof pendingProps.precedence === "string" && typeof pendingProps.href === "string" ? (currentProps = getStyleKey(pendingProps.href), pendingProps = getResourcesFromRoot(JSCompiler_inline_result).hoistableStyles, currentResource = pendingProps.get(currentProps), currentResource || (currentResource = {
            type: "style",
            instance: null,
            count: 0,
            state: null
          }, pendingProps.set(currentProps, currentResource)), currentResource) : { type: "void", instance: null, count: 0, state: null };
        case "link":
          if (pendingProps.rel === "stylesheet" && typeof pendingProps.href === "string" && typeof pendingProps.precedence === "string") {
            type = getStyleKey(pendingProps.href);
            var styles$243 = getResourcesFromRoot(JSCompiler_inline_result).hoistableStyles, resource$244 = styles$243.get(type);
            resource$244 || (JSCompiler_inline_result = JSCompiler_inline_result.ownerDocument || JSCompiler_inline_result, resource$244 = {
              type: "stylesheet",
              instance: null,
              count: 0,
              state: { loading: 0, preload: null }
            }, styles$243.set(type, resource$244), (styles$243 = JSCompiler_inline_result.querySelector(getStylesheetSelectorFromKey(type))) && !styles$243._p && (resource$244.instance = styles$243, resource$244.state.loading = 5), preloadPropsMap.has(type) || (pendingProps = {
              rel: "preload",
              as: "style",
              href: pendingProps.href,
              crossOrigin: pendingProps.crossOrigin,
              integrity: pendingProps.integrity,
              media: pendingProps.media,
              hrefLang: pendingProps.hrefLang,
              referrerPolicy: pendingProps.referrerPolicy
            }, preloadPropsMap.set(type, pendingProps), styles$243 || preloadStylesheet(JSCompiler_inline_result, type, pendingProps, resource$244.state)));
            if (currentProps && currentResource === null)
              throw Error(formatProdErrorMessage(528, ""));
            return resource$244;
          }
          if (currentProps && currentResource !== null)
            throw Error(formatProdErrorMessage(529, ""));
          return null;
        case "script":
          return currentProps = pendingProps.async, pendingProps = pendingProps.src, typeof pendingProps === "string" && currentProps && typeof currentProps !== "function" && typeof currentProps !== "symbol" ? (currentProps = getScriptKey(pendingProps), pendingProps = getResourcesFromRoot(JSCompiler_inline_result).hoistableScripts, currentResource = pendingProps.get(currentProps), currentResource || (currentResource = {
            type: "script",
            instance: null,
            count: 0,
            state: null
          }, pendingProps.set(currentProps, currentResource)), currentResource) : { type: "void", instance: null, count: 0, state: null };
        default:
          throw Error(formatProdErrorMessage(444, type));
      }
    }
    function getStyleKey(href) {
      return 'href="' + escapeSelectorAttributeValueInsideDoubleQuotes(href) + '"';
    }
    function getStylesheetSelectorFromKey(key) {
      return 'link[rel="stylesheet"][' + key + "]";
    }
    function stylesheetPropsFromRawProps(rawProps) {
      return assign({}, rawProps, {
        "data-precedence": rawProps.precedence,
        precedence: null
      });
    }
    function preloadStylesheet(ownerDocument, key, preloadProps, state) {
      ownerDocument.querySelector('link[rel="preload"][as="style"][' + key + "]") ? state.loading = 1 : (key = ownerDocument.createElement("link"), state.preload = key, key.addEventListener("load", function() {
        return state.loading |= 1;
      }), key.addEventListener("error", function() {
        return state.loading |= 2;
      }), setInitialProperties(key, "link", preloadProps), markNodeAsHoistable(key), ownerDocument.head.appendChild(key));
    }
    function getScriptKey(src) {
      return '[src="' + escapeSelectorAttributeValueInsideDoubleQuotes(src) + '"]';
    }
    function getScriptSelectorFromKey(key) {
      return "script[async]" + key;
    }
    function acquireResource(hoistableRoot, resource, props) {
      resource.count++;
      if (resource.instance === null)
        switch (resource.type) {
          case "style":
            var instance = hoistableRoot.querySelector('style[data-href~="' + escapeSelectorAttributeValueInsideDoubleQuotes(props.href) + '"]');
            if (instance)
              return resource.instance = instance, markNodeAsHoistable(instance), instance;
            var styleProps = assign({}, props, {
              "data-href": props.href,
              "data-precedence": props.precedence,
              href: null,
              precedence: null
            });
            instance = (hoistableRoot.ownerDocument || hoistableRoot).createElement("style");
            markNodeAsHoistable(instance);
            setInitialProperties(instance, "style", styleProps);
            insertStylesheet(instance, props.precedence, hoistableRoot);
            return resource.instance = instance;
          case "stylesheet":
            styleProps = getStyleKey(props.href);
            var instance$249 = hoistableRoot.querySelector(getStylesheetSelectorFromKey(styleProps));
            if (instance$249)
              return resource.state.loading |= 4, resource.instance = instance$249, markNodeAsHoistable(instance$249), instance$249;
            instance = stylesheetPropsFromRawProps(props);
            (styleProps = preloadPropsMap.get(styleProps)) && adoptPreloadPropsForStylesheet(instance, styleProps);
            instance$249 = (hoistableRoot.ownerDocument || hoistableRoot).createElement("link");
            markNodeAsHoistable(instance$249);
            var linkInstance = instance$249;
            linkInstance._p = new Promise(function(resolve, reject) {
              linkInstance.onload = resolve;
              linkInstance.onerror = reject;
            });
            setInitialProperties(instance$249, "link", instance);
            resource.state.loading |= 4;
            insertStylesheet(instance$249, props.precedence, hoistableRoot);
            return resource.instance = instance$249;
          case "script":
            instance$249 = getScriptKey(props.src);
            if (styleProps = hoistableRoot.querySelector(getScriptSelectorFromKey(instance$249)))
              return resource.instance = styleProps, markNodeAsHoistable(styleProps), styleProps;
            instance = props;
            if (styleProps = preloadPropsMap.get(instance$249))
              instance = assign({}, props), adoptPreloadPropsForScript(instance, styleProps);
            hoistableRoot = hoistableRoot.ownerDocument || hoistableRoot;
            styleProps = hoistableRoot.createElement("script");
            markNodeAsHoistable(styleProps);
            setInitialProperties(styleProps, "link", instance);
            hoistableRoot.head.appendChild(styleProps);
            return resource.instance = styleProps;
          case "void":
            return null;
          default:
            throw Error(formatProdErrorMessage(443, resource.type));
        }
      else
        resource.type === "stylesheet" && (resource.state.loading & 4) === 0 && (instance = resource.instance, resource.state.loading |= 4, insertStylesheet(instance, props.precedence, hoistableRoot));
      return resource.instance;
    }
    function insertStylesheet(instance, precedence, root) {
      for (var nodes = root.querySelectorAll('link[rel="stylesheet"][data-precedence],style[data-precedence]'), last = nodes.length ? nodes[nodes.length - 1] : null, prior = last, i = 0;i < nodes.length; i++) {
        var node = nodes[i];
        if (node.dataset.precedence === precedence)
          prior = node;
        else if (prior !== last)
          break;
      }
      prior ? prior.parentNode.insertBefore(instance, prior.nextSibling) : (precedence = root.nodeType === 9 ? root.head : root, precedence.insertBefore(instance, precedence.firstChild));
    }
    function adoptPreloadPropsForStylesheet(stylesheetProps, preloadProps) {
      stylesheetProps.crossOrigin == null && (stylesheetProps.crossOrigin = preloadProps.crossOrigin);
      stylesheetProps.referrerPolicy == null && (stylesheetProps.referrerPolicy = preloadProps.referrerPolicy);
      stylesheetProps.title == null && (stylesheetProps.title = preloadProps.title);
    }
    function adoptPreloadPropsForScript(scriptProps, preloadProps) {
      scriptProps.crossOrigin == null && (scriptProps.crossOrigin = preloadProps.crossOrigin);
      scriptProps.referrerPolicy == null && (scriptProps.referrerPolicy = preloadProps.referrerPolicy);
      scriptProps.integrity == null && (scriptProps.integrity = preloadProps.integrity);
    }
    var tagCaches = null;
    function getHydratableHoistableCache(type, keyAttribute, ownerDocument) {
      if (tagCaches === null) {
        var cache = new Map;
        var caches = tagCaches = new Map;
        caches.set(ownerDocument, cache);
      } else
        caches = tagCaches, cache = caches.get(ownerDocument), cache || (cache = new Map, caches.set(ownerDocument, cache));
      if (cache.has(type))
        return cache;
      cache.set(type, null);
      ownerDocument = ownerDocument.getElementsByTagName(type);
      for (caches = 0;caches < ownerDocument.length; caches++) {
        var node = ownerDocument[caches];
        if (!(node[internalHoistableMarker] || node[internalInstanceKey] || type === "link" && node.getAttribute("rel") === "stylesheet") && node.namespaceURI !== "http://www.w3.org/2000/svg") {
          var nodeKey = node.getAttribute(keyAttribute) || "";
          nodeKey = type + nodeKey;
          var existing = cache.get(nodeKey);
          existing ? existing.push(node) : cache.set(nodeKey, [node]);
        }
      }
      return cache;
    }
    function mountHoistable(hoistableRoot, type, instance) {
      hoistableRoot = hoistableRoot.ownerDocument || hoistableRoot;
      hoistableRoot.head.insertBefore(instance, type === "title" ? hoistableRoot.querySelector("head > title") : null);
    }
    function isHostHoistableType(type, props, hostContext) {
      if (hostContext === 1 || props.itemProp != null)
        return false;
      switch (type) {
        case "meta":
        case "title":
          return true;
        case "style":
          if (typeof props.precedence !== "string" || typeof props.href !== "string" || props.href === "")
            break;
          return true;
        case "link":
          if (typeof props.rel !== "string" || typeof props.href !== "string" || props.href === "" || props.onLoad || props.onError)
            break;
          switch (props.rel) {
            case "stylesheet":
              return type = props.disabled, typeof props.precedence === "string" && type == null;
            default:
              return true;
          }
        case "script":
          if (props.async && typeof props.async !== "function" && typeof props.async !== "symbol" && !props.onLoad && !props.onError && props.src && typeof props.src === "string")
            return true;
      }
      return false;
    }
    function preloadResource(resource) {
      return resource.type === "stylesheet" && (resource.state.loading & 3) === 0 ? false : true;
    }
    function suspendResource(state, hoistableRoot, resource, props) {
      if (resource.type === "stylesheet" && (typeof props.media !== "string" || matchMedia(props.media).matches !== false) && (resource.state.loading & 4) === 0) {
        if (resource.instance === null) {
          var key = getStyleKey(props.href), instance = hoistableRoot.querySelector(getStylesheetSelectorFromKey(key));
          if (instance) {
            hoistableRoot = instance._p;
            hoistableRoot !== null && typeof hoistableRoot === "object" && typeof hoistableRoot.then === "function" && (state.count++, state = onUnsuspend.bind(state), hoistableRoot.then(state, state));
            resource.state.loading |= 4;
            resource.instance = instance;
            markNodeAsHoistable(instance);
            return;
          }
          instance = hoistableRoot.ownerDocument || hoistableRoot;
          props = stylesheetPropsFromRawProps(props);
          (key = preloadPropsMap.get(key)) && adoptPreloadPropsForStylesheet(props, key);
          instance = instance.createElement("link");
          markNodeAsHoistable(instance);
          var linkInstance = instance;
          linkInstance._p = new Promise(function(resolve, reject) {
            linkInstance.onload = resolve;
            linkInstance.onerror = reject;
          });
          setInitialProperties(instance, "link", props);
          resource.instance = instance;
        }
        state.stylesheets === null && (state.stylesheets = new Map);
        state.stylesheets.set(resource, hoistableRoot);
        (hoistableRoot = resource.state.preload) && (resource.state.loading & 3) === 0 && (state.count++, resource = onUnsuspend.bind(state), hoistableRoot.addEventListener("load", resource), hoistableRoot.addEventListener("error", resource));
      }
    }
    var estimatedBytesWithinLimit = 0;
    function waitForCommitToBeReady(state, timeoutOffset) {
      state.stylesheets && state.count === 0 && insertSuspendedStylesheets(state, state.stylesheets);
      return 0 < state.count || 0 < state.imgCount ? function(commit) {
        var stylesheetTimer = setTimeout(function() {
          state.stylesheets && insertSuspendedStylesheets(state, state.stylesheets);
          if (state.unsuspend) {
            var unsuspend = state.unsuspend;
            state.unsuspend = null;
            unsuspend();
          }
        }, 60000 + timeoutOffset);
        0 < state.imgBytes && estimatedBytesWithinLimit === 0 && (estimatedBytesWithinLimit = 62500 * estimateBandwidth());
        var imgTimer = setTimeout(function() {
          state.waitingForImages = false;
          if (state.count === 0 && (state.stylesheets && insertSuspendedStylesheets(state, state.stylesheets), state.unsuspend)) {
            var unsuspend = state.unsuspend;
            state.unsuspend = null;
            unsuspend();
          }
        }, (state.imgBytes > estimatedBytesWithinLimit ? 50 : 800) + timeoutOffset);
        state.unsuspend = commit;
        return function() {
          state.unsuspend = null;
          clearTimeout(stylesheetTimer);
          clearTimeout(imgTimer);
        };
      } : null;
    }
    function onUnsuspend() {
      this.count--;
      if (this.count === 0 && (this.imgCount === 0 || !this.waitingForImages)) {
        if (this.stylesheets)
          insertSuspendedStylesheets(this, this.stylesheets);
        else if (this.unsuspend) {
          var unsuspend = this.unsuspend;
          this.unsuspend = null;
          unsuspend();
        }
      }
    }
    var precedencesByRoot = null;
    function insertSuspendedStylesheets(state, resources) {
      state.stylesheets = null;
      state.unsuspend !== null && (state.count++, precedencesByRoot = new Map, resources.forEach(insertStylesheetIntoRoot, state), precedencesByRoot = null, onUnsuspend.call(state));
    }
    function insertStylesheetIntoRoot(root, resource) {
      if (!(resource.state.loading & 4)) {
        var precedences = precedencesByRoot.get(root);
        if (precedences)
          var last = precedences.get(null);
        else {
          precedences = new Map;
          precedencesByRoot.set(root, precedences);
          for (var nodes = root.querySelectorAll("link[data-precedence],style[data-precedence]"), i = 0;i < nodes.length; i++) {
            var node = nodes[i];
            if (node.nodeName === "LINK" || node.getAttribute("media") !== "not all")
              precedences.set(node.dataset.precedence, node), last = node;
          }
          last && precedences.set(null, last);
        }
        nodes = resource.instance;
        node = nodes.getAttribute("data-precedence");
        i = precedences.get(node) || last;
        i === last && precedences.set(null, nodes);
        precedences.set(node, nodes);
        this.count++;
        last = onUnsuspend.bind(this);
        nodes.addEventListener("load", last);
        nodes.addEventListener("error", last);
        i ? i.parentNode.insertBefore(nodes, i.nextSibling) : (root = root.nodeType === 9 ? root.head : root, root.insertBefore(nodes, root.firstChild));
        resource.state.loading |= 4;
      }
    }
    var HostTransitionContext = {
      $$typeof: REACT_CONTEXT_TYPE,
      Provider: null,
      Consumer: null,
      _currentValue: sharedNotPendingObject,
      _currentValue2: sharedNotPendingObject,
      _threadCount: 0
    };
    function FiberRootNode(containerInfo, tag, hydrate, identifierPrefix, onUncaughtError, onCaughtError, onRecoverableError, onDefaultTransitionIndicator, formState) {
      this.tag = 1;
      this.containerInfo = containerInfo;
      this.pingCache = this.current = this.pendingChildren = null;
      this.timeoutHandle = -1;
      this.callbackNode = this.next = this.pendingContext = this.context = this.cancelPendingCommit = null;
      this.callbackPriority = 0;
      this.expirationTimes = createLaneMap(-1);
      this.entangledLanes = this.shellSuspendCounter = this.errorRecoveryDisabledLanes = this.expiredLanes = this.warmLanes = this.pingedLanes = this.suspendedLanes = this.pendingLanes = 0;
      this.entanglements = createLaneMap(0);
      this.hiddenUpdates = createLaneMap(null);
      this.identifierPrefix = identifierPrefix;
      this.onUncaughtError = onUncaughtError;
      this.onCaughtError = onCaughtError;
      this.onRecoverableError = onRecoverableError;
      this.pooledCache = null;
      this.pooledCacheLanes = 0;
      this.formState = formState;
      this.incompleteTransitions = new Map;
    }
    function createFiberRoot(containerInfo, tag, hydrate, initialChildren, hydrationCallbacks, isStrictMode, identifierPrefix, formState, onUncaughtError, onCaughtError, onRecoverableError, onDefaultTransitionIndicator) {
      containerInfo = new FiberRootNode(containerInfo, tag, hydrate, identifierPrefix, onUncaughtError, onCaughtError, onRecoverableError, onDefaultTransitionIndicator, formState);
      tag = 1;
      isStrictMode === true && (tag |= 24);
      isStrictMode = createFiberImplClass(3, null, null, tag);
      containerInfo.current = isStrictMode;
      isStrictMode.stateNode = containerInfo;
      tag = createCache();
      tag.refCount++;
      containerInfo.pooledCache = tag;
      tag.refCount++;
      isStrictMode.memoizedState = {
        element: initialChildren,
        isDehydrated: hydrate,
        cache: tag
      };
      initializeUpdateQueue(isStrictMode);
      return containerInfo;
    }
    function getContextForSubtree(parentComponent) {
      if (!parentComponent)
        return emptyContextObject;
      parentComponent = emptyContextObject;
      return parentComponent;
    }
    function updateContainerImpl(rootFiber, lane, element, container, parentComponent, callback) {
      parentComponent = getContextForSubtree(parentComponent);
      container.context === null ? container.context = parentComponent : container.pendingContext = parentComponent;
      container = createUpdate(lane);
      container.payload = { element };
      callback = callback === undefined ? null : callback;
      callback !== null && (container.callback = callback);
      element = enqueueUpdate(rootFiber, container, lane);
      element !== null && (scheduleUpdateOnFiber(element, rootFiber, lane), entangleTransitions(element, rootFiber, lane));
    }
    function markRetryLaneImpl(fiber, retryLane) {
      fiber = fiber.memoizedState;
      if (fiber !== null && fiber.dehydrated !== null) {
        var a = fiber.retryLane;
        fiber.retryLane = a !== 0 && a < retryLane ? a : retryLane;
      }
    }
    function markRetryLaneIfNotHydrated(fiber, retryLane) {
      markRetryLaneImpl(fiber, retryLane);
      (fiber = fiber.alternate) && markRetryLaneImpl(fiber, retryLane);
    }
    function attemptContinuousHydration(fiber) {
      if (fiber.tag === 13 || fiber.tag === 31) {
        var root = enqueueConcurrentRenderForLane(fiber, 67108864);
        root !== null && scheduleUpdateOnFiber(root, fiber, 67108864);
        markRetryLaneIfNotHydrated(fiber, 67108864);
      }
    }
    function attemptHydrationAtCurrentPriority(fiber) {
      if (fiber.tag === 13 || fiber.tag === 31) {
        var lane = requestUpdateLane();
        lane = getBumpedLaneForHydrationByLane(lane);
        var root = enqueueConcurrentRenderForLane(fiber, lane);
        root !== null && scheduleUpdateOnFiber(root, fiber, lane);
        markRetryLaneIfNotHydrated(fiber, lane);
      }
    }
    var _enabled = true;
    function dispatchDiscreteEvent(domEventName, eventSystemFlags, container, nativeEvent) {
      var prevTransition = ReactSharedInternals.T;
      ReactSharedInternals.T = null;
      var previousPriority = ReactDOMSharedInternals.p;
      try {
        ReactDOMSharedInternals.p = 2, dispatchEvent(domEventName, eventSystemFlags, container, nativeEvent);
      } finally {
        ReactDOMSharedInternals.p = previousPriority, ReactSharedInternals.T = prevTransition;
      }
    }
    function dispatchContinuousEvent(domEventName, eventSystemFlags, container, nativeEvent) {
      var prevTransition = ReactSharedInternals.T;
      ReactSharedInternals.T = null;
      var previousPriority = ReactDOMSharedInternals.p;
      try {
        ReactDOMSharedInternals.p = 8, dispatchEvent(domEventName, eventSystemFlags, container, nativeEvent);
      } finally {
        ReactDOMSharedInternals.p = previousPriority, ReactSharedInternals.T = prevTransition;
      }
    }
    function dispatchEvent(domEventName, eventSystemFlags, targetContainer, nativeEvent) {
      if (_enabled) {
        var blockedOn = findInstanceBlockingEvent(nativeEvent);
        if (blockedOn === null)
          dispatchEventForPluginEventSystem(domEventName, eventSystemFlags, nativeEvent, return_targetInst, targetContainer), clearIfContinuousEvent(domEventName, nativeEvent);
        else if (queueIfContinuousEvent(blockedOn, domEventName, eventSystemFlags, targetContainer, nativeEvent))
          nativeEvent.stopPropagation();
        else if (clearIfContinuousEvent(domEventName, nativeEvent), eventSystemFlags & 4 && -1 < discreteReplayableEvents.indexOf(domEventName)) {
          for (;blockedOn !== null; ) {
            var fiber = getInstanceFromNode(blockedOn);
            if (fiber !== null)
              switch (fiber.tag) {
                case 3:
                  fiber = fiber.stateNode;
                  if (fiber.current.memoizedState.isDehydrated) {
                    var lanes = getHighestPriorityLanes(fiber.pendingLanes);
                    if (lanes !== 0) {
                      var root = fiber;
                      root.pendingLanes |= 2;
                      for (root.entangledLanes |= 2;lanes; ) {
                        var lane = 1 << 31 - clz32(lanes);
                        root.entanglements[1] |= lane;
                        lanes &= ~lane;
                      }
                      ensureRootIsScheduled(fiber);
                      (executionContext & 6) === 0 && (workInProgressRootRenderTargetTime = now() + 500, flushSyncWorkAcrossRoots_impl(0, false));
                    }
                  }
                  break;
                case 31:
                case 13:
                  root = enqueueConcurrentRenderForLane(fiber, 2), root !== null && scheduleUpdateOnFiber(root, fiber, 2), flushSyncWork$1(), markRetryLaneIfNotHydrated(fiber, 2);
              }
            fiber = findInstanceBlockingEvent(nativeEvent);
            fiber === null && dispatchEventForPluginEventSystem(domEventName, eventSystemFlags, nativeEvent, return_targetInst, targetContainer);
            if (fiber === blockedOn)
              break;
            blockedOn = fiber;
          }
          blockedOn !== null && nativeEvent.stopPropagation();
        } else
          dispatchEventForPluginEventSystem(domEventName, eventSystemFlags, nativeEvent, null, targetContainer);
      }
    }
    function findInstanceBlockingEvent(nativeEvent) {
      nativeEvent = getEventTarget(nativeEvent);
      return findInstanceBlockingTarget(nativeEvent);
    }
    var return_targetInst = null;
    function findInstanceBlockingTarget(targetNode) {
      return_targetInst = null;
      targetNode = getClosestInstanceFromNode(targetNode);
      if (targetNode !== null) {
        var nearestMounted = getNearestMountedFiber(targetNode);
        if (nearestMounted === null)
          targetNode = null;
        else {
          var tag = nearestMounted.tag;
          if (tag === 13) {
            targetNode = getSuspenseInstanceFromFiber(nearestMounted);
            if (targetNode !== null)
              return targetNode;
            targetNode = null;
          } else if (tag === 31) {
            targetNode = getActivityInstanceFromFiber(nearestMounted);
            if (targetNode !== null)
              return targetNode;
            targetNode = null;
          } else if (tag === 3) {
            if (nearestMounted.stateNode.current.memoizedState.isDehydrated)
              return nearestMounted.tag === 3 ? nearestMounted.stateNode.containerInfo : null;
            targetNode = null;
          } else
            nearestMounted !== targetNode && (targetNode = null);
        }
      }
      return_targetInst = targetNode;
      return null;
    }
    function getEventPriority(domEventName) {
      switch (domEventName) {
        case "beforetoggle":
        case "cancel":
        case "click":
        case "close":
        case "contextmenu":
        case "copy":
        case "cut":
        case "auxclick":
        case "dblclick":
        case "dragend":
        case "dragstart":
        case "drop":
        case "focusin":
        case "focusout":
        case "input":
        case "invalid":
        case "keydown":
        case "keypress":
        case "keyup":
        case "mousedown":
        case "mouseup":
        case "paste":
        case "pause":
        case "play":
        case "pointercancel":
        case "pointerdown":
        case "pointerup":
        case "ratechange":
        case "reset":
        case "resize":
        case "seeked":
        case "submit":
        case "toggle":
        case "touchcancel":
        case "touchend":
        case "touchstart":
        case "volumechange":
        case "change":
        case "selectionchange":
        case "textInput":
        case "compositionstart":
        case "compositionend":
        case "compositionupdate":
        case "beforeblur":
        case "afterblur":
        case "beforeinput":
        case "blur":
        case "fullscreenchange":
        case "focus":
        case "hashchange":
        case "popstate":
        case "select":
        case "selectstart":
          return 2;
        case "drag":
        case "dragenter":
        case "dragexit":
        case "dragleave":
        case "dragover":
        case "mousemove":
        case "mouseout":
        case "mouseover":
        case "pointermove":
        case "pointerout":
        case "pointerover":
        case "scroll":
        case "touchmove":
        case "wheel":
        case "mouseenter":
        case "mouseleave":
        case "pointerenter":
        case "pointerleave":
          return 8;
        case "message":
          switch (getCurrentPriorityLevel()) {
            case ImmediatePriority:
              return 2;
            case UserBlockingPriority:
              return 8;
            case NormalPriority$1:
            case LowPriority:
              return 32;
            case IdlePriority:
              return 268435456;
            default:
              return 32;
          }
        default:
          return 32;
      }
    }
    var hasScheduledReplayAttempt = false;
    var queuedFocus = null;
    var queuedDrag = null;
    var queuedMouse = null;
    var queuedPointers = new Map;
    var queuedPointerCaptures = new Map;
    var queuedExplicitHydrationTargets = [];
    var discreteReplayableEvents = "mousedown mouseup touchcancel touchend touchstart auxclick dblclick pointercancel pointerdown pointerup dragend dragstart drop compositionend compositionstart keydown keypress keyup input textInput copy cut paste click change contextmenu reset".split(" ");
    function clearIfContinuousEvent(domEventName, nativeEvent) {
      switch (domEventName) {
        case "focusin":
        case "focusout":
          queuedFocus = null;
          break;
        case "dragenter":
        case "dragleave":
          queuedDrag = null;
          break;
        case "mouseover":
        case "mouseout":
          queuedMouse = null;
          break;
        case "pointerover":
        case "pointerout":
          queuedPointers.delete(nativeEvent.pointerId);
          break;
        case "gotpointercapture":
        case "lostpointercapture":
          queuedPointerCaptures.delete(nativeEvent.pointerId);
      }
    }
    function accumulateOrCreateContinuousQueuedReplayableEvent(existingQueuedEvent, blockedOn, domEventName, eventSystemFlags, targetContainer, nativeEvent) {
      if (existingQueuedEvent === null || existingQueuedEvent.nativeEvent !== nativeEvent)
        return existingQueuedEvent = {
          blockedOn,
          domEventName,
          eventSystemFlags,
          nativeEvent,
          targetContainers: [targetContainer]
        }, blockedOn !== null && (blockedOn = getInstanceFromNode(blockedOn), blockedOn !== null && attemptContinuousHydration(blockedOn)), existingQueuedEvent;
      existingQueuedEvent.eventSystemFlags |= eventSystemFlags;
      blockedOn = existingQueuedEvent.targetContainers;
      targetContainer !== null && blockedOn.indexOf(targetContainer) === -1 && blockedOn.push(targetContainer);
      return existingQueuedEvent;
    }
    function queueIfContinuousEvent(blockedOn, domEventName, eventSystemFlags, targetContainer, nativeEvent) {
      switch (domEventName) {
        case "focusin":
          return queuedFocus = accumulateOrCreateContinuousQueuedReplayableEvent(queuedFocus, blockedOn, domEventName, eventSystemFlags, targetContainer, nativeEvent), true;
        case "dragenter":
          return queuedDrag = accumulateOrCreateContinuousQueuedReplayableEvent(queuedDrag, blockedOn, domEventName, eventSystemFlags, targetContainer, nativeEvent), true;
        case "mouseover":
          return queuedMouse = accumulateOrCreateContinuousQueuedReplayableEvent(queuedMouse, blockedOn, domEventName, eventSystemFlags, targetContainer, nativeEvent), true;
        case "pointerover":
          var pointerId = nativeEvent.pointerId;
          queuedPointers.set(pointerId, accumulateOrCreateContinuousQueuedReplayableEvent(queuedPointers.get(pointerId) || null, blockedOn, domEventName, eventSystemFlags, targetContainer, nativeEvent));
          return true;
        case "gotpointercapture":
          return pointerId = nativeEvent.pointerId, queuedPointerCaptures.set(pointerId, accumulateOrCreateContinuousQueuedReplayableEvent(queuedPointerCaptures.get(pointerId) || null, blockedOn, domEventName, eventSystemFlags, targetContainer, nativeEvent)), true;
      }
      return false;
    }
    function attemptExplicitHydrationTarget(queuedTarget) {
      var targetInst = getClosestInstanceFromNode(queuedTarget.target);
      if (targetInst !== null) {
        var nearestMounted = getNearestMountedFiber(targetInst);
        if (nearestMounted !== null) {
          if (targetInst = nearestMounted.tag, targetInst === 13) {
            if (targetInst = getSuspenseInstanceFromFiber(nearestMounted), targetInst !== null) {
              queuedTarget.blockedOn = targetInst;
              runWithPriority(queuedTarget.priority, function() {
                attemptHydrationAtCurrentPriority(nearestMounted);
              });
              return;
            }
          } else if (targetInst === 31) {
            if (targetInst = getActivityInstanceFromFiber(nearestMounted), targetInst !== null) {
              queuedTarget.blockedOn = targetInst;
              runWithPriority(queuedTarget.priority, function() {
                attemptHydrationAtCurrentPriority(nearestMounted);
              });
              return;
            }
          } else if (targetInst === 3 && nearestMounted.stateNode.current.memoizedState.isDehydrated) {
            queuedTarget.blockedOn = nearestMounted.tag === 3 ? nearestMounted.stateNode.containerInfo : null;
            return;
          }
        }
      }
      queuedTarget.blockedOn = null;
    }
    function attemptReplayContinuousQueuedEvent(queuedEvent) {
      if (queuedEvent.blockedOn !== null)
        return false;
      for (var targetContainers = queuedEvent.targetContainers;0 < targetContainers.length; ) {
        var nextBlockedOn = findInstanceBlockingEvent(queuedEvent.nativeEvent);
        if (nextBlockedOn === null) {
          nextBlockedOn = queuedEvent.nativeEvent;
          var nativeEventClone = new nextBlockedOn.constructor(nextBlockedOn.type, nextBlockedOn);
          currentReplayingEvent = nativeEventClone;
          nextBlockedOn.target.dispatchEvent(nativeEventClone);
          currentReplayingEvent = null;
        } else
          return targetContainers = getInstanceFromNode(nextBlockedOn), targetContainers !== null && attemptContinuousHydration(targetContainers), queuedEvent.blockedOn = nextBlockedOn, false;
        targetContainers.shift();
      }
      return true;
    }
    function attemptReplayContinuousQueuedEventInMap(queuedEvent, key, map) {
      attemptReplayContinuousQueuedEvent(queuedEvent) && map.delete(key);
    }
    function replayUnblockedEvents() {
      hasScheduledReplayAttempt = false;
      queuedFocus !== null && attemptReplayContinuousQueuedEvent(queuedFocus) && (queuedFocus = null);
      queuedDrag !== null && attemptReplayContinuousQueuedEvent(queuedDrag) && (queuedDrag = null);
      queuedMouse !== null && attemptReplayContinuousQueuedEvent(queuedMouse) && (queuedMouse = null);
      queuedPointers.forEach(attemptReplayContinuousQueuedEventInMap);
      queuedPointerCaptures.forEach(attemptReplayContinuousQueuedEventInMap);
    }
    function scheduleCallbackIfUnblocked(queuedEvent, unblocked) {
      queuedEvent.blockedOn === unblocked && (queuedEvent.blockedOn = null, hasScheduledReplayAttempt || (hasScheduledReplayAttempt = true, Scheduler.unstable_scheduleCallback(Scheduler.unstable_NormalPriority, replayUnblockedEvents)));
    }
    var lastScheduledReplayQueue = null;
    function scheduleReplayQueueIfNeeded(formReplayingQueue) {
      lastScheduledReplayQueue !== formReplayingQueue && (lastScheduledReplayQueue = formReplayingQueue, Scheduler.unstable_scheduleCallback(Scheduler.unstable_NormalPriority, function() {
        lastScheduledReplayQueue === formReplayingQueue && (lastScheduledReplayQueue = null);
        for (var i = 0;i < formReplayingQueue.length; i += 3) {
          var form = formReplayingQueue[i], submitterOrAction = formReplayingQueue[i + 1], formData = formReplayingQueue[i + 2];
          if (typeof submitterOrAction !== "function")
            if (findInstanceBlockingTarget(submitterOrAction || form) === null)
              continue;
            else
              break;
          var formInst = getInstanceFromNode(form);
          formInst !== null && (formReplayingQueue.splice(i, 3), i -= 3, startHostTransition(formInst, {
            pending: true,
            data: formData,
            method: form.method,
            action: submitterOrAction
          }, submitterOrAction, formData));
        }
      }));
    }
    function retryIfBlockedOn(unblocked) {
      function unblock(queuedEvent) {
        return scheduleCallbackIfUnblocked(queuedEvent, unblocked);
      }
      queuedFocus !== null && scheduleCallbackIfUnblocked(queuedFocus, unblocked);
      queuedDrag !== null && scheduleCallbackIfUnblocked(queuedDrag, unblocked);
      queuedMouse !== null && scheduleCallbackIfUnblocked(queuedMouse, unblocked);
      queuedPointers.forEach(unblock);
      queuedPointerCaptures.forEach(unblock);
      for (var i = 0;i < queuedExplicitHydrationTargets.length; i++) {
        var queuedTarget = queuedExplicitHydrationTargets[i];
        queuedTarget.blockedOn === unblocked && (queuedTarget.blockedOn = null);
      }
      for (;0 < queuedExplicitHydrationTargets.length && (i = queuedExplicitHydrationTargets[0], i.blockedOn === null); )
        attemptExplicitHydrationTarget(i), i.blockedOn === null && queuedExplicitHydrationTargets.shift();
      i = (unblocked.ownerDocument || unblocked).$$reactFormReplay;
      if (i != null)
        for (queuedTarget = 0;queuedTarget < i.length; queuedTarget += 3) {
          var form = i[queuedTarget], submitterOrAction = i[queuedTarget + 1], formProps = form[internalPropsKey] || null;
          if (typeof submitterOrAction === "function")
            formProps || scheduleReplayQueueIfNeeded(i);
          else if (formProps) {
            var action = null;
            if (submitterOrAction && submitterOrAction.hasAttribute("formAction"))
              if (form = submitterOrAction, formProps = submitterOrAction[internalPropsKey] || null)
                action = formProps.formAction;
              else {
                if (findInstanceBlockingTarget(form) !== null)
                  continue;
              }
            else
              action = formProps.action;
            typeof action === "function" ? i[queuedTarget + 1] = action : (i.splice(queuedTarget, 3), queuedTarget -= 3);
            scheduleReplayQueueIfNeeded(i);
          }
        }
    }
    function defaultOnDefaultTransitionIndicator() {
      function handleNavigate(event) {
        event.canIntercept && event.info === "react-transition" && event.intercept({
          handler: function() {
            return new Promise(function(resolve) {
              return pendingResolve = resolve;
            });
          },
          focusReset: "manual",
          scroll: "manual"
        });
      }
      function handleNavigateComplete() {
        pendingResolve !== null && (pendingResolve(), pendingResolve = null);
        isCancelled || setTimeout(startFakeNavigation, 20);
      }
      function startFakeNavigation() {
        if (!isCancelled && !navigation.transition) {
          var currentEntry = navigation.currentEntry;
          currentEntry && currentEntry.url != null && navigation.navigate(currentEntry.url, {
            state: currentEntry.getState(),
            info: "react-transition",
            history: "replace"
          });
        }
      }
      if (typeof navigation === "object") {
        var isCancelled = false, pendingResolve = null;
        navigation.addEventListener("navigate", handleNavigate);
        navigation.addEventListener("navigatesuccess", handleNavigateComplete);
        navigation.addEventListener("navigateerror", handleNavigateComplete);
        setTimeout(startFakeNavigation, 100);
        return function() {
          isCancelled = true;
          navigation.removeEventListener("navigate", handleNavigate);
          navigation.removeEventListener("navigatesuccess", handleNavigateComplete);
          navigation.removeEventListener("navigateerror", handleNavigateComplete);
          pendingResolve !== null && (pendingResolve(), pendingResolve = null);
        };
      }
    }
    function ReactDOMRoot(internalRoot) {
      this._internalRoot = internalRoot;
    }
    ReactDOMHydrationRoot.prototype.render = ReactDOMRoot.prototype.render = function(children) {
      var root = this._internalRoot;
      if (root === null)
        throw Error(formatProdErrorMessage(409));
      var current = root.current, lane = requestUpdateLane();
      updateContainerImpl(current, lane, children, root, null, null);
    };
    ReactDOMHydrationRoot.prototype.unmount = ReactDOMRoot.prototype.unmount = function() {
      var root = this._internalRoot;
      if (root !== null) {
        this._internalRoot = null;
        var container = root.containerInfo;
        updateContainerImpl(root.current, 2, null, root, null, null);
        flushSyncWork$1();
        container[internalContainerInstanceKey] = null;
      }
    };
    function ReactDOMHydrationRoot(internalRoot) {
      this._internalRoot = internalRoot;
    }
    ReactDOMHydrationRoot.prototype.unstable_scheduleHydration = function(target) {
      if (target) {
        var updatePriority = resolveUpdatePriority();
        target = { blockedOn: null, target, priority: updatePriority };
        for (var i = 0;i < queuedExplicitHydrationTargets.length && updatePriority !== 0 && updatePriority < queuedExplicitHydrationTargets[i].priority; i++)
          ;
        queuedExplicitHydrationTargets.splice(i, 0, target);
        i === 0 && attemptExplicitHydrationTarget(target);
      }
    };
    var isomorphicReactPackageVersion$jscomp$inline_1840 = React.version;
    if (isomorphicReactPackageVersion$jscomp$inline_1840 !== "19.2.8")
      throw Error(formatProdErrorMessage(527, isomorphicReactPackageVersion$jscomp$inline_1840, "19.2.8"));
    ReactDOMSharedInternals.findDOMNode = function(componentOrElement) {
      var fiber = componentOrElement._reactInternals;
      if (fiber === undefined) {
        if (typeof componentOrElement.render === "function")
          throw Error(formatProdErrorMessage(188));
        componentOrElement = Object.keys(componentOrElement).join(",");
        throw Error(formatProdErrorMessage(268, componentOrElement));
      }
      componentOrElement = findCurrentFiberUsingSlowPath(fiber);
      componentOrElement = componentOrElement !== null ? findCurrentHostFiberImpl(componentOrElement) : null;
      componentOrElement = componentOrElement === null ? null : componentOrElement.stateNode;
      return componentOrElement;
    };
    var internals$jscomp$inline_2347 = {
      bundleType: 0,
      version: "19.2.8",
      rendererPackageName: "react-dom",
      currentDispatcherRef: ReactSharedInternals,
      reconcilerVersion: "19.2.8"
    };
    if (typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ !== "undefined") {
      hook$jscomp$inline_2348 = __REACT_DEVTOOLS_GLOBAL_HOOK__;
      if (!hook$jscomp$inline_2348.isDisabled && hook$jscomp$inline_2348.supportsFiber)
        try {
          rendererID = hook$jscomp$inline_2348.inject(internals$jscomp$inline_2347), injectedHook = hook$jscomp$inline_2348;
        } catch (err) {}
    }
    var hook$jscomp$inline_2348;
    exports.createRoot = function(container, options) {
      if (!isValidContainer(container))
        throw Error(formatProdErrorMessage(299));
      var isStrictMode = false, identifierPrefix = "", onUncaughtError = defaultOnUncaughtError, onCaughtError = defaultOnCaughtError, onRecoverableError = defaultOnRecoverableError;
      options !== null && options !== undefined && (options.unstable_strictMode === true && (isStrictMode = true), options.identifierPrefix !== undefined && (identifierPrefix = options.identifierPrefix), options.onUncaughtError !== undefined && (onUncaughtError = options.onUncaughtError), options.onCaughtError !== undefined && (onCaughtError = options.onCaughtError), options.onRecoverableError !== undefined && (onRecoverableError = options.onRecoverableError));
      options = createFiberRoot(container, 1, false, null, null, isStrictMode, identifierPrefix, null, onUncaughtError, onCaughtError, onRecoverableError, defaultOnDefaultTransitionIndicator);
      container[internalContainerInstanceKey] = options.current;
      listenToAllSupportedEvents(container);
      return new ReactDOMRoot(options);
    };
    exports.hydrateRoot = function(container, initialChildren, options) {
      if (!isValidContainer(container))
        throw Error(formatProdErrorMessage(299));
      var isStrictMode = false, identifierPrefix = "", onUncaughtError = defaultOnUncaughtError, onCaughtError = defaultOnCaughtError, onRecoverableError = defaultOnRecoverableError, formState = null;
      options !== null && options !== undefined && (options.unstable_strictMode === true && (isStrictMode = true), options.identifierPrefix !== undefined && (identifierPrefix = options.identifierPrefix), options.onUncaughtError !== undefined && (onUncaughtError = options.onUncaughtError), options.onCaughtError !== undefined && (onCaughtError = options.onCaughtError), options.onRecoverableError !== undefined && (onRecoverableError = options.onRecoverableError), options.formState !== undefined && (formState = options.formState));
      initialChildren = createFiberRoot(container, 1, true, initialChildren, options != null ? options : null, isStrictMode, identifierPrefix, formState, onUncaughtError, onCaughtError, onRecoverableError, defaultOnDefaultTransitionIndicator);
      initialChildren.context = getContextForSubtree(null);
      options = initialChildren.current;
      isStrictMode = requestUpdateLane();
      isStrictMode = getBumpedLaneForHydrationByLane(isStrictMode);
      identifierPrefix = createUpdate(isStrictMode);
      identifierPrefix.callback = null;
      enqueueUpdate(options, identifierPrefix, isStrictMode);
      options = isStrictMode;
      initialChildren.current.lanes = options;
      markRootUpdated$1(initialChildren, options);
      ensureRootIsScheduled(initialChildren);
      container[internalContainerInstanceKey] = initialChildren.current;
      listenToAllSupportedEvents(container);
      return new ReactDOMHydrationRoot(initialChildren);
    };
    exports.version = "19.2.8";
  });

  // node_modules/react-dom/client.js
  var require_client = __commonJS(function(exports, module) {
    "use strict";
    function checkDCE() {
      if (typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ === "undefined" || typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE !== "function") {
        return;
      }
      if (false) {}
      try {
        __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(checkDCE);
      } catch (err) {
        console.error(err);
      }
    }
    if (true) {
      checkDCE();
      module.exports = require_react_dom_client_production();
    }
  });

  // node_modules/react/cjs/react-jsx-runtime.production.js
  var require_react_jsx_runtime_production = __commonJS(function(exports) {
    "use strict";
    var REACT_ELEMENT_TYPE = Symbol.for("react.transitional.element");
    var REACT_FRAGMENT_TYPE = Symbol.for("react.fragment");
    function jsxProd(type, config, maybeKey) {
      var key = null;
      maybeKey !== undefined && (key = "" + maybeKey);
      config.key !== undefined && (key = "" + config.key);
      if ("key" in config) {
        maybeKey = {};
        for (var propName in config)
          propName !== "key" && (maybeKey[propName] = config[propName]);
      } else
        maybeKey = config;
      config = maybeKey.ref;
      return {
        $$typeof: REACT_ELEMENT_TYPE,
        type,
        key,
        ref: config !== undefined ? config : null,
        props: maybeKey
      };
    }
    exports.Fragment = REACT_FRAGMENT_TYPE;
    exports.jsx = jsxProd;
    exports.jsxs = jsxProd;
  });

  // node_modules/react/jsx-runtime.js
  var require_jsx_runtime = __commonJS(function(exports, module) {
    "use strict";
    if (true) {
      module.exports = require_react_jsx_runtime_production();
    }
  });

  // src/sync/extension/panel.ts
  var PANEL_ID = "kino-together-root";

  // src/sync/extension/browser.ts
  var CALL = "mirix:call";
  var browserHost = {
    now: () => Date.now(),
    steady: () => performance.now(),
    after(ms, run) {
      const timer = setTimeout(run, ms);
      return () => clearTimeout(timer);
    }
  };
  function pageSenses() {
    return {
      onGesture(listener) {
        const stops = [
          listen(window, "pointerdown", (event) => listener({ kind: "down", at: event.timeStamp })),
          listen(window, "pointerup", (event) => listener({ kind: "up", at: event.timeStamp })),
          listen(window, "pointercancel", (event) => listener({ kind: "up", at: event.timeStamp })),
          listen(window, "keydown", (event) => {
            if (!isTyping(event))
              listener({ kind: "key", at: event.timeStamp });
          })
        ];
        return () => stops.forEach((stop) => stop());
      },
      isHidden: () => document.hidden,
      onVisibility: (listener) => listen(document, "visibilitychange", listener),
      frame: () => window === window.top ? null : framePlace(),
      onReturn: (listener) => listen(window, "pageshow", (event) => event.persisted && listener()),
      callFrames: () => callInside(window),
      onCall: (listener) => listen(window, "message", (event) => {
        const { source, data } = event;
        if (source === window.top && data === CALL)
          listener();
      })
    };
  }
  function listen(target, type, run) {
    const onEvent = (event) => {
      if (event.isTrusted)
        run(event);
    };
    target.addEventListener(type, onEvent, true);
    return () => target.removeEventListener(type, onEvent, true);
  }
  function isTyping(event) {
    const [target] = event.composedPath();
    if (!(target instanceof HTMLElement))
      return false;
    return target.id === PANEL_ID || target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
  }
  function framePlace() {
    const order = [];
    for (let frame = window;frame !== frame.parent; frame = frame.parent) {
      const { parent } = frame;
      let index = 0;
      while (index < parent.length && parent[index] !== frame)
        index++;
      order.unshift(index);
    }
    return { area: window.innerWidth * window.innerHeight, order };
  }
  function callInside(parent) {
    for (let i = 0;i < parent.length; i++) {
      parent[i].postMessage(CALL, "*");
      callInside(parent[i]);
    }
  }

  // src/sync/extension/channel.ts
  class Channel {
    open;
    on;
    port = null;
    closed = false;
    constructor(open, on) {
      this.open = open;
      this.on = on;
    }
    get isOpen() {
      return this.port !== null;
    }
    connect() {
      if (this.port || this.closed)
        return;
      let port;
      try {
        port = this.open();
      } catch {
        return;
      }
      this.port = port;
      port.onMessage.addListener((message) => {
        if (port === this.port)
          this.on.message(message);
      });
      port.onDisconnect.addListener(() => {
        if (port === this.port)
          this.drop();
      });
      this.on.open();
    }
    send(message) {
      this.connect();
      try {
        this.port?.postMessage(message);
      } catch {
        this.drop();
      }
    }
    renew() {
      this.port = null;
      this.connect();
    }
    close() {
      this.closed = true;
      this.port?.disconnect();
      this.port = null;
    }
    drop() {
      this.port = null;
      this.on.lost();
    }
  }

  // src/sync/shared/protocol.ts
  var LIMITS = {
    people: 10,
    codeLength: 6,
    codeAlphabet: "23456789ABCDEFGHJKLMNPQRSTUVWXYZ",
    name: 40,
    seatKeyMin: 20,
    seatKeyMax: 80,
    key: 200,
    label: 200,
    url: 1000,
    messageBytes: 8192,
    messagesPerSecond: 20,
    messagesBurst: 60,
    positionSeconds: 86400,
    speedMin: 0.25,
    speedMax: 4,
    actAgeMs: 60000,
    snowballGapMs: 1500
  };
  var INVISIBLE = /[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu;
  function cleanName(name) {
    return name.replace(INVISIBLE, "").trim();
  }

  // src/sync/extension/desk.ts
  var ANSWER_LIMIT_MS = 1e4;
  var UNKNOWN = {
    link: "connecting",
    code: null,
    people: [],
    watching: null,
    state: "none",
    drift: null,
    ping: null,
    waitingFor: [],
    need: null,
    offer: null,
    canShare: false,
    gone: null
  };

  class Desk {
    host;
    send;
    view = UNKNOWN;
    listeners = new Set;
    waiting = new Map;
    targets = new Set;
    asks = 0;
    snow = null;
    constructor(host, send) {
      this.host = host;
      this.send = send;
    }
    onView(listener) {
      this.listeners.add(listener);
      listener(this.view);
      return () => this.listeners.delete(listener);
    }
    create(name) {
      const fit = fitName(name);
      return fit ? this.ask({ do: "create", name: fit }) : refuse("bad-name");
    }
    join(code, name) {
      const fit = fitName(name);
      if (!fit)
        return refuse("bad-name");
      const clean = code.replace(/[\s-]/g, "").toUpperCase();
      const good = clean.length === LIMITS.codeLength && [...clean].every((sign) => LIMITS.codeAlphabet.includes(sign));
      return good ? this.ask({ do: "join", code: clean, name: fit }) : refuse("bad-code");
    }
    rename(name) {
      const fit = fitName(name);
      return fit ? this.ask({ do: "rename", name: fit }) : refuse("bad-name");
    }
    leave = () => this.ask({ do: "leave" });
    kick = (id) => this.ask({ do: "kick", id });
    share = () => this.ask({ do: "share" });
    acceptOffer = () => this.ask({ do: "acceptOffer" });
    declineOffer = () => this.ask({ do: "declineOffer" });
    throwSnowball = (id) => this.ask({ do: "snowball", id });
    showSnowballs(on) {
      this.snow = on;
      this.tellSnow();
    }
    tellSnow() {
      if (this.snow !== null)
        this.send({ k: "snow", on: this.snow });
    }
    onSnowball(listener) {
      this.targets.add(listener);
      return () => this.targets.delete(listener);
    }
    hit(from) {
      for (const listener of this.targets)
        listener(from);
    }
    show(view) {
      this.view = view;
      for (const listener of this.listeners)
        listener(view);
    }
    hear(id, answer) {
      this.waiting.get(id)?.(answer);
      this.waiting.delete(id);
    }
    ask(ask) {
      return new Promise((resolve) => {
        const id = ++this.asks;
        const giveUp = this.host.after(ANSWER_LIMIT_MS, () => this.hear(id, { ok: false, why: "offline" }));
        this.waiting.set(id, (answer) => {
          giveUp();
          resolve(answer);
        });
        this.send({ k: "ask", id, ask });
      });
    }
  }
  function fitName(name) {
    return cleanName(name).slice(0, LIMITS.name).trim();
  }
  function refuse(why) {
    return Promise.resolve({ ok: false, why });
  }

  // src/sync/extension/choice.ts
  var PARTS = ["episode", "dub", "player"];

  // src/sync/extension/fit.ts
  function fitFilm(film) {
    if (!film || !film.id || film.id.length > LIMITS.key || !isGoodUrl(film.url))
      return null;
    return { id: film.id, title: film.title.slice(0, LIMITS.label), url: film.url };
  }
  function fitMenu(look) {
    const fit = { ...look };
    for (const part of PARTS)
      fit[part] = look[part] && fitPart(look[part]);
    return fit;
  }
  function fitItem(item) {
    return { ...item, key: item.key.slice(0, LIMITS.key), label: item.label.slice(0, LIMITS.label) };
  }
  function fitPart({ chosen, items, ...rest }) {
    return {
      ...rest,
      chosen: chosen?.key ? fitItem(chosen) : null,
      items: items && items.filter((item) => item.key).map(fitItem)
    };
  }
  function isGoodUrl(text) {
    if (text.length > LIMITS.url || !URL.canParse(text))
      return false;
    const url = new URL(text);
    return url.protocol === "https:" && !url.username && !url.password;
  }

  // src/sync/shared/room.ts
  var LATE_MS = 1000;
  var PAUSE_NEAR_S = 0.5;
  function runs(room) {
    return room.playing && room.wait === null;
  }
  function positionAt(room, now) {
    const passed = runs(room) ? Math.max(0, now - room.at) / 1000 * room.speed : 0;
    return clampPosition(room, room.position + passed);
  }
  function freeze(room, now) {
    return { ...room, position: positionAt(room, now), at: now };
  }
  function applyDeed(room, deed, by, pressedAt, now) {
    const at = Math.min(pressedAt, now);
    const moment = Math.max(at, now - LATE_MS, Math.min(room.at, now));
    switch (deed.do) {
      case "play": {
        if (at < room.last.play)
          return room;
        const next = stamp(room, "play", at);
        if (deed.go && room.wait)
          return { ...next, playing: true, wait: null, at: moment };
        return room.playing ? next : { ...next, playing: true, at: moment };
      }
      case "pause": {
        if (at < room.last.play)
          return room;
        const still = stamp(freeze(room, moment), "play", at);
        const near = runs(room) && deed.position !== null && Math.abs(deed.position - still.position) < PAUSE_NEAR_S;
        return { ...still, playing: false, position: near ? deed.position : still.position };
      }
      case "seek": {
        if (at < room.last.seek || deed.sel < room.episodeSel)
          return room;
        const next = { ...stamp(room, "seek", at), position: clampPosition(room, deed.to) };
        if (!room.playing)
          return { ...next, at: moment };
        if (!deed.loading || room.wait)
          return { ...next, at: Math.max(at, room.last.play) };
        return { ...next, at: now, wait: { for: "everyone", who: [{ id: by, why: "loading" }] } };
      }
      case "speed": {
        if (at < room.last.speed)
          return room;
        const value = Math.min(LIMITS.speedMax, Math.max(LIMITS.speedMin, deed.value));
        return { ...stamp(freeze(room, moment), "speed", at), speed: value };
      }
      case "pick": {
        if (at < room.last[deed.part])
          return room;
        const next = stamp(room, deed.part, at);
        if (deed.item.key === room.picked[deed.part]?.key)
          return next;
        return changeSelection(next, deed.part, deed.item, by, moment, now);
      }
      case "watch": {
        if (at < room.last.film)
          return room;
        const sel = room.sel + 1;
        return {
          ...room,
          last: { ...room.last, film: at, episode: at, dub: at, player: at, play: at, seek: at },
          film: deed.film,
          picked: deed.picked,
          sel,
          episodeSel: sel,
          author: by,
          settled: true,
          auto: false,
          playing: deed.playing,
          wait: null,
          position: Math.max(0, deed.position),
          at: moment,
          duration: deed.duration
        };
      }
      case "next": {
        if (deed.sel < room.episodeSel || deed.episode.key === room.picked.episode?.key)
          return room;
        return { ...changeSelection(room, "episode", deed.episode, by, now, now), auto: true };
      }
      case "settle": {
        if (deed.sel !== room.sel || by !== room.author || room.settled)
          return room;
        return { ...room, picked: { ...room.picked, ...known(deed.shown) }, settled: true };
      }
    }
  }
  function changeSelection(room, part, item, by, moment, now) {
    const sel = room.sel + 1;
    const newEpisode = part === "episode";
    return {
      ...room,
      picked: { ...room.picked, [part]: item },
      sel,
      author: by,
      settled: false,
      auto: false,
      episodeSel: newEpisode ? sel : room.episodeSel,
      position: newEpisode ? 0 : positionAt(room, moment),
      at: now,
      duration: newEpisode ? null : room.duration,
      wait: room.playing ? { for: "everyone", who: everyoneLoads(room) } : null
    };
  }
  function everyoneLoads(room) {
    return room.people.filter((person) => person.online).map((person) => ({ id: person.id, why: "loading" }));
  }
  function stamp(room, register, at) {
    return { ...room, last: { ...room.last, [register]: at } };
  }
  function known(shown) {
    return Object.fromEntries(Object.entries(shown).filter(([, item]) => item !== null));
  }
  function clampPosition(room, position) {
    return Math.min(Math.max(0, position), room.duration ?? LIMITS.positionSeconds);
  }

  // src/sync/extension/clock.ts
  class JumpWatch {
    gap = null;
    jumped(now, steady) {
      const gap = now - steady;
      const jumped = this.gap !== null && Math.abs(gap - this.gap) > 100;
      this.gap = gap;
      return jumped;
    }
  }

  // src/sync/extension/follower.ts
  var STILL_ERROR = 0.05;
  var TRIM_START = 0.03;
  var TRIM_STOP = 0.006;
  var TRIM_MAX = 0.05;
  var FAR = 1;
  var FAR_ROUGH = 0.2;
  var SOUGHT_MS = 1500;
  var POSTPONED_ERROR = 3;
  var HOT_LOSS = 0.08;
  var LOOK_MS = 50;
  var GAP_WAIT_MS = 500;
  var OLD_GAP_WAIT_MS = 3000;
  var STUCK_MS = 8000;

  class Follower {
    reins;
    pace;
    steady;
    log;
    trimming = false;
    coldAt = -Infinity;
    sought = { stamp: 0, at: -Infinity };
    newest = 0;
    loadingFor = null;
    constructor(reins, pace, steady, log) {
      this.reins = reins;
      this.pace = pace;
      this.steady = steady;
      this.log = log;
    }
    follow(room, me, now) {
      const { reins } = this;
      this.crossGap();
      const goal = Math.min(positionAt(room, now), reins.duration);
      const { wait } = room;
      this.newest = room.last.seek;
      this.loadingFor = reins.isReady ? null : this.loadingFor ?? this.newest;
      const mayGo = wait === null || wait.for === "anyone" || wait.who.every((one) => one.id === me);
      if (!room.playing || !mayGo)
        return this.hold(reins.nearest(goal), room.speed, room.playing);
      if (reins.duration - goal < 0.3)
        return null;
      if (wait)
        return this.goFirst(reins.nearest(goal), room.speed);
      if (room.last.seek !== this.sought.stamp)
        this.sought = { stamp: room.last.seek, at: this.steady() };
      return this.chase(goal, room.speed);
    }
    crossGap() {
      const { reins, pace } = this;
      const gap = reins.gapAhead();
      if (!gap)
        return;
      const patience = gap.fresh ? GAP_WAIT_MS : Math.max(OLD_GAP_WAIT_MS, pace.coldMs * 2);
      if (pace.waited(this.steady()) > patience)
        reins.crossGap(gap.end);
    }
    hold(goal, speed, waiting) {
      const { reins } = this;
      if (!reins.paused) {
        this.log("hold", { goal: round(goal) });
        reins.pause(waiting);
      } else if (!waiting)
        reins.settle();
      this.trimming = false;
      reins.setSpeed(speed);
      const far = Math.abs(reins.position - goal) > STILL_ERROR;
      if (far && (!reins.video.seeking || this.isOutdated()) && !reins.isSeekingTo(goal))
        this.seek(goal);
      return null;
    }
    goFirst(goal, speed) {
      const { reins } = this;
      const ahead = reins.position - goal;
      if (!reins.paused && ahead > -0.3 && ahead < 3)
        return null;
      if (Math.abs(ahead) > 0.3) {
        if (!reins.isSeekingTo(goal))
          this.seek(goal);
      } else if (reins.paused && reins.isReady) {
        reins.setSpeed(speed);
        reins.play();
      }
      return null;
    }
    chase(goal, speed) {
      const { reins, pace } = this;
      const now = this.steady();
      const error = reins.position - goal;
      if (!reins.isReady) {
        const since = Math.max(pace.unreadySince ?? now, reins.touchedAt);
        const stuck = error < -1 && now - since > Math.max(STUCK_MS, pace.coldMs * 2.5);
        if (stuck || this.isOutdated() && Math.abs(error) > FAR)
          this.jump(goal, speed);
        return null;
      }
      const untilMeet = error * 1000 / speed;
      if (reins.paused) {
        if (reins.blocked) {
          reins.knock();
          return null;
        }
        const tooFar = error > pace.coldMs * 1.3 / 1000 + 0.7;
        if (error > 0.04)
          return tooFar && this.jump(goal, speed) ? null : untilMeet;
        if (error < -0.12)
          this.jump(goal, speed);
        reins.setSpeed(speed);
        reins.play();
        return LOOK_MS;
      }
      if (reins.isPostponed && Math.abs(error) < POSTPONED_ERROR)
        return LOOK_MS;
      const rough = pace.isRough(now) || now - this.sought.at < SOUGHT_MS;
      if (rough && error > FAR_ROUGH) {
        if (this.isClose(goal, speed) && this.jump(goal, speed))
          return null;
        if (error < 20) {
          reins.pause(true);
          return untilMeet;
        }
      }
      const far = Math.abs(error) > (rough ? FAR_ROUGH : FAR);
      if (far && this.jump(goal, speed))
        return null;
      this.trim(error, speed);
      return far && pace.isGrowing(now) ? LOOK_MS : null;
    }
    jump(goal, speed) {
      const { reins, pace } = this;
      const now = this.steady();
      if (this.isClose(goal, speed)) {
        const near = goal + HOT_LOSS * speed;
        this.log("jump", { from: round(reins.position), to: round(near) });
        this.seek(near);
        return true;
      }
      if (!this.isOutdated() && (now - this.coldAt < pace.coldMs + 1500 || pace.isGrowing(now)))
        return false;
      const far = Math.min(goal + pace.coldMs * 1.3 / 1000 * speed, reins.duration - 0.2);
      this.coldAt = now;
      this.log("meet-ahead", { from: round(reins.position), to: round(far) });
      this.seek(far);
      return true;
    }
    isOutdated() {
      return this.loadingFor !== null && this.loadingFor !== this.newest;
    }
    isClose(goal, speed) {
      return this.pace.hotIsCheap && this.reins.isHot(goal + HOT_LOSS * speed);
    }
    trim(error, speed) {
      this.trimming = Math.abs(error) > (this.trimming ? TRIM_STOP : TRIM_START);
      const push = this.trimming ? Math.min(TRIM_MAX, Math.max(-TRIM_MAX, -error / 1.5)) : 0;
      this.reins.setSpeed(speed, push);
    }
    seek(to) {
      this.loadingFor = this.newest;
      this.pace.sought(this.steady(), !this.reins.paused && this.reins.isHot(to));
      this.reins.seek(to);
    }
  }
  function round(second) {
    return Math.round(second * 1000) / 1000;
  }

  // src/sync/extension/hands.ts
  var KEEP_MS = 1000;

  class Hands {
    hands = [];
    feel(gesture, paused) {
      const last = this.hands.at(-1);
      if (gesture.kind === "up") {
        if (last)
          Object.assign(last, { at: gesture.at, down: false, spent: false });
        return;
      }
      this.hands = this.hands.filter((hand) => gesture.at - hand.at < KEEP_MS);
      this.hands.push({ at: gesture.at, down: gesture.kind === "down", sought: false, pausedBefore: paused, spent: false });
    }
    recent(now, within) {
      const last = this.hands.at(-1);
      return last && (last.down || now - last.at < within) ? last : null;
    }
    unanswered(since) {
      return this.hands.find((hand) => hand.at >= since && !hand.spent && !hand.sought) ?? null;
    }
  }

  // src/sync/extension/judge.ts
  var REACTION_MS = 350;
  var FIRST_START_MS = 800;
  var CALM_MS = 1200;
  var FAR_SEEK = 3;
  var AT_ONCE_MS = 100;
  function judgeToggle(facts) {
    const { paused, hand, now } = facts;
    const wish = paused ? "pause" : "play";
    if (facts.over)
      return "site";
    if (hand?.sought) {
      if (paused || hand.pausedBefore)
        return "site";
      return facts.roomPlays ? "same" : "play";
    }
    if (!hand && !(facts.calmMs >= CALM_MS && facts.ready))
      return "site";
    const pressedAt = hand?.at ?? now;
    const unseen = facts.changes.find((change) => pressedAt - change.at < (change.first ? FIRST_START_MS : REACTION_MS));
    if (unseen)
      return unseen.wasMoving ? "pause" : "play";
    if (paused && !facts.moved)
      return "play";
    return facts.seemedMoving ? "pause" : wish;
  }
  function judgeSeek({ hand, now, calmMs, ad, loading, distance }) {
    if (ad)
      return "site";
    const atOnce = hand !== null && (hand.down || now - hand.at < AT_ONCE_MS);
    if (loading && !atOnce && distance > 0 && distance < FAR_SEEK)
      return "gap";
    return hand !== null || calmMs >= CALM_MS && Math.abs(distance) >= FAR_SEEK ? "human" : "site";
  }

  // src/sync/extension/pace.ts
  var HOT_MS = 60;
  var CHEAP_MS = 250;
  var COLD_MAX_MS = 8000;
  var GROW_MS = 700;
  var ROUGH_MS = 3000;
  var BLINK_MS = 200;

  class Pace {
    coldMs = 200;
    hotIsCheap = true;
    unreadySince = 0;
    readyAt = -Infinity;
    arrivedAt = -Infinity;
    seek = null;
    admitted = true;
    startOver(now) {
      this.unreadySince = now;
      this.seek = null;
      this.admitted = true;
    }
    sought(now, hot) {
      this.seek = { at: now, hot };
      this.unreadySince ??= now;
    }
    watch(ready, now) {
      if (!ready) {
        this.unreadySince ??= now;
        return;
      }
      if (this.unreadySince === null)
        return;
      this.unreadySince = null;
      this.admitted = false;
      this.readyAt = now;
      if (this.seek) {
        this.learn(now - this.seek.at, this.seek.hot);
        this.arrivedAt = now;
      }
      this.seek = null;
    }
    waited(now) {
      return this.unreadySince === null ? 0 : now - Math.max(this.unreadySince, this.seek?.at ?? 0);
    }
    isLoading(now) {
      return this.unreadySince !== null && (this.admitted || now - this.unreadySince > BLINK_MS);
    }
    admitLoading() {
      this.admitted = true;
    }
    isGrowing(now) {
      return now - this.arrivedAt < GROW_MS;
    }
    isRough(now) {
      return now - this.readyAt < ROUGH_MS;
    }
    learn(took, hot) {
      if (hot)
        this.hotIsCheap = took < CHEAP_MS;
      if (took <= HOT_MS)
        return;
      this.coldMs = Math.min(COLD_MAX_MS, took > this.coldMs ? took : took * 0.7 + this.coldMs * 0.3);
    }
  }

  // src/sync/extension/reins.ts
  var SAME = { toEpisode: (second) => second, toVideo: (second) => second };
  var OBEY_MS = 300;
  var GAP_MAX = 5;
  var KNOCK_MS = 2000;
  var CHANGES_MS = 2000;
  var STALL_MS = 2000;
  var FLICKER_MS = 100;

  class Reins {
    host;
    site;
    onBlocked;
    video = null;
    paused = true;
    moved = false;
    blocked = false;
    changes = [];
    startedByHand = null;
    stalledAt = null;
    siteStartedAt = -Infinity;
    known = { second: 0, at: 0 };
    touchedAt = -Infinity;
    gap = { from: 0, to: 0 };
    oldStart = Infinity;
    seconds = SAME;
    sought = { second: 0, at: -Infinity };
    rate = 1;
    tuned = { rate: 1, speed: 1 };
    tunedBefore = this.tuned;
    knockedAt = -Infinity;
    askedAt = null;
    cancelled = false;
    starting = false;
    constructor(host, site, onBlocked) {
      this.host = host;
      this.site = site;
      this.onBlocked = onBlocked;
    }
    take(video) {
      if (this.moved)
        this.startedByHand = null;
      this.video = video;
      this.paused = video?.paused ?? true;
      this.moved = video !== null && !video.paused && video.readyState >= 3 && video.currentTime > 1;
      this.rate = video?.playbackRate || 1;
      this.askedAt = null;
      this.starting = false;
      this.stalledAt = null;
      this.sought = { second: 0, at: -Infinity };
      this.gap = { from: 0, to: 0 };
      this.oldStart = Infinity;
      this.known = { second: 0, at: this.host.steady() };
    }
    remember() {
      this.known = { second: this.video.currentTime, at: this.host.steady() };
    }
    useSeconds(seconds) {
      this.seconds = seconds ?? SAME;
    }
    get position() {
      return this.video ? Math.max(0, this.seconds.toEpisode(this.video.currentTime)) : 0;
    }
    get duration() {
      return this.video ? this.seconds.toEpisode(this.video.duration) : NaN;
    }
    get isReady() {
      const { video } = this;
      return video !== null && !video.seeking && video.readyState >= 3 && video.playbackRate > 0;
    }
    isHot(second) {
      const { buffered, duration } = this.video;
      const start = this.seconds.toVideo(second);
      const end = Math.min(start + 0.3, duration);
      for (let i = 0;i < buffered.length; i++)
        if (buffered.start(i) <= start && buffered.end(i) >= end)
          return true;
      return false;
    }
    noteGap(from) {
      this.gap = { from: this.seconds.toEpisode(from), to: this.position };
    }
    gapAhead() {
      const { currentTime, paused, readyState } = this.video;
      const end = this.nextStart();
      return paused && readyState < 3 && end - currentTime < GAP_MAX ? { end, fresh: end < this.oldStart } : null;
    }
    crossGap(end) {
      const { currentTime } = this.video;
      this.seek(this.seconds.toEpisode(end));
      this.noteGap(currentTime);
    }
    noteSeek() {
      this.oldStart = this.nextStart();
    }
    nextStart() {
      const { buffered, currentTime } = this.video;
      for (let i = 0;i < buffered.length; i++)
        if (buffered.start(i) > currentTime)
          return buffered.start(i);
      return Infinity;
    }
    nearest(second) {
      return second > this.gap.from - 0.05 && second < this.gap.to ? this.gap.to : second;
    }
    isToggledByOther() {
      const { video } = this;
      if (!video || video.paused === this.paused) {
        this.askedAt = null;
        return false;
      }
      if (this.askedAt === null)
        return true;
      if (this.host.steady() - this.askedAt >= OBEY_MS)
        this.insist();
      return false;
    }
    claimStart() {
      const { starting } = this;
      this.starting = false;
      this.cancelled = starting && this.video.paused;
      return starting;
    }
    get isPostponed() {
      return this.askedAt !== null && !this.paused;
    }
    isOurSeek() {
      return Math.abs(this.video.currentTime - this.sought.second) < 0.02 && this.host.steady() - this.sought.at < 1000;
    }
    foreignSpeed() {
      const { playbackRate } = this.video;
      if (playbackRate === 0 || isSame(playbackRate, this.rate))
        return null;
      this.rate = playbackRate;
      const ours = [this.tuned, this.tunedBefore].find(({ rate }) => isSame(playbackRate, rate));
      this.tunedBefore = this.tuned;
      return ours?.speed ?? playbackRate;
    }
    noteChange(change) {
      this.changes = [...this.changes.filter((old) => change.at - old.at < CHANGES_MS), change];
    }
    seemedMoving(at) {
      return this.stalledAt !== null && at - this.stalledAt < STALL_MS;
    }
    settle() {
      const now = this.host.steady();
      if (this.seemedMoving(now))
        this.noteChange({ at: now, wasMoving: true, first: false });
      this.stalledAt = null;
    }
    play() {
      if (this.blocked)
        return;
      this.touchedAt = this.host.steady();
      if (!this.seemedMoving(this.touchedAt))
        this.noteChange({ at: this.touchedAt, wasMoving: false, first: !this.moved });
      this.startedByHand = null;
      this.paused = false;
      this.starting = true;
      if (!this.site.play)
        return this.playVideo();
      this.askedAt = this.touchedAt;
      this.site.play();
    }
    knock() {
      const now = this.host.steady();
      if (now - this.knockedAt < KNOCK_MS)
        return;
      this.knockedAt = now;
      this.video.play().catch(() => {});
      this.blocked = this.paused = this.video.paused;
    }
    pause(stall) {
      const now = this.host.steady();
      if (this.moved && now - this.siteStartedAt > FLICKER_MS)
        this.noteChange({ at: now, wasMoving: true, first: false });
      this.stalledAt = stall && this.moved ? now : null;
      this.paused = true;
      if (!this.site.pause)
        return this.video.pause();
      this.askedAt = now;
      this.site.pause();
    }
    seek(to) {
      const video = this.seconds.toVideo(to);
      this.touchedAt = this.host.steady();
      this.sought = this.known = { second: video, at: this.touchedAt };
      this.video.currentTime = video;
    }
    isSeekingTo(to) {
      return Math.abs(this.sought.second - this.seconds.toVideo(to)) < 0.02 && this.host.steady() - this.sought.at < 1500;
    }
    setSpeed(speed, push = 0) {
      const video = this.video;
      const rate = speed * (1 + push);
      if (video.playbackRate === 0 || Math.abs(video.playbackRate - rate) < 0.002)
        return;
      this.rate = rate;
      this.tuned = { rate, speed };
      video.playbackRate = rate;
    }
    insist() {
      this.askedAt = null;
      if (this.paused)
        return this.video.pause();
      this.starting = true;
      if (!this.cancelled)
        return this.playVideo();
      this.cancelled = false;
      this.askedAt = this.host.steady();
      this.site.play();
    }
    playVideo() {
      const video = this.video;
      video.play().catch((error) => {
        if (error?.name !== "NotAllowedError" || this.video !== video)
          return;
        this.blocked = true;
        this.knockedAt = this.host.steady();
        this.paused = video.paused;
        this.onBlocked();
      });
      this.paused = video.paused;
    }
  }
  function isSame(one, other) {
    return Math.abs(one - other) < 0.001;
  }

  // src/sync/extension/player.ts
  var TICK_MS = 250;
  var HAND_MS = 600;
  var ANSWER_MS = 350;
  var SEEK_HAND_MS = 1000;
  var HOLD_MS = 3000;
  var RELEASE_MS = 50;
  var BLINK_MS2 = 20;
  var SEEK_QUIET_MS = 120;
  var TAKE_BACK_MS = 1500;
  var FIGHTS_MAX = 6;
  var FIGHTS_WINDOW_MS = 5000;
  var FIGHTS_REST_MS = 3000;
  var START_TRIES = 3;
  var START_RETRY_MS = 2500;
  var UNBLOCK_MS = 180;
  var RESTART_LIMIT_MS = 8000;
  var QUICK_START_MS = 1000;
  var SPEED_SETTLED_MS = 1500;
  var CREDITS_S = 100;
  var REPORT_MS = 1000;
  var REPORT_STILL_MS = 3000;
  var NOTHING = { video: null, canStart: false, ad: false };
  var WATCHED = ["pause", "playing", "waiting", "canplay", "seeked", "loadedmetadata", "ended", "ratechange"];

  class PlayerAgent {
    host;
    site;
    senses;
    send;
    log;
    order = null;
    offset = 0;
    unseen = [];
    presses = 0;
    look = NOTHING;
    hasPlayer = false;
    number = 0;
    works = false;
    bornAt = 0;
    forgetVideo = () => {};
    hands = new Hands;
    jumps = new JumpWatch;
    pace = new Pace;
    reins;
    follower;
    disturbedAt;
    fights = [];
    pause = null;
    handSeekAt = null;
    unblockAt = null;
    undecided = null;
    touchedAtZero = false;
    starts = { count: 0, at: -Infinity };
    started = false;
    restartedAt = -Infinity;
    sent = { key: "", at: -Infinity };
    wake = () => {};
    stops;
    constructor(host, site, senses, send, log) {
      this.host = host;
      this.site = site;
      this.senses = senses;
      this.send = send;
      this.log = log;
      this.disturbedAt = host.steady();
      this.reins = new Reins(host, site, () => {
        log("blocked", {});
        this.poke();
      });
      this.follower = new Follower(this.reins, this.pace, () => host.steady(), log);
      this.stops = [
        site.onChange(() => this.poke()),
        site.onStartPress(() => this.startPressed()),
        senses.onGesture((gesture) => {
          if (gesture.kind === "up")
            this.poke();
          this.hands.feel(gesture, this.reins.paused);
          this.unblockSoon();
          if (gesture.kind === "up")
            this.poke();
        }),
        senses.onVisibility(() => {
          this.disturbedAt = host.steady();
          this.poke();
        })
      ];
      this.poke();
    }
    stop() {
      this.stops.forEach((stop) => stop());
      this.forgetVideo();
      this.wake();
    }
    repeat() {
      this.sent.key = "";
      for (const press of this.unseen)
        this.send({ k: "press", ...press });
      this.poke();
    }
    obey(order) {
      if (order.room?.playing && !this.order?.room?.playing)
        this.starts.count = 0;
      this.order = order;
      this.offset = order.offset ?? this.offset;
      this.unseen = this.unseen.filter((press) => press.n > order.seen);
      this.sent.key = "";
      this.poke();
    }
    restart() {
      this.log("restart", {});
      this.starts = { count: 0, at: -Infinity };
      this.started = false;
      this.restartedAt = this.host.steady();
      this.site.restart?.();
    }
    unblockSoon() {
      if (!this.reins.blocked)
        return;
      this.unblockAt = this.host.steady() + UNBLOCK_MS;
      this.poke();
    }
    poke() {
      this.wakeIn(TICK_MS);
      this.watchClock();
      this.unblock();
      this.observe();
      this.finishHandSeek();
      this.startIfNeeded();
      const soon = Math.min(this.steer() ?? TICK_MS, this.untilNextCheck());
      this.report();
      if (soon < TICK_MS)
        this.wakeIn(Math.max(1, Math.ceil(soon)));
    }
    wakeIn(ms) {
      this.wake();
      this.wake = this.host.after(ms, () => this.poke());
    }
    untilNextCheck() {
      const now = this.host.steady();
      const seek = this.handSeekAt === null ? TICK_MS : this.handSeekAt + SEEK_QUIET_MS - now;
      const unblock = this.unblockAt === null ? TICK_MS : this.unblockAt - now;
      if (this.hands.recent(now, 0)?.down)
        return Math.min(TICK_MS, unblock);
      return Math.min(seek, unblock, this.undecided === null ? TICK_MS : BLINK_MS2 / 2);
    }
    unblock() {
      if (this.unblockAt === null || this.host.steady() < this.unblockAt)
        return;
      this.unblockAt = null;
      this.reins.blocked = false;
    }
    watchClock() {
      if (!this.jumps.jumped(this.host.now(), this.host.steady()))
        return;
      if (this.order)
        this.order = { ...this.order, offset: null };
      this.send({ k: "jump" });
    }
    observe() {
      const { reins } = this;
      const now = this.host.steady();
      const look = this.site.look();
      if (look.ad && !this.look.ad)
        this.takeBackPause("ad");
      this.look = look;
      this.hasPlayer ||= look.video !== null || look.canStart || look.ad || look.failed === true;
      if (!look.failed)
        this.restartedAt = -Infinity;
      reins.useSeconds(look.seconds);
      if (look.video !== reins.video && (look.video || !look.ad))
        this.adopt(look.video);
      this.works = !look.failed && (this.works || look.ad || reins.isReady);
      if (look.ad || !reins.isReady)
        this.disturbedAt = now;
      this.pace.watch(reins.isReady, now);
      this.noticeFirstFrames(now);
      if (reins.isToggledByOther())
        this.toggled(reins.video.paused);
      else
        this.undecided = null;
      if (reins.video)
        this.noticeSpeed(now);
      if (reins.video && !reins.video.seeking)
        reins.remember();
    }
    noticeFirstFrames(now) {
      const { reins } = this;
      const { video, startedByHand } = reins;
      if (!video || reins.moved || video.paused && reins.paused || video.seeking || this.look.ad)
        return;
      const passed = video.currentTime - reins.known.second;
      if (passed < 0.02)
        return;
      reins.moved = true;
      const at = now - Math.min(passed * 1000, TICK_MS);
      if (startedByHand !== null && at - startedByHand < QUICK_START_MS)
        return;
      reins.noteChange({ at, wasMoving: false, first: startedByHand === null });
    }
    adopt(video) {
      this.forgetVideo();
      this.startOver(video);
      if (!video)
        return;
      const listeners = [
        ...WATCHED.map((type) => [type, () => this.poke()]),
        ["play", () => {
          if (!this.reins.claimStart() && video.paused && this.unanswered())
            this.toggled(false);
          this.poke();
        }],
        ["seeking", () => this.sought()],
        ["emptied", () => {
          this.startOver(video);
          this.poke();
        }]
      ];
      for (const [type, listener] of listeners)
        video.addEventListener(type, listener);
      this.forgetVideo = () => {
        for (const [type, listener] of listeners)
          video.removeEventListener(type, listener);
      };
    }
    startOver(video) {
      const now = this.host.steady();
      this.takeBackPause("episode");
      if (video)
        this.number++;
      this.reins.take(video);
      this.pace.startOver(now);
      this.works = false;
      this.handSeekAt = null;
      this.undecided = null;
      this.touchedAtZero = false;
      this.disturbedAt = this.bornAt = now;
    }
    takeBackPause(because) {
      const { pause } = this;
      const room = this.room();
      if (!pause || pause.byHand && because === "ad")
        return;
      this.pause = null;
      if (!room || room.playing || this.host.steady() - pause.at > TAKE_BACK_MS)
        return;
      if (Math.abs(room.last.play - pause.stamp) > 50 || room.sel !== pause.sel && room.author !== this.order.me)
        return;
      this.log("take-back-pause", { because });
      this.press({ do: "play", go: false });
    }
    toggled(paused) {
      const { reins, look } = this;
      const now = this.host.steady();
      const video = reins.video;
      const last = this.lastHand(HAND_MS);
      const hand = this.unanswered() ?? (last?.spent ? null : last);
      const waiting = this.undecided !== null;
      this.undecided ??= now;
      if (paused && hand && now - hand.at < (hand.down ? HOLD_MS : waiting ? RELEASE_MS : 0))
        return;
      const atEnd = paused && (video.ended || reins.duration - reins.position < 0.3);
      const over = !video.isConnected || look.ad || atEnd;
      const roomPlays = this.room()?.playing ?? false;
      const verdict = judgeToggle({
        paused,
        hand,
        now,
        calmMs: this.calmMs(),
        ready: reins.isReady,
        over,
        moved: reins.moved,
        changes: reins.changes,
        roomPlays,
        seemedMoving: hand !== null && reins.seemedMoving(hand.at)
      });
      if (!hand && verdict !== "site" && now - this.undecided < BLINK_MS2)
        return;
      this.undecided = null;
      reins.paused = video.paused;
      this.log("toggled", { paused, verdict, hand: hand !== null });
      if (hand)
        hand.spent = true;
      if (!paused && verdict === "play")
        reins.startedByHand = now;
      if (verdict === "site") {
        if (!paused)
          reins.siteStartedAt = now;
        else if (roomPlays && !over)
          reins.stalledAt = now;
        this.disturbedAt = now;
        this.fights.push(now);
        return;
      }
      this.fights = [];
      if (verdict === "play") {
        if (video.paused)
          reins.stalledAt = now;
        this.startFromSeen();
        this.press({ do: "play", go: reins.isReady });
      } else if (verdict === "pause") {
        reins.stalledAt = null;
        this.pause = { at: now, stamp: this.serverNow(), byHand: hand !== null, sel: this.room()?.sel ?? 0 };
        this.press({ do: "pause", position: this.second() });
      }
    }
    startFromSeen() {
      const room = this.room();
      if (!room || room.playing)
        return;
      const second = positionAt(room, this.serverNow());
      if (this.reins.nearest(second) !== second)
        this.press({ do: "seek", to: this.second(), sel: room.sel, loading: false });
    }
    sought() {
      const { reins } = this;
      const { known } = reins;
      const now = this.host.steady();
      const video = reins.video;
      const loading = this.pace.unreadySince !== null;
      const passed = reins.paused || loading ? 0 : (now - known.at) / 1000 * video.playbackRate;
      const distance = video.currentTime - known.second - passed;
      reins.remember();
      reins.noteSeek();
      if (reins.isOurSeek())
        return this.poke();
      const hand = this.lastHand(SEEK_HAND_MS);
      const verdict = judgeSeek({ hand, now, distance, loading, calmMs: this.calmMs(), ad: this.look.ad });
      if (verdict !== "human") {
        this.log("site-seek", { to: round(reins.position), verdict });
        if (verdict === "gap")
          reins.noteGap(known.second);
        this.disturbedAt = now;
        return this.poke();
      }
      if (hand)
        hand.sought = true;
      this.pace.sought(now, !reins.paused && reins.isHot(reins.position));
      this.handSeekAt = now;
      this.poke();
    }
    finishHandSeek() {
      const now = this.host.steady();
      if (this.handSeekAt === null || now - this.handSeekAt < SEEK_QUIET_MS || this.hands.recent(now, 0)?.down)
        return;
      this.handSeekAt = null;
      this.disturbedAt = now;
      const second = this.second();
      const loading = !this.reins.isReady;
      if (loading)
        this.pace.admitLoading();
      if (second !== null)
        this.press({ do: "seek", to: second, sel: this.room()?.sel ?? 0, loading });
    }
    noticeSpeed(now) {
      const { reins } = this;
      const touched = this.touchedAtZero || this.lastHand(SEEK_HAND_MS) !== null;
      this.touchedAtZero = touched && reins.video.playbackRate === 0;
      const speed = reins.foreignSpeed();
      if (speed === null)
        return;
      const human = touched && reins.moved && now - this.bornAt > SPEED_SETTLED_MS;
      this.log("speed", { speed, human });
      if (!human)
        this.fights.push(now);
      else if (speed >= LIMITS.speedMin && speed <= LIMITS.speedMax)
        this.press({ do: "speed", value: speed });
    }
    unanswered() {
      return this.hands.unanswered(Math.max(this.host.steady() - ANSWER_MS, this.bornAt));
    }
    lastHand(within) {
      const hand = this.hands.recent(this.host.steady(), within);
      return hand && hand.at >= this.bornAt ? hand : null;
    }
    calmMs() {
      return this.host.steady() - Math.max(this.disturbedAt, this.reins.touchedAt);
    }
    startPressed() {
      this.starts = { count: 1, at: this.host.steady() };
      this.started = true;
      this.reins.startedByHand = this.starts.at;
      this.press({ do: "play", go: false });
      this.poke();
    }
    press(deed) {
      const press = { n: ++this.presses, at: this.host.now(), deed };
      this.unseen.push(press);
      this.send({ k: "press", ...press });
    }
    room() {
      const { order, offset } = this;
      if (!order?.room)
        return null;
      return this.unseen.reduce((room, { deed, at }) => applyDeed(room, deed, order.me, at + offset, at + offset), order.room);
    }
    startIfNeeded() {
      const now = this.host.steady();
      if (!this.look.canStart || this.look.ad || !this.order?.follow || !this.room()?.playing)
        return;
      if (this.starts.count >= START_TRIES || now - this.starts.at < START_RETRY_MS)
        return;
      this.starts = { count: this.starts.count + 1, at: now };
      this.started = true;
      this.reins.startedByHand = null;
      this.log("press-start", { count: this.starts.count });
      this.site.pressStart();
    }
    steer() {
      const { reins, order } = this;
      const room = this.room();
      if (!room || !order?.follow || !reins.video || this.look.ad || order.offset === null)
        return null;
      if (this.handSeekAt !== null || this.undecided !== null || Number.isNaN(reins.duration))
        return null;
      if (this.isTiredOfFighting() || room.playing && order.lead)
        return null;
      const now = this.host.steady();
      const hand = this.hands.recent(now, RELEASE_MS);
      if (hand && now - hand.at < (hand.down ? HOLD_MS : RELEASE_MS))
        return RELEASE_MS;
      return this.follower.follow(room, order.me, this.serverNow());
    }
    isTiredOfFighting() {
      const now = this.host.steady();
      this.fights = this.fights.filter((at) => now - at < FIGHTS_WINDOW_MS);
      return this.fights.length > FIGHTS_MAX && now - this.fights.at(-1) < FIGHTS_REST_MS;
    }
    report() {
      if (!this.hasPlayer)
        return;
      const { reins } = this;
      const now = this.host.steady();
      const mode = this.mode();
      const room = this.room();
      const second = this.second();
      const comparable = room && second !== null && this.order.follow && (mode === "moving" || mode === "still");
      const report = {
        video: this.number,
        mode,
        position: second,
        at: this.host.now(),
        duration: reins.duration > 0 && Number.isFinite(reins.duration) ? round(reins.duration) : null,
        drift: comparable ? second - positionAt(room, this.serverNow()) : null,
        works: this.works,
        failed: this.look.failed === true && now - this.restartedAt > RESTART_LIMIT_MS,
        moved: reins.moved,
        started: this.started,
        ending: this.isEnding(),
        hidden: this.senses.isHidden(),
        place: this.senses.frame() ?? { area: this.area(), order: [] }
      };
      const { position: _, at: __, drift: ___, ...facts } = report;
      const key = JSON.stringify(facts);
      if (key === this.sent.key && now - this.sent.at < (mode === "moving" ? REPORT_MS : REPORT_STILL_MS))
        return;
      this.sent = { key, at: now };
      this.send({ k: "player", report });
    }
    mode() {
      const { reins, look } = this;
      const { video } = reins;
      if (look.ad)
        return "ad";
      if (look.canStart && this.starts.count === 0)
        return "idle";
      if (!video || Number.isNaN(reins.duration))
        return "loading";
      if (reins.blocked)
        return "blocked";
      if (video.ended)
        return "still";
      if (!reins.isReady)
        return video.paused || this.pace.isLoading(this.host.steady()) ? "loading" : "moving";
      if (!video.paused)
        return "moving";
      const room = this.room();
      if (!room || !this.order.follow)
        return "still";
      if (room.playing && this.order.lead)
        return "loading";
      return Math.abs(reins.position - reins.nearest(positionAt(room, this.serverNow()))) < 0.3 ? "still" : "loading";
    }
    isEnding() {
      const { position, duration } = this.reins;
      return position >= (this.look.credits ?? duration - CREDITS_S) - 3;
    }
    second() {
      const { video, position } = this.reins;
      return video && Number.isFinite(position) ? round(Math.min(position, LIMITS.positionSeconds)) : null;
    }
    area() {
      const size = this.reins.video?.getBoundingClientRect?.();
      return size ? Math.round(size.width * size.height) : 0;
    }
    serverNow() {
      return this.host.now() + this.offset;
    }
  }

  // src/sync/extension/content.ts
  function startPage(parts) {
    const desk = new Desk(parts.host ?? browserHost, (message) => script.send(message));
    const script = new Script(parts, parts.page, desk);
    return { panel: desk, stop: () => script.stop() };
  }
  function startFrame(parts) {
    const script = new Script(parts);
    return { stop: () => script.stop() };
  }
  var RECONNECTS_MAX = 5;
  var RECONNECTS_WINDOW_MS = 1e4;
  var RECONNECT_LATER_MS = 1000;
  var GESTURE_GAP_MS = 200;

  class Script {
    parts;
    page;
    desk;
    host;
    senses;
    channel;
    stops;
    attending = null;
    player = null;
    answered = false;
    logging = false;
    told = { film: "", menu: "" };
    gestureAt = -Infinity;
    connects = [];
    retry = () => {};
    constructor(parts, page, desk) {
      this.parts = parts;
      this.page = page;
      this.desk = desk;
      this.host = parts.host ?? browserHost;
      this.senses = parts.senses ?? pageSenses();
      this.channel = new Channel(parts.connect, {
        open: () => this.introduce(),
        message: (message) => this.hear(message),
        lost: () => this.reconnect()
      });
      this.stops = [this.senses.onReturn(() => this.channel.renew())];
      if (!page)
        this.stops.push(this.senses.onCall(() => this.channel.connect()));
      this.channel.connect();
    }
    send = (message) => this.channel.send(message);
    log = (what, why) => {
      if (this.logging)
        this.send({ k: "log", what, why });
    };
    stop() {
      this.rest();
      this.retry();
      this.stops.forEach((stop) => stop());
      this.channel.close();
    }
    introduce() {
      this.connects.push(this.host.steady());
      this.answered = false;
      this.told = { film: "", menu: "" };
      this.send({ k: "hello", top: this.page !== undefined, menu: this.parts.menu !== undefined });
      this.desk?.tellSnow();
      if (!this.attending)
        return;
      this.tellFilm();
      this.tellMenu();
      this.player?.repeat();
    }
    reconnect() {
      this.retry();
      if (this.answered && !this.attending)
        return;
      const now = this.host.steady();
      this.connects = this.connects.filter((at) => now - at < RECONNECTS_WINDOW_MS);
      if (this.connects.length < RECONNECTS_MAX)
        this.channel.connect();
      if (!this.channel.isOpen)
        this.retry = this.host.after(RECONNECT_LATER_MS, () => this.channel.connect());
    }
    hear(message) {
      switch (message.k) {
        case "state":
          this.answered = true;
          this.logging = message.log;
          if (message.inRoom)
            this.attend();
          else
            this.rest();
          return;
        case "order":
          return this.player?.obey(message.order);
        case "tick":
          return this.player?.poke();
        case "restart":
          return this.player?.restart();
        case "gesture":
          return this.player?.unblockSoon();
        case "choose":
          return this.choose(message.part, message.key);
        case "open":
          return this.page?.open(message.url);
        case "view":
          return this.desk?.show(message.view);
        case "answer":
          return this.desk?.hear(message.id, message.answer);
        case "snowball":
          return this.desk?.hit(message.from);
      }
    }
    attend() {
      if (this.attending)
        return;
      const { menu, player } = this.parts;
      this.attending = [
        this.page?.onChange(() => this.tellFilm()),
        menu?.onChange(() => this.tellMenu()),
        menu?.onPick((part, item) => this.picked(part, item)),
        this.senses.onGesture(({ kind }) => kind !== "up" && this.tellGesture())
      ];
      if (this.page)
        this.senses.callFrames();
      this.tellFilm();
      this.tellMenu();
      if (player)
        this.player = new PlayerAgent(this.host, player, this.senses, this.send, this.log);
    }
    rest() {
      this.attending?.forEach((stop) => stop?.());
      this.attending = null;
      this.player?.stop();
      this.player = null;
    }
    tellFilm() {
      if (!this.page)
        return;
      const film = fitFilm(this.page.film());
      const text = JSON.stringify(film);
      if (text !== this.told.film)
        this.send({ k: "film", film });
      this.told.film = text;
    }
    tellMenu() {
      if (!this.parts.menu)
        return;
      const look = fitMenu(this.parts.menu.look());
      const text = JSON.stringify(look);
      if (text !== this.told.menu)
        this.send({ k: "menu", look });
      this.told.menu = text;
    }
    tellGesture() {
      const now = this.host.steady();
      if (now - this.gestureAt < GESTURE_GAP_MS)
        return;
      this.gestureAt = now;
      this.send({ k: "gesture" });
    }
    picked(part, item) {
      this.send({ k: "pick", part, item: fitItem(item), at: this.host.now() });
      this.host.after(0, () => this.attending && this.tellMenu());
    }
    choose(part, key) {
      const { menu } = this.parts;
      if (!menu)
        return;
      const look = menu.look();
      const late = part !== "episode" && !look.settled;
      if (!late && look[part]?.chosen?.key !== key)
        menu.press(part, key);
      this.tellMenu();
    }
  }

  // src/ui/mount.tsx
  var import_client = __toESM(require_client(), 1);

  // src/ui/components/panel-root.tsx
  var import_react14 = __toESM(require_react(), 1);

  // src/shared/build.ts
  var BUILD_VERSION = "3.1.1";

  // src/ui/components/confirm-dialog.tsx
  var import_react2 = __toESM(require_react(), 1);

  // src/ui/context.ts
  var import_react = __toESM(require_react(), 1);
  var PanelContext = import_react.createContext(null);
  function usePanel() {
    const deps = import_react.useContext(PanelContext);
    if (deps === null)
      throw new Error("[Mirix] панель отрисована вне PanelContext");
    return deps;
  }

  // src/shared/lang.ts
  var known2 = [chrome.i18n.getUILanguage(), ...navigator.languages];
  var LANG = known2.some((name) => /^ru\b/iu.test(name)) ? "ru" : "en";

  // src/words/en.ts
  var en = {
    guest: "Guest",
    pill: "Mirix Together: click to open, drag to move",
    icon: {
      open: "Mirix Together: open the panel",
      allow: "Mirix Together: click to allow access to Kinopoisk"
    },
    status: {
      creating: "creating a room…",
      joining: "joining…",
      online: "in a room",
      lost: "reconnecting…",
      connecting: "returning…",
      out: "not in a room"
    },
    enter: {
      name: "Your name",
      create: "Create a room",
      code: "code",
      join: "Join",
      mute: "don’t show on this site",
      unmute: "show on this site again"
    },
    refused: {
      noRoom: "Room not found or expired",
      full: "The room is full",
      badCode: "A code has 6 characters, like QWE234",
      badName: "Enter your name",
      busy: ["Too many attempts", "wait a little"],
      version: ["The extension is out of date", "update it"],
      offline: ["The server is not responding", "try again"],
      notNow: ["Something went wrong", "try again"],
      kicked: "You were removed from the room",
      autoplay: ["The browser blocked autoplay", "click the player, then it will go on by itself"]
    },
    room: {
      copy: "Copy the code",
      copied: "copied!",
      notCopied: "failed",
      share: "send the code to a friend who has this extension",
      leave: "Leave the room",
      episode: (label) => label.replace(/^(.+) серия$/u, "Episode $1")
    },
    person: {
      you: "you",
      rename: "Change name",
      ping: "Ping to the server",
      ms: "ms",
      kick: (name) => `Remove ${name}`,
      state: {
        offline: "offline",
        away: "not at the player",
        other: "on another page",
        off: "video not started",
        pick: "choosing a video",
        ad: "ad break",
        buff: "loading the video",
        play: "watching",
        pause: "paused"
      }
    },
    newYear: {
      on: "Turn on the New Year look",
      off: "Turn off the New Year look",
      toss: "Throw a snowball",
      tossAt: (name) => `Throw a snowball at ${name}`,
      hit: (name) => `Snowball from ${name}`
    },
    ask: {
      title: "Please confirm",
      cancel: "Cancel",
      leaveTitle: "Leave the room?",
      leave: "Are you sure you want to leave the room?",
      leaveOk: "Leave",
      kick: (name) => `Remove ${name} from the room?`,
      kickOk: "Remove",
      mute: (site) => `Stop showing Mirix Together on ${site}? You can bring it back with the extension icon in the browser toolbar.`,
      muteOk: "Don’t show"
    },
    apart: {
      goTo: (site) => `Go to ${site}`,
      goHere: "Go to this video",
      left: "You opened another video",
      shareThis: "Watch this one together",
      back: "Back to the room",
      otherFilm: "The room is watching another video",
      friendWatches: (title) => `Your friend is watching: ${title}`,
      stay: "Stay here",
      shareMine: "Watch my video together",
      otherEpisode: "The room is watching another episode",
      roomWatches: (label) => `The room is watching: ${label}`,
      pickYourself: "could not switch by itself, choose this episode and dub in the player",
      noPlayer: ["No player has started", "try another player on the page"],
      noAccess: (site) => `No access to the player on ${site}`,
      allow: "click the Mirix Together icon in the browser toolbar and allow access, the page will reload",
      intro: ["An ad or an intro is playing", "sync starts together with the episode"]
    },
    sync: {
      waitAd: (name) => `waiting for ${name} to finish an ad`,
      waitLoading: (name) => `waiting for ${name} to load the video`,
      waitPress: (name) => `waiting for ${name} to click the player`,
      adLeft: (seconds) => `ad, ${seconds}s left, then sync goes on`,
      ad: "ad, then sync goes on",
      adInPlayer: "ad in the player, then sync goes on",
      syncing: "syncing…",
      bySpeed: (seconds) => `catching up by speed (${seconds}s)`,
      bySeek: "catching up by seeking…",
      noPage: "open a page with a video",
      noAccess: (site) => `no access to the player (${site})`,
      noVideo: "waiting for a video in the player…",
      offline: "offline, returning to the room…",
      yourChoice: "waiting for your choice in the player",
      yourPress: "waiting for you to click the player",
      loading: "loading the video…",
      alone: "only you are in the room now",
      together: "in sync",
      paused: "paused",
      drift: (state, seconds) => `${state} (±${seconds}s)`,
      ended: "the episode is over",
      otherVideo: "you are watching another video"
    },
    access: {
      page: "Mirix Together: access to sites",
      title: "One step left, allow access",
      why: "Firefox does not give extensions access to sites at installation, you confirm it yourself. Until then the watch party button will not appear on pages.",
      kinopoisk: "Allow on Kinopoisk",
      all: "Allow on all sites (anime, series)",
      whyAll: "“All sites” is needed where the player lives in a nested frame (animego, yummyanime and the like): its address is not known in advance.",
      checking: "Checking access…",
      allGiven: "Access to all sites is given, you can watch together anywhere.",
      kinopoiskGiven: "Access to Kinopoisk is given. Anime sites need access to all sites.",
      none: "No access yet, the extension stays silent on pages.",
      refused: "Access was not given, the extension will not work without it.",
      failed: (error) => `The request failed: ${error}`
    }
  };

  // src/words/ru.ts
  var ru = {
    guest: "Гость",
    pill: "Mirix Together — открыть панель, перетащить за иконку",
    icon: {
      open: "Mirix Together — открыть панель",
      allow: "Mirix Together: нажми, чтобы разрешить доступ к Кинопоиску"
    },
    status: {
      creating: "создаю комнату…",
      joining: "вхожу…",
      online: "в комнате",
      lost: "переподключение…",
      connecting: "возвращаюсь…",
      out: "не в комнате"
    },
    enter: {
      name: "Твоё имя",
      create: "Создать комнату",
      code: "код",
      join: "Войти",
      mute: "не показывать на этом сайте",
      unmute: "снова показывать на этом сайте"
    },
    refused: {
      noRoom: "Комната не найдена или истекла",
      full: "Комната переполнена",
      badCode: "Код из 6 букв и цифр, например QWE234",
      badName: "Впиши имя",
      busy: ["Слишком часто", "подожди немного"],
      version: ["Расширение устарело", "обнови его"],
      offline: ["Сервер не отвечает", "попробуй ещё раз"],
      notNow: ["Что-то пошло не так", "попробуй ещё раз"],
      kicked: "Тебя исключили из комнаты",
      autoplay: ["Браузер заблокировал автозапуск", "нажми на плеер, дальше пойдёт само"]
    },
    room: {
      copy: "Скопировать код",
      copied: "скопировано!",
      notCopied: "не удалось",
      share: "отправь код другу — он вводит его в этом же расширении",
      leave: "Выйти из комнаты",
      episode: (label) => label
    },
    person: {
      you: "ты",
      rename: "Сменить имя",
      ping: "Пинг до сервера",
      ms: "мс",
      kick: (name) => `Исключить ${name}`,
      state: {
        offline: "нет связи",
        away: "не у плеера",
        other: "на другой странице",
        off: "видео не запущено",
        pick: "выбирает видео",
        ad: "реклама",
        buff: "грузит видео",
        play: "смотрит",
        pause: "на паузе"
      }
    },
    newYear: {
      on: "Включить новогодний вид",
      off: "Выключить новогодний вид",
      toss: "Бросить снежок",
      tossAt: (name) => `Бросить снежок, ${name}`,
      hit: (name) => `${name} кидает снежок`
    },
    ask: {
      title: "Предупреждение",
      cancel: "Отмена",
      leaveTitle: "Выйти из комнаты?",
      leave: "Вы уверены, что хотите покинуть комнату?",
      leaveOk: "Покинуть",
      kick: (name) => `Вы уверены, что хотите исключить участника ${name}?`,
      kickOk: "Исключить",
      mute: (site) => `Больше не показывать Mirix Together на ${site}? Вернуть можно иконкой расширения в панели браузера.`,
      muteOk: "Не показывать"
    },
    apart: {
      goTo: (site) => `Перейти на ${site}`,
      goHere: "Перейти к этому видео",
      left: "Ты открыл другое видео",
      shareThis: "Смотреть это вместе",
      back: "Вернуться к комнате",
      otherFilm: "В комнате смотрят другое видео",
      friendWatches: (title) => `Друг смотрит: ${title}`,
      stay: "Остаться здесь",
      shareMine: "Смотреть моё видео вместе",
      otherEpisode: "В комнате смотрят другую серию",
      roomWatches: (label) => `В комнате смотрят: ${label}`,
      pickYourself: "не смог переключить сам — выбери эту серию и озвучку в плеере вручную",
      noPlayer: ["Ни один плеер не запустился", "попробуй выбрать другой плеер на странице вручную"],
      noAccess: (site) => `Плеер на ${site} — нет доступа`,
      allow: "нажми иконку Mirix Together в панели Chrome (справа от адресной строки) и разреши доступ — страница перезагрузится",
      intro: ["Идёт реклама или заставка", "синхронизация включится, как только пойдёт серия"]
    },
    sync: {
      waitAd: (name) => `ждём, пока ${name} досмотрит рекламу`,
      waitLoading: (name) => `ждём, пока ${name} догрузит видео`,
      waitPress: (name) => `ждём, пока ${name} нажмёт на плеер`,
      adLeft: (seconds) => `реклама, ещё ${seconds}с — синхра продолжится после неё`,
      ad: "реклама — синхра продолжится после неё",
      adInPlayer: "реклама в плеере — синхра продолжится после неё",
      syncing: "синхронизируюсь…",
      bySpeed: (seconds) => `подтягиваю скоростью (${seconds}с)`,
      bySeek: "догоняю перемоткой…",
      noPage: "открой страницу с видео",
      noAccess: (site) => `нет доступа к плееру (${site})`,
      noVideo: "жду видео в плеере…",
      offline: "нет связи, возвращаюсь в комнату…",
      yourChoice: "жду твой выбор в плеере",
      yourPress: "жду нажатия на плеер",
      loading: "грузится видео…",
      alone: "сейчас в комнате только ты",
      together: "синхронно",
      paused: "пауза",
      drift: (state, seconds) => `${state} (±${seconds}с)`,
      ended: "серия закончилась",
      otherVideo: "ты смотришь другое видео"
    },
    access: {
      page: "Mirix Together — доступ к сайтам",
      title: "Осталось разрешить доступ",
      why: "Firefox не выдаёт расширениям доступ к сайтам при установке — его подтверждает человек. Пока доступа нет, кнопка совместного просмотра на странице не появится.",
      kinopoisk: "Разрешить на Кинопоиске",
      all: "Разрешить на всех сайтах (аниме, сериалы)",
      whyAll: "«Все сайты» нужны для площадок, где плеер лежит во вложенном фрейме (animego, yummyanime и подобные): их адреса заранее не известны.",
      checking: "Проверяю текущий доступ…",
      allGiven: "Доступ выдан на все сайты — можно смотреть вместе где угодно.",
      kinopoiskGiven: "Доступ к Кинопоиску выдан. Для аниме-сайтов нужен доступ ко всем сайтам.",
      none: "Доступа пока нет — расширение на страницах молчит.",
      refused: "Доступ не выдан — без него расширение работать не будет.",
      failed: (error) => `Запрос не прошёл: ${error}`
    }
  };

  // src/words/index.ts
  var ALL = { ru, en };
  var words = ALL[LANG];

  // src/ui/components/confirm-dialog.tsx
  var jsx_runtime = __toESM(require_jsx_runtime(), 1);
  function ConfirmDialog() {
    const { panel } = usePanel();
    const request = panel.dialog;
    const confirmRef = import_react2.useRef(null);
    const asked = import_react2.useRef(request);
    if (request !== null)
      asked.current = request;
    const shown = asked.current;
    import_react2.useEffect(() => {
      if (request === null)
        return;
      confirmRef.current?.focus();
      const onKeyDown = (e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          const swallowKeyUp = (up) => {
            if (up.key !== "Escape")
              return;
            up.stopPropagation();
            document.removeEventListener("keyup", swallowKeyUp, { capture: true });
          };
          document.addEventListener("keyup", swallowKeyUp, { capture: true });
          setTimeout(() => document.removeEventListener("keyup", swallowKeyUp, { capture: true }), 1000);
          panel.closeDialog();
        }
      };
      document.addEventListener("keydown", onKeyDown, { capture: true });
      return () => document.removeEventListener("keydown", onKeyDown, { capture: true });
    }, [request, panel]);
    return /* @__PURE__ */ jsx_runtime.jsxs("div", {
      className: request === null ? "dialog" : "dialog open",
      role: "dialog",
      "aria-modal": "true",
      "aria-hidden": request === null,
      children: [
        /* @__PURE__ */ jsx_runtime.jsx("h3", {
          children: shown?.title ?? words.ask.title
        }),
        /* @__PURE__ */ jsx_runtime.jsx("p", {
          children: shown?.text
        }),
        /* @__PURE__ */ jsx_runtime.jsxs("div", {
          className: "row",
          children: [
            /* @__PURE__ */ jsx_runtime.jsx("button", {
              className: "secondary",
              onClick: () => panel.closeDialog(),
              children: words.ask.cancel
            }),
            /* @__PURE__ */ jsx_runtime.jsx("button", {
              ref: confirmRef,
              className: shown?.danger ? "danger" : "",
              onClick: () => panel.acceptDialog(),
              children: shown?.okLabel
            })
          ]
        })
      ]
    });
  }

  // src/ui/components/join-view.tsx
  var import_react3 = __toESM(require_react(), 1);

  // src/ui/texts.ts
  var MAX_NAME_LENGTH = 24;
  var { refused } = words;
  var note = ([title, text]) => ({ title, text });
  var REFUSED = {
    "no-room": { title: refused.noRoom, field: "code" },
    full: { title: refused.full, field: "code" },
    "bad-code": { title: refused.badCode, field: "code" },
    "bad-name": { title: refused.badName },
    busy: note(refused.busy),
    version: note(refused.version),
    offline: note(refused.offline),
    "not-now": note(refused.notNow)
  };
  var GONE = {
    kicked: { title: refused.kicked },
    "no-room": REFUSED["no-room"],
    version: REFUSED.version
  };
  var AUTOPLAY_HINT = note(refused.autoplay);

  // src/ui/components/note.tsx
  var jsx_runtime2 = __toESM(require_jsx_runtime(), 1);
  function WarnIcon({ size = 18 }) {
    return /* @__PURE__ */ jsx_runtime2.jsxs("svg", {
      className: "warn",
      width: size,
      height: size,
      viewBox: "0 0 18 18",
      "aria-hidden": "true",
      children: [
        /* @__PURE__ */ jsx_runtime2.jsx("circle", {
          cx: "9",
          cy: "9",
          r: "8",
          fill: "currentColor"
        }),
        /* @__PURE__ */ jsx_runtime2.jsx("path", {
          d: "M9 4.9v4.8M9 12.7h.01",
          stroke: "#1c1b22",
          strokeWidth: "1.9",
          strokeLinecap: "round",
          fill: "none"
        })
      ]
    });
  }
  function NoteCard({ className, note: { title, text, calm = false } }) {
    return /* @__PURE__ */ jsx_runtime2.jsxs("div", {
      className: calm ? `note calm ${className}` : `note ${className}`,
      role: "status",
      children: [
        /* @__PURE__ */ jsx_runtime2.jsx(WarnIcon, {}),
        /* @__PURE__ */ jsx_runtime2.jsxs("div", {
          children: [
            /* @__PURE__ */ jsx_runtime2.jsx("div", {
              children: title
            }),
            text === undefined ? null : /* @__PURE__ */ jsx_runtime2.jsx("div", {
              className: "muted",
              children: text
            })
          ]
        })
      ]
    });
  }

  // src/ui/components/join-view.tsx
  var jsx_runtime3 = __toESM(require_jsx_runtime(), 1);
  var SHAKE = [0, -7, 6, -4, 2, 0].map((x) => ({ translate: `${x}px` }));
  var SHAKE_MS = 360;
  function JoinView() {
    const { panel } = usePanel();
    const { refused } = panel;
    const nameRef = import_react3.useRef(null);
    const codeRef = import_react3.useRef(null);
    const joinRef = import_react3.useRef(null);
    import_react3.useEffect(() => {
      const input = nameRef.current;
      if (input === null)
        return;
      const root = typeof input.getRootNode === "function" ? input.getRootNode() : document;
      const active = "activeElement" in root ? root.activeElement : document.activeElement;
      if (active !== input && input.value !== panel.name) {
        input.value = panel.name === words.guest ? "" : panel.name;
      }
    }, [panel.name]);
    const badCode = refused?.field === "code";
    import_react3.useEffect(() => {
      if (!badCode)
        return;
      const input = codeRef.current;
      input?.focus();
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
        input?.animate(SHAKE, SHAKE_MS);
    }, [refused, badCode]);
    import_react3.useEffect(() => () => panel.forgive(), [panel]);
    const create = () => panel.create(nameRef.current?.value ?? "");
    const join = () => panel.join(codeRef.current?.value ?? "", nameRef.current?.value ?? "");
    return /* @__PURE__ */ jsx_runtime3.jsxs("div", {
      className: "view",
      children: [
        /* @__PURE__ */ jsx_runtime3.jsx("input", {
          ref: nameRef,
          maxLength: MAX_NAME_LENGTH,
          placeholder: words.enter.name
        }),
        /* @__PURE__ */ jsx_runtime3.jsx("button", {
          onClick: create,
          disabled: panel.joining,
          children: words.enter.create
        }),
        /* @__PURE__ */ jsx_runtime3.jsxs("div", {
          className: "row",
          children: [
            /* @__PURE__ */ jsx_runtime3.jsx("input", {
              ref: codeRef,
              maxLength: 6,
              placeholder: words.enter.code,
              "aria-invalid": badCode,
              onInput: () => panel.forgive(),
              onKeyDown: (e) => {
                if (e.key === "Enter")
                  joinRef.current?.click();
              }
            }),
            /* @__PURE__ */ jsx_runtime3.jsx("button", {
              ref: joinRef,
              className: "secondary",
              onClick: join,
              disabled: panel.joining,
              children: words.enter.join
            })
          ]
        }),
        refused !== null ? /* @__PURE__ */ jsx_runtime3.jsxs("div", {
          className: "error",
          role: "alert",
          children: [
            /* @__PURE__ */ jsx_runtime3.jsx(WarnIcon, {
              size: 14
            }),
            refused.text === undefined ? refused.title : `${refused.title}, ${refused.text}`
          ]
        }) : panel.muted ? /* @__PURE__ */ jsx_runtime3.jsx("button", {
          className: "mute",
          onClick: () => panel.unmuteSite(),
          children: words.enter.unmute
        }) : /* @__PURE__ */ jsx_runtime3.jsx("button", {
          className: "mute",
          onClick: () => panel.muteSite(),
          children: words.enter.mute
        })
      ]
    });
  }

  // src/ui/components/notices.tsx
  var import_react8 = __toESM(require_react(), 1);

  // src/ui/components/room-view.tsx
  var import_react7 = __toESM(require_react(), 1);

  // src/ui/components/presence-row.tsx
  var import_react6 = __toESM(require_react(), 1);

  // src/content/labels.ts
  var SERVICE_TAIL = /\s*\((?:\d+\s*(?:эп|сери)[^)]*|ошибка|error)\)\s*$/iu;
  function cleanLabel(raw) {
    return raw.replace(SERVICE_TAIL, "").trim();
  }
  function numberIn(text) {
    const found = /(\d{1,4})/u.exec(text ?? "");
    return found === null ? "" : String(Number(found[1]));
  }
  function episodeItem(episode, season = "") {
    return { key: season === "" ? episode : `${season}x${episode}`, label: `${episode} серия` };
  }
  function namedItem(label) {
    return { key: label.toLowerCase(), label };
  }
  function fmtTime(sec) {
    if (!Number.isFinite(sec) || sec < 0)
      return "–:––";
    const s = Math.floor(sec);
    const h = Math.floor(s / 3600);
    const m = Math.floor(s % 3600 / 60);
    const ss = String(s % 60).padStart(2, "0");
    return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
  }

  // src/ui/components/own-name.tsx
  var import_react4 = __toESM(require_react(), 1);
  var jsx_runtime4 = __toESM(require_jsx_runtime(), 1);
  function PencilIcon() {
    return /* @__PURE__ */ jsx_runtime4.jsx("svg", {
      width: "11",
      height: "11",
      viewBox: "0 0 11 11",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "1.1",
      strokeLinejoin: "round",
      "aria-hidden": "true",
      children: /* @__PURE__ */ jsx_runtime4.jsx("path", {
        d: "M7.6 1.5l1.9 1.9-5.7 5.7-2.4.5.5-2.4z"
      })
    });
  }
  function NameField({ name, onDone }) {
    const { panel } = usePanel();
    const field = import_react4.useRef(null);
    const done = import_react4.useRef(false);
    import_react4.useLayoutEffect(() => field.current?.select(), []);
    const finish = (typed) => {
      if (done.current)
        return;
      done.current = true;
      const next = typed.trim();
      if (next === "" || next === name)
        onDone();
      else
        panel.rename(next).then(onDone);
    };
    return /* @__PURE__ */ jsx_runtime4.jsx("input", {
      ref: field,
      className: "name-field",
      "aria-label": words.enter.name,
      maxLength: MAX_NAME_LENGTH,
      defaultValue: name,
      onBlur: (e) => {
        if (document.hasFocus())
          finish(e.currentTarget.value);
      },
      onKeyDown: (e) => {
        if (e.nativeEvent.isComposing)
          return;
        if (e.key === "Enter")
          finish(e.currentTarget.value);
        if (e.key === "Escape")
          finish(name);
      }
    });
  }
  function OwnName({ name }) {
    const [editing, setEditing] = import_react4.useState(false);
    if (editing)
      return /* @__PURE__ */ jsx_runtime4.jsx(NameField, {
        name,
        onDone: () => setEditing(false)
      });
    return /* @__PURE__ */ jsx_runtime4.jsxs("button", {
      className: "own-name",
      title: words.person.rename,
      onClick: () => setEditing(true),
      children: [
        /* @__PURE__ */ jsx_runtime4.jsxs("span", {
          className: "pname",
          children: [
            name,
            " (",
            words.person.you,
            ")"
          ]
        }),
        /* @__PURE__ */ jsx_runtime4.jsx(PencilIcon, {})
      ]
    });
  }

  // src/ui/new-year/snowball.tsx
  var import_react5 = __toESM(require_react(), 1);
  var jsx_runtime5 = __toESM(require_jsx_runtime(), 1);
  var BALL = "M-7 0a7 7 0 1 0 14 0a7 7 0 1 0 -14 0ZM2.5 -1a2.7 2.7 0 1 0 5.5 0a2.7 2.7 0 1 0 -5.5 0ZM.6 4.2a2.7 2.7 0 1 0 5.4 0a2.7 2.7 0 1 0 -5.4 0ZM-3.9 4.7a3.4 3.4 0 1 0 6.8 0a3.4 3.4 0 1 0 -6.8 0ZM-6.4 3.9a2.7 2.7 0 1 0 5.4 0a2.7 2.7 0 1 0 -5.4 0ZM-8 .8a2.9 2.9 0 1 0 5.9 0a2.9 2.9 0 1 0 -5.9 0ZM-6.7 -3.4a3.1 3.1 0 1 0 6.3 0a3.1 3.1 0 1 0 -6.3 0ZM-2.9 -5.3a2.8 2.8 0 1 0 5.7 0a2.8 2.8 0 1 0 -5.7 0ZM.2 -3.5a3.2 3.2 0 1 0 6.4 0a3.2 3.2 0 1 0 -6.4 0Z";
  function Ball() {
    return /* @__PURE__ */ jsx_runtime5.jsxs("svg", {
      width: "20",
      height: "20",
      viewBox: "-10 -10 20 20",
      "aria-hidden": "true",
      children: [
        /* @__PURE__ */ jsx_runtime5.jsx("path", {
          d: BALL,
          fill: "#9fb9e2",
          transform: "translate(.4 .9)"
        }),
        /* @__PURE__ */ jsx_runtime5.jsx("path", {
          d: BALL,
          fill: "#fff",
          transform: "translate(-.2 -.3) scale(.96)"
        }),
        /* @__PURE__ */ jsx_runtime5.jsx("path", {
          d: "M-1.5 4.6A5 5 0 0 0 4.6 -1.5",
          fill: "none",
          stroke: "#cfdff5",
          strokeWidth: "1.5",
          strokeLinecap: "round"
        })
      ]
    });
  }
  function Snowball({ person }) {
    const { panel } = usePanel();
    const button = import_react5.useRef(null);
    const way = import_react5.useRef(0);
    const { target } = panel;
    const toss = () => {
      const from = button.current?.getBoundingClientRect();
      const to = button.current?.parentElement?.querySelector(".ava")?.getBoundingClientRect();
      if (from === undefined || to === undefined)
        return;
      way.current = to.x + to.width / 2 - from.x - from.width / 2;
      panel.throwSnowball(person.id);
    };
    return /* @__PURE__ */ jsx_runtime5.jsxs(jsx_runtime5.Fragment, {
      children: [
        /* @__PURE__ */ jsx_runtime5.jsx("button", {
          ref: button,
          className: target === null ? "snowball" : "snowball thrown",
          title: words.newYear.toss,
          "aria-label": words.newYear.tossAt(person.name),
          disabled: target !== null,
          onClick: toss,
          children: /* @__PURE__ */ jsx_runtime5.jsx(Ball, {})
        }),
        target === person.id ? /* @__PURE__ */ jsx_runtime5.jsxs(jsx_runtime5.Fragment, {
          children: [
            /* @__PURE__ */ jsx_runtime5.jsx("span", {
              className: "flying",
              style: { "--way": `${way.current}px` },
              children: /* @__PURE__ */ jsx_runtime5.jsx(Ball, {})
            }),
            /* @__PURE__ */ jsx_runtime5.jsx("span", {
              className: "snowed",
              children: /* @__PURE__ */ jsx_runtime5.jsx(Ball, {})
            })
          ]
        }) : null
      ]
    });
  }

  // src/ui/components/presence-row.tsx
  var jsx_runtime6 = __toESM(require_jsx_runtime(), 1);
  var KIND = {
    moving: "play",
    still: "pause",
    idle: "off",
    blocked: "off",
    loading: "buff",
    ad: "ad",
    away: "other",
    stuck: "pick"
  };
  var PING_SLOW = 200;
  var PING_BAD = 500;
  function Ping({ ms }) {
    const bars = ms >= PING_BAD ? 1 : ms >= PING_SLOW ? 2 : 3;
    return /* @__PURE__ */ jsx_runtime6.jsxs("span", {
      className: `ping bars${bars}`,
      title: words.person.ping,
      children: [
        /* @__PURE__ */ jsx_runtime6.jsx("svg", {
          width: "10",
          height: "8",
          viewBox: "0 0 10 8",
          fill: "currentColor",
          "aria-hidden": "true",
          children: [3, 5.5, 8].map((height, i) => /* @__PURE__ */ jsx_runtime6.jsx("rect", {
            x: i * 3.75,
            y: 8 - height,
            width: "2.5",
            height,
            rx: ".8",
            opacity: i < bars ? 1 : 0.32
          }, height))
        }),
        Math.round(ms),
        " ",
        words.person.ms
      ]
    });
  }
  function PresenceRow({ person }) {
    const { panel, sync } = usePanel();
    const nowhere = person.mode === null || sync.view.watching === null;
    const kind = !person.online ? "offline" : nowhere ? "away" : KIND[person.mode ?? "away"];
    const stale = sync.view.link !== "online" && !person.me;
    const initial = (Array.from(person.name.trim())[0] ?? "?").toUpperCase();
    const known = import_react6.useRef(0);
    if (person.position !== null)
      known.current = person.position;
    const pos = known.current + (kind === "play" ? panel.sinceView() : 0);
    const atPlayer = kind !== "offline" && kind !== "away" && kind !== "other";
    const kick = () => {
      panel.confirm({
        text: words.ask.kick(person.name),
        okLabel: words.ask.kickOk,
        danger: true,
        action: () => panel.kick(person.id)
      });
    };
    return /* @__PURE__ */ jsx_runtime6.jsxs("div", {
      className: person.me ? "person me" : stale ? "person stale" : "person",
      children: [
        /* @__PURE__ */ jsx_runtime6.jsx("span", {
          className: "ava",
          children: initial
        }),
        /* @__PURE__ */ jsx_runtime6.jsxs("span", {
          className: "who",
          children: [
            person.me ? /* @__PURE__ */ jsx_runtime6.jsx(OwnName, {
              name: person.name
            }) : /* @__PURE__ */ jsx_runtime6.jsx("span", {
              className: "pname",
              title: person.name,
              children: person.name
            }),
            /* @__PURE__ */ jsx_runtime6.jsx("span", {
              className: `pstate ${kind}`,
              children: words.person.state[kind]
            })
          ]
        }),
        /* @__PURE__ */ jsx_runtime6.jsxs("span", {
          className: "nums",
          children: [
            atPlayer ? /* @__PURE__ */ jsx_runtime6.jsx("span", {
              className: "pmeta",
              children: fmtTime(pos)
            }) : null,
            person.ping === null || stale ? null : /* @__PURE__ */ jsx_runtime6.jsx(Ping, {
              ms: person.ping
            })
          ]
        }),
        person.me ? null : /* @__PURE__ */ jsx_runtime6.jsx("button", {
          className: "kick",
          title: words.person.kick(person.name),
          onClick: kick,
          children: /* @__PURE__ */ jsx_runtime6.jsx("svg", {
            width: "9",
            height: "9",
            viewBox: "0 0 10 10",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: "1.6",
            strokeLinecap: "round",
            "aria-hidden": "true",
            children: /* @__PURE__ */ jsx_runtime6.jsx("path", {
              d: "M1.5 1.5l7 7M8.5 1.5l-7 7"
            })
          })
        }),
        panel.festive && person.snow ? /* @__PURE__ */ jsx_runtime6.jsx(Snowball, {
          person
        }) : null
      ]
    });
  }

  // src/ui/glass/spring.ts
  var POINTS = 28;
  function spring(seconds, response = 0.36, damping = 0.8) {
    const speed = 2 * Math.PI / response;
    const swing = speed * Math.sqrt(1 - damping * damping);
    const at = (t) => 1 - Math.exp(-damping * speed * t) * (Math.cos(swing * t) + damping * speed / swing * Math.sin(swing * t));
    const points = Array.from({ length: POINTS }, (_, i) => at(seconds * i / (POINTS - 1)).toFixed(4));
    points[POINTS - 1] = "1";
    return `linear(${points.join(", ")})`;
  }

  // src/ui/glass/frames.ts
  var FRAMES = 24;
  var SETTLE_MS = 700;
  var SLOW_MS = 24;
  var WORTH = 0.8;
  var PLAIN = "data-plain";
  var restChecked = false;
  var measuring = false;
  var settled = false;
  function typicalFrame(running) {
    return new Promise((resolve) => {
      const gaps = [];
      let last = 0;
      const step = (now) => {
        if (!running())
          return resolve(null);
        if (last !== 0)
          gaps.push(now - last);
        last = now;
        if (gaps.length < FRAMES)
          requestAnimationFrame(step);
        else
          resolve(gaps.sort((a, b) => a - b)[FRAMES / 2] ?? null);
      };
      requestAnimationFrame(step);
    });
  }
  async function dropLensIfSlow(node, running) {
    if (settled || measuring)
      return;
    measuring = true;
    const root = node.getRootNode();
    const host = root instanceof ShadowRoot ? root.host : node;
    const bent = await typicalFrame(running);
    if (bent !== null && bent > SLOW_MS && !document.hidden) {
      host.setAttribute(PLAIN, "");
      const plain = await typicalFrame(running);
      settled = plain !== null;
      if (plain === null || plain > bent * WORTH)
        host.removeAttribute(PLAIN);
    }
    measuring = false;
  }
  async function dropLensIfSlowAtRest(host) {
    if (restChecked)
      return;
    restChecked = true;
    await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
    await dropLensIfSlow(host, () => true);
  }

  // src/ui/styles.ts
  var SMALLEST = 0.06;
  var GROW = `460ms ${spring(0.46)}`;
  var FLY = ".26s";
  var ROW = 48;
  var ROWS_SHOWN = 4;
  var PRESS = `380ms ${spring(0.38, 0.3, 0.6)}`;
  var FULL = "data-full";
  var PANEL_CSS = `
  :host { all: initial; }
  * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI Variable Text', 'Segoe UI', Roboto, sans-serif; -webkit-font-smoothing: antialiased; }
  .lenses { position: absolute; width: 0; height: 0; }
  /* Блик лежит сверху и снизу: свет в системе падает отвесно. Сдвинутая
     внутренняя тень даёт его сама, на скруглении она сходит на нет ровно так же,
     как у настоящего стекла. У системы есть ещё тёмная кромка по бокам, но поверх
     видео она читается как чужая серая полоска, поэтому её нет. */
  .glass {
    backdrop-filter: var(--lens, blur(20px) saturate(1.25) brightness(.62));
    -webkit-backdrop-filter: var(--lens, blur(20px) saturate(1.25) brightness(.62));
    box-shadow:
      inset 0 .5px 0 rgba(255, 255, 255, .25), inset 0 1px 0 rgba(255, 255, 255, .255),
      inset 0 -.5px 0 rgba(255, 255, 255, .25), inset 0 -1px 0 rgba(255, 255, 255, .255),
      inset 0 0 5px rgba(255, 255, 255, .10),
      0 8px 27px rgba(0, 0, 0, .17);
  }
  :host([${PLAIN}]) .glass {
    backdrop-filter: blur(20px) saturate(1.25) brightness(.62);
    -webkit-backdrop-filter: blur(20px) saturate(1.25) brightness(.62);
  }
  :host([${FULL}]) .glass { background: rgba(34, 32, 42, .6); }
  /* Обёртка нужна одному: прятать пилюлю и панель одним признаком. Своего
     бокса у неё быть не должно, поэтому display: contents — и заодно здесь
     нельзя заводить transform или filter: они создают containing block, и
     position: fixed у детей начнёт считаться от обёртки, а не от окна. */
  .overlay { display: contents; }
  .pill {
    position: fixed; z-index: 2147483647;
    width: 52px; height: 52px; border-radius: 26px;
    color: #fff; display: flex; align-items: center; justify-content: center;
    cursor: grab; user-select: none;
    touch-action: none;
    transition: opacity .18s ease, transform .18s ease;
  }
  .pill:active .face { scale: .88; transition: scale .09s ease-out; }
  /* will-change только на время переноса: готовая картинка едет как есть, без
     перерисовки на каждый кадр. Панели его ставит panel-root.tsx. */
  .pill.dragging { cursor: grabbing; will-change: transform; }
  /* Идёт просмотр и курсор стоит — уходим с глаз в ритме контролов плеера.
     Прячется вся накладка разом: панель привязана к пилюле и повисла бы в
     воздухе. Именно исчезаем, а не бледнеем — полупрозрачная кнопка съедает
     клик по кнопке сайта под ней ровно так же, как непрозрачная. */
  .overlay.idle .pill, .overlay.idle .panel {
    opacity: 0; pointer-events: none;
  }
  /* Тёмный тон только под лицом: на светлом видео жёлтый глаз без него теряется, а край стекла остаётся прозрачным. */
  .pill::before {
    content: ''; position: absolute; inset: 0; border-radius: inherit;
    background: radial-gradient(circle, rgba(52, 16, 90, .6) 42%, rgba(52, 16, 90, .18) 66%, transparent 72%);
  }
  .face { position: relative; width: 26px; height: 26px; fill: #fff; pointer-events: none; transition: scale ${PRESS}; }
  .face .friend { fill: #ffc02e; transition: fill .35s ease, opacity .35s ease; }
  .face.alone .friend { fill: #fff; opacity: .45; }
  .pill .dot {
    position: absolute; top: 3px; right: 3px; width: 10px; height: 10px;
    border-radius: 50%; background: #32d74b; display: none;
    box-shadow: 0 0 0 1.5px rgba(0, 0, 0, .35);
  }
  .pill.in-room .dot { display: block; }
  /* Закрытая панель остаётся в раскладке невидимой: так её высота известна
     заранее, и линза готова до первого открытия. Вырастает она из пилюли, точку
     роста ставит pill-place.ts. */
  .panel {
    position: fixed; z-index: 2147483646;
    width: 330px; color: #fff; border-radius: 26px;
    font-size: 13px; line-height: 1.35; padding: 0;
    display: flex; flex-direction: column;
    /* Прокрутка вынесена в .panel-body, чтобы .dialog (position: absolute; inset: 0)
       всегда перекрывал видимую часть панели, даже если список прокручен вниз. */
    max-height: calc(100vh - 24px); overflow: hidden;
    /* Гаснет, только когда уже спряталось под кнопку. */
    visibility: hidden; opacity: 0; pointer-events: none; transform: scale(${SMALLEST});
    transition: transform ${FLY} cubic-bezier(.55, 0, .65, 1), opacity .05s linear .2s, visibility 0s ${FLY};
  }
  .panel.open {
    visibility: visible; opacity: 1; pointer-events: auto; transform: none;
    transition: opacity .06s linear, transform ${GROW};
  }
  .overlay.idle .panel.open { transition: opacity .18s ease; }
  /* Подготовка стекла, см. glass/warm.ts. */
  .copy { position: fixed; z-index: 2147483646; opacity: .01; pointer-events: none; }
  .panel.warm { visibility: visible; opacity: .01; transform: none; transition: none; }
  .panel-body {
    padding: 16px; display: flex; flex-direction: column; gap: 12px;
    overflow-y: auto; max-height: calc(100vh - 24px);
    scrollbar-width: thin; scrollbar-color: rgba(255, 255, 255, .32) transparent;
    transition: opacity .18s ease;
  }
  .panel-body.asking { opacity: 0; }
  /* Пока окно закрывается, внутри ничего не меняется. Иначе, если свернуть его
     вместе с вопросом, сквозь вопрос на ходу проступала бы комната. */
  .panel:not(.open) .panel-body, .panel:not(.open) .dialog { transition: opacity 0s ${FLY}, visibility 0s ${FLY}; }
  .panel.warm .panel-body { opacity: .5; transition: none; }
  .head { display: flex; align-items: center; gap: 9px; height: 26px; }
  .head img { width: 24px; height: 24px; }
  .head b { font-size: 15px; font-weight: 600; letter-spacing: -.1px; white-space: nowrap; }
  /* Рядом с длинным состоянием версии места нет, тогда она уходит на вторую строку, а та не видна. */
  .title { flex: 1; display: flex; flex-wrap: wrap; column-gap: 9px; height: 26px; line-height: 26px; overflow: hidden; }
  .ver { font-size: 10px; color: rgba(255, 255, 255, .52); padding-top: 3px; }
  .status { font-size: 12px; color: rgba(255, 255, 255, .74); white-space: nowrap; }
  .view { display: flex; flex-direction: column; gap: 12px; }
  .code, .list, .prompt, .note { background: rgba(255, 255, 255, .11); border-radius: 16px; }
  input {
    width: 100%; height: 36px; padding: 0 14px; border-radius: 18px; outline: none; border: 0;
    background: rgba(0, 0, 0, .16); box-shadow: inset 0 0 0 .5px rgba(255, 255, 255, .24);
    color: #fff; font-size: 13px; transition: box-shadow .15s ease;
  }
  input::placeholder { color: rgba(255, 255, 255, .62); }
  input:focus { box-shadow: inset 0 0 0 .5px rgba(255, 255, 255, .24), 0 0 0 3px rgba(0, 122, 255, .6); }
  input[aria-invalid="true"] { box-shadow: inset 0 0 0 .5px rgba(255, 150, 142, .9), 0 0 0 3px rgba(255, 69, 58, .62); }
  button {
    height: 36px; padding: 0 16px; border-radius: 18px; border: 0; cursor: pointer;
    background: #007aff; color: #fff; font-size: 13px; font-weight: 500;
    transition: background .15s ease, scale ${PRESS};
  }
  button:hover { background: #2490ff; }
  button:active:not(:disabled) { scale: .965; transition: background .15s ease, scale .09s ease-out; }
  button.secondary { background: rgba(255, 255, 255, .16); }
  button.secondary:hover { background: rgba(255, 255, 255, .23); }
  button.danger { background: #ff453a; }
  button.danger:hover { background: #ff5f55; }
  button:disabled { opacity: .45; cursor: default; }
  button:focus-visible, .pill:focus-visible, .code:focus-visible {
    outline: 3px solid rgba(90, 170, 255, .85); outline-offset: 1px;
  }
  .row { display: flex; gap: 8px; }
  .row input { flex: 1; min-width: 0; text-transform: uppercase; letter-spacing: 3px; }
  .row button { flex: none; width: 84px; }
  .code {
    position: relative; height: 58px; padding-left: 6px; cursor: pointer;
    display: flex; align-items: center; justify-content: center;
    font-family: 'SF Pro Rounded', ui-rounded, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    font-size: 27px; font-weight: 600; letter-spacing: 6px;
    transition: background .15s ease, scale ${PRESS};
  }
  .code:hover { background: rgba(255, 255, 255, .16); }
  .code:active { scale: .985; transition: background .15s ease, scale .09s ease-out; }
  .code.said { font-size: 17px; letter-spacing: 0; padding-left: 0; }
  .code svg { position: absolute; right: 16px; opacity: .66; }
  .muted { color: rgba(255, 255, 255, .74); font-size: 12px; line-height: 1.4; padding: 0 4px; }
  .code + .muted { margin-top: -4px; }
  /* Ошибка входа, ровно на месте выключателя сайта и той же высоты. */
  .view > .error {
    display: flex; align-items: center; justify-content: center; gap: 6px;
    height: 18px; font-size: 12px; font-weight: 500; animation: appear .18s ease-out;
  }
  .warn { flex: none; color: #ffd60a; }
  .error .warn { color: #ff6961; }
  /* Восклицательный знак вверх ногами и есть «i». */
  .calm .warn { color: rgba(255, 255, 255, .7); transform: rotate(180deg); }
  .note { display: flex; gap: 10px; padding: 11px 12px; font-weight: 500; text-wrap: balance; animation: appear .18s ease-out; }
  .note .muted { padding: 0; font-weight: 400; margin-top: 2px; }
  @keyframes appear { from { opacity: 0; } }
  /* Выключатель сайта: он всегда под рукой, но никогда не спорит за внимание
     с «Создать комнату» — потому и без фона, и мельче. */
  button.mute {
    height: 18px; background: none; padding: 0 4px; border-radius: 6px;
    color: rgba(255, 255, 255, .7); font-size: 12px; font-weight: 400;
  }
  button.mute:hover { background: none; color: #fff; }
  .prompt:not(.note) { padding: 12px; display: flex; flex-direction: column; gap: 8px; font-weight: 500; }
  /* Серия и люди двумя карточками. Между людьми волосяная черта от имени до края. */
  .list { overflow: hidden; flex: none; }
  /* Четыре строки на виду, остальные прокруткой. Дальше неё колесо крутит само окно, если то не влезло в экран. */
  .people { max-height: ${ROWS_SHOWN * ROW}px; overflow-y: auto; scrollbar-width: thin; }
  /* Полоска прокрутки стоит всегда, иначе о пятом никто не узнает. Числа справа при ней остаются на месте.
     Firefox рисует свою и показывает её на ходу. */
  @supports selector(::-webkit-scrollbar) {
    .people { scrollbar-width: auto; scrollbar-color: auto; }
    .people::-webkit-scrollbar { width: 7px; }
    .people::-webkit-scrollbar-track { margin: 9px 0; }
    .people::-webkit-scrollbar-thumb {
      border: solid transparent; border-width: 0 3px 0 0; border-radius: 5px;
      background: rgba(255, 255, 255, .36) padding-box;
    }
    .people.more .person { padding-right: 5px; }
  }
  .episode, .person { position: relative; display: flex; align-items: center; gap: 10px; height: ${ROW}px; padding: 0 12px; }
  .person + .person::before {
    content: ''; position: absolute; left: 48px; right: 0; top: 0; border-top: .5px solid rgba(255, 255, 255, .24);
  }
  .pname, .dub { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pname { font-weight: 500; }
  .who { flex: 1; min-width: 0; }
  /* Своё имя. Кнопка, но выглядит именем, карандаш рядом проступает под курсором. */
  button.own-name {
    display: flex; align-items: center; gap: 5px; align-self: flex-start; max-width: 100%;
    height: auto; padding: 0; border-radius: 4px; background: none; line-height: inherit;
  }
  .own-name svg { flex: none; opacity: .55; transition: opacity .15s ease; }
  .own-name:hover svg { opacity: 1; }
  /* Поле встаёт поверх имени, буквы остаются на своих местах, и строка не прыгает. */
  .name-field {
    width: calc(100% + 7px); height: 21.55px; margin: -2px 0 -2px -7px; padding: 0 7px;
    border-radius: 6px; font-weight: 500;
  }
  .name-field:focus { box-shadow: 0 0 0 2px rgba(0, 122, 255, .75); }
  /* Слева имя и состояние, справа секунда и пинг, строка под строкой. */
  .who, .nums { display: flex; flex-direction: column; gap: 1px; }
  /* Время всегда на строке имени, пинг всегда на строке состояния, даже если он один. */
  .nums { flex: none; align-self: stretch; padding: 7.3px 0; align-items: flex-end; font-variant-numeric: tabular-nums; }
  .person.stale > * { opacity: .5; }
  .ava {
    width: 26px; height: 26px; border-radius: 50%; flex: none; font-size: 12px; font-weight: 600;
    background: rgba(255, 255, 255, .17); display: flex; align-items: center; justify-content: center;
  }
  .pstate, .ping, .dub { font-size: 11px; color: rgba(255, 255, 255, .76); white-space: nowrap; }
  .pstate { display: flex; align-items: center; gap: 5px; }
  .pstate::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: rgba(255, 255, 255, .45); }
  .pstate.play::before { background: #7ff0a0; }
  .pstate.pause::before, .pstate.off::before, .pstate.pick::before { background: #ffd479; }
  .pstate.buff::before { background: #9cccff; }
  .pstate.ad::before { background: #dcb2ff; }
  .ping { display: flex; align-items: center; gap: 4px; margin-top: auto; }
  .ping.bars2 { color: #ffd479; }
  .ping.bars1 { color: #ff9d96; }
  .sync-line {
    display: flex; align-items: center; gap: 6px; padding: 0 4px;
    color: rgba(255, 255, 255, .76); font-size: 12px; font-variant-numeric: tabular-nums;
  }
  /* Иконка состояния синхры. Акценты те же, что у точек участников выше:
     одно состояние — один цвет в обоих местах панели. */
  .sync-line .ico { flex: none; color: rgba(255, 255, 255, .55); }
  .sync-line .ico.ok { color: #7ff0a0; }
  .sync-line .ico.pause { color: #ffd479; }
  .sync-line .ico.buffer, .sync-line .ico.tune, .sync-line .ico.catch { color: #9cccff; }
  .sync-line .ico.ad { color: #dcb2ff; }
  .kick {
    width: 22px; height: 22px; border-radius: 50%; flex: none; padding: 0;
    background: rgba(255, 255, 255, .17); color: rgba(255, 255, 255, .85);
    display: none; align-items: center; justify-content: center;
  }
  .person:hover .kick, .person:focus-within .kick { display: flex; }
  @media (hover: none) { .kick { display: flex; } }
  .kick:hover { background: #ff453a; color: #fff; }
  /* Вопрос — поверх содержимого панели, чтобы решение принималось осознанно, а
     не мимо кнопки. Само содержимое под ним уходит в размытие. */
  .dialog {
    position: absolute; inset: 0; border-radius: 26px; padding: 18px;
    background: rgba(12, 10, 24, .22);
    visibility: hidden; opacity: 0; transition: opacity .16s ease, visibility 0s .16s;
    display: flex; flex-direction: column; justify-content: safe center; gap: 6px;
    overflow-y: auto;
  }
  .dialog.open { visibility: inherit; opacity: 1; transition: opacity .2s ease; }
  .panel.warm .dialog { visibility: visible; opacity: .5; transition: none; }
  .dialog h3 { margin: 0; font-size: 15px; font-weight: 600; }
  .dialog p { margin: 0 0 12px; font-size: 13px; color: rgba(255, 255, 255, .86); line-height: 1.4; }
  .dialog .row button { flex: 1; width: auto; }
  .hidden { display: none !important; }
  @media (prefers-reduced-transparency: reduce) {
    .glass, :host([${FULL}]) .glass, :host([${PLAIN}]) .glass {
      backdrop-filter: none; -webkit-backdrop-filter: none; background: #37343f;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .panel.open, .panel-body, .pill, .face, button, .code { transition: opacity .15s ease; }
    .panel { transform: none; transition: opacity .15s ease, visibility 0s .15s; }
  }
`;

  // src/ui/components/presence-list.tsx
  var jsx_runtime7 = __toESM(require_jsx_runtime(), 1);
  function PresenceList() {
    const { people } = usePanel().sync.view;
    return /* @__PURE__ */ jsx_runtime7.jsx("div", {
      className: people.length > ROWS_SHOWN ? "list people more" : "list people",
      children: people.map((person) => /* @__PURE__ */ jsx_runtime7.jsx(PresenceRow, {
        person
      }, person.me ? "me" : person.id))
    });
  }

  // src/ui/components/sync-icon.tsx
  var jsx_runtime8 = __toESM(require_jsx_runtime(), 1);
  var SIZE = 13;
  var PATHS = {
    ok: /* @__PURE__ */ jsx_runtime8.jsx("path", {
      d: "M3.5 8.5l3 3 6-6.5"
    }),
    tune: /* @__PURE__ */ jsx_runtime8.jsx("path", {
      d: "M3 4.5l4.5 3.5L3 11.5M9 4.5L13.5 8 9 11.5"
    }),
    catch: /* @__PURE__ */ jsx_runtime8.jsx("path", {
      d: "M13 8a5 5 0 1 1-1.6-3.7M13 3v3h-3"
    }),
    buffer: /* @__PURE__ */ jsx_runtime8.jsx("path", {
      d: "M8 3a5 5 0 1 0 5 5"
    }),
    pause: /* @__PURE__ */ jsx_runtime8.jsx("path", {
      d: "M6 4v8M10 4v8"
    }),
    ad: /* @__PURE__ */ jsx_runtime8.jsx("path", {
      d: "M2.5 4h11v8h-11zM7 6.5l3 1.5-3 1.5z"
    }),
    idle: /* @__PURE__ */ jsx_runtime8.jsx("path", {
      d: "M8 8h.01",
      strokeWidth: "7.4"
    })
  };
  function SyncIcon({ kind }) {
    return /* @__PURE__ */ jsx_runtime8.jsx("svg", {
      className: `ico ${kind}`,
      width: SIZE,
      height: SIZE,
      viewBox: "0 0 16 16",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "1.5",
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": "true",
      children: PATHS[kind]
    });
  }

  // src/ui/components/sync-status.tsx
  var jsx_runtime9 = __toESM(require_jsx_runtime(), 1);
  var BY_SPEED_SEC = 2;
  var { sync } = words;
  var WHY = {
    ad: (name) => ({ kind: "ad", text: sync.waitAd(name) }),
    loading: (name) => ({ kind: "buffer", text: sync.waitLoading(name) }),
    blocked: (name) => ({ kind: "pause", text: sync.waitPress(name) })
  };
  function adState({ player }) {
    const left = player.adRemaining();
    if (left !== null)
      return { kind: "ad", text: sync.adLeft(left) };
    return { kind: "ad", text: player.hasVideo() ? sync.ad : sync.adInPlayer };
  }
  function catchingState(drift) {
    if (drift === null)
      return { kind: "buffer", text: sync.syncing };
    const abs = Math.abs(drift);
    return abs < BY_SPEED_SEC ? { kind: "tune", text: sync.bySpeed(abs.toFixed(1)) } : { kind: "catch", text: sync.bySeek };
  }
  function noVideoState({ tab }) {
    const blocked = tab.blockedHost();
    if (!tab.hasPlayerFrame())
      return { kind: "idle", text: sync.noPage };
    return blocked !== null ? { kind: "idle", text: sync.noAccess(blocked) } : { kind: "idle", text: sync.noVideo };
  }
  function syncState(deps, view) {
    const { link, state, drift, people, waitingFor } = view;
    const withDrift = (text) => drift === null ? text : sync.drift(text, Math.abs(drift).toFixed(2));
    const me = people.find((p) => p.me)?.mode ?? null;
    if (link !== "online")
      return { kind: "buffer", text: sync.offline };
    if (me === "stuck")
      return { kind: "pause", text: sync.yourChoice };
    if (me === "blocked")
      return { kind: "pause", text: sync.yourPress };
    switch (state) {
      case "ad":
        return adState(deps);
      case "waiting": {
        const who = waitingFor.find((w) => !people.some((p) => p.me && p.id === w.id));
        return who === undefined ? { kind: "buffer", text: sync.loading } : WHY[who.why](who.name);
      }
      case "loading":
        return { kind: "buffer", text: sync.loading };
      case "together":
        if (!people.some((p) => !p.me && p.online))
          return { kind: "idle", text: sync.alone };
        return { kind: "ok", text: withDrift(sync.together) };
      case "catching":
        return catchingState(drift);
      case "paused":
        if (me === "idle" || me === null)
          return noVideoState(deps);
        return { kind: "pause", text: withDrift(sync.paused) };
      case "ended":
        return { kind: "pause", text: sync.ended };
      case "away":
        return deps.tab.hasVideo() ? { kind: "idle", text: sync.otherVideo } : noVideoState(deps);
      case "none":
        return noVideoState(deps);
    }
  }
  function SyncStatus() {
    const deps = usePanel();
    const { view } = deps.sync;
    const { kind, text } = syncState(deps, view);
    return /* @__PURE__ */ jsx_runtime9.jsxs("div", {
      className: "sync-line",
      children: [
        /* @__PURE__ */ jsx_runtime9.jsx(SyncIcon, {
          kind
        }),
        /* @__PURE__ */ jsx_runtime9.jsx("span", {
          children: text
        })
      ]
    });
  }

  // src/ui/components/room-view.tsx
  var jsx_runtime10 = __toESM(require_jsx_runtime(), 1);
  var EMPTY_CODE = "––––––";
  var COPY_FEEDBACK_MS = 900;
  function episodeLine(picked) {
    return names(picked).join(" · ");
  }
  var names = (picked) => [words.room.episode(picked?.episode?.label ?? ""), picked?.dub?.label ?? ""].filter(Boolean);
  function CopyIcon() {
    return /* @__PURE__ */ jsx_runtime10.jsxs("svg", {
      width: "17",
      height: "17",
      viewBox: "0 0 17 17",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "1.4",
      "aria-hidden": "true",
      children: [
        /* @__PURE__ */ jsx_runtime10.jsx("rect", {
          x: "5.6",
          y: "5.6",
          width: "8.6",
          height: "8.6",
          rx: "2.4"
        }),
        /* @__PURE__ */ jsx_runtime10.jsx("path", {
          d: "M3.9 11.2A2 2 0 0 1 2.8 9.4V4.8a2 2 0 0 1 2-2h4.6a2 2 0 0 1 1.8 1.1"
        })
      ]
    });
  }
  function PlayIcon() {
    return /* @__PURE__ */ jsx_runtime10.jsx("svg", {
      width: "14",
      height: "14",
      viewBox: "0 0 15 15",
      fill: "currentColor",
      "aria-hidden": "true",
      children: /* @__PURE__ */ jsx_runtime10.jsx("path", {
        d: "M4 2.6v9.8a.7.7 0 0 0 1.1.6l7.4-4.9a.7.7 0 0 0 0-1.2L5.1 2A.7.7 0 0 0 4 2.6z"
      })
    });
  }
  function EpisodeCard({ picked }) {
    const [title, dub] = names(picked);
    if (title === undefined)
      return null;
    return /* @__PURE__ */ jsx_runtime10.jsxs("div", {
      className: "list episode",
      title: episodeLine(picked),
      children: [
        /* @__PURE__ */ jsx_runtime10.jsx("span", {
          className: "ava",
          children: /* @__PURE__ */ jsx_runtime10.jsx(PlayIcon, {})
        }),
        /* @__PURE__ */ jsx_runtime10.jsxs("span", {
          className: "who",
          children: [
            /* @__PURE__ */ jsx_runtime10.jsx("span", {
              className: "pname",
              children: title
            }),
            dub === undefined ? null : /* @__PURE__ */ jsx_runtime10.jsx("span", {
              className: "dub",
              children: dub
            })
          ]
        })
      ]
    });
  }
  function RoomView() {
    const { sync, panel } = usePanel();
    const { code, watching } = sync.view;
    const [copyState, setCopyState] = import_react7.useState("idle");
    import_react7.useEffect(() => {
      if (copyState === "idle")
        return;
      const timer = setTimeout(() => setCopyState("idle"), COPY_FEEDBACK_MS);
      return () => {
        clearTimeout(timer);
      };
    }, [copyState]);
    const copyCode = () => {
      if (code === null)
        return;
      if (!navigator.clipboard?.writeText) {
        setCopyState("err");
        return;
      }
      navigator.clipboard.writeText(code).then(() => {
        setCopyState("ok");
      }).catch(() => {
        setCopyState("err");
      });
    };
    const leave = () => {
      panel.confirm({
        title: words.ask.leaveTitle,
        text: words.ask.leave,
        okLabel: words.ask.leaveOk,
        danger: true,
        action: () => panel.leave()
      });
    };
    return /* @__PURE__ */ jsx_runtime10.jsxs("div", {
      className: "view",
      children: [
        /* @__PURE__ */ jsx_runtime10.jsxs("div", {
          className: copyState === "idle" ? "code" : "code said",
          role: "button",
          tabIndex: 0,
          title: words.room.copy,
          onClick: copyCode,
          onKeyDown: (e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              copyCode();
            }
          },
          children: [
            copyState === "ok" ? words.room.copied : copyState === "err" ? words.room.notCopied : code ?? EMPTY_CODE,
            copyState === "idle" ? /* @__PURE__ */ jsx_runtime10.jsx(CopyIcon, {}) : null
          ]
        }),
        /* @__PURE__ */ jsx_runtime10.jsx("div", {
          className: "muted",
          children: words.room.share
        }),
        /* @__PURE__ */ jsx_runtime10.jsx(EpisodeCard, {
          picked: watching?.picked
        }),
        /* @__PURE__ */ jsx_runtime10.jsx(PresenceList, {}),
        /* @__PURE__ */ jsx_runtime10.jsx(SyncStatus, {}),
        /* @__PURE__ */ jsx_runtime10.jsx("button", {
          className: "secondary",
          onClick: leave,
          children: words.room.leave
        })
      ]
    });
  }

  // src/ui/components/room-prompt.tsx
  var jsx_runtime11 = __toESM(require_jsx_runtime(), 1);
  var { apart } = words;
  function targetHostLabel(url) {
    const host = new URL(url).hostname;
    return host !== location.hostname ? apart.goTo(host) : apart.goHere;
  }
  function leftRoomFilm({ panel, sync }) {
    return /* @__PURE__ */ jsx_runtime11.jsxs(jsx_runtime11.Fragment, {
      children: [
        /* @__PURE__ */ jsx_runtime11.jsx("div", {
          children: apart.left
        }),
        sync.view.canShare ? /* @__PURE__ */ jsx_runtime11.jsx("button", {
          onClick: () => panel.share(),
          children: apart.shareThis
        }) : null,
        /* @__PURE__ */ jsx_runtime11.jsx("button", {
          className: "secondary",
          onClick: () => panel.acceptOffer(),
          children: apart.back
        })
      ]
    });
  }
  function otherFilm({ panel, sync }, film) {
    return /* @__PURE__ */ jsx_runtime11.jsxs(jsx_runtime11.Fragment, {
      children: [
        /* @__PURE__ */ jsx_runtime11.jsx("div", {
          children: film.title === "" ? apart.otherFilm : apart.friendWatches(film.title)
        }),
        /* @__PURE__ */ jsx_runtime11.jsx("button", {
          onClick: () => panel.acceptOffer(),
          children: targetHostLabel(film.url)
        }),
        /* @__PURE__ */ jsx_runtime11.jsx("button", {
          className: "secondary",
          onClick: () => panel.declineOffer(),
          children: apart.stay
        }),
        sync.view.canShare ? /* @__PURE__ */ jsx_runtime11.jsx("button", {
          className: "secondary",
          onClick: () => panel.share(),
          children: apart.shareMine
        }) : null
      ]
    });
  }
  function hints({ sync, tab }) {
    const { need, watching } = sync.view;
    if (need?.what === "pick") {
      const label = episodeLine(watching?.picked) || need.wanted;
      return {
        title: label === "" ? apart.otherEpisode : apart.roomWatches(label),
        text: apart.pickYourself
      };
    }
    if (need?.what === "no-player") {
      return { title: apart.noPlayer[0], text: apart.noPlayer[1] };
    }
    if (tab.hasVideo() || !tab.hasPlayerFrame())
      return null;
    const blocked = tab.blockedHost();
    if (blocked !== null) {
      return {
        title: apart.noAccess(blocked),
        text: apart.allow
      };
    }
    if (sync.view.state === "away")
      return null;
    return {
      title: apart.intro[0],
      text: apart.intro[1],
      calm: true
    };
  }
  function RoomPrompt() {
    const deps = usePanel();
    const { offer } = deps.sync.view;
    if (offer === null) {
      const note = hints(deps);
      return note === null ? null : /* @__PURE__ */ jsx_runtime11.jsx(NoteCard, {
        className: "prompt",
        note
      });
    }
    return /* @__PURE__ */ jsx_runtime11.jsx("div", {
      className: "prompt",
      children: deps.panel.leftRoomFilm() ? leftRoomFilm(deps) : otherFilm(deps, offer)
    });
  }

  // src/ui/components/notices.tsx
  var jsx_runtime12 = __toESM(require_jsx_runtime(), 1);
  var REFUSAL_MS = 5000;
  function Notices() {
    const { panel } = usePanel();
    const { joined, refused, gone, hint } = panel;
    import_react8.useEffect(() => {
      if (refused === null || refused.field !== undefined)
        return;
      const timer = setTimeout(() => panel.forgive(), REFUSAL_MS);
      return () => clearTimeout(timer);
    }, [refused, panel]);
    return /* @__PURE__ */ jsx_runtime12.jsxs(jsx_runtime12.Fragment, {
      children: [
        gone === null ? null : /* @__PURE__ */ jsx_runtime12.jsx(NoteCard, {
          className: "error",
          note: gone
        }),
        joined && refused !== null ? /* @__PURE__ */ jsx_runtime12.jsx(NoteCard, {
          className: "error",
          note: refused
        }) : null,
        hint === null ? null : /* @__PURE__ */ jsx_runtime12.jsx(NoteCard, {
          className: "hint",
          note: hint
        }),
        joined ? /* @__PURE__ */ jsx_runtime12.jsx(RoomPrompt, {}) : null
      ]
    });
  }

  // src/ui/components/pill.tsx
  var import_react10 = __toESM(require_react(), 1);

  // src/ui/pill-place.ts
  var KEY_PREFIX = "pillPos:";
  var EDGE = 12;
  var PILL = 52;
  var PANEL_WIDTH = 330;
  var DEFAULT_POS = { right: 24, bottom: 24 };
  function storageKey() {
    return `${KEY_PREFIX}${location.hostname}`;
  }
  function clampPos(pos, width, height) {
    const maxRight = Math.max(EDGE, width - PILL - EDGE);
    const maxBottom = Math.max(EDGE, height - PILL - EDGE);
    return {
      right: Math.min(Math.max(EDGE, pos.right), maxRight),
      bottom: Math.min(Math.max(EDGE, pos.bottom), maxBottom)
    };
  }
  function snapPos(pos) {
    const snap = (v) => Math.round(v * devicePixelRatio) / devicePixelRatio;
    return { right: snap(pos.right), bottom: snap(pos.bottom) };
  }
  async function loadPos() {
    try {
      const key = storageKey();
      const stored = await chrome.storage.local.get(key);
      const raw = stored[key];
      if (typeof raw?.right !== "number" || typeof raw?.bottom !== "number")
        return DEFAULT_POS;
      return { right: raw.right, bottom: raw.bottom };
    } catch {
      return DEFAULT_POS;
    }
  }
  function savePos(pos) {
    try {
      Promise.resolve(chrome.storage.local.set({ [storageKey()]: pos })).catch(() => {});
    } catch {}
  }
  function applyPanelBox(style, pos, height, view) {
    const box = panelBox(pos, height, view);
    style.right = `${box.right}px`;
    const fromRight = pos.right + PILL / 2 - box.right;
    const fromEdge = box.bottom === undefined ? `${view.height - pos.bottom - PILL / 2 - (box.top ?? 0)}px` : `calc(100% + ${box.bottom - pos.bottom - PILL / 2}px)`;
    style.transformOrigin = `calc(100% - ${fromRight}px) ${fromEdge}`;
    style.bottom = box.bottom === undefined ? "" : `${box.bottom}px`;
    style.top = box.top === undefined ? "" : `${box.top}px`;
  }
  function panelShift(from, to, height, view) {
    const corner = (pos) => {
      const { right, bottom, top } = panelBox(pos, height, view);
      return { x: view.width - right, y: top ?? view.height - (bottom ?? 0) - height };
    };
    const [a, b] = [corner(from), corner(to)];
    return `${b.x - a.x}px ${b.y - a.y}px`;
  }
  function panelBox(pos, height, view) {
    const maxRight = Math.max(EDGE, view.width - PANEL_WIDTH - EDGE);
    const right = Math.min(Math.max(EDGE, pos.right), maxRight);
    const limit = Math.max(EDGE, view.height - height - EDGE);
    const fitsAbove = height === 0 || view.height - pos.bottom - PILL >= height + EDGE;
    if (fitsAbove)
      return { right, bottom: Math.min(pos.bottom + PILL + EDGE, limit) };
    return { right, top: Math.min(view.height - pos.bottom + EDGE, limit) };
  }

  // src/ui/components/face.tsx
  var jsx_runtime13 = __toESM(require_jsx_runtime(), 1);
  var ME = "M1 10.2A10.2 10.2 0 0 1 17.04 1.84L39.64 17.64A10.2 10.2 0 0 1 39.64 34.36L17.04 50.16A10.2 10.2 0 0 1 1 41.8Z";
  var FRIEND = "M82.96 1.84A10.2 10.2 0 0 1 99 10.2L99 41.8A10.2 10.2 0 0 1 82.96 50.16L60.36 34.36A10.2 10.2 0 0 1 60.36 17.64Z";
  var MOUTH = "M83.24 64C87.51 64 92.13 63.41 95.63 65.87C97.56 67.23 98.81 69.37 98.98 71.73C99.17 74.41 97.88 76.91 96.12 78.95C92.66 82.94 88.11 85.76 83.48 88.29C77.07 91.78 70.26 94.44 63.23 96.4C56.21 98.35 48.99 99.57 41.71 99.91C35.65 100.19 29.54 99.94 23.66 98.47C19.31 97.38 15.15 95.57 11.63 92.8C8.33 90.2 5.74 86.83 3.92 83.05C2.22 79.51 .69 75.76 1.04 71.86C1.25 69.46 2.47 67.26 4.43 65.87C7.93 63.41 12.55 64 16.83 64Z";
  function Face({ alone }) {
    return /* @__PURE__ */ jsx_runtime13.jsxs("svg", {
      className: alone ? "face alone" : "face",
      viewBox: "0 0 100 100",
      "aria-hidden": "true",
      children: [
        /* @__PURE__ */ jsx_runtime13.jsx("path", {
          d: ME
        }),
        /* @__PURE__ */ jsx_runtime13.jsx("path", {
          className: "friend",
          d: FRIEND
        }),
        /* @__PURE__ */ jsx_runtime13.jsx("path", {
          d: MOUTH
        })
      ]
    });
  }

  // src/ui/new-year/decor.tsx
  var import_react9 = __toESM(require_react(), 1);

  // src/ui/new-year/snow-stages.ts
  var PLACES = 2;
  var UNEVEN = 0.3;
  var DRIPS = 0.2;
  var OVERLAP = 0.4;
  var PARTS2 = 24;
  var clamp = (value, low, high) => Math.min(Math.max(value, low), high);
  var flat = (d, width, radius) => ({
    d,
    along: (point) => point,
    back: (place) => place,
    ground: (along) => radius - Math.sqrt(radius ** 2 - Math.max(radius - along, radius - (width - along), 0) ** 2)
  });
  var round2 = (d, radius) => ({
    d,
    along: ([x, y]) => [Math.atan2(y, x) * radius, radius - Math.hypot(x, y)],
    back: ([along, down]) => [Math.cos(along / radius) * (radius - down), Math.sin(along / radius) * (radius - down)],
    ground: () => 0
  });
  function noise(x, kind) {
    const first = Math.floor(x);
    const part = x - first;
    const height = (number) => {
      let d = Math.imul(number + Math.imul(kind, 7919) ^ 2654435769, 2246822507);
      d = Math.imul(d ^ d >>> 13, 3266489909);
      return ((d ^ d >>> 16) >>> 8) / 2 ** 24;
    };
    const here = height(first);
    return (here + (height(first + 1) - here) * part * part * (3 - 2 * part)) * 2 - 1;
  }
  function trace(d) {
    const numbers = (d.match(/-?[\d.]+/g) ?? []).map(Number);
    const points = [[numbers[0], numbers[1]]];
    for (let i = 2;i < numbers.length; i += 6) {
      const [x0, y0] = points.at(-1);
      const [x1, y1, x2, y2, x3, y3] = numbers.slice(i, i + 6);
      for (let part = 1;part <= PARTS2; part++) {
        const t = part / PARTS2;
        const u = 1 - t;
        const [a, b, c, e] = [u ** 3, 3 * u * u * t, 3 * u * t * t, t ** 3];
        points.push([a * x0 + b * x1 + c * x2 + e * x3, a * y0 + b * y1 + c * y2 + e * y3]);
      }
    }
    return points;
  }

  class SnowStages {
    columns;
    lowest;
    #edge;
    #start;
    #step;
    #deepest;
    constructor(edge) {
      this.#edge = edge;
      const points = trace(edge.d).map(edge.along);
      const [start, end] = [Math.min(...points.map(([along]) => along)), Math.max(...points.map(([along]) => along))];
      const count = Math.round((end - start) * PLACES) + 1;
      const step = (end - start) / (count - 1);
      const place = (along) => (along - start) / step;
      const hill = clamp((end - start) / 7, 9, 64);
      const [crests, feet] = [new Array(count).fill(Infinity), new Array(count).fill(-Infinity)];
      points.forEach(([a, high], i) => {
        const [b, low] = points[(i + 1) % points.length];
        const [from, to] = [place(a), place(b)];
        for (let at = Math.ceil(Math.min(from, to) - 0.000001);at <= Math.floor(Math.max(from, to) + 0.000001); at++) {
          const down = high + (low - high) * clamp((at - from) / (to - from) || 0, 0, 1);
          crests[at] = Math.min(crests[at], down);
          feet[at] = Math.max(feet[at], down);
        }
      });
      this.#start = start;
      this.#step = step;
      this.columns = crests.map((crest, i) => {
        const [p, foot] = [i * step, feet[i]];
        const along = start + p;
        return {
          along,
          crest,
          foot,
          ground: clamp(edge.ground(along) + OVERLAP, crest, foot),
          uneven: clamp(0.78 * noise(p / hill, 0) + 0.4 * noise(p / (hill * 0.37), 1), -1, 1) * UNEVEN
        };
      });
      this.#deepest = Math.max(...this.columns.map(({ foot, ground }) => foot - ground));
      this.lowest = Math.max(...feet);
    }
    find(point) {
      const [along, down] = this.#edge.along(point);
      return [(along - this.#start) / this.#step, down];
    }
    inside(at, part) {
      const { along, crest, ground } = this.columns[at];
      return this.#edge.back([along, ground - (ground - crest) * part]);
    }
    outline(depths) {
      const [top, bottom] = [[], []];
      const dot = (along, down) => {
        const [x, y] = this.#edge.back([along, down]);
        return `${x.toFixed(2)} ${y.toFixed(2)}`;
      };
      this.columns.forEach(({ along, crest, ground, foot, uneven }, i) => {
        const depth = depths[i];
        const behind = this.#deepest * (1 - Math.max((depth - DRIPS) / (1 - DRIPS), 0));
        top.push(dot(along, ground - (ground - crest) * (depth + uneven * depth * (1 - depth))));
        bottom.push(dot(along, ground + Math.max(foot - ground - behind, 0)));
      });
      return `M${top.join("L")}L${bottom.reverse().join("L")}Z`;
    }
  }

  // src/ui/new-year/pile.ts
  var GROW_S = 14;
  var SLIDE = 3;
  var BRUSH = 18;
  var BARE = 0.3;
  var REACH = 3;
  var ALIKE = 1 / 112;
  var UNSEEN = 1 / 200;
  var MOST_GRAINS = 240;
  var SNOW_OF_A_GRAIN = 5;
  var CROWDED = 4;
  var GRAVITY = 300;
  var PUSH = 0.16;
  var FASTEST_PUSH = 90;
  var clamp2 = (value, low, high) => Math.min(Math.max(value, low), high);
  var missing = (depth) => Math.sqrt(Math.max(1 - depth, 0));
  var pushed = (way, time) => clamp2(way / Math.max(time, 1 / 240) * PUSH, -FASTEST_PUSH, FASTEST_PUSH);

  class Pile {
    depths;
    grains = [];
    #stages;
    constructor(stages) {
      this.#stages = stages;
      this.depths = new Float32Array(stages.columns.length);
    }
    get full() {
      return this.depths.every((depth) => depth >= 1);
    }
    fill() {
      this.depths.fill(1);
      this.grains = [];
    }
    grow(time) {
      const part = time / GROW_S;
      this.depths.forEach((depth, i) => {
        this.depths[i] = 1 - Math.max(missing(depth) - part, 0) ** 2;
      });
      this.#slide(time);
    }
    wait() {
      const { depths } = this;
      let [fastest, longest] = [0, 0];
      depths.forEach((here, i) => {
        const slides = SLIDE * PLACES ** 2 * ((depths[i - 1] ?? here) + (depths[i + 1] ?? here) - 2 * here);
        fastest = Math.max(fastest, Math.abs(2 / GROW_S * missing(here) + slides));
        longest = Math.max(longest, missing(here));
      });
      return Math.min(UNSEEN / fastest, longest * GROW_S);
    }
    fall(time) {
      for (const grain of this.grains) {
        grain.vy += GRAVITY * time;
        grain.x += grain.vx * time;
        grain.y += grain.vy * time;
        grain.alpha -= grain.fades * time;
      }
      this.grains = this.grains.filter(({ alpha }) => alpha > 0);
    }
    sweep(from, to, time) {
      const [wayX, wayY] = [to[0] - from[0], to[1] - from[1]];
      const push = [pushed(wayX, time), pushed(wayY, time)];
      const steps = clamp2(Math.ceil(Math.hypot(wayX, wayY) / 3), 1, 2000);
      const brush = BRUSH * PLACES;
      let swept = false;
      for (let step = 1;step <= steps; step++) {
        const [middle, down] = this.#stages.find([from[0] + wayX * step / steps, from[1] + wayY * step / steps]);
        if (down > this.#stages.lowest || !this.#touches(middle, down, brush))
          continue;
        const taken = this.#take(push, Math.ceil(middle - brush), Math.floor(middle + brush), (at) => {
          const part = clamp2((Math.abs(at - middle) / brush - BARE) / (1 - BARE), 0, 1);
          return part * part * (3 - 2 * part);
        });
        swept ||= taken;
      }
      return swept;
    }
    drop(way, time) {
      return this.#take([pushed(way, time), 0], 0, this.depths.length - 1, () => 0);
    }
    #touches(middle, down, brush) {
      return [-0.8, 0, 0.8].some((side) => {
        const at = Math.round(middle + side * brush);
        const depth = this.depths[at] ?? 0;
        if (depth === 0)
          return false;
        const { crest, ground } = this.#stages.columns[at];
        return down >= ground - (ground - crest) * depth - REACH;
      });
    }
    #take(push, first, last, keep) {
      const { depths, grains } = this;
      const { columns } = this.#stages;
      let [loose, taken] = [0, false];
      for (let at = Math.max(first, 0);at <= Math.min(last, depths.length - 1); at++) {
        const depth = depths[at];
        const left = Math.min(depth, keep(at));
        if (depth === 0 || left > 0 && depth - left < ALIKE)
          continue;
        depths[at] = left;
        taken = true;
        loose += (depth - left) * (columns[at].ground - columns[at].crest) / PLACES;
        while (grains.length < MOST_GRAINS) {
          const price = SNOW_OF_A_GRAIN * (1 + (CROWDED - 1) * grains.length / MOST_GRAINS);
          if (loose <= price * Math.random() * 2)
            break;
          loose -= price;
          const [x, y] = this.#stages.inside(at, left + (depth - left) * Math.random());
          grains.push({
            x,
            y,
            vx: push[0] * (0.4 + Math.random()) + 44 * (Math.random() - 0.5),
            vy: push[1] * 0.3 - 46 * Math.random(),
            radius: 0.6 + 1.3 * Math.random() * Math.random(),
            alpha: 1,
            fades: 1.1 + 0.9 * Math.random()
          });
        }
      }
      return taken;
    }
    #slide(time) {
      const { depths } = this;
      const way = SLIDE * PLACES ** 2 * time;
      const rounds = clamp2(Math.ceil(way / 0.25), 1, 40);
      const part = Math.min(way / rounds, 0.25);
      for (let round = 0;round < rounds; round++) {
        let before = depths[0];
        depths.forEach((here, i) => {
          depths[i] = here + part * (before + (depths[i + 1] ?? here) - 2 * here);
          before = here;
        });
      }
    }
  }

  // src/ui/new-year/lying-snow.ts
  var LOST_S = 0.15;
  var [ASIDE, ABOVE, BELOW] = [90, 24, 170];
  var seconds = () => performance.now() / 1000;

  class LyingSnow {
    #svg;
    #canvas;
    #stages;
    #pile;
    #target;
    #pen = null;
    #mouse = null;
    #timer;
    #frame = 0;
    #grownAt = seconds();
    #drawAt = 0;
    #fellAt = 0;
    constructor(svg, canvas, edge, button) {
      this.#svg = svg;
      this.#canvas = canvas;
      this.#target = button ?? window;
      this.#stages = new SnowStages(edge);
      this.#pile = new Pile(this.#stages);
    }
    show(shown, calm) {
      this.destroy();
      if (!shown)
        return;
      if (calm)
        this.#pile.fill();
      else
        this.#target.addEventListener("pointermove", this.#onMove, { capture: true, passive: true });
      this.#drawAt = 0;
      this.#step();
    }
    destroy() {
      this.#target.removeEventListener("pointermove", this.#onMove, true);
      clearTimeout(this.#timer);
      cancelAnimationFrame(this.#frame);
      this.#frame = 0;
      this.#mouse = null;
      this.#pile.grains = [];
      this.#scatter();
    }
    #onMove = (event) => {
      const { clientX: x, clientY: y } = event;
      const now = { x, y, at: seconds() };
      const last = this.#mouse !== null && now.at - this.#mouse.at < LOST_S ? this.#mouse : now;
      this.#mouse = now;
      this.#grow(now.at);
      const swept = this.#target === window ? this.#pile.sweep(this.#place(last), this.#place(now), now.at - last.at) : this.#pile.drop(now.x - last.x, now.at - last.at);
      if (!swept)
        return;
      this.#drawAt = 0;
      this.#wake();
    };
    #place({ x, y }) {
      const { left, top, width } = this.#svg.getBoundingClientRect();
      const box = this.#svg.viewBox.baseVal;
      const scale = box.width / width;
      return [(x - left) * scale + box.x, (y - top) * scale + box.y];
    }
    #grow(now) {
      this.#pile.grow(now - this.#grownAt);
      this.#grownAt = now;
    }
    #wake() {
      clearTimeout(this.#timer);
      if (this.#frame === 0)
        this.#frame = requestAnimationFrame(this.#step);
    }
    #step = () => {
      this.#frame = 0;
      const now = seconds();
      this.#pile.fall(this.#pen === null ? 0 : Math.min(now - this.#fellAt, 0.1));
      this.#fellAt = now;
      this.#scatter();
      if (now >= this.#drawAt) {
        this.#grow(now);
        this.#svg.querySelector("path").setAttribute("d", this.#stages.outline(this.#pile.depths));
        this.#drawAt = this.#pile.full ? Infinity : now + this.#pile.wait();
      }
      if (this.#pile.grains.length > 0)
        this.#wake();
      else if (this.#drawAt < Infinity)
        this.#timer = setTimeout(() => this.#wake(), (this.#drawAt - now) * 1000);
    };
    #scatter() {
      const { grains } = this.#pile;
      const canvas = this.#canvas;
      if (grains.length === 0) {
        if (this.#pen !== null)
          canvas.width = 0;
        this.#pen = null;
        return;
      }
      const { x, y, width } = this.#svg.viewBox.baseVal;
      const [left, top, wide, high] = [x - ASIDE, y - ABOVE, width + 2 * ASIDE, ABOVE + BELOW];
      if (this.#pen === null) {
        canvas.width = Math.round(wide * devicePixelRatio);
        canvas.height = Math.round(high * devicePixelRatio);
        this.#pen = canvas.getContext("2d");
        this.#pen.scale(canvas.width / wide, canvas.height / high);
        this.#pen.translate(-left, -top);
        this.#pen.fillStyle = "#fff";
      }
      const pen = this.#pen;
      pen.clearRect(left, top, wide, high);
      for (const grain of grains) {
        pen.globalAlpha = grain.alpha;
        pen.beginPath();
        pen.arc(grain.x, grain.y, grain.radius, 0, 2 * Math.PI);
        pen.fill();
      }
    }
  }

  // src/ui/new-year/shapes.ts
  var PANEL_SNOW = "M6 9.4C5.8 6.5 3.2 2.3 14.1 -3.6C24.9 -9.4 22.1 -6.6 41.3 -9.7C60.5 -12.8 55 -12.5 76.7 -13.8C98.3 -15 90.3 -13.2 112 -13.7C133.7 -14.2 125.7 -15.8 147.3 -15.3C169 -14.8 161 -13 182.7 -12.2C204.3 -11.5 196.3 -13.9 218 -12.9C239.7 -12 231.7 -10.5 253.3 -9.3C275 -8 269.5 -10.7 288.7 -8.8C307.9 -6.9 305.1 -8.7 315.9 -3.1C326.8 2.5 324.3 6.6 324 9.4C323.8 12.1 321.7 8.3 315.1 5.9C308.6 3.5 314.2 1.1 302.5 1.6C290.8 2 294 7.4 277 7.4C259.9 7.5 263.4 1.1 247 1.8C230.6 2.4 237.4 9.6 223.5 9.5C209.7 9.5 215.5 1.6 201.8 1.7C188.2 1.7 195.2 9.7 179.1 9.6C163.1 9.6 166 2.4 149.5 1.5C133 .6 138.8 6.5 125.3 6.7C111.8 6.8 118.9 1 105.5 2C92.1 3 98.3 9.9 81.7 10C65 10 67.3 3.3 51.1 2.2C35 1 40.1 5.2 29 6.3C17.8 7.5 21.9 5 14.9 5.9C7.8 6.8 6.3 12.3 6 9.4Z";
  var PILL_SNOW = "M-25.9 -9.4C-26.2 -10.9 -26.5 -15.1 -25.8 -17.6C-25.1 -20.1 -23.6 -22.7 -21.8 -24.7C-20 -26.7 -17.5 -28.1 -15.1 -29.5C-12.7 -30.9 -10.2 -32.8 -7.6 -33.1C-4.9 -33.5 -1.8 -32.5 .8 -31.5C3.3 -30.5 5.6 -28.6 7.7 -27.2C9.7 -25.8 12.6 -24.1 13.3 -23C14 -22 13.2 -20.8 12.1 -20.9C11 -21.1 8.6 -23.8 6.7 -23.9C4.8 -23.9 2.5 -21.5 .5 -21.4C-1.5 -21.2 -3.6 -23.5 -5.3 -23.1C-6.9 -22.6 -7.7 -19.3 -9.5 -18.5C-11.3 -17.7 -14.6 -19.2 -16 -18.2C-17.5 -17.1 -17 -14.1 -18.3 -12.5C-19.6 -10.9 -22.5 -9.2 -23.7 -8.6C-25 -8.1 -25.5 -7.9 -25.9 -9.4Z";
  var WIRE = "M0 9Q78.4 31.6 178.2 8Q242 27.3 330 7";
  var I = "M-11.3 -14.7A11.3 11.3 0 0 1 11.3 -14.7V14.7A11.3 11.3 0 0 1 -11.3 14.7Z";
  var X = "M68.78 12.37L82.91 1.97A10.1 10.1 0 0 1 97.03 4.11A10.1 10.1 0 0 1 94.89 18.23L87.07 23.99A2.5 2.5 0 0 0 87.07 28.01L94.89 33.77A10.1 10.1 0 0 1 97.03 47.89A10.1 10.1 0 0 1 82.91 50.03L68.78 39.63A2.5 2.5 0 0 0 65.82 39.63L51.69 50.03A10.1 10.1 0 0 1 37.57 47.89A10.1 10.1 0 0 1 39.71 33.77L47.53 28.01A2.5 2.5 0 0 0 47.53 23.99L39.71 18.23A10.1 10.1 0 0 1 37.57 4.11A10.1 10.1 0 0 1 51.69 1.97L65.82 12.37A2.5 2.5 0 0 0 68.78 12.37Z";
  var SPARK = "M61.28 -2.71A6.8 6.8 0 0 1 73.92 -2.71L77.39 6.02Q79.6 11.6 85.22 13.71L94.59 17.24A6.8 6.8 0 0 1 94.59 29.97L85.22 33.49Q79.6 35.6 77.39 41.18L73.92 49.91A6.8 6.8 0 0 1 61.28 49.91L57.81 41.18Q55.6 35.6 49.98 33.49L40.61 29.97A6.8 6.8 0 0 1 40.61 17.24L49.98 13.71Q55.6 11.6 57.81 6.02Z";
  var LAMPS = [
    { d: I, middle: [0, 0], color: "#fff" },
    { d: X, middle: [67.3, 26], color: "#f5286b" },
    { d: FRIEND, middle: [75.5, 26], color: "#ffc02e" },
    { d: SPARK, middle: [67.6, 23.6], color: "#d3f95c" },
    { d: ME, middle: [24.5, 26], color: "#b98cff" }
  ];
  var HOOKS = [
    [18.1, 13.5, -7],
    [50.8, 18.6, 5],
    [83.4, 20, -3],
    [116, 18.4, 8],
    [148.7, 14, -5],
    [181.3, 8.9, 4],
    [213.9, 15.5, -8],
    [246.6, 17.4, 6],
    [279.2, 15.6, -4],
    [311.9, 10.8, 7]
  ];
  var FORMING_MS = LIMITS.snowballGapMs + 200;

  // src/ui/new-year/snowfall.ts
  var SHARD = [[0.074, 2.122], [-1.062, 0], [-0.817, -1.046], [0.443, -1.654], [1.145, -0.462], [1.018, 0.371]];
  var CHIP = [[0.567, 1.559], [-0.708, 1.331], [-1.034, 0.072], [-0.266, -1.895], [0.98, -0.766], [0.985, 0.138]];
  var CRUMB = [
    [-0.149, 1.414],
    [-0.967, 0.559],
    [-0.952, -0.424],
    [-0.056, -1.617],
    [0.67, -1.161],
    [0.957, 0.033],
    [0.836, 0.865]
  ];
  var KINDS = [
    { half: 1.7, speed: 17, sides: SHARD },
    { half: 2, speed: 22, sides: CHIP },
    { half: 2.3, speed: 26, sides: CRUMB },
    { half: 2.6, speed: 31, sides: SHARD },
    { half: 2.9, speed: 35, sides: CHIP },
    { half: 3.2, speed: 40, sides: CRUMB }
  ];
  var FIELD = { width: 384, height: 640 };
  var CROWD = 20;
  var WIND = 0.12;
  var ARM = [0.2, 0.34];
  var TURN_S = [8, 14];
  var GOLDEN = 0.618033988749895;
  var ROUND = 7;
  var DOTS = 32;
  var FPS = 30;
  function dice(a, b) {
    let x = BigInt.asUintN(64, a * 0x9E3779B97F4A7C15n + b * 0xD1B54A32D192ED03n);
    x = BigInt.asUintN(64, (x ^ x >> 30n) * 0xBF58476D1CE4E5B9n);
    x = BigInt.asUintN(64, (x ^ x >> 27n) * 0x94D049BB133111EBn);
    return Number((x ^ x >> 31n) >> 40n) / 2 ** 24;
  }
  var between = ([low, high], part) => low + (high - low) * part;
  function outline(half, sides) {
    const dots = Array.from({ length: DOTS }, (_, i) => {
      const [x, y] = [Math.cos(i / DOTS * 2 * Math.PI), Math.sin(i / DOTS * 2 * Math.PI)];
      const there = sides.reduce((sum, [right, down]) => sum + Math.max(x * right + y * down, 0) ** ROUND, 0) ** (1 / ROUND);
      return `${(x / there * half).toFixed(2)} ${(y / there * half).toFixed(2)}`;
    });
    return `M${dots.join("L")}Z`;
  }
  function round3(time, done) {
    const steps = Math.round(time * FPS);
    const ms = (count) => count * 1000 / FPS;
    return { duration: ms(steps), delay: -ms(Math.round(done % 1 * steps)), easing: `steps(${steps})`, iterations: Infinity };
  }
  function snowfall() {
    return KINDS.flatMap(({ half, speed, sides }, kind) => {
      const d = outline(half, sides);
      const side = half * 2 + 2;
      const out = speed * ARM[1] + half;
      const way = FIELD.height + 2 * out;
      const left = -out - WIND * (FIELD.height + out);
      const span = FIELD.width + out + WIND * out - left;
      const part = 1e6 / (CROWD * way);
      const ofKind = BigInt(kind) << 32n;
      return Array.from({ length: Math.ceil(span / part) }, (_, i) => {
        const name = ofKind | BigInt(i);
        const arm = speed * between(ARM, dice(name, 2n));
        const angle = 2 * Math.PI * dice(name, 3n);
        const [right, down] = [arm * Math.cos(angle), arm * Math.sin(angle)];
        return {
          d,
          box: `${-side / 2} ${-side / 2} ${side} ${side}`,
          style: {
            width: side,
            height: side,
            left: left + (i + dice(name, 4n)) * part - WIND * out - right - side / 2,
            top: -out - down - side / 2,
            transformOrigin: `${side / 2 + right}px ${side / 2 + down}px`
          },
          moves: [
            [{ translate: ["0 0", `${WIND * way}px ${way}px`] }, round3(way / speed, dice(ofKind, 0n) + 0.03 * dice(name, 1n) + i * GOLDEN)],
            [{ rotate: ["0turn", i % 2 === 0 ? "1turn" : "-1turn"] }, round3(between(TURN_S, dice(name, 5n)), dice(name, 6n))]
          ]
        };
      });
    });
  }

  // src/ui/new-year/decor.tsx
  var jsx_runtime14 = __toESM(require_jsx_runtime(), 1);
  var ON_PANEL = { id: "on-panel", box: "0 -18 330 32", edge: flat(PANEL_SNOW, 330, 26), light: [-12, 10] };
  var ON_PILL = { id: "on-pill", box: "-35 -35 70 70", edge: round2(PILL_SNOW, 26), light: [-29, -8], small: true };
  function useCalm() {
    const [query] = import_react9.useState(() => matchMedia("(prefers-reduced-motion: reduce)"));
    return import_react9.useSyncExternalStore((changed) => {
      query.addEventListener("change", changed);
      return () => query.removeEventListener("change", changed);
    }, () => query.matches);
  }
  function Snow({ id, box, edge, light, small = false, shown }) {
    const svg = import_react9.useRef(null);
    const grains = import_react9.useRef(null);
    const snow = import_react9.useRef(null);
    const calm = useCalm();
    import_react9.useEffect(() => {
      const el = svg.current;
      const lying = new LyingSnow(el, grains.current, edge, small ? el.parentElement : null);
      snow.current = lying;
      return () => lying.destroy();
    }, [edge, small]);
    import_react9.useEffect(() => snow.current?.show(shown, calm), [shown, calm]);
    return /* @__PURE__ */ jsx_runtime14.jsxs(jsx_runtime14.Fragment, {
      children: [
        /* @__PURE__ */ jsx_runtime14.jsxs("svg", {
          ref: svg,
          className: `snow ${id}`,
          viewBox: box,
          "aria-hidden": "true",
          children: [
            /* @__PURE__ */ jsx_runtime14.jsxs("linearGradient", {
              id,
              gradientUnits: "userSpaceOnUse",
              x1: "0",
              x2: "0",
              y1: light[0],
              y2: light[1],
              children: [
                /* @__PURE__ */ jsx_runtime14.jsx("stop", {
                  stopColor: "#fff"
                }),
                /* @__PURE__ */ jsx_runtime14.jsx("stop", {
                  offset: "1",
                  stopColor: "#cfdff5"
                })
              ]
            }),
            /* @__PURE__ */ jsx_runtime14.jsx("path", {
              fill: `url(#${id})`
            })
          ]
        }),
        /* @__PURE__ */ jsx_runtime14.jsx("canvas", {
          ref: grains,
          className: `grains from-${id}`,
          width: "0",
          height: "0",
          "aria-hidden": "true"
        })
      ]
    });
  }
  var PanelSnow = import_react9.memo(({ shown }) => /* @__PURE__ */ jsx_runtime14.jsx(Snow, {
    ...ON_PANEL,
    shown
  }));
  var PillSnow = import_react9.memo(({ shown }) => /* @__PURE__ */ jsx_runtime14.jsx(Snow, {
    ...ON_PILL,
    shown
  }));
  function Garland() {
    const { panel, sync } = usePanel();
    const { people } = sync.view;
    return /* @__PURE__ */ jsx_runtime14.jsxs("svg", {
      className: "garland",
      viewBox: "0 0 330 46",
      "aria-hidden": "true",
      children: [
        LAMPS.map(({ color }, i) => /* @__PURE__ */ jsx_runtime14.jsxs("radialGradient", {
          id: `glow-${i}`,
          children: [
            /* @__PURE__ */ jsx_runtime14.jsx("stop", {
              offset: ".25",
              stopColor: color,
              stopOpacity: ".5"
            }),
            /* @__PURE__ */ jsx_runtime14.jsx("stop", {
              offset: "1",
              stopColor: color,
              stopOpacity: "0"
            })
          ]
        }, color)),
        /* @__PURE__ */ jsx_runtime14.jsx("path", {
          className: "wire",
          d: WIRE
        }),
        HOOKS.map(([x, y, turn], i) => {
          const kind = i % LAMPS.length;
          const { d, middle, color } = LAMPS[kind];
          const lit = !panel.joined || people[i]?.online === true;
          return /* @__PURE__ */ jsx_runtime14.jsxs("g", {
            className: lit ? "lamp lit" : "lamp",
            transform: `translate(${x} ${y}) rotate(${turn})`,
            children: [
              /* @__PURE__ */ jsx_runtime14.jsx("circle", {
                cy: "9.6",
                r: "16",
                fill: `url(#glow-${kind})`
              }),
              /* @__PURE__ */ jsx_runtime14.jsx("rect", {
                x: "-2.6",
                y: "-1.6",
                width: "5.2",
                height: "5",
                rx: "1.5"
              }),
              /* @__PURE__ */ jsx_runtime14.jsx("path", {
                d,
                style: { color },
                transform: `translate(0 9.8) scale(.235) translate(${-middle[0]} ${-middle[1]})`
              })
            ]
          }, x);
        })
      ]
    });
  }
  var Snowfall = import_react9.memo(({ shown }) => {
    const [flakes] = import_react9.useState(snowfall);
    const sky = import_react9.useRef(null);
    const moves = import_react9.useRef([]);
    const calm = useCalm();
    import_react9.useEffect(() => {
      moves.current = flakes.flatMap((flake, i) => flake.moves.map((move) => sky.current.children[i].animate(...move)));
      return () => moves.current.forEach((move) => move.cancel());
    }, [flakes]);
    import_react9.useEffect(() => moves.current.forEach((move) => shown && !calm ? move.play() : move.pause()), [shown, calm]);
    return /* @__PURE__ */ jsx_runtime14.jsx("div", {
      ref: sky,
      className: "fall",
      "aria-hidden": "true",
      children: flakes.map(({ d, box, style }, i) => /* @__PURE__ */ jsx_runtime14.jsx("i", {
        style,
        children: /* @__PURE__ */ jsx_runtime14.jsx("svg", {
          viewBox: box,
          children: /* @__PURE__ */ jsx_runtime14.jsx("path", {
            d
          })
        })
      }, i))
    });
  });

  // src/ui/components/pill.tsx
  var jsx_runtime15 = __toESM(require_jsx_runtime(), 1);
  var DRAG_THRESHOLD_PX = 4;
  function Pill({ ref, pos, idle, onPos, onDragMove }) {
    const { panel, sync } = usePanel();
    const [dragging, setDragging] = import_react10.useState(false);
    const posRef = import_react10.useRef(pos);
    posRef.current = pos;
    import_react10.useLayoutEffect(() => {
      const el = ref.current;
      if (el === null)
        return;
      if (el.style.transform === "" && el.style.transition === "")
        return;
      el.style.transition = "none";
      el.style.transform = "";
      el.offsetWidth;
      el.style.transition = "";
    }, [pos, ref]);
    const onPointerDown = (down) => {
      if (down.button !== 0)
        return;
      const start = { x: down.clientX, y: down.clientY };
      const from = posRef.current;
      let moved = false;
      let held = true;
      let target = from;
      let frame = 0;
      const node = ref.current;
      try {
        node?.setPointerCapture(down.pointerId);
      } catch {}
      const paint = () => {
        frame = 0;
        const el = ref.current;
        if (el === null)
          return;
        const x = from.right - target.right;
        const y = from.bottom - target.bottom;
        el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        onDragMove(target);
      };
      const onMove = (move) => {
        const dx = move.clientX - start.x;
        const dy = move.clientY - start.y;
        if (!moved && Math.abs(dx) + Math.abs(dy) < DRAG_THRESHOLD_PX)
          return;
        if (!moved) {
          moved = true;
          setDragging(true);
          if (ref.current) {
            ref.current.style.transition = "none";
            dropLensIfSlow(ref.current, () => held);
          }
        }
        target = snapPos(clampPos({ right: from.right - dx, bottom: from.bottom - dy }, window.innerWidth, window.innerHeight));
        if (frame === 0)
          frame = requestAnimationFrame(paint);
      };
      const onUp = () => {
        held = false;
        document.removeEventListener("pointermove", onMove);
        document.removeEventListener("pointerup", onUp);
        document.removeEventListener("pointercancel", onUp);
        if (frame !== 0)
          cancelAnimationFrame(frame);
        try {
          node?.releasePointerCapture(down.pointerId);
        } catch {}
        setDragging(false);
        node?.blur();
        onDragMove(null);
        if (!moved) {
          panel.toggle();
          return;
        }
        savePos(target);
        onPos(target);
      };
      document.addEventListener("pointermove", onMove, { passive: true });
      document.addEventListener("pointerup", onUp, { passive: true });
      document.addEventListener("pointercancel", onUp, { passive: true });
    };
    const alone = panel.joined && !sync.view.people.some((person) => !person.me && person.online);
    const classes = ["pill", "glass"];
    if (panel.joined)
      classes.push("in-room");
    if (dragging)
      classes.push("dragging");
    return /* @__PURE__ */ jsx_runtime15.jsxs("div", {
      ref,
      role: "button",
      tabIndex: 0,
      "aria-label": "Mirix Together",
      "aria-expanded": !panel.collapsed,
      className: classes.join(" "),
      title: words.pill,
      style: { right: `${pos.right}px`, bottom: `${pos.bottom}px` },
      onPointerDown,
      onKeyDown: (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          panel.toggle();
        }
      },
      children: [
        /* @__PURE__ */ jsx_runtime15.jsx(Face, {
          alone
        }),
        panel.festive ? /* @__PURE__ */ jsx_runtime15.jsx(PillSnow, {
          shown: !idle
        }) : null,
        /* @__PURE__ */ jsx_runtime15.jsx("span", {
          className: "dot"
        })
      ]
    });
  }

  // src/ui/store.ts
  var import_react11 = __toESM(require_react(), 1);

  class PanelStore {
    #listeners = new Set;
    #revision = 0;
    subscribe = (listener) => {
      this.#listeners.add(listener);
      return () => {
        this.#listeners.delete(listener);
      };
    };
    getSnapshot = () => this.#revision;
    emit() {
      this.#revision += 1;
      for (const listener of [...this.#listeners])
        listener();
    }
  }
  function useEngineUpdates(store) {
    import_react11.useSyncExternalStore(store.subscribe, store.getSnapshot);
  }

  // src/ui/use-idle-hide.ts
  var import_react12 = __toESM(require_react(), 1);
  var IDLE_HIDE_MS = 2600;
  function useIdleHide(isInteracting) {
    const { sync, player, panel } = usePanel();
    const [hidden, setHidden] = import_react12.useState(false);
    const interactingRef = import_react12.useRef(isInteracting);
    interactingRef.current = isInteracting;
    import_react12.useEffect(() => {
      const watching = () => {
        const { state } = sync.view;
        if (state === "together" || state === "catching")
          return true;
        return player.playing() || sync.view.people.some((p) => p.me && p.mode === "moving");
      };
      let timer = null;
      const tryHide = () => {
        timer = null;
        if (panel.dialog !== null || interactingRef.current?.()) {
          timer = setTimeout(tryHide, IDLE_HIDE_MS);
          return;
        }
        if (!watching())
          return;
        setHidden(true);
      };
      const schedule = () => {
        if (timer)
          clearTimeout(timer);
        timer = setTimeout(tryHide, IDLE_HIDE_MS);
      };
      const arm = () => {
        setHidden(false);
        schedule();
      };
      arm();
      const unsubStore = panel.store.subscribe(() => {
        if (!watching()) {
          if (timer) {
            clearTimeout(timer);
            timer = null;
          }
          setHidden(false);
        } else if (timer === null) {
          schedule();
        }
      });
      const unsubActivity = panel.onActivity(arm);
      document.addEventListener("mousemove", arm, { passive: true });
      document.addEventListener("keydown", arm, { capture: true, passive: true });
      return () => {
        if (timer)
          clearTimeout(timer);
        unsubStore();
        unsubActivity();
        document.removeEventListener("mousemove", arm);
        document.removeEventListener("keydown", arm, { capture: true });
      };
    }, [sync, player, panel]);
    return hidden;
  }

  // src/ui/new-year/styles.ts
  var NEW_YEAR_CSS = `
  .flake {
    flex: none; width: 24px; height: 24px; margin: 0 -5px 0 -4px; padding: 0; border-radius: 50%; background: none;
    display: flex; align-items: center; justify-content: center; color: rgba(255, 255, 255, .6);
  }
  .flake:hover { background: rgba(255, 255, 255, .16); color: #fff; }
  .flake svg { transition: rotate .5s cubic-bezier(.3, 1.4, .5, 1); }
  .flake[aria-pressed="true"] { color: rgba(255, 255, 255, .86); }
  .flake[aria-pressed="true"] svg { rotate: 60deg; }

  /* Снег лежит на краю снаружи, поэтому панель больше не обрезает то, что внутри. Скругление держит само содержимое. */
  .festive .panel { overflow: visible; }
  .festive .panel-body { position: relative; border-radius: inherit; padding-top: 46px; }
  .snow { position: absolute; pointer-events: none; animation: appear .3s ease-out; }
  .on-panel { left: 0; top: -18px; width: 330px; height: 32px; z-index: 1; filter: drop-shadow(0 1.5px 2px rgba(20, 16, 60, .32)); }
  .on-pill { left: -9px; top: -9px; width: 70px; height: 70px; filter: drop-shadow(0 1px 1.5px rgba(20, 20, 60, .35)); }
  /* Крупинки, которые смели с края. Лист под них есть, только пока они летят. */
  .grains { position: absolute; pointer-events: none; height: ${ABOVE + BELOW}px; z-index: 1; }
  .grains[width="0"] { display: none; }
  .from-on-panel { left: ${-ASIDE}px; top: ${-18 - ABOVE}px; width: ${330 + 2 * ASIDE}px; }
  .from-on-pill { left: ${-9 - ASIDE}px; top: ${-9 - ABOVE}px; width: ${70 + 2 * ASIDE}px; }

  .garland { position: absolute; left: 0; top: 0; width: 330px; height: 46px; pointer-events: none; animation: appear .3s ease-out; }
  .wire { fill: none; stroke: rgba(10, 8, 24, .72); stroke-width: 1.6; }
  .lamp rect { fill: #0d0a1c; }
  .lamp circle { opacity: 0; transition: opacity .7s ease-out; }
  .lamp path { fill: #fff; opacity: .26; transition: fill .5s ease-out, opacity .5s ease-out; }
  .lamp.lit circle { opacity: 1; }
  .lamp.lit path { fill: currentColor; opacity: 1; }

  .fall { position: absolute; inset: 0; border-radius: inherit; overflow: hidden; pointer-events: none; opacity: .8; }
  .fall i { position: absolute; }
  .fall svg { display: block; fill: #f0f6ff; }

  .snowball { flex: none; width: 24px; height: 24px; margin: 0 -3px 0 -4px; padding: 2px; border-radius: 50%; background: none; }
  .snowball:hover { background: rgba(255, 255, 255, .17); }
  .snowball svg { display: block; transition: scale .18s ease-out; }
  .snowball:hover svg { scale: 1.12; }
  .snowball:disabled { opacity: 1; background: none; }
  /* На месте брошенного лепится новый. */
  .snowball.thrown svg { animation: form ${FORMING_MS}ms ease-out; }
  @keyframes form { 0%, 14% { scale: 0; } }
  .flying { position: absolute; right: 11px; top: 14px; pointer-events: none; animation: across .36s linear forwards, gone 0s .36s forwards; }
  .flying svg { display: block; animation: over .36s linear; }
  @keyframes across { to { translate: var(--way); } }
  @keyframes over {
    0% { animation-timing-function: ease-out; }
    45% { transform: translateY(-12px) rotate(-90deg); animation-timing-function: ease-in; }
    100% { transform: rotate(-200deg); }
  }
  @keyframes gone { to { visibility: hidden; } }
  /* Снег на кружке с буквой друга. */
  .snowed { position: absolute; left: 10px; top: 9px; pointer-events: none; opacity: 0; animation: snowed 1.14s .34s; }
  .snowed svg { display: block; width: 30px; height: 30px; }
  @keyframes snowed {
    0% { opacity: 1; scale: .6; }
    12% { scale: 1.16; }
    22% { scale: 1; }
    55% { opacity: 1; translate: 0 0; }
    100% { opacity: 0; translate: 0 7px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .flying, .flying svg { animation: none; }
    .flying { visibility: hidden; }
    .flake svg { transition: none; }
  }
`;

  // src/ui/new-year/toggle.tsx
  var jsx_runtime16 = __toESM(require_jsx_runtime(), 1);
  var ARM2 = "M0 0V-6.6M-2 -6L0 -4.2L2 -6";
  function FestiveToggle() {
    const { panel } = usePanel();
    const { festive } = panel;
    if (festive === null)
      return null;
    const label = festive ? words.newYear.off : words.newYear.on;
    return /* @__PURE__ */ jsx_runtime16.jsx("button", {
      className: "flake",
      title: label,
      "aria-label": label,
      "aria-pressed": festive,
      onClick: () => panel.setFestive(!festive),
      children: /* @__PURE__ */ jsx_runtime16.jsx("svg", {
        width: "16",
        height: "16",
        viewBox: "-8 -8 16 16",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: "1.2",
        strokeLinecap: "round",
        strokeLinejoin: "round",
        "aria-hidden": "true",
        children: [0, 60, 120, 180, 240, 300].map((turn) => /* @__PURE__ */ jsx_runtime16.jsx("path", {
          d: ARM2,
          transform: `rotate(${turn})`
        }, turn))
      })
    });
  }

  // src/ui/glass/numbers.ts
  var BEND = [
    50,
    44.1,
    39,
    35.4,
    32.2,
    29.4,
    27.2,
    25,
    22.9,
    21.1,
    19.6,
    18,
    16.5,
    15.2,
    14.1,
    12.9,
    11.9,
    10.9,
    9.9,
    9.2,
    8.3,
    7.6,
    6.9,
    6.1,
    5.7,
    4.9,
    4.4,
    3.9,
    3.4,
    2.9,
    2.7,
    2.1,
    1.9,
    1.6,
    1.3,
    1.2,
    0.9,
    0.7,
    0.5,
    0.3,
    0.1,
    0
  ];
  var BEND_STEP = 0.5;
  var LARGE = {
    tone: [32, 44, 57, 69, 81, 91, 101, 109, 116, 121, 125, 127, 129, 128, 127, 125, 122],
    chroma: 1.07,
    bend: 21,
    blur: 14
  };
  var SMALL = {
    tone: [32, 47, 62, 76, 89, 102, 113, 124, 134, 143, 152, 159, 166, 172, 177, 182, 185],
    chroma: 1.17,
    bend: 34,
    blur: 1.6
  };

  // src/ui/glass/use-glass.ts
  var import_react13 = __toESM(require_react(), 1);

  // src/shared/platform.ts
  function isGecko() {
    try {
      return chrome.runtime.getURL("").startsWith("moz-extension://");
    } catch {
      return false;
    }
  }

  // src/ui/glass/lens.ts
  var SVG = "http://www.w3.org/2000/svg";
  var STILL = 127.5;
  var LUMA = "0.2126 0.7152 0.0722 0 0";
  function bendAt(depth, limit) {
    const at = Math.max(0, depth / BEND_STEP - 0.5);
    const i = Math.floor(at);
    const [near, far] = [BEND[i], BEND[i + 1]];
    if (near === undefined || far === undefined)
      return 0;
    return Math.min(limit, near + (far - near) * (at - i));
  }
  function bendMap(width, height, radius, limit) {
    const shrink = Math.min(width, height) > 100 ? 2 : 1;
    const [cols, rows] = [Math.ceil(width / shrink), Math.ceil(height / shrink)];
    const canvas = document.createElement("canvas");
    canvas.width = cols;
    canvas.height = rows;
    const ctx = canvas.getContext("2d");
    if (ctx === null)
      return "";
    ctx.fillStyle = "rgb(128, 128, 128)";
    ctx.fillRect(0, 0, cols, rows);
    const strip = Math.min(Math.ceil(radius / shrink), Math.floor(cols / 2), Math.floor(rows / 2));
    const fill = (left, top, w, h) => {
      if (w <= 0 || h <= 0)
        return;
      const image = ctx.createImageData(w, h);
      for (let y = 0;y < h; y += 1) {
        for (let x = 0;x < w; x += 1) {
          const fromX = (left + x + 0.5) * width / cols - width / 2;
          const fromY = (top + y + 0.5) * height / rows - height / 2;
          const overX = Math.abs(fromX) - (width / 2 - radius);
          const overY = Math.abs(fromY) - (height / 2 - radius);
          const inCorner = overX > 0 && overY > 0;
          const reach = inCorner ? Math.hypot(overX, overY) : Math.max(overX, overY);
          const share = bendAt(Math.max(0, radius - reach), limit) / limit;
          const [normX, normY] = inCorner ? [overX / reach, overY / reach] : overX > overY ? [1, 0] : [0, 1];
          const i = (y * w + x) * 4;
          image.data[i] = STILL - STILL * share * normX * Math.sign(fromX);
          image.data[i + 1] = STILL - STILL * share * normY * Math.sign(fromY);
          image.data[i + 2] = 128;
          image.data[i + 3] = 255;
        }
      }
      ctx.putImageData(image, left, top);
    };
    fill(0, 0, cols, strip);
    fill(0, rows - strip, cols, strip);
    fill(0, strip, strip, rows - 2 * strip);
    fill(cols - strip, strip, strip, rows - 2 * strip);
    return canvas.toDataURL();
  }
  function node(name, attrs, children = []) {
    const el = document.createElementNS(SVG, name);
    for (const [key, value] of Object.entries(attrs))
      el.setAttribute(key, String(value));
    el.append(...children);
    return el;
  }
  function toneSteps({ tone, chroma }) {
    const table = tone.map((v, i) => (v / 255 - chroma * i / (tone.length - 1) + 0.5).toFixed(4)).join(" ");
    const curves = ["feFuncR", "feFuncG", "feFuncB"].map((name) => node(name, { type: "table", tableValues: table }));
    return [
      node("feColorMatrix", { in: "SourceGraphic", type: "matrix", values: `${LUMA} ${LUMA} ${LUMA} 0 0 0 1 0`, result: "luma" }),
      node("feComponentTransfer", { in: "luma", result: "shift" }, curves),
      node("feComposite", {
        in: "SourceGraphic",
        in2: "shift",
        operator: "arithmetic",
        k1: 0,
        k2: chroma,
        k3: 1,
        k4: -0.5,
        result: "toned"
      })
    ];
  }
  function lens(id, width, height, radius, material) {
    const area = { x: 0, y: 0, width, height };
    return node("filter", {
      id,
      ...area,
      filterUnits: "userSpaceOnUse",
      primitiveUnits: "userSpaceOnUse",
      "color-interpolation-filters": "sRGB"
    }, [
      ...toneSteps(material),
      node("feImage", { ...area, href: bendMap(width, height, radius, material.bend), preserveAspectRatio: "none", result: "bend" }),
      node("feDisplacementMap", { in: "toned", in2: "bend", scale: 2 * material.bend, xChannelSelector: "R", yChannelSelector: "G" })
    ]);
  }

  // src/ui/glass/use-glass.ts
  var made = 0;
  var canBend = () => !isGecko() && CSS.supports("backdrop-filter", "url(#a)");
  function useGlass(target, defs, material, shown) {
    import_react13.useLayoutEffect(() => {
      const el = target.current;
      const svg = defs.current;
      if (!shown || el === null || svg === null || !canBend())
        return;
      let current = null;
      let size = "";
      const fit = () => {
        const [width, height] = [el.offsetWidth, el.offsetHeight];
        if (width === 0 || height === 0 || size === `${width}x${height}`)
          return;
        size = `${width}x${height}`;
        made += 1;
        const radius = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, width / 2, height / 2);
        const next = lens(`mirix-lens-${made}`, width, height, radius, material);
        svg.append(next);
        el.style.setProperty("--lens", `blur(${material.blur}px) url(#${next.id})`);
        current?.remove();
        current = next;
      };
      fit();
      const observer = new ResizeObserver(fit);
      observer.observe(el);
      return () => {
        observer.disconnect();
        el.style.removeProperty("--lens");
        current?.remove();
      };
    }, [target, defs, material, shown]);
  }

  // src/ui/site-mute.ts
  var KEY_PREFIX2 = "siteMuted:";
  function overlayVisible(v) {
    if (v.summoned)
      return true;
    if (v.inRoom)
      return true;
    if (v.muted)
      return false;
    return v.hasVideo;
  }
  function storageKey2() {
    return `${KEY_PREFIX2}${location.hostname}`;
  }
  async function loadMuted() {
    try {
      const key = storageKey2();
      const stored = await chrome.storage.local.get(key);
      return stored[key] === true;
    } catch {
      return false;
    }
  }
  function saveMuted(muted) {
    try {
      const req = muted ? chrome.storage.local.set({ [storageKey2()]: true }) : chrome.storage.local.remove(storageKey2());
      Promise.resolve(req).catch(() => {});
    } catch {}
  }
  function siteLabel() {
    return location.hostname.replace(/^www\./u, "");
  }

  // src/ui/components/panel-root.tsx
  var jsx_runtime17 = __toESM(require_jsx_runtime(), 1);
  function PanelRoot() {
    const { tab, panel, logoUrl } = usePanel();
    useEngineUpdates(panel.store);
    const [pos, setPos] = import_react14.useState(DEFAULT_POS);
    const [view, setView] = import_react14.useState({ width: 1280, height: 720 });
    const [panelHeight, setPanelHeight] = import_react14.useState(0);
    const overlayRef = import_react14.useRef(null);
    const panelRef = import_react14.useRef(null);
    const pillRef = import_react14.useRef(null);
    const lensesRef = import_react14.useRef(null);
    const dragPos = import_react14.useRef(null);
    const idle = useIdleHide(() => {
      if (dragPos.current !== null)
        return true;
      const overlay = overlayRef.current;
      if (overlay !== null && typeof overlay.querySelector === "function" && overlay.querySelector(":hover") !== null) {
        return true;
      }
      const box = panelRef.current;
      if (box !== null && !panel.collapsed && typeof box.matches === "function" && box.matches(":focus-within")) {
        return true;
      }
      return false;
    });
    const visible = panel.muted !== null && overlayVisible({
      inRoom: panel.joined,
      hasVideo: tab.hasVideo(),
      summoned: panel.summoned,
      muted: panel.muted
    });
    import_react14.useEffect(() => {
      loadPos().then((saved) => {
        setPos(clampPos(saved, window.innerWidth, window.innerHeight));
      });
    }, []);
    useGlass(panelRef, lensesRef, LARGE, visible);
    useGlass(pillRef, lensesRef, SMALL, visible);
    const boxInputs = import_react14.useRef({ height: panelHeight, view, pos });
    boxInputs.current = { height: panelHeight, view, pos };
    const applyBox = import_react14.useCallback(() => {
      const el = panelRef.current;
      if (el === null)
        return;
      const { height, view: viewport, pos: home } = boxInputs.current;
      applyPanelBox(el.style, home, height, viewport);
      el.style.translate = dragPos.current === null ? "" : panelShift(home, dragPos.current, height, viewport);
      el.style.willChange = dragPos.current === null ? "" : "transform";
    }, []);
    const onDragMove = import_react14.useCallback((live) => {
      dragPos.current = live;
      if (live !== null)
        applyBox();
    }, [applyBox]);
    import_react14.useLayoutEffect(applyBox);
    import_react14.useEffect(() => {
      const onResize = () => {
        setView({ width: window.innerWidth, height: window.innerHeight });
        setPos((p) => clampPos(p, window.innerWidth, window.innerHeight));
      };
      onResize();
      window.addEventListener("resize", onResize, { passive: true });
      return () => window.removeEventListener("resize", onResize);
    }, []);
    import_react14.useLayoutEffect(() => {
      if (!visible)
        return;
      const el = panelRef.current;
      if (el === null)
        return;
      const measure = () => setPanelHeight(el.offsetHeight);
      measure();
      if (typeof ResizeObserver !== "function")
        return;
      const observer = new ResizeObserver(measure);
      observer.observe(el);
      return () => observer.disconnect();
    }, [visible]);
    if (!visible)
      return null;
    const open = !panel.collapsed && !idle;
    const classes = ["overlay"];
    if (idle)
      classes.push("idle");
    if (panel.festive)
      classes.push("festive");
    return /* @__PURE__ */ jsx_runtime17.jsxs("div", {
      ref: overlayRef,
      className: classes.join(" "),
      children: [
        /* @__PURE__ */ jsx_runtime17.jsx("style", {
          children: PANEL_CSS
        }),
        panel.festive === null ? null : /* @__PURE__ */ jsx_runtime17.jsx("style", {
          children: NEW_YEAR_CSS
        }),
        /* @__PURE__ */ jsx_runtime17.jsx("svg", {
          ref: lensesRef,
          className: "lenses",
          "aria-hidden": "true"
        }),
        /* @__PURE__ */ jsx_runtime17.jsx(Pill, {
          ref: pillRef,
          pos,
          idle,
          onPos: setPos,
          onDragMove
        }),
        /* @__PURE__ */ jsx_runtime17.jsxs("div", {
          ref: panelRef,
          className: panel.collapsed ? "panel glass" : "panel glass open",
          children: [
            panel.festive ? /* @__PURE__ */ jsx_runtime17.jsxs(jsx_runtime17.Fragment, {
              children: [
                /* @__PURE__ */ jsx_runtime17.jsx(Snowfall, {
                  shown: open
                }),
                /* @__PURE__ */ jsx_runtime17.jsx(PanelSnow, {
                  shown: open
                })
              ]
            }) : null,
            /* @__PURE__ */ jsx_runtime17.jsxs("div", {
              className: panel.dialog === null ? "panel-body" : "panel-body asking",
              children: [
                panel.festive ? /* @__PURE__ */ jsx_runtime17.jsx(Garland, {}) : null,
                /* @__PURE__ */ jsx_runtime17.jsxs("div", {
                  className: "head",
                  children: [
                    /* @__PURE__ */ jsx_runtime17.jsx("img", {
                      src: logoUrl,
                      alt: ""
                    }),
                    /* @__PURE__ */ jsx_runtime17.jsxs("span", {
                      className: "title",
                      children: [
                        /* @__PURE__ */ jsx_runtime17.jsx("b", {
                          children: "Mirix Together"
                        }),
                        /* @__PURE__ */ jsx_runtime17.jsx("span", {
                          className: "ver",
                          children: BUILD_VERSION
                        })
                      ]
                    }),
                    /* @__PURE__ */ jsx_runtime17.jsx("span", {
                      className: "status",
                      children: panel.statusText
                    }),
                    /* @__PURE__ */ jsx_runtime17.jsx(FestiveToggle, {})
                  ]
                }),
                /* @__PURE__ */ jsx_runtime17.jsx(Notices, {}),
                panel.joined ? /* @__PURE__ */ jsx_runtime17.jsx(RoomView, {}) : /* @__PURE__ */ jsx_runtime17.jsx(JoinView, {})
              ]
            }),
            /* @__PURE__ */ jsx_runtime17.jsx(ConfirmDialog, {})
          ]
        })
      ]
    });
  }

  // src/ui/last-film.ts
  var KEY = "mirixLastFilm";
  function guarded(run) {
    try {
      return run();
    } catch {
      return null;
    }
  }
  var lastFilm = () => guarded(() => sessionStorage.getItem(KEY));
  var rememberFilm = (id) => void guarded(() => sessionStorage.setItem(KEY, id));
  var forgetFilm = () => void guarded(() => sessionStorage.removeItem(KEY));

  // src/ui/glass/warm.ts
  var SURFACES = [
    { width: 330, height: 384, radius: 26, material: LARGE },
    { width: 52, height: 52, radius: 26, material: SMALL }
  ];
  var PLACES2 = [[1, 1], [0.5, 0.5], [0, 0], [0.5, 1], [1, 0.5], [0, 0.5], [0.5, 0]];
  var STEPS = 16;
  var FLIGHT = Array.from({ length: STEPS }, (_, i) => SMALLEST ** ((i + 1) / STEPS));
  function box(className, css, ...children) {
    const el = document.createElement("div");
    el.className = className;
    el.style.cssText = css;
    el.append(...children);
    return el;
  }
  function warmUp(root) {
    if (!canBend())
      return;
    const style = document.createElement("style");
    style.textContent = PANEL_CSS;
    const lenses = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    lenses.setAttribute("class", "lenses");
    const stage = box("", "", style, lenses);
    for (const { width, height, radius, material } of SURFACES) {
      const filter = lens(`mirix-warm-${width}`, width, height, radius, material);
      lenses.append(filter);
      const glass = `--lens: blur(${material.blur}px) url(#${filter.id}); width: ${width}px; height: ${height}px; border-radius: ${radius}px;`;
      for (const [x, y] of PLACES2) {
        const left = Math.round((innerWidth - width) * x);
        const top = Math.round((innerHeight - height) * y);
        stage.append(box("glass copy", `${glass} left: ${left}px; top: ${top}px;`));
        if (material !== LARGE || x !== y || x === 0)
          continue;
        for (const scale of FLIGHT) {
          stage.append(box("glass copy", `${glass} left: ${left}px; top: ${top}px; transform: scale(${scale});`));
        }
      }
      if (material === LARGE) {
        stage.append(box("panel glass warm", `${glass} right: 24px; bottom: 88px;`, box("panel-body", "", "Mirix"), box("dialog", "", "Mirix")));
      }
    }
    root.append(stage);
    requestAnimationFrame(() => requestAnimationFrame(() => stage.remove()));
  }

  // src/ui/new-year/season.ts
  var KEY2 = "newYear";
  function isSeason(now = new Date) {
    const day = (now.getMonth() + 1) * 100 + now.getDate();
    return day >= 1215 || day <= 114;
  }
  async function loadFestive() {
    try {
      const stored = await chrome.storage.local.get(KEY2);
      return stored[KEY2] !== false;
    } catch {
      return true;
    }
  }
  function saveFestive(on) {
    try {
      chrome.storage.local.set({ [KEY2]: on }).catch(() => {});
    } catch {}
  }

  // src/ui/new-year/splash.ts
  var NS = "http://www.w3.org/2000/svg";
  var TURN = Math.PI * 2;
  var AT_ONCE = 5;
  var FLIGHT_MS = 320;
  var MELT_AFTER_MS = 1700;
  var MELT_MS = 900;
  var CSS2 = `
  :host { all: initial; position: fixed; inset: 0; width: 100%; height: 100%; overflow: hidden; pointer-events: none; }
  .hit { position: absolute; }
  svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
  .from {
    position: absolute; left: 50%; top: 94%; translate: -50% 0; padding: 9px 16px; border-radius: 19px;
    background: rgba(38, 26, 66, .93); box-shadow: inset 0 .5px 0 rgba(255, 255, 255, .4), 0 6px 20px rgba(0, 0, 0, .25);
    color: #fff; font: 500 14px/1.45 -apple-system, BlinkMacSystemFont, 'Segoe UI Variable Text', 'Segoe UI', Roboto, sans-serif;
    white-space: nowrap; max-width: 90vw; overflow: hidden; text-overflow: ellipsis; -webkit-font-smoothing: antialiased;
  }
`;
  var sheet = null;
  var made2 = 0;
  var between2 = (from, to) => from + Math.random() * (to - from);
  function svg(tag, attributes, ...children) {
    const el = document.createElementNS(NS, tag);
    for (const [name, value] of Object.entries(attributes))
      el.setAttribute(name, String(value));
    el.append(...children);
    return el;
  }
  function specks(count, distance, radius, more = () => ({})) {
    return Array.from({ length: count }, (_, i) => {
      const angle = (i + between2(-0.4, 0.4)) / count * TURN;
      const far = distance();
      return svg("circle", { cx: Math.cos(angle) * far, cy: Math.sin(angle) * far, r: radius(), ...more() });
    });
  }
  function ball() {
    made2 += 1;
    const id = (name) => `${name}-${made2}`;
    const lumps = [svg("circle", { r: 92 }), ...specks(21, () => between2(85, 94), () => between2(13, 26))];
    const face = (x, y) => svg("g", { transform: `translate(${x} ${y}) rotate(-9) scale(1.12) translate(-50 -47)` }, ...[ME, FRIEND, MOUTH].map((d) => svg("path", { d })));
    const around = { x: -200, y: -200, width: 400, height: 400, maskUnits: "userSpaceOnUse" };
    const all = { x: -200, y: -200, width: 400, height: 400, fill: "#fff" };
    const snow = svg("radialGradient", { id: id("light"), gradientUnits: "userSpaceOnUse", cx: -26, cy: -34, r: 150 }, ...[[".3", "#fff"], [".78", "#e4eefb"], ["1", "#c9dbf4"]].map(([offset, color]) => svg("stop", { offset, "stop-color": color })));
    return svg("svg", { viewBox: "-150 -150 300 300" }, svg("defs", {}, snow, svg("filter", { id: id("shade"), x: "-20%", y: "-20%", width: "140%", height: "150%" }, svg("feDropShadow", { dx: 0, dy: 5, stdDeviation: 7, "flood-color": "#160f3a", "flood-opacity": 0.34 })), svg("clipPath", { id: id("lump") }, ...lumps.map((lump) => lump.cloneNode())), svg("mask", { id: id("deep"), ...around }, svg("rect", all), face(0, 0)), svg("mask", { id: id("top"), ...around }, svg("rect", all), face(1.6, 4.5))), svg("g", { filter: `url(#${id("shade")})` }, svg("g", { mask: `url(#${id("deep")})` }, svg("g", { fill: "#b4c9ea", transform: "translate(1.5 5)" }, ...lumps.map((lump) => lump.cloneNode()))), svg("g", { mask: `url(#${id("top")})` }, svg("g", { fill: `url(#${id("light")})` }, ...lumps), svg("g", { fill: "#cddef6", "clip-path": `url(#${id("lump")})` }, ...specks(30, () => Math.sqrt(Math.random()) * 92, () => between2(2, 8), () => ({ opacity: between2(0.25, 0.65) }))))));
  }
  function crumbs() {
    return svg("svg", { viewBox: "-150 -150 300 300" }, svg("g", { fill: "#eef5ff" }, ...specks(90, () => between2(98, 118) + Math.random() ** 2 * 62, () => between2(0.6, 3.4), () => ({ opacity: between2(0.45, 1) }))), ...specks(9, () => between2(118, 150), () => between2(3.5, 8.5)).flatMap((lump) => {
      const [x, y, r] = ["cx", "cy", "r"].map((name) => Number(lump.getAttribute(name)));
      lump.setAttribute("fill", "#dbe8fa");
      return [lump, svg("circle", { cx: x + r * between2(0.5, 0.9), cy: y + r * between2(-0.8, 0.8), r: r * between2(0.5, 0.9), fill: "#dbe8fa" })];
    }));
  }
  function unfold() {
    if (sheet === null) {
      const host = document.createElement("div");
      host.popover = "manual";
      const root = host.attachShadow({ mode: "closed" });
      const style = document.createElement("style");
      style.textContent = CSS2;
      root.append(style);
      document.documentElement.append(host);
      sheet = { host, root };
    } else {
      sheet.host.hidePopover();
    }
    sheet.host.showPopover();
    return sheet.root;
  }
  function splash(name) {
    if (document.hidden || sheet !== null && sheet.root.querySelectorAll(".hit").length >= AT_ONCE)
      return;
    const root = unfold();
    const [width, height] = [innerWidth, innerHeight];
    const size = Math.min(Math.max(Math.min(width, height) * 0.56, 190), 460);
    const [x, y] = [width * between2(0.3, 0.7), height * between2(0.3, 0.52)];
    const hit = document.createElement("div");
    hit.className = "hit";
    hit.style.cssText = `left: ${x - size / 2}px; top: ${y - size / 2}px; width: ${size}px; height: ${size}px;`;
    const from = document.createElement("div");
    from.className = "from";
    from.textContent = words.newYear.hit(name || words.guest);
    const [lump, dust] = [ball(), crumbs()];
    hit.append(dust, lump, from);
    root.append(hit);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      hit.animate({ opacity: [0, 1] }, 200);
    } else {
      const flight = { duration: FLIGHT_MS, fill: "backwards" };
      const side = Math.random() < 0.5 ? -1 : 1;
      lump.animate({ translate: [`${side * width * 0.3}px ${height * 0.34}px`, "0 0"] }, { ...flight, easing: "cubic-bezier(.3, .5, .6, 1)" });
      lump.animate({ scale: [0.06, 1.12], rotate: [`${side * 200}deg`, "0deg"] }, { ...flight, easing: "cubic-bezier(.5, .1, .9, .6)" });
      const landed = { delay: FLIGHT_MS, fill: "backwards" };
      lump.animate({ scale: ["1.12", "1.07 .92", "1"] }, { delay: FLIGHT_MS, duration: 220, easing: "ease-out" });
      dust.animate({ scale: [0.5, 1], opacity: [0, 1, 1] }, { ...landed, duration: 340, easing: "cubic-bezier(.1, .8, .3, 1)" });
      from.animate({ opacity: [0, 1], transform: ["translateY(-8px)", "none"] }, { ...landed, duration: 240, easing: "ease-out" });
      dust.animate({ translate: ["0 0", `0 ${size * 0.16}px`] }, { delay: MELT_AFTER_MS, duration: MELT_MS, easing: "ease-in" });
      from.animate({ opacity: [1, 0] }, { delay: MELT_AFTER_MS - 200, duration: 250, fill: "forwards" });
      lump.animate({ transform: ["none", `translateY(${size * 0.13}px) scale(.97, 1.09)`] }, { delay: MELT_AFTER_MS, duration: MELT_MS, easing: "ease-in" });
    }
    hit.animate({ opacity: [1, 1, 0] }, { delay: MELT_AFTER_MS, duration: MELT_MS, fill: "forwards" }).onfinish = () => {
      hit.remove();
      if (root.querySelector(".hit") !== null)
        return;
      sheet?.host.remove();
      sheet = null;
    };
  }

  // src/ui/mount.tsx
  var jsx_runtime18 = __toESM(require_jsx_runtime(), 1);
  var TICK_MS2 = 250;

  class PanelController {
    collapsed = true;
    summoned = false;
    muted = null;
    festive = null;
    target = null;
    dialog = null;
    name = words.guest;
    store = new PanelStore;
    #parts;
    #host;
    #root;
    #activityListeners = new Set;
    #stops = [];
    #entering = null;
    #refused = null;
    #viewAt = 0;
    constructor(parts) {
      this.#parts = parts;
      document.getElementById(PANEL_ID)?.remove();
      const host = document.createElement("div");
      host.id = PANEL_ID;
      host.lang = LANG;
      this.#host = host;
      const shadow = host.attachShadow({ mode: "closed" });
      for (const type of ["keydown", "keyup", "keypress"]) {
        shadow.addEventListener(type, (e) => {
          const target = e.composedPath()[0];
          if (target?.tagName === "INPUT" || target?.tagName === "TEXTAREA")
            e.stopPropagation();
        });
      }
      this.mount();
      const onFullscreen = () => this.mount();
      document.addEventListener("fullscreenchange", onFullscreen);
      this.#stops.push(() => document.removeEventListener("fullscreenchange", onFullscreen));
      this.#stops.push(parts.sync.onView(() => this.#onView()));
      const timer = setInterval(() => {
        if (!this.collapsed && this.joined)
          this.store.emit();
      }, TICK_MS2);
      this.#stops.push(() => clearInterval(timer));
      loadMuted().then((muted) => {
        this.muted = muted;
        this.render();
        if (!muted)
          requestIdleCallback(() => warmUp(shadow), { timeout: 1500 });
      });
      this.#loadName();
      if (isSeason())
        loadFestive().then((on) => this.#dress(on));
      this.#stops.push(parts.sync.onSnowball((from) => {
        if (this.festive)
          splash(from);
      }));
      const deps = { ...parts, panel: this, logoUrl: chrome.runtime.getURL("icons/icon128.png") };
      this.#root = import_client.createRoot(shadow);
      this.#root.render(/* @__PURE__ */ jsx_runtime18.jsx(PanelContext, {
        value: deps,
        children: /* @__PURE__ */ jsx_runtime18.jsx(PanelRoot, {})
      }));
    }
    mount() {
      const target = document.fullscreenElement ?? document.documentElement;
      if (this.#host.parentNode !== target) {
        if (this.#host.isConnected && target.moveBefore)
          target.moveBefore(this.#host, null);
        else
          target.appendChild(this.#host);
      }
      this.#host.toggleAttribute(FULL, document.fullscreenElement !== null);
    }
    keepMounted() {
      if (!this.#host.isConnected)
        this.mount();
    }
    destroy() {
      for (const stop of this.#stops)
        stop();
      this.#root.unmount();
      this.#host.remove();
    }
    get joined() {
      const { link, code } = this.#parts.sync.view;
      return (link === "online" || link === "lost") && code !== null;
    }
    get joining() {
      return this.#entering !== null || this.#parts.sync.view.link === "connecting";
    }
    get statusText() {
      const { status } = words;
      if (this.#entering === "create")
        return status.creating;
      if (this.#entering === "join")
        return status.joining;
      const { link } = this.#parts.sync.view;
      return link === "online" || link === "lost" || link === "connecting" ? status[link] : status.out;
    }
    get refused() {
      return this.#refused;
    }
    get gone() {
      const { gone } = this.#parts.sync.view;
      return gone === null ? null : GONE[gone];
    }
    get hint() {
      return this.#parts.sync.view.need?.what === "any-press" ? AUTOPLAY_HINT : null;
    }
    sinceView() {
      return (performance.now() - this.#viewAt) / 1000;
    }
    leftRoomFilm() {
      const offered = this.#parts.sync.view.offer?.id;
      return offered !== undefined && offered === lastFilm();
    }
    create(name) {
      this.#updateName(name);
      this.#enter("create", this.#parts.sync.create(this.name));
    }
    join(code, name) {
      this.#updateName(name);
      this.#enter("join", this.#parts.sync.join(code, this.name));
    }
    leave() {
      forgetFilm();
      this.#refused = null;
      this.#parts.sync.leave();
    }
    forgive() {
      if (this.#refused === null)
        return;
      this.#refused = null;
      this.render();
    }
    rename(name) {
      this.#updateName(name);
      const answer = this.#parts.sync.rename(this.name);
      this.#ask(answer);
      return answer;
    }
    kick(id) {
      this.#ask(this.#parts.sync.kick(id));
    }
    throwSnowball(id) {
      if (this.target !== null)
        return;
      this.target = id;
      setTimeout(() => {
        this.target = null;
        this.render();
      }, FORMING_MS);
      this.#parts.sync.throwSnowball(id);
      this.render();
    }
    share() {
      this.#ask(this.#parts.sync.share());
    }
    acceptOffer() {
      this.#ask(this.#parts.sync.acceptOffer());
    }
    declineOffer() {
      this.#ask(this.#parts.sync.declineOffer());
    }
    confirm(question) {
      this.dialog = { ...question, joined: this.joined };
      this.render();
    }
    acceptDialog() {
      const action = this.dialog?.action;
      this.closeDialog();
      action?.();
    }
    closeDialog() {
      this.dialog = null;
      this.render();
    }
    toggle() {
      this.collapsed = !this.collapsed;
      if (this.collapsed)
        this.dialog = null;
      this.render();
    }
    summon() {
      this.summoned = true;
      this.collapsed = false;
      this.noteActivity();
      this.render();
    }
    muteSite() {
      this.confirm({
        text: words.ask.mute(siteLabel()),
        okLabel: words.ask.muteOk,
        action: () => {
          this.muted = true;
          this.summoned = false;
          this.collapsed = true;
          saveMuted(true);
          this.render();
        }
      });
    }
    unmuteSite() {
      this.muted = false;
      saveMuted(false);
      this.render();
    }
    setFestive(on) {
      saveFestive(on);
      this.#dress(on);
    }
    onActivity(fn) {
      this.#activityListeners.add(fn);
      return () => {
        this.#activityListeners.delete(fn);
      };
    }
    noteActivity() {
      for (const fn of [...this.#activityListeners])
        fn();
    }
    render() {
      if (this.dialog !== null && this.dialog.joined !== this.joined)
        this.dialog = null;
      if (!this.collapsed)
        dropLensIfSlowAtRest(this.#host);
      this.store.emit();
    }
    #dress(on) {
      this.festive = on;
      this.#parts.sync.showSnowballs(on);
      this.render();
    }
    #onView() {
      this.#viewAt = performance.now();
      const { watching, offer, state } = this.#parts.sync.view;
      if (watching !== null && offer === null && state !== "away")
        rememberFilm(watching.film.id);
      this.render();
    }
    #enter(how, answer) {
      this.#entering = how;
      this.#refused = null;
      this.render();
      answer.then((result) => {
        this.#entering = null;
        if (result.ok)
          this.collapsed = false;
        else
          this.#refused = { ...REFUSED[result.why] };
        this.render();
      });
    }
    #ask(answer) {
      answer.then((result) => {
        this.#refused = null;
        if (!result.ok)
          this.#refused = { ...REFUSED[result.why], field: undefined };
        this.render();
      });
    }
    async #loadName() {
      try {
        const { displayName } = await chrome.storage.local.get("displayName");
        if (typeof displayName !== "string" || displayName === "")
          return;
        this.name = displayName;
        this.render();
      } catch {}
    }
    #updateName(raw) {
      const name = raw.trim().slice(0, MAX_NAME_LENGTH);
      if (name === "" || name === this.name)
        return;
      this.name = name;
      try {
        chrome.storage.local.set({ displayName: name }).catch(() => {});
      } catch {}
    }
  }

  // src/shared/tab-messages.ts
  var isRecord = (value) => typeof value === "object" && value !== null;

  // src/shared/site-events.ts
  var TOGGLE_PANEL_EVENT = "toggle-panel";
  var SITE_PLAY_EVENT = "mirix-play";
  var SITE_PAUSE_EVENT = "mirix-pause";

  // src/content/dom.ts
  function textOf(el) {
    return (el?.textContent ?? "").replace(/\s+/gu, " ").trim();
  }
  function isVisible(el) {
    const box = el.getBoundingClientRect();
    return box.width > 0 && box.height > 0 && getComputedStyle(el).visibility !== "hidden";
  }
  function targetOf(e) {
    const target = e.composedPath()[0] ?? e.target;
    return target instanceof Element ? target : null;
  }
  function onEvents(target, types, listener) {
    const options = { capture: true, passive: true };
    for (const type of types)
      target.addEventListener(type, listener, options);
    return () => {
      for (const type of types)
        target.removeEventListener(type, listener, options);
    };
  }
  function every(ms, run) {
    const timer = setInterval(run, ms);
    return () => clearInterval(timer);
  }
  function together(...stops) {
    return () => {
      for (const stop of stops)
        stop();
    };
  }
  function until(done, { every, limit, again }) {
    const end = performance.now() + limit;
    return new Promise((resolve) => {
      const check = () => {
        if (done())
          resolve(true);
        else if (performance.now() > end)
          resolve(false);
        else {
          again?.();
          setTimeout(check, every);
        }
      };
      check();
    });
  }

  // src/content/env.ts
  var IS_TOP = window.top === window;
  var onKinopoisk = () => /(^|\.)kinopoisk\.ru$/u.test(location.hostname);

  // src/content/fullscreen.ts
  var LIMIT_MS = 1500;

  class Fullscreen {
    #left = () => {};
    playerLeft() {
      this.#left();
    }
    leave() {
      if (!(document.fullscreenElement instanceof HTMLIFrameElement))
        return null;
      return new Promise((resolve) => {
        this.#left = resolve;
        setTimeout(resolve, LIMIT_MS);
        document.exitFullscreen().catch(() => resolve());
      });
    }
  }

  // src/content/urls.ts
  var PERSONAL_PARAMS = new Set([
    "from",
    "source",
    "ysclid",
    "rs",
    "playingContentId",
    "watchDeviceId",
    "rt",
    "localSessionId"
  ]);
  var EPISODE_PARAMS = new Set(["season", "episode", "e", "s", "ep", "seria", "series"]);
  var VOLATILE_PARAMS = new Set([
    "token",
    "sign",
    "sig",
    "signature",
    "expires",
    "uid",
    "rand",
    "hash",
    "session",
    "start_from",
    "_",
    "t",
    "ts",
    "kp.user",
    "d",
    "d_sign",
    "pd",
    "pd_sign",
    "ref",
    "ref_sign"
  ]);
  var AD_HOSTS = [
    "yandex.",
    "adfox",
    "googlesyndication",
    "doubleclick",
    "imasdk",
    "buzzoola",
    "adriver",
    "mediametrics",
    "criteo",
    "admixer",
    "adfinity"
  ];
  var EPISODE_IN_PATH = /([/_-](?:episode|ep|seria|seriya|serija|серия)[-_/]?)(\d{1,4})(?=[./_-]|$)/iu;
  var SEASON_IN_PATH = /[/_-](?:season|sezon|сезон)[-_/]?(\d{1,2})(?=[./_-]|$)/iu;
  function dropParams(url, drop) {
    const doomed = [];
    url.searchParams.forEach((value, key) => {
      if (drop(key, value))
        doomed.push(key);
    });
    for (const key of doomed)
      url.searchParams.delete(key);
    url.searchParams.sort();
    url.hash = "";
  }
  var isPersonal = (key) => PERSONAL_PARAMS.has(key) || key.startsWith("utm_");
  var PLAYER_MARK = "watch";
  var isPlayerMark = (key, value) => key === PLAYER_MARK && value === "";
  var CINEMA_PARAMS = new Set(["season", "episode", PLAYER_MARK]);
  var isCinemaFilm = ({ hostname, pathname }) => hostname === "hd.kinopoisk.ru" && pathname.startsWith("/film/");
  function dropPersonal(url) {
    const cinema = isCinemaFilm(url);
    dropParams(url, (key) => isPersonal(key) || cinema && !CINEMA_PARAMS.has(key));
  }
  function parse(raw, base) {
    try {
      return new URL(raw, base);
    } catch {
      return null;
    }
  }
  function decoded(path) {
    try {
      return decodeURI(path);
    } catch {
      return path;
    }
  }
  var isSafeAddress = (raw) => parse(raw)?.protocol === "https:";
  function readAddress(href) {
    const url = parse(href);
    if (url === null || url.protocol !== "https:")
      return null;
    dropPersonal(url);
    const inPath = EPISODE_IN_PATH.exec(decoded(url.pathname));
    const episode = url.searchParams.get("episode") ?? url.searchParams.get("ep") ?? inPath?.[2] ?? "";
    const season = url.searchParams.get("season") ?? SEASON_IN_PATH.exec(decoded(url.pathname))?.[1] ?? "";
    const film = new URL(url);
    dropParams(film, (key, value) => EPISODE_PARAMS.has(key.toLowerCase()) || isPlayerMark(key, value));
    const path = decoded(film.pathname).replace(EPISODE_IN_PATH, "$1").replace(SEASON_IN_PATH, "/season");
    return { film: `${film.hostname.replace(/^www\./u, "")}${path}${film.search}`, url: url.href, season, episode };
  }
  function addressOfEpisode(href, season, episode) {
    const url = parse(href);
    if (url === null)
      return null;
    dropPersonal(url);
    const path = decoded(url.pathname);
    if (EPISODE_IN_PATH.test(path)) {
      url.pathname = path.replace(EPISODE_IN_PATH, `$1${episode}`).replace(SEASON_IN_PATH, (part, old) => season === "" ? part : part.replace(old, season));
      return url.href;
    }
    url.searchParams.set(url.searchParams.has("ep") ? "ep" : "episode", episode);
    if (season !== "")
      url.searchParams.set("season", season);
    return url.href;
  }
  function isAdFrame(src) {
    const lower = src.toLowerCase();
    return AD_HOSTS.some((hint) => lower.includes(hint));
  }
  var looksRandom = (value) => value.length >= 24 && /\d/u.test(value) && /[a-z]/iu.test(value) && !/[\s/.]/u.test(value);
  function frameAddress(raw) {
    const url = parse(raw, location.href);
    if (url === null || url.protocol !== "https:")
      return "";
    dropParams(url, (key, value) => VOLATILE_PARAMS.has(key.toLowerCase()) || looksRandom(value));
    return `https://${url.host}${encodeURI(decoded(url.pathname))}${url.search}`;
  }

  // src/content/player/cvh.ts
  var CVH_TAGS = ["video-player"];
  var CVH_ID_HINT = "cvh";
  var CVH_HOST_HINT = "cdnvideohub";
  function isCvhElement(node) {
    const tag = typeof node.tagName === "string" ? node.tagName.toLowerCase() : "";
    if (CVH_TAGS.includes(tag))
      return true;
    const id = typeof node.id === "string" ? node.id.toLowerCase() : "";
    return id.includes(CVH_ID_HINT);
  }
  function isCvhUrl(raw) {
    if (typeof raw !== "string" || raw.length === 0)
      return false;
    try {
      const url = new URL(raw, "https://local.invalid");
      if (url.hostname !== "local.invalid" && url.hostname.toLowerCase().includes(CVH_HOST_HINT)) {
        return true;
      }
      return url.searchParams.get("mod")?.toLowerCase() === CVH_ID_HINT;
    } catch {
      return false;
    }
  }
  var OWN_HOSTS = ["vk.com", "vk.ru"];
  function isCvhOwnSite(hostname) {
    if (typeof hostname !== "string")
      return false;
    const host = hostname.toLowerCase();
    return OWN_HOSTS.some((own) => host === own || host.endsWith(`.${own}`));
  }
  var CVH_MARK = /(?:^|[\s_\-—])cvh(?:$|[\s_\-—])/iu;
  var CVH_MARK_ATTRS = ["name", "id", "class", "title"];
  function isCvhFrame(frame) {
    for (const attr of CVH_MARK_ATTRS) {
      const value = frame.getAttribute?.(attr);
      if (typeof value === "string" && CVH_MARK.test(value))
        return true;
    }
    const src = frame.getAttribute?.("src") ?? frame.src;
    return isCvhUrl(src);
  }
  function isInsideCvh(node) {
    let current = node;
    for (let hops = 0;current !== null && current !== undefined && hops < 64; hops++) {
      const walk = current;
      if (isCvhElement(walk))
        return true;
      current = walk.parentNode ?? walk.host ?? null;
    }
    return false;
  }
  function dropCvhFrames() {
    if (isCvhOwnSite(location.hostname))
      return;
    for (const frame of allFrames(document, 0))
      if (isCvhFrame(frame))
        frame.remove();
  }
  var MAX_SHADOW_DEPTH = 6;
  function allFrames(root, depth) {
    const found = [...root.querySelectorAll("iframe")];
    if (depth >= MAX_SHADOW_DEPTH)
      return found;
    for (const el of root.querySelectorAll("*")) {
      if (el.shadowRoot !== null)
        found.push(...allFrames(el.shadowRoot, depth + 1));
    }
    return found;
  }

  // src/content/player/frame.ts
  var MIN_WIDTH = 320;
  var MIN_HEIGHT = 180;
  function playerFrame() {
    let best = null;
    let bestArea = 0;
    for (const frame of bigFrames()) {
      const { width, height } = frame.getBoundingClientRect();
      if (isInsideCvh(frame) || width * height <= bestArea)
        continue;
      bestArea = width * height;
      best = frame;
    }
    return best;
  }
  function bigFrames() {
    if (onKinopoisk())
      return [];
    return [...document.querySelectorAll("iframe[src]")].filter((frame) => {
      const { width, height } = frame.getBoundingClientRect();
      return !isAdFrame(frame.src) && width >= MIN_WIDTH && height >= MIN_HEIGHT;
    });
  }
  var fitsPlayer = () => innerWidth >= MIN_WIDTH && innerHeight >= MIN_HEIGHT;

  // src/content/menu/address.ts
  var LEAVING_MS = 1e4;
  var EPISODE_KEY = /^(?:(\d{1,3})x)?([\p{L}\d_-]{1,20})$/u;

  class AddressMenu {
    #leaving = null;
    static fits() {
      return onKinopoisk() || (readAddress(location.href)?.episode ?? "") !== "";
    }
    look() {
      const { season = "", episode = "" } = readAddress(location.href) ?? {};
      return {
        episode: episode === "" ? null : { chosen: episodeItem(episode, season), items: null, fromAddress: true, guess: hasOtherPlayer() },
        dub: null,
        player: null,
        settled: true
      };
    }
    onChange(listener) {
      return onAddress(listener);
    }
    onPick() {
      return () => {};
    }
    press(what, key) {
      if (what !== "episode")
        return;
      const [, season = "", episode] = EPISODE_KEY.exec(key) ?? [];
      if (episode === undefined)
        return;
      const url = addressOfEpisode(location.href, season, episode);
      if (url === null)
        return;
      if (this.#leaving?.url === url && performance.now() < this.#leaving.until)
        return;
      this.#leaving = { url, until: performance.now() + LEAVING_MS };
      location.assign(url);
    }
  }
  var hasOtherPlayer = () => !onKinopoisk() && playerFrame() !== null;
  function onAddress(listener) {
    let last = location.href;
    const check = () => {
      if (location.href === last)
        return;
      last = location.href;
      listener();
    };
    const { navigation: navigation2 } = window;
    return together(navigation2 === undefined ? () => {} : onEvents(navigation2, ["currententrychange"], check), onEvents(window, ["popstate", "hashchange"], check), every(300, check));
  }

  // src/content/watch.ts
  var IDLE_MS = 2000;
  var FRESH_MS = 250;
  var FRESH_FOR_MS = 1e4;
  var TICK_MS3 = 250;
  var GAP_MS = 40;
  var listeners = new Set;
  var stopWatching = null;
  var eager = false;
  function onPageChange(listener) {
    listeners.add(listener);
    stopWatching ??= start();
    return () => {
      listeners.delete(listener);
      if (listeners.size > 0)
        return;
      stopWatching?.();
      stopWatching = null;
    };
  }
  function tell() {
    for (const listener of [...listeners])
      listener();
  }
  function start() {
    if (looksLikePlayer())
      return watchClosely();
    let timer;
    let stop = () => clearTimeout(timer);
    const later = () => {
      timer = setTimeout(glance, performance.now() < FRESH_FOR_MS ? FRESH_MS : IDLE_MS);
    };
    const glance = () => {
      tell();
      if (listeners.size === 0)
        return;
      if (looksLikePlayer())
        stop = watchClosely();
      else
        later();
    };
    later();
    return () => stop();
  }
  function watchClosely() {
    eager = true;
    let toldAt = -Infinity;
    let timer = null;
    const run = () => {
      timer = null;
      toldAt = performance.now();
      tell();
    };
    const observer = new MutationObserver(() => {
      if (timer !== null)
        return;
      const wait = toldAt + GAP_MS - performance.now();
      if (wait <= 0)
        run();
      else
        timer = setTimeout(run, wait);
    });
    observer.observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["class", "src", "style", "hidden", "disabled"]
    });
    const stopTicking = every(TICK_MS3, tell);
    return () => {
      eager = false;
      observer.disconnect();
      stopTicking();
      if (timer !== null)
        clearTimeout(timer);
    };
  }
  var isEager = () => eager;
  function looksLikePlayer() {
    if (/(^|\.)(animego|kinopoisk)\./u.test(location.hostname))
      return true;
    if (document.querySelector("video") !== null || playerFrame() !== null)
      return true;
    return [...document.querySelectorAll(".play_button, .player-start-button")].some(isVisible);
  }

  // src/content/menu/animego.ts
  var EPISODE = "[data-episode-number]";
  var DUB = "button[data-translation]";
  var PLAYER = "button[data-player]:not(.d-none)";
  var SEARCH = 'input[data-anime-player-episodes-target="searchInput"]';
  var LOADING = "ajax-loading";
  var LOADING_MS = 3000;
  var HUMAN_MS = 1500;

  class AnimegoMenu {
    #picked = new Set;
    #episode = "";
    #changedAt = -Infinity;
    #humanAt = -Infinity;
    static fits() {
      return /(^|\.)animego\./u.test(location.hostname);
    }
    look() {
      this.#noteEpisode();
      return {
        episode: this.#episodes(),
        dub: part(document.querySelectorAll(DUB), dubItem),
        player: part(document.querySelectorAll(PLAYER), playerItem),
        settled: performance.now() - this.#changedAt > LOADING_MS || document.querySelector(`${EPISODE}.${LOADING}`) === null
      };
    }
    onChange(listener) {
      return onPageChange(listener);
    }
    onPick(listener) {
      this.#picked.add(listener);
      const onClick = (e) => {
        if (!e.isTrusted)
          return;
        const target = targetOf(e);
        const episode = target?.closest(EPISODE);
        if (episode && !episode.classList.contains("active")) {
          listener("episode", episodeItem(numberIn(episode.dataset.episodeNumber)));
          return;
        }
        this.#noteHuman();
        const button = target?.closest(`${DUB}, ${PLAYER}`);
        if (!button || button.classList.contains("active"))
          return;
        if (button.matches(DUB))
          listener("dub", dubItem(button));
        else
          listener("player", playerItem(button));
      };
      const onKey = (e) => {
        if (e.isTrusted && e.key === "Enter")
          this.#noteHuman();
      };
      const onSelect = (e) => {
        const select = this.#select();
        if (e.isTrusted && select !== null && targetOf(e) === select) {
          listener("episode", episodeItem(numberIn(textOf(select.selectedOptions[0]))));
        }
      };
      return together(onEvents(document, ["click"], onClick), onEvents(document, ["keydown"], onKey), onEvents(document, ["change"], onSelect), () => this.#picked.delete(listener));
    }
    press(what, key) {
      this.#humanAt = -Infinity;
      if (what === "episode")
        this.#pressEpisode(key);
      if (what === "dub")
        find(DUB, dubItem, key)?.click();
      if (what === "player")
        find(PLAYER, playerItem, key)?.click();
    }
    #select() {
      return document.querySelector('select[name="series"]');
    }
    #episodes() {
      const tiles = document.querySelectorAll(EPISODE);
      if (tiles.length > 0) {
        const all = part(tiles, (el) => episodeItem(numberIn(el.dataset.episodeNumber)));
        const total = document.querySelector("[data-anime-player-episodes-total-value]");
        const complete = Number(total?.dataset.animePlayerEpisodesTotalValue ?? 0) <= tiles.length;
        return all === null || complete ? all : { ...all, items: null };
      }
      const select = this.#select();
      if (select === null)
        return null;
      const item = (o) => episodeItem(numberIn(textOf(o)));
      const chosen = select.selectedOptions[0];
      return {
        chosen: chosen === undefined ? null : item(chosen),
        items: [...select.options].map((o) => ({ ...item(o), broken: false }))
      };
    }
    #pressEpisode(key) {
      for (const tile of document.querySelectorAll(EPISODE)) {
        if (numberIn(tile.dataset.episodeNumber) !== key)
          continue;
        if (!tile.classList.contains("active"))
          (tile.querySelector("button, a") ?? tile).click();
        return;
      }
      const search = document.querySelector(SEARCH);
      if (search !== null) {
        search.value = key;
        search.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
        search.value = "";
        return;
      }
      const select = this.#select();
      const option = [...select?.options ?? []].find((o) => numberIn(textOf(o)) === key);
      if (select === null || option === undefined || option.selected)
        return;
      select.value = option.value;
      select.dispatchEvent(new Event("input", { bubbles: true }));
      select.dispatchEvent(new Event("change", { bubbles: true }));
    }
    #noteHuman() {
      this.#humanAt = performance.now();
    }
    #noteEpisode() {
      const now = this.#episodes()?.chosen ?? null;
      const key = now?.key ?? "";
      if (key === this.#episode)
        return;
      const byHuman = this.#episode !== "" && performance.now() - this.#humanAt < HUMAN_MS;
      this.#episode = key;
      this.#changedAt = performance.now();
      if (byHuman && now !== null)
        for (const listener of this.#picked)
          listener("episode", now);
    }
  }
  function dubItem(button) {
    const label = cleanLabel(textOf(button.querySelector(".text-truncate")) || textOf(button));
    return { key: button.dataset.translation ?? label.toLowerCase(), label };
  }
  var playerItem = (button) => namedItem(cleanLabel(button.dataset.providerTitle ?? textOf(button)));
  function part(buttons, item) {
    if (buttons.length === 0)
      return null;
    let chosen = null;
    const items = [];
    for (const button of buttons) {
      const now = item(button);
      if (button.classList.contains("active"))
        chosen = now;
      items.push({ ...now, broken: isBroken(button) });
    }
    return { chosen, items };
  }
  var isBroken = (button) => button.classList.contains("player-error") || /cvh/iu.test(button.dataset.providerTitle ?? "");
  function find(selector, item, key) {
    for (const button of document.querySelectorAll(selector)) {
      if (item(button).key === key && !button.classList.contains("active"))
        return button;
    }
    return null;
  }

  // src/content/menu/frame-address.ts
  class FrameAddressMenu {
    look() {
      const key = frameAddress(playerFrame()?.src ?? "");
      return {
        episode: key === "" ? null : { chosen: { key, label: label(key) }, items: null, guess: true },
        dub: null,
        player: null,
        settled: true
      };
    }
    onChange(listener) {
      return onPageChange(listener);
    }
    onPick() {
      return () => {};
    }
    press(what, key) {
      const frame = playerFrame();
      if (what !== "episode" || frame === null)
        return;
      const wanted = frameAddress(key);
      if (wanted === "" || new URL(wanted).host !== new URL(frame.src).host)
        return;
      const fresh = frame.cloneNode(false);
      fresh.src = wanted;
      frame.replaceWith(fresh);
    }
  }
  function label(address) {
    const { pathname, hostname } = new URL(address);
    const parts = decoded(pathname).split("/").filter((p) => p !== "" && !/^\d{4,}$/u.test(p));
    return parts.slice(-3).join(" · ") || hostname;
  }

  // src/content/menu/kinopoisk.ts
  var LIST_BUTTON = '[data-tid="MoviePlayerControlPanel"] button';
  var LIST_LABEL = /^сезоны и серии$/iu;
  var CARD = '[data-tid="EpisodeSnippet"]';
  var LOOK_EVERY_MS = 50;
  var OPEN_MS = 1200;
  var SWITCH_MS = 2500;

  class KinopoiskMenu extends AddressMenu {
    #pressing = "";
    static fits() {
      return onKinopoisk();
    }
    press(what, key) {
      if (what !== "episode" || this.#pressing === key)
        return;
      this.#pressing = key;
      this.#switch(key).then((done) => {
        if (this.#pressing !== key)
          return;
        this.#pressing = "";
        if (!done)
          super.press(what, key);
      });
    }
    async #switch(key) {
      const [season, episode] = key.includes("x") ? key.split("x") : ["", key];
      if (season !== "" && season !== readAddress(location.href)?.season)
        return false;
      if (card(episode) === null) {
        const button = [...document.querySelectorAll(LIST_BUTTON)].find((b) => LIST_LABEL.test(textOf(b)));
        if (button === undefined)
          return false;
        button.click();
        if (!await until(() => card(episode) !== null, { every: LOOK_EVERY_MS, limit: OPEN_MS }))
          return false;
      }
      card(episode)?.click();
      return until(() => this.look().episode?.chosen?.key === key, { every: LOOK_EVERY_MS, limit: SWITCH_MS });
    }
  }
  function card(episode) {
    for (const el of document.querySelectorAll(CARD)) {
      const own = [...el.querySelectorAll("*")].some((e) => e.children.length === 0 && textOf(e).startsWith(`${episode}. `));
      if (own && isVisible(el))
        return el.querySelector("img") ?? el;
    }
    return null;
  }

  // src/content/menu/selects.ts
  var QUALITY = /^\d{3,4}p?$/u;
  var LANGUAGE = /^(ru|en|uk|kz|de|fr|es|ja|рус|англ|english|русский)$/iu;

  class SelectsMenu {
    #checkClick = null;
    look() {
      const { season, episode, dub } = readLists();
      return {
        episode: episode === null ? null : episodes(season, episode),
        dub: dub === null ? null : dubs(dub),
        player: null,
        settled: true
      };
    }
    onChange(listener) {
      const tell = () => {
        this.#checkClick?.();
        listener();
      };
      return together(onPageChange(tell), onEvents(document, ["change"], () => setTimeout(tell, 0)));
    }
    onPick(listener) {
      const onChange = (e) => {
        if (!e.isTrusted)
          return;
        const target = targetOf(e);
        const { episode, dub } = readLists();
        const now = this.look();
        this.#checkClick = null;
        if (episode !== null && target === episode && now.episode?.chosen)
          listener("episode", now.episode.chosen);
        if (dub !== null && target === dub && now.dub?.chosen)
          listener("dub", now.dub.chosen);
      };
      const onClick = (e) => {
        if (!e.isTrusted)
          return;
        const chosen = () => this.look().episode?.chosen ?? null;
        const before = chosen()?.key;
        const check = () => {
          const now = chosen();
          if (now === null || now.key === before)
            return;
          this.#checkClick = null;
          listener("episode", now);
        };
        const isOver = () => {
          this.#checkClick?.();
          return this.#checkClick !== check;
        };
        this.#checkClick = check;
        until(isOver, { every: 10, limit: 100 }).then((found) => {
          if (!found)
            this.#checkClick = null;
        });
      };
      return together(onEvents(document, ["change"], onChange), onEvents(document, ["click"], onClick));
    }
    press(what, key) {
      const { season, episode, dub } = readLists();
      if (what === "dub")
        choose(dub, (o) => dubItem2(o).key === key);
      if (what !== "episode")
        return;
      const [wantedSeason, wantedEpisode] = key.includes("x") ? key.split("x") : ["", key];
      if (wantedSeason !== "" && choose(season, (o) => numberIn(textOf(o)) === wantedSeason))
        return;
      choose(episode, (o) => numberIn(textOf(o)) === wantedEpisode);
    }
  }
  function choose(select, wanted) {
    const option = [...select?.options ?? []].find(wanted);
    if (select === null || option === undefined || option.selected)
      return false;
    select.value = option.value;
    select.dispatchEvent(new Event("input", { bubbles: true }));
    select.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }
  function episodes(season, select) {
    const many = season !== null && season.options.length > 1;
    const now = many ? numberIn(textOf(season.selectedOptions[0])) : "";
    const item = (o) => episodeItem(numberIn(textOf(o)), now);
    const chosen = select.selectedOptions[0];
    return {
      chosen: chosen === undefined ? null : item(chosen),
      items: many ? null : [...select.options].map((o) => ({ ...item(o), broken: false }))
    };
  }
  var dubItem2 = (option) => namedItem(cleanLabel(textOf(option)));
  function dubs(select) {
    const chosen = select.selectedOptions[0];
    return {
      chosen: chosen === undefined ? null : dubItem2(chosen),
      items: [...select.options].map((o) => ({ ...dubItem2(o), broken: false }))
    };
  }
  function readLists() {
    const lists = { season: null, episode: null, dub: null };
    const rest = [];
    for (const select of document.querySelectorAll("select")) {
      const texts = [...select.options].map((o) => textOf(o).toLowerCase());
      if (texts.length === 0)
        continue;
      const words = texts.join(" ");
      const name = `${select.name} ${select.id}`.toLowerCase();
      if (/сезон|season/u.test(words) || name.includes("season"))
        lists.season ??= select;
      else if (/эпизод|сери|episode/u.test(words) || /episode|series|seria/u.test(name) || isCount(texts))
        lists.episode ??= select;
      else if (!texts.every((t) => QUALITY.test(t) || LANGUAGE.test(t)))
        rest.push(select);
    }
    const { episode } = lists;
    if (episode !== null)
      lists.dub = rest.find((select) => areNeighbours(episode, select)) ?? null;
    return lists;
  }
  var isCount = (texts) => texts.length > 1 && texts.every((t, i) => t === String(i + 1));
  function areNeighbours(a, b) {
    if (a.parentElement === b.parentElement)
      return true;
    const panel = a.parentElement?.parentElement ?? null;
    return panel !== null && panel === b.parentElement?.parentElement && !/^(BODY|HTML)$/u.test(panel.tagName);
  }
  var hasSelects = () => readLists().episode !== null;

  // src/content/menu/yummy-tabs.ts
  var TABS = ".tabs-block__select--player span";
  var PRESS_EVERY_MS = 150;
  var PRESS_FOR_MS = 1400;
  var tabs = () => [...document.querySelectorAll(TABS)].filter((el) => !/трейлер/iu.test(textOf(el)));
  var isActive = (el) => el.classList.contains("is-active");

  class YummyTabsMenu {
    static fits() {
      return tabs().length > 0;
    }
    look() {
      const all = tabs();
      const active = all.find(isActive);
      return {
        episode: null,
        dub: null,
        player: {
          chosen: active === undefined ? null : namedItem(textOf(active)),
          items: all.map((el) => ({ ...namedItem(textOf(el)), broken: false }))
        },
        settled: true
      };
    }
    onChange(listener) {
      return onPageChange(listener);
    }
    onPick(listener) {
      return onEvents(document, ["click"], (e) => {
        const tab = targetOf(e)?.closest(TABS);
        if (e.isTrusted && tab && !isActive(tab) && tabs().includes(tab))
          listener("player", namedItem(textOf(tab)));
      });
    }
    press(what, key) {
      const tab = what === "player" ? tabs().find((el) => namedItem(textOf(el)).key === key) : undefined;
      if (tab !== undefined)
        until(() => isActive(tab), { every: PRESS_EVERY_MS, limit: PRESS_FOR_MS, again: () => tab.click() });
    }
  }

  // src/content/menu/yummyanime.ts
  var LISTS = ["dub", "player"];
  var IN_PLAYER = /[?&]episode=(\d+)|\/player\/\d+\/(\d+)/u;
  var NAMES = { dub: /^\s*(?:озвучк[аи]|дубляж|субтитры)(?=\s|$)/iu, player: /^\s*плеер\s/iu };
  var NOISE = /^\s*(?:озвучк[аи]|плеер)\s+/iu;
  var OPEN_MS2 = 600;
  var ENTER_MS = 300;

  class YummyAnimeMenu {
    #known = new Map;
    #peeked = new Set;
    #queue = Promise.resolve();
    #checkEnter = null;
    #mark = "";
    static fits() {
      return LISTS.some((what) => control(what) !== null);
    }
    look() {
      const row = episodeRow();
      const episode = this.#chosenEpisode(row);
      return {
        episode: row.length === 0 ? null : {
          chosen: episode === "" ? null : episodeItem(episode),
          items: row.map((el) => ({ ...episodeItem(numberIn(textOf(el))), broken: false }))
        },
        dub: this.#list("dub"),
        player: this.#list("player"),
        settled: true
      };
    }
    onChange(listener) {
      return onPageChange(() => {
        this.#checkEnter?.();
        listener();
      });
    }
    onPick(listener) {
      const onClick = (e) => {
        const target = targetOf(e);
        if (!e.isTrusted || target === null)
          return;
        const row = episodeRow();
        const button = row.find((el) => el.contains(target));
        if (button !== undefined) {
          const episode = numberIn(textOf(button));
          if (episode !== this.#chosenEpisode(row))
            listener("episode", episodeItem(episode));
          return;
        }
        const option = target.closest('[role="option"]');
        const what = LISTS.find((name) => option !== null && NAMES[name].test(textOf(option)));
        if (option === null || what === undefined)
          return;
        const item = itemOf(option);
        if (item.key !== chosenIn(what)?.key)
          listener(what, item);
      };
      const onEnter = (e) => {
        if (!e.isTrusted || e.key !== "Enter")
          return;
        const before = LISTS.map((what) => chosenIn(what)?.key);
        const check = () => {
          const now = LISTS.map(chosenIn);
          const changed = now.findIndex((item, i) => item !== null && item.key !== before[i]);
          if (changed < 0)
            return;
          this.#checkEnter = null;
          listener(LISTS[changed], now[changed]);
        };
        this.#checkEnter = check;
        setTimeout(() => {
          if (this.#checkEnter === check)
            this.#checkEnter = null;
        }, ENTER_MS);
      };
      return together(onEvents(document, ["click"], onClick), onEvents(document, ["keydown"], onEnter));
    }
    press(what, key) {
      if (what === "episode") {
        episodeRow().find((el) => numberIn(textOf(el)) === key)?.click();
        return;
      }
      this.#open(what, (options) => {
        const wanted = options.find((el) => itemOf(el).key === key);
        wanted?.click();
        return wanted !== undefined;
      });
    }
    #chosenEpisode(row) {
      const marks = ownClasses(row);
      const episode = episodeInPlayer();
      if (episode === "")
        return numberIn(textOf(marks.get(this.#mark) ?? [...marks.values()][0]));
      const isIt = (el) => numberIn(textOf(el)) === episode;
      if (!isIt(marks.get(this.#mark)))
        this.#mark = [...marks.keys()].find((name) => isIt(marks.get(name))) ?? this.#mark;
      return episode;
    }
    #list(what) {
      const chosen = chosenIn(what);
      if (chosen === null)
        return null;
      const open = optionsOf(what);
      if (open.length > 0)
        this.#known.set(place(what), open.map(itemOf));
      const known = this.#known.get(place(what)) ?? null;
      if (known === null)
        this.#peek(what);
      return { chosen, items: known?.map((item) => ({ ...item, broken: item.key === "cvh" })) ?? null };
    }
    #peek(what) {
      if (this.#peeked.has(place(what)) || document.querySelector('[role="option"]') !== null)
        return;
      this.#peeked.add(place(what));
      this.#open(what, () => false);
    }
    #open(what, use) {
      this.#queue = this.#queue.then(() => withOptions(what, (options) => {
        if (options.length > 0)
          this.#known.set(place(what), options.map(itemOf));
        return use(options);
      })).catch(() => {});
    }
  }
  var isNumber = (el) => /^\d{1,4}$/u.test(textOf(el)) && [...el.children].every((child) => textOf(child) === "");
  function episodeRow() {
    let best = [];
    for (const parent of document.querySelectorAll("div")) {
      const kids = [...parent.children];
      if (kids.length < 2 || kids.length <= best.length)
        continue;
      if (kids.every(isNumber))
        best = kids;
    }
    return best;
  }
  function episodeInPlayer() {
    for (const frame of document.querySelectorAll("iframe")) {
      const found = IN_PLAYER.exec(frame.src);
      if (found !== null)
        return numberIn(found[1] ?? found[2]);
    }
    return "";
  }
  function ownClasses(row) {
    const owners = new Map;
    for (const el of row)
      for (const name of el.classList)
        owners.set(name, [...owners.get(name) ?? [], el]);
    return new Map([...owners].filter(([, all]) => all.length === 1).map(([name, [el]]) => [name, el]));
  }
  var itemOf = (el) => namedItem(cleanLabel(textOf(el)).replace(NOISE, ""));
  function control(what) {
    for (const el of document.querySelectorAll('[class*="-control"]')) {
      if (NAMES[what].test(textOf(el)))
        return el;
    }
    return null;
  }
  function chosenIn(what) {
    const el = control(what);
    return el === null ? null : itemOf(el);
  }
  var optionsOf = (what) => [...document.querySelectorAll('[role="option"]')].filter((el) => NAMES[what].test(textOf(el)));
  var place = (what) => `${what} ${location.pathname} ${what === "player" ? chosenIn("dub")?.key ?? "" : ""}`;
  function toggle(what) {
    control(what)?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, button: 0 }));
  }
  async function withOptions(what, use) {
    const focused = document.activeElement;
    const { scrollX, scrollY } = window;
    if (optionsOf(what).length === 0)
      toggle(what);
    await Promise.resolve();
    if (optionsOf(what).length === 0)
      await until(() => optionsOf(what).length > 0, { every: 16, limit: OPEN_MS2 });
    if (!use(optionsOf(what)) && optionsOf(what).length > 0)
      toggle(what);
    await Promise.resolve();
    giveFocusBack(focused);
    window.scrollTo({ left: scrollX, top: scrollY, behavior: "instant" });
  }
  function giveFocusBack(to) {
    const now = document.activeElement;
    if (now === to || !(now instanceof HTMLElement))
      return;
    if (to instanceof HTMLElement && to !== document.body && to.isConnected)
      to.focus({ preventScroll: true });
    else
      now.blur();
  }

  // src/content/menu/index.ts
  var NOTHING2 = { episode: null, dub: null, player: null, settled: true };

  class PageMenu {
    #animego = AnimegoMenu.fits() && IS_TOP ? new AnimegoMenu : null;
    #tabs = new YummyTabsMenu;
    #yummy = new YummyAnimeMenu;
    #selects = new SelectsMenu;
    #address = KinopoiskMenu.fits() ? new KinopoiskMenu : new AddressMenu;
    #frame = new FrameAddressMenu;
    #leaveFullscreen;
    constructor(leaveFullscreen = () => null) {
      this.#leaveFullscreen = leaveFullscreen;
    }
    look() {
      try {
        return this.#site()?.look() ?? NOTHING2;
      } catch {
        return NOTHING2;
      }
    }
    onChange(listener) {
      return together(...this.#all().map((menu) => menu.onChange(() => {
        const now = this.#site();
        if (now === menu || now === null)
          listener();
      })));
    }
    onPick(listener) {
      return together(...this.#all().map((menu) => menu.onPick((part, item) => {
        if (this.#site() === menu)
          listener(part, item);
      })));
    }
    press(part, key) {
      const leaving = this.#site() === null ? null : this.#leaveFullscreen();
      if (leaving === null)
        this.#press(part, key);
      else
        leaving.then(() => this.#press(part, key));
    }
    present() {
      const { episode, dub, player } = this.look();
      return episode !== null || dub !== null || player !== null;
    }
    #press(part, key) {
      try {
        this.#site()?.press(part, key);
      } catch {}
    }
    #all() {
      if (this.#animego !== null)
        return [this.#animego];
      return IS_TOP ? [this.#tabs, this.#yummy, this.#selects, this.#address, this.#frame] : [this.#selects];
    }
    #site() {
      if (this.#animego !== null)
        return this.#animego;
      if (!IS_TOP)
        return hasSelects() ? this.#selects : null;
      if (YummyTabsMenu.fits())
        return this.#tabs;
      if (YummyAnimeMenu.fits())
        return this.#yummy;
      if (hasSelects())
        return this.#selects;
      return AddressMenu.fits() ? this.#address : this.#frame;
    }
  }

  // src/content/page/page.ts
  var ANIMEGO_TITLE = /^\/anime\/[^/]*?-(\d+)\/?$/u;

  class Page {
    #hasPlayer;
    constructor(hasPlayer) {
      this.#hasPlayer = hasPlayer;
    }
    film() {
      const address = readAddress(location.href);
      if (address === null)
        return null;
      const animego = /(^|\.)animego\./u.test(location.hostname) ? ANIMEGO_TITLE.exec(location.pathname) : null;
      if (animego !== null)
        return { id: `animego:${animego[1]}`, title: title(), url: address.url };
      const isFilm = address.episode !== "" || isCinemaFilm(location);
      if (!isFilm && !this.#hasPlayer() && playerFrame() === null)
        return null;
      return { id: address.film, title: title(), url: address.url };
    }
    onChange(listener) {
      let last = "";
      const check = () => {
        const film = this.film();
        const now = film === null ? "" : `${film.id}|${film.title}|${film.url}`;
        if (now === last)
          return;
        last = now;
        listener();
      };
      return together(onAddress(check), onPageChange(check));
    }
    open(url) {
      if (isSafeAddress(url))
        location.assign(url);
    }
  }
  function title() {
    const raw = document.title.replace(/\s+/gu, " ").trim();
    return onKinopoisk() ? raw.replace(/ — Кинопоиск.*$/u, "") : raw;
  }

  // src/content/player/finder.ts
  var MIN_EPISODE_SEC = 300;
  var MIN_WIDTH2 = 320;
  var MIN_HEIGHT2 = 180;
  var MAX_SHADOW_DEPTH2 = 6;
  var SHADOW_SCAN_MS = 2000;
  var LOADING_MS2 = 2000;
  function isEpisode(video) {
    if (!video.isConnected)
      return false;
    if (Number.isFinite(video.duration))
      return video.duration >= MIN_EPISODE_SEC;
    if (video.readyState < 1)
      return false;
    return document.pictureInPictureElement === video || isBig(video);
  }
  function isBig(video) {
    const box = video.getBoundingClientRect();
    return box.width >= MIN_WIDTH2 && box.height >= MIN_HEIGHT2;
  }
  var isLoading = (video) => Number.isNaN(video.duration) && isBig(video) && (video.networkState === HTMLMediaElement.NETWORK_LOADING || video.networkState === HTMLMediaElement.NETWORK_IDLE);

  class VideoFinder {
    #inShadows = [];
    #scannedAt = -Infinity;
    #loading = { video: null, since: 0 };
    all() {
      const plain = [...document.querySelectorAll("video")].filter((v) => !isInsideCvh(v));
      if (plain.some(isEpisode))
        return plain;
      return [...plain, ...this.#shadowVideos()];
    }
    episode() {
      let best = null;
      for (const video of this.all()) {
        if (!isEpisode(video))
          continue;
        if (best === null || length(video) > length(best))
          best = video;
      }
      return best;
    }
    loading() {
      const video = this.all().find(isLoading) ?? null;
      if (video !== this.#loading.video)
        this.#loading = { video, since: performance.now() };
      return performance.now() - this.#loading.since > LOADING_MS2 ? video : null;
    }
    #shadowVideos() {
      const now = performance.now();
      if (now - this.#scannedAt >= SHADOW_SCAN_MS) {
        this.#scannedAt = now;
        this.#inShadows = [];
        this.#walk(document, 0);
      }
      return this.#inShadows.filter((v) => v.isConnected);
    }
    #walk(root, depth) {
      if (depth > MAX_SHADOW_DEPTH2)
        return;
      for (const el of root.querySelectorAll("*")) {
        if (el.shadowRoot === null)
          continue;
        for (const video of el.shadowRoot.querySelectorAll("video")) {
          if (!isInsideCvh(video))
            this.#inShadows.push(video);
        }
        this.#walk(el.shadowRoot, depth + 1);
      }
    }
  }
  var length = (video) => Number.isFinite(video.duration) ? video.duration : 0;

  // src/content/player/kinopoisk-ads.ts
  var AD_TYPE = /roll$/iu;
  var CREDITS_TYPE = /^credits$/iu;
  var MAX_AD_SEC = 600;
  var SKIP_LABEL = /^пропустить/iu;
  var SKIP_RETRY_MS = 1000;

  class KinopoiskAds {
    #spans = null;
    #creditsAt = null;
    #rawTable = "";
    #sawAd = false;
    #eaten = 0;
    #startedAt = null;
    #length = null;
    #skipAt = 0;
    #href = "";
    #open = { film: "", season: "", episode: "" };
    look(video) {
      this.#forgetOldPage();
      this.#readTable();
      const roll = document.querySelector('[data-tid$="rollView"]');
      const now = video?.currentTime ?? null;
      if (roll !== null) {
        this.#sawAd = true;
        this.#startedAt ??= now;
        this.#length = rollLength(roll) ?? this.#length;
        return true;
      }
      if (this.#startedAt !== null && now !== null) {
        const ran = now - this.#startedAt;
        const gone = this.#length ?? ran;
        if (ran > 1 && gone <= MAX_AD_SEC)
          this.#eaten += gone;
      }
      this.#startedAt = null;
      this.#length = null;
      return false;
    }
    toEpisode = (videoSecond) => {
      if (!this.#sawAd)
        return videoSecond;
      if (this.#spans === null) {
        const frozen = this.#startedAt === null ? videoSecond : Math.min(videoSecond, this.#startedAt);
        return Math.max(0, frozen - this.#eaten);
      }
      let ads = 0;
      for (const { startTime, endTime } of this.#spans) {
        if (startTime < videoSecond)
          ads += Math.min(endTime, videoSecond) - startTime;
      }
      return videoSecond - ads;
    };
    toVideo = (episodeSecond) => {
      if (!this.#sawAd)
        return episodeSecond;
      if (this.#spans === null)
        return episodeSecond + this.#eaten;
      let second = episodeSecond;
      for (const { startTime, endTime } of this.#spans) {
        if (startTime > second)
          break;
        second += endTime - startTime;
      }
      return second;
    };
    credits() {
      return this.#creditsAt === null ? null : this.toEpisode(this.#creditsAt);
    }
    skip() {
      const now = performance.now();
      if (now - this.#skipAt < SKIP_RETRY_MS)
        return;
      this.#skipAt = now;
      for (const button of document.querySelectorAll('[data-tid$="rollView"] button')) {
        if (!button.disabled && SKIP_LABEL.test((button.textContent ?? "").trim())) {
          button.click();
          return;
        }
      }
    }
    remaining(video) {
      if (this.#length === null || this.#startedAt === null || video === null)
        return null;
      return Math.max(0, Math.round(this.#length - (video.currentTime - this.#startedAt)));
    }
    #forgetOldPage() {
      if (location.href === this.#href)
        return;
      this.#href = location.href;
      const { film = "", season = "", episode = "" } = readAddress(location.href) ?? {};
      const old = this.#open;
      this.#open = { film, season, episode };
      if (film === old.film && (old.episode === "" || episode === old.episode && season === old.season))
        return;
      this.#sawAd = false;
      this.#eaten = 0;
      this.#startedAt = null;
      this.#length = null;
    }
    #readTable() {
      const raw = document.documentElement.dataset.mirixFragments ?? "";
      if (raw === "" || raw === this.#rawTable)
        return;
      const table = parseTable(raw);
      if (table === null)
        return;
      this.#rawTable = raw;
      this.#spans = adSpans(table);
      this.#creditsAt = table.findLast((f) => CREDITS_TYPE.test(f.type))?.startTime ?? null;
    }
  }
  function parseTable(raw) {
    let list;
    try {
      list = JSON.parse(raw);
    } catch {
      return null;
    }
    if (!Array.isArray(list))
      return null;
    const table = [];
    for (const item of list) {
      const { type, startTime, endTime } = item ?? {};
      if (typeof type !== "string" || typeof startTime !== "number" || typeof endTime !== "number")
        continue;
      if (startTime >= 0 && endTime > startTime)
        table.push({ type, startTime, endTime });
    }
    return table.sort((a, b) => a.startTime - b.startTime);
  }
  function adSpans(table) {
    const spans = table.filter((f) => AD_TYPE.test(f.type));
    const total = spans.reduce((sum, s) => sum + s.endTime - s.startTime, 0);
    return total <= MAX_AD_SEC ? spans : null;
  }
  function rollLength(roll) {
    for (const span of roll.querySelectorAll("span")) {
      for (const animation of span.getAnimations()) {
        const duration = animation.effect?.getTiming().duration;
        if (typeof duration === "number" && duration > 0)
          return duration / 1000;
      }
      const css = /^([\d.]+)(ms|s)$/u.exec(span.style.animationDuration);
      if (css !== null)
        return Number(css[1]) / (css[2] === "ms" ? 1000 : 1);
    }
    for (const video of document.querySelectorAll("video")) {
      if (video.duration > 0 && video.duration < MIN_EPISODE_SEC)
        return video.duration;
    }
    return null;
  }

  // src/content/player/spot-ads.ts
  var GAP_MS2 = 1500;
  var EPISODE_LOADS_MS = 12000;

  class SpotAds {
    #finder;
    #button;
    #seenAt = -Infinity;
    #sawEpisode = false;
    constructor(finder, button) {
      this.#finder = finder;
      this.#button = button;
    }
    active() {
      const videos = this.#finder.all();
      if (videos.some((v) => isEpisode(v) && !v.paused)) {
        this.#sawEpisode = true;
        this.#seenAt = -Infinity;
        return false;
      }
      if (videos.some((v) => this.#isSpot(v)))
        this.#seenAt = performance.now();
      return performance.now() - this.#seenAt < (videos.some(isEpisode) ? GAP_MS2 : EPISODE_LOADS_MS);
    }
    #isSpot(video) {
      if (!video.isConnected || video.ended || isEpisode(video))
        return false;
      if (!Number.isFinite(video.duration) || video.duration <= 0)
        return false;
      if (this.#button.seen)
        return true;
      return this.#sawEpisode && !video.paused && !video.loop && !video.muted;
    }
  }

  // src/content/player/start-button.ts
  var ALLOHA = '.allplay--stopped:not(.allplay--html5):not(.allplay--ads) .allplay__control--overlaid[data-allplay="play"]';
  var BUTTONS = `.play_button, .player-start-button, [class*="_startScreenButton_"], ${ALLOHA}`;
  var VANISH_MS = 250;
  var PRESS_EVERY_MS2 = 60;
  var PRESS_FOR_MS2 = 1000;

  class StartButton {
    hasEpisode;
    seen = false;
    #pressing = false;
    constructor(hasEpisode) {
      this.hasEpisode = hasEpisode;
    }
    find() {
      if (this.hasEpisode())
        return null;
      for (const el of document.querySelectorAll(BUTTONS)) {
        if (!isVisible(el))
          continue;
        this.seen = true;
        return el;
      }
      return null;
    }
    press() {
      if (this.#pressing)
        return;
      this.#pressing = true;
      let pressed = false;
      const again = () => {
        const button = this.find();
        if (button === null || pressed && button.matches(ALLOHA))
          return;
        pressed = true;
        button.click();
      };
      until(() => this.find() === null, { every: PRESS_EVERY_MS2, limit: PRESS_FOR_MS2, again }).then(() => {
        this.#pressing = false;
      });
    }
    onHumanPress(listener) {
      return onEvents(document, ["click"], (e) => {
        if (!e.isTrusted)
          return;
        const button = this.find();
        if (button === null)
          return;
        if (button.contains(targetOf(e))) {
          listener();
          return;
        }
        until(() => this.find() === null, { every: 50, limit: VANISH_MS }).then((started) => {
          if (started)
            listener();
        });
      });
    }
  }

  // src/content/player/yummy-player.ts
  var BUTTON = '.playerHost [class*="_controlRow_"] button';
  var onYummyPlayer = () => location.hostname.startsWith("yummyplayer.");
  function switchYummy(video, paused) {
    const button = document.querySelector(BUTTON);
    if (video === null || button === null)
      return;
    for (let i = 0;i < 2 && video.paused !== paused; i++)
      button.click();
  }

  // src/content/player/player.ts
  var MEDIA_EVENTS = [
    "loadedmetadata",
    "durationchange",
    "emptied",
    "play",
    "playing",
    "pause",
    "ended",
    "timeupdate"
  ];
  var RESTART_MS = 4000;

  class PagePlayer {
    #finder = new VideoFinder;
    #button = new StartButton(() => this.#finder.episode() !== null);
    #spots = new SpotAds(this.#finder, this.#button);
    #kinopoisk = onKinopoisk() ? new KinopoiskAds : null;
    #inRoom = false;
    look() {
      const video = this.#finder.episode();
      const canStart = this.#button.find() !== null;
      if (this.#kinopoisk !== null) {
        const ad = this.#kinopoisk.look(video);
        if (ad && this.#inRoom)
          this.#kinopoisk.skip();
        return { video, canStart, ad, seconds: this.#kinopoisk, credits: this.#kinopoisk.credits() };
      }
      const ad = this.#spots.active();
      const loading = video === null && !ad && !canStart && this.#button.seen ? this.#finder.loading() : null;
      return { video: video ?? loading, canStart, ad, failed: isBroken2() };
    }
    onChange(listener) {
      let last = "";
      const check = () => {
        const { video, canStart, ad, failed } = this.look();
        const now = `${video === null ? "" : `${id(video)}:${Math.round(video.duration)}`}|${canStart}|${ad}|${failed}`;
        if (now === last)
          return;
        last = now;
        listener();
      };
      return together(onPageChange(check), onEvents(document, MEDIA_EVENTS, check));
    }
    onStartPress(listener) {
      return this.#button.onHumanPress(listener);
    }
    pressStart() {
      this.#button.press();
    }
    restart() {
      fetch(location.href, { cache: "no-store", signal: AbortSignal.timeout(RESTART_MS) }).then((answer) => {
        if (answer.ok)
          location.reload();
      }, () => {});
    }
    play = this.#own(SITE_PLAY_EVENT, false);
    pause = this.#own(SITE_PAUSE_EVENT, true);
    setInRoom(inRoom) {
      this.#inRoom = inRoom;
    }
    adRemaining() {
      return this.#kinopoisk?.remaining(this.#finder.episode()) ?? null;
    }
    hasVideo() {
      return this.#finder.episode() !== null;
    }
    playing() {
      return this.#finder.episode()?.paused === false;
    }
    present() {
      return this.#button.find() !== null || this.#finder.episode() !== null;
    }
    #own(event, paused) {
      if (onKinopoisk())
        return () => void this.#finder.episode()?.dispatchEvent(new Event(event));
      if (onYummyPlayer())
        return () => switchYummy(this.#finder.episode(), paused);
      return;
    }
  }
  var isBroken2 = () => document.body?.classList.contains("player-is-error") ?? false;
  var ids = new WeakMap;
  var nextId = 1;
  function id(video) {
    let known = ids.get(video);
    if (known === undefined) {
      known = nextId++;
      ids.set(video, known);
    }
    return known;
  }

  // src/content/tab/dead-frame.ts
  var TRIES = 3;

  class DeadFrameCare {
    #tab;
    #inRoom = false;
    #tries = 0;
    #seen = { frame: null, src: "", at: 0 };
    constructor(tab) {
      this.#tab = tab;
    }
    start() {
      return together(onPageChange(() => this.#look()), onEvents(document, ["load"], (e) => {
        if (e.target === playerFrame())
          this.#check();
      }), onEvents(window, ["load"], () => void this.#check()));
    }
    setInRoom(inRoom) {
      const joined = inRoom && !this.#inRoom;
      this.#inRoom = inRoom;
      if (joined && document.readyState === "complete")
        this.#check();
    }
    #look() {
      const frame = playerFrame();
      const src = frame?.src ?? "";
      if (frame !== this.#seen.frame || src !== this.#seen.src)
        this.#seen = { frame, src, at: performance.now() };
    }
    async #check() {
      this.#look();
      const { frame, src, at } = this.#seen;
      if (frame === null || !src.startsWith("https:") || !this.#inRoom)
        return;
      if (await this.#tab.isAlive(frame, at)) {
        this.#tries = 0;
        return;
      }
      if (this.#tries >= TRIES || !await this.#tab.hasAccess())
        return;
      if (!this.#inRoom || playerFrame() !== frame || frame.src !== src)
        return;
      this.#tries++;
      frame.src = frame.getAttribute("src") ?? src;
    }
  }

  // src/content/tab/frame-news.ts
  var ACTIVITY_GAP_MS = 500;

  class FrameNewsSender {
    #hasVideo;
    #isPlayer;
    #told = "";
    #activeAt = 0;
    constructor(hasVideo, isPlayer) {
      this.#hasVideo = hasVideo;
      this.#isPlayer = isPlayer;
    }
    start() {
      const onAsk = (message) => {
        if (!isRecord(message) || message.to !== "frames")
          return;
        this.#told = "";
        this.tell();
      };
      chrome.runtime.onMessage.addListener(onAsk);
      this.tell();
      return together(() => chrome.runtime.onMessage.removeListener(onAsk), onEvents(window, ["pagehide"], () => this.#send({ news: "gone" })), onEvents(document, ["fullscreenchange"], () => {
        if (document.fullscreenElement === null)
          this.#send({ news: "small" });
      }), onEvents(document, ["pointermove", "keydown"], (e) => {
        if (!e.isTrusted || !this.#isPlayer() || performance.now() - this.#activeAt < ACTIVITY_GAP_MS)
          return;
        this.#activeAt = performance.now();
        this.#send({ news: "activity" });
      }));
    }
    tell() {
      if (!this.#isPlayer() && !fitsPlayer())
        return;
      const news = {
        news: "frame",
        host: location.hostname,
        video: this.#hasVideo(),
        players: playerHosts(),
        size: window.parent === window.top ? `${innerWidth}x${innerHeight}` : null
      };
      const now = JSON.stringify(news);
      if (now === this.#told)
        return;
      this.#told = now;
      this.#send(news);
    }
    #send(body) {
      try {
        chrome.runtime.sendMessage({ from: "frame", body }).catch(() => {});
      } catch {}
    }
  }
  function playerHosts() {
    const hosts = new Set;
    for (const frame of bigFrames()) {
      try {
        const { protocol, hostname } = new URL(frame.src);
        if (protocol === "https:" && hostname !== location.hostname)
          hosts.add(hostname);
      } catch {}
    }
    return [...hosts];
  }

  // src/content/tab/tab-info.ts
  var SETTLE_MS2 = 3000;
  var ANSWER_MS2 = 1000;

  class TabInfo {
    #frames = new Map;
    #onChange;
    #onActivity;
    #onSmall;
    #silentSince = new Map;
    #access = null;
    #ownVideo = false;
    constructor(onChange, onActivity, onSmall) {
      this.#onChange = onChange;
      this.#onActivity = onActivity;
      this.#onSmall = onSmall;
    }
    start() {
      const onMessage = (message) => {
        if (isRecord(message) && message.to === "top")
          this.#accept(message);
      };
      chrome.runtime.onMessage.addListener(onMessage);
      this.askFrames();
      return () => chrome.runtime.onMessage.removeListener(onMessage);
    }
    askFrames() {
      this.#frames.clear();
      this.#ask();
    }
    async isAlive(frame, since) {
      const heardAfter = (from) => [...this.#frames.values()].some((f) => f.at >= from && (f.host === hostOf(frame.src) || f.size === `${frame.clientWidth}x${frame.clientHeight}`));
      if (heardAfter(since))
        return true;
      const asked = performance.now();
      this.#ask();
      const alive = await until(() => heardAfter(asked), { every: 50, limit: ANSWER_MS2 });
      if (!alive) {
        for (const [id, { at }] of this.#frames)
          if (at < asked)
            this.#frames.delete(id);
      }
      return alive;
    }
    setOwnVideo(has) {
      if (has === this.#ownVideo)
        return;
      this.#ownVideo = has;
      this.#onChange();
    }
    hasVideo() {
      return this.#ownVideo || [...this.#frames.values()].some((f) => f.video);
    }
    hasPlayerFrame() {
      return playerHosts().length > 0 || [...this.#frames.values()].some((f) => f.players.length > 0);
    }
    blockedHost() {
      const reached = new Set([...this.#frames.values()].map((f) => f.host));
      const players = [...playerHosts(), ...[...this.#frames.values()].flatMap((f) => f.players)];
      const silent = new Set(players.filter((host) => !reached.has(host)));
      for (const host of [...this.#silentSince.keys()])
        if (!silent.has(host))
          this.#silentSince.delete(host);
      const now = performance.now();
      for (const host of silent) {
        if (this.#silentSince.has(host))
          continue;
        this.#silentSince.set(host, now);
        setTimeout(this.#onChange, SETTLE_MS2);
      }
      const blocked = [...silent].find((host) => now - this.#silentSince.get(host) >= SETTLE_MS2 - 1) ?? null;
      if (blocked === null)
        return null;
      if (this.#access === null)
        this.hasAccess().then(this.#onChange);
      return this.#access === false ? blocked : null;
    }
    async hasAccess() {
      if (this.#access !== true)
        this.#access = await askAccess();
      return this.#access;
    }
    #accept({ frameId, body }) {
      if (body.news === "activity") {
        this.#onActivity();
        return;
      }
      if (body.news === "small") {
        this.#onSmall();
        return;
      }
      if (body.news === "gone")
        this.#frames.delete(frameId);
      else
        this.#frames.set(frameId, { ...body, at: performance.now() });
      this.#onChange();
    }
    #ask() {
      try {
        chrome.runtime.sendMessage({ from: "top" }).catch(() => {});
      } catch {}
    }
  }
  async function askAccess() {
    try {
      return await chrome.runtime.sendMessage({ from: "top", ask: "access" }) === true;
    } catch {
      return false;
    }
  }
  function hostOf(src) {
    try {
      return new URL(src).hostname;
    } catch {
      return "";
    }
  }

  // src/content/index.tsx
  var CHORES_MS = 2000;
  var IDLE_TICKS = 5;
  var connect = () => chrome.runtime.connect({ name: "mirix" });
  var isOrphan = () => chrome.runtime?.id === undefined;
  function startTop() {
    const player = new PagePlayer;
    const full = new Fullscreen;
    const menu = new PageMenu(() => full.leave());
    const page = new Page(() => player.present());
    const sync = startPage({ connect, page, menu, player });
    const own = {
      hasVideo: () => player.hasVideo(),
      playing: () => player.playing(),
      adRemaining: () => player.adRemaining()
    };
    const tab = new TabInfo(() => panel.render(), () => panel.noteActivity(), () => full.playerLeft());
    const panel = new PanelController({ sync: sync.panel, tab, player: own });
    const care = new DeadFrameCare(tab);
    const onMessage = (message) => {
      if (isRecord(message) && message.evt === TOGGLE_PANEL_EVENT)
        panel.summon();
    };
    chrome.runtime.onMessage.addListener(onMessage);
    const onShow = (e) => {
      if (e.persisted)
        tab.askFrames();
    };
    window.addEventListener("pageshow", onShow);
    let frame = playerFrame();
    const onFrame = () => {
      const now = playerFrame();
      if (now === frame)
        return;
      frame = now;
      tab.askFrames();
    };
    let tick = 0;
    const stop = together(tab.start(), onPageChange(onFrame), care.start(), sync.panel.onView((view) => {
      player.setInRoom(view.link !== "none");
      care.setInRoom(view.link !== "none");
    }), player.onChange(() => tab.setOwnVideo(player.hasVideo())), every(CHORES_MS, () => {
      if (isOrphan()) {
        stop();
        sync.stop();
        panel.destroy();
        return;
      }
      panel.keepMounted();
      if (isEager() && (panel.joined || tick++ % IDLE_TICKS === 0))
        dropCvhFrames();
    }), () => chrome.runtime.onMessage.removeListener(onMessage), () => window.removeEventListener("pageshow", onShow));
  }
  function startInFrame() {
    if (isCvhUrl(location.href) || isAdFrame(location.href))
      return;
    const player = new PagePlayer;
    const menu = new PageMenu;
    let sync = null;
    const news = new FrameNewsSender(() => player.hasVideo(), () => sync !== null);
    let tick = 0;
    const look = () => {
      news.tell();
      if (sync === null && fitsPlayer() && (player.present() || menu.present()))
        sync = startFrame({ connect, menu, player });
    };
    const stop = together(news.start(), onPageChange(look), player.onChange(look), every(CHORES_MS, () => {
      if (isOrphan()) {
        stop();
        sync?.stop();
        return;
      }
      if (isEager() && tick++ % IDLE_TICKS === 0)
        dropCvhFrames();
    }));
    look();
  }
  if (!window.__mirixLoaded) {
    window.__mirixLoaded = true;
    if (IS_TOP)
      startTop();
    else
      startInFrame();
  }
})();
