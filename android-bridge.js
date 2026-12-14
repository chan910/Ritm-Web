(() => {
  const pending = new Map();
  let sequence = 0;
  window.__ritmNativeResolve = ({ id, result, error }) => {
    const reply = pending.get(id);
    if (!reply) return;
    pending.delete(id);
    clearTimeout(reply.timer);
    if (error) reply.reject(new Error(error));
    else reply.resolve(result);
  };
  window.ritmAndroid = {
    call(method, payload) {
      return new Promise((resolve, reject) => {
        if (!window.ReactNativeWebView) {
          reject(new Error('Android bridge unavailable'));
          return;
        }
        const id = ++sequence;
        const timer = setTimeout(() => {
          pending.delete(id);
          reject(new Error('Android bridge timed out'));
        }, 120000);
        pending.set(id, { resolve, reject, timer });
        window.ReactNativeWebView.postMessage(JSON.stringify({ id, method, payload }));
      });
    }
  };
})();
