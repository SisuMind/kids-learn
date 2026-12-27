export function enableOffline() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const sw = navigator.serviceWorker;
  const base = import.meta.env.BASE_URL;
  let applying = false;
  sw.addEventListener('controllerchange', () => {
    if (applying) location.reload();
  });
  sw.register(base + 'sw.js', { scope: base, updateViaCache: 'none' }).then(reg => {
    function offerUpdate() {
      if (!reg.waiting || !sw.controller || document.querySelector('.update-app')) return;
      const button = document.createElement('button');
      button.className = 'btn update-app';
      button.textContent = '有新版本，点击刷新';
      button.onclick = () => {
        if (!confirm('现在刷新吗？尚未提交的小测和输入内容会丢失。')) return;
        applying = true;
        if (reg.waiting) reg.waiting.postMessage('activate');
        else location.reload();
      };
      document.body.append(button);
    }
    offerUpdate();
    reg.addEventListener('updatefound', () => {
      const worker = reg.installing;
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed') offerUpdate();
      });
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && navigator.onLine) reg.update().catch(() => {});
    });
  }).catch(() => console.warn('离线缓存暂不可用'));
}
