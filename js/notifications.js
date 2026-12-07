(() => {
  const badges = [...document.querySelectorAll('[data-notification-badge]')];
  if (!badges.length || !window.covoituriniApi) return;
  if (localStorage.getItem('covoiturini-session') !== 'demo') {
    badges.forEach(badge => { badge.hidden = true; });
    return;
  }
  const refresh = async () => {
    const result = await window.covoituriniApi('notifications_count.php');
    if (!result.ok) {
      if (result.status === 401) localStorage.removeItem('covoiturini-session');
      else console.warn('Notification count could not be refreshed:', result.error);
      badges.forEach(badge => { badge.hidden = true; });
      return;
    }
    const counts = result.data;
    const total = Number(counts.driver_pending || 0) + Number(counts.passenger_unseen || 0);
    badges.forEach(badge => {
      badge.textContent = total > 99 ? '99+' : String(total);
      badge.hidden = total === 0;
      badge.setAttribute('aria-label', String(total));
    });
  };
  let interval = null;
  const updatePolling = () => {
    if (document.hidden) {
      if (interval !== null) clearInterval(interval);
      interval = null;
    } else if (interval === null) {
      refresh();
      interval = setInterval(refresh, 30000);
    }
  };
  document.addEventListener('visibilitychange', updatePolling);
  window.CovoituriniNotifications = { refresh };
  updatePolling();
})();
