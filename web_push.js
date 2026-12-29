// Sadhana Shield — Browser Web Push bridge for iPhone Safari (iOS 16.4+ PWA)
// and desktop/Android browsers. Called safely from Dart via dart:js_interop.

(function () {
  function urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  }

  function isSupported() {
    return (
      typeof window !== 'undefined' &&
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window
    );
  }

  function permissionState() {
    if (!isSupported()) return 'unsupported';
    return Notification.permission || 'default';
  }

  async function isSubscribed() {
    try {
      if (!isSupported()) return false;
      const reg = await navigator.serviceWorker.getRegistration('./push_sw.js');
      if (!reg) return false;
      const sub = await reg.pushManager.getSubscription();
      return !!sub;
    } catch (_) {
      return false;
    }
  }

  async function subscribe(vapidPublicKey) {
    if (!isSupported()) {
      throw new Error(
        'Push notifications are not supported in this browser tab. On iPhone: tap Share → Add to Home Screen, then open Sadhana Shield from your Home Screen.',
      );
    }
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') {
      throw new Error('Notification permission was declined.');
    }

    const reg = await navigator.serviceWorker.register('./push_sw.js', {
      scope: './',
    });
    await navigator.serviceWorker.ready;

    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      });
    }

    const json = sub.toJSON();
    return JSON.stringify({
      endpoint: json.endpoint,
      p256dh: (json.keys && json.keys.p256dh) || '',
      auth: (json.keys && json.keys.auth) || '',
      userAgent: navigator.userAgent || '',
    });
  }

  async function unsubscribe() {
    try {
      if (!isSupported()) return '';
      const reg = await navigator.serviceWorker.getRegistration('./push_sw.js');
      if (!reg) return '';
      const sub = await reg.pushManager.getSubscription();
      if (!sub) return '';
      const endpoint = sub.endpoint || '';
      await sub.unsubscribe();
      return endpoint;
    } catch (_) {
      return '';
    }
  }

  async function showLocalTest(title, body) {
    if (!isSupported() || Notification.permission !== 'granted') return false;
    const reg = await navigator.serviceWorker.register('./push_sw.js', {
      scope: './',
    });
    await navigator.serviceWorker.ready;
    await reg.showNotification(title, {
      body: body,
      icon: 'icons/Icon-192.png',
      badge: 'icons/Icon-192.png',
      tag: 'sadhana-test',
    });
    return true;
  }

  window.sadhanaWebPush = {
    isSupported: isSupported,
    permissionState: permissionState,
    isSubscribed: isSubscribed,
    subscribe: subscribe,
    unsubscribe: unsubscribe,
    showLocalTest: showLocalTest,
  };
})();
