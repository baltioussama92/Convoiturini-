(() => {
  const root = document.querySelector('[data-ride-details]');
  if (!root || !window.covoituriniApi) return;

  const $ = (selector, context = document) => context.querySelector(selector);
  const id = new URLSearchParams(location.search).get('id');
  const actionRoot = $('[data-booking-action]', root);
  const dialog = $('[data-booking-dialog]');
  const form = $('[data-booking-form]');
  const seatsInput = $('#booking-seats');
  const totalOutput = $('[data-booking-total]');
  const confirmButton = $('[data-booking-confirm]');
  const closeButton = $('[data-booking-close]');
  const errorOutput = $('[data-booking-error]');
  const requestsRoot = $('[data-owner-requests]');
  const requestList = $('[data-owner-request-list]');
  const toast = $('[data-booking-toast]');
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;',
  }[char]));
  const t = (key, values) => window.covoituriniI18n?.t(key, values) || key;
  const returnToRide = () => `login.html?return=${encodeURIComponent(`ride.html?id=${encodeURIComponent(id)}`)}`;
  let ride = null;
  let myBooking = null;
  let isOwner = false;
  let loggedIn = false;
  let map = null;
  let pollTimer = null;
  let isLoading = false;
  let lastSeatsLeft = null;
  let modalOpener = null;
  let toastTimer = null;

  const showToast = (message, isError = false) => {
    toast.textContent = message;
    toast.classList.toggle('toast--error', isError);
    toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 3500);
  };

  const renderMap = () => {
    if (map || !window.CovoituriniMap) return;
    map = window.CovoituriniMap.createMap('ride-map');
    if (!map) return;
    const points = (ride.route_points || []).map(point => [Number(point.lat), Number(point.lng)]);
    if (points.length < 2) return;
    window.CovoituriniMap.drawRoute(map, points, '#e65d50');
    const start = L.marker(points[0], { icon: CovoituriniMap.createPin('start') }).addTo(map);
    const end = L.marker(points[points.length - 1], { icon: CovoituriniMap.createPin('end') }).addTo(map);
    start.bindTooltip(t('booking.departure'), { permanent: true, direction: 'right', offset: [12, 0] });
    end.bindTooltip(t('booking.destination'), { permanent: true, direction: 'left', offset: [-12, 0] });
  };

  const formatRideDateTime = (dateValue, timeValue) => {
    const [year, month, day] = String(dateValue).split('-').map(Number);
    const [hours, minutes] = String(timeValue).split(':').map(Number);
    const date = new Date(year, month - 1, day, hours, minutes);
    const locale = document.documentElement.lang || 'fr';
    return new Intl.DateTimeFormat(locale, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(date);
  };

  const renderSeats = () => {
    const seatsLeft = Number(ride.seats_left);
    const seatsTotal = Number(ride.seats_total);
    const label = t('booking.seatsLeft', { count: seatsLeft });
    const seatsElement = $('[data-ride-seats]');
    seatsElement.classList.add('seat-count');
    if (lastSeatsLeft !== null && lastSeatsLeft !== seatsLeft) {
      seatsElement.classList.add('is-changing');
      setTimeout(() => seatsElement.classList.remove('is-changing'), 280);
    }
    seatsElement.textContent = `♙ ${label}`;
    lastSeatsLeft = seatsLeft;
    const progress = $('[data-seat-progress]');
    progress.setAttribute('aria-label', label);
    progress.innerHTML = Array.from({ length: seatsTotal }, (_, index) =>
      `<i class="${index < seatsTotal - seatsLeft ? 'is-taken' : 'is-free'}" aria-hidden="true"></i>`).join('');
  };

  const renderRide = () => {
    $('[data-ride-start]').textContent = ride.start_name;
    $('[data-ride-end]').textContent = ride.end_name;
    $('[data-ride-schedule]').textContent = formatRideDateTime(ride.ride_date, ride.ride_time);
    $('[data-ride-duration]').textContent = `⏱ ${ride.duration_min} min`;
    $('[data-ride-distance]').textContent = `↗ ${ride.distance_km} km`;
    $('[data-ride-driver]').textContent = ride.driver_name;
    $('[data-ride-initial]').textContent = ride.driver_name.charAt(0).toUpperCase();
    $('[data-ride-price]').innerHTML = `${escapeHtml(ride.price)} <small>TND</small>`;
    renderSeats();
    renderMap();
    renderAction();
  };

  const openDialog = () => {
    if (!loggedIn) {
      showToast(t('booking.login'));
      location.href = returnToRide();
      return;
    }
    if (!ride || Number(ride.seats_left) < 1 || isOwner) return;
    modalOpener = document.activeElement;
    seatsInput.min = '1';
    seatsInput.max = String(ride.seats_left);
    seatsInput.value = '1';
    $('[data-booking-message]').value = '';
    $('[data-message-count]').textContent = '0';
    errorOutput.hidden = true;
    updatePrice();
    dialog.showModal();
    seatsInput.focus();
  };

  const renderAction = () => {
    if (isOwner) {
      actionRoot.innerHTML = `<button type="button" class="button button--primary button--full" data-open-requests>${escapeHtml(t('booking.manage'))}</button>`;
      requestsRoot.hidden = false;
      loadOwnerRequests();
      return;
    }
    requestsRoot.hidden = true;
    const seatsLeft = Number(ride.seats_left);
    const canRequest = ride.status === 'active' && seatsLeft > 0;
    if (myBooking?.status === 'pending') {
      actionRoot.innerHTML = `<div class="booking-action"><button type="button" class="button button--ghost button--full" disabled>${escapeHtml(t('booking.pending'))}</button><button type="button" class="text-button booking-action__cancel" data-cancel-booking>${escapeHtml(t('booking.cancelRequest'))}</button></div>`;
      return;
    }
    if (myBooking?.status === 'accepted') {
      const phone = String(ride.phone || '');
      const digits = phone.replace(/[^0-9]/g, '');
      actionRoot.innerHTML = `<div class="booking-confirmed"><strong>${escapeHtml(t('booking.confirmed'))}</strong>${phone ? `<a href="tel:${encodeURIComponent(phone)}">${escapeHtml(t('booking.call'))}: ${escapeHtml(phone)}</a><a href="https://wa.me/${encodeURIComponent(digits)}" target="_blank" rel="noopener">${escapeHtml(t('booking.whatsapp'))}</a>` : ''}<button type="button" class="text-button" data-cancel-booking>${escapeHtml(t('booking.cancelBooking'))}</button></div>`;
      return;
    }
    if (myBooking?.status === 'rejected') {
      actionRoot.innerHTML = `<div class="booking-action"><p class="booking-muted">${escapeHtml(t('booking.rejected'))}</p><a class="text-button" href="search.html">${escapeHtml(t('booking.findOther'))}</a></div>`;
      return;
    }
    if (!canRequest) {
      actionRoot.innerHTML = `<button type="button" class="button button--ghost button--full" disabled>${escapeHtml(t('booking.full'))}</button>`;
      return;
    }
    actionRoot.innerHTML = `<button type="button" class="button button--primary button--full" data-open-booking>${escapeHtml(loggedIn ? t('booking.request') : t('booking.request'))}<span>↗</span></button>`;
  };

  const updatePrice = () => {
    const count = Math.max(1, Math.min(Number(ride?.seats_left || 1), parseInt(seatsInput.value, 10) || 1));
    totalOutput.textContent = `${(Number(ride?.price || 0) * count).toFixed(2)} TND`;
  };

  const getErrorText = result => {
    if (result.error === 'booking_already_active') return t('booking.duplicate');
    if (result.error === 'not_enough_seats') return t('booking.notEnough');
    if (result.error === 'gender_not_allowed') return t('booking.genderNotAllowed');
    if (result.error === 'ride_in_the_past') return t('booking.pastRide');
    if (result.error === 'ride_not_active') return t('booking.rideUnavailable');
    return t('booking.actionError');
  };

  const loadRide = async (polling = false) => {
    if (isLoading || !id) return;
    isLoading = true;
    try {
      const [rideResult, meResult] = await Promise.all([
        window.covoituriniApi(`get_ride.php?id=${encodeURIComponent(id)}`),
        localStorage.getItem('covoiturini-session') === 'demo'
          ? window.covoituriniApi('me.php')
          : Promise.resolve({ ok: false, status: 401 }),
      ]);
      if (!rideResult.ok) throw new Error(rideResult.error);
      ride = rideResult.data.ride;
      myBooking = rideResult.data.my_booking || rideResult.data.last_booking || null;
      isOwner = Boolean(rideResult.data.is_owner);
      loggedIn = meResult.ok;
      if (meResult.status === 401) localStorage.removeItem('covoiturini-session');
      renderRide();
      root.removeAttribute('aria-busy');
    } catch (error) {
      if (polling) {
        console.warn('Ride details could not be refreshed:', error.message);
        return;
      }
      root.innerHTML = `<section class="ride-details glass"><h1>${escapeHtml(t('booking.notFound'))}</h1><a class="button button--primary" href="search.html">${escapeHtml(t('booking.backToSearch'))}</a></section>`;
    } finally {
      isLoading = false;
    }
  };

  const loadOwnerRequests = async () => {
    if (!isOwner || !ride) return;
    requestList.innerHTML = `<div class="booking-loading" aria-label="${escapeHtml(t('profile.loadingRequests'))}"><div class="booking-skeleton"></div></div>`;
    const result = await window.covoituriniApi(`ride_requests.php?ride_id=${encodeURIComponent(ride.id)}`);
    if (!result.ok) {
      requestList.innerHTML = `<div class="booking-state" role="alert">${escapeHtml(t('profile.error'))}<br><button class="button button--ghost button--small" type="button" data-retry-owner>${escapeHtml(t('profile.retry'))}</button></div>`;
      return;
    }
    const requests = result.data.requests || [];
    if (!requests.length) {
      requestList.innerHTML = `<p class="booking-state">${escapeHtml(t('profile.noRequests'))}</p>`;
      return;
    }
    requestList.innerHTML = requests.map(request => {
      const remaining = Number(request.seats_left);
      const enough = request.status !== 'pending' || (ride.status === 'active' && remaining >= Number(request.seats));
      const status = escapeHtml(t(`profile.status.${request.status}`));
      return `<article class="owner-request" data-owner-request="${Number(request.booking_id)}">
        <strong>${escapeHtml(request.passenger_name)}</strong>
        <span>${escapeHtml(t('profile.requestedSeats', { count: request.seats }))}</span>
        ${request.message ? `<p>${escapeHtml(request.message)}</p>` : ''}
        <span class="booking-status booking-status--${escapeHtml(request.status)}">${status}</span>
        ${request.status === 'pending' ? `<div class="owner-request__actions"><button type="button" class="booking-accept" data-respond-booking="accept" ${enough ? '' : 'disabled'}>${escapeHtml(enough ? t('booking.accept') : t('booking.notEnough'))}</button><button type="button" class="booking-reject" data-respond-booking="reject">${escapeHtml(t('booking.reject'))}</button></div>` : ''}
      </article>`;
    }).join('');
  };

  const setBusy = (button, busy) => {
    button.disabled = busy;
    button.setAttribute('aria-busy', String(busy));
  };

  const submitBooking = async event => {
    event.preventDefault();
    const seats = Math.max(1, Math.min(Number(ride.seats_left), parseInt(seatsInput.value, 10) || 1));
    seatsInput.value = String(seats);
    setBusy(confirmButton, true);
    confirmButton.textContent = t('booking.sending');
    confirmButton.dataset.loading = 'true';
    closeButton.disabled = true;
    errorOutput.hidden = true;
    try {
      const result = await window.covoituriniApi.post('request_booking.php', {
        ride_id: Number(ride.id),
        seats,
        message: $('[data-booking-message]').value.trim(),
      });
      if (!result.ok) {
        errorOutput.textContent = getErrorText(result);
        errorOutput.hidden = false;
        if (result.status === 401) location.href = returnToRide();
        return;
      }
      myBooking = result.data.booking;
      dialog.close();
      renderAction();
      showToast(t('booking.sentToast'));
      window.CovoituriniNotifications?.refresh();
    } finally {
      setBusy(confirmButton, false);
      delete confirmButton.dataset.loading;
      confirmButton.textContent = t('booking.confirm');
      closeButton.disabled = false;
    }
  };

  const cancelBooking = async button => {
    if (!myBooking?.id || button.disabled) return;
    setBusy(button, true);
    const result = await window.covoituriniApi.post('cancel_booking.php', { booking_id: Number(myBooking.id) });
    if (!result.ok) {
      setBusy(button, false);
      showToast(getErrorText(result), true);
      return;
    }
    myBooking = null;
    if (result.data.ride) {
      ride.seats_left = result.data.ride.seats_left;
      ride.status = result.data.ride.status;
    }
    renderRide();
    showToast(t('booking.cancelledToast'));
    window.CovoituriniNotifications?.refresh();
  };

  const respondToBooking = async (button, action) => {
    if (button.disabled) return;
    if (action === 'reject' && !window.confirm(t('booking.rejectConfirm'))) return;
    const buttons = [...button.closest('.owner-request__actions').querySelectorAll('button')];
    const priorDisabled = buttons.map(item => item.disabled);
    buttons.forEach(item => setBusy(item, true));
    const bookingId = Number(button.closest('[data-owner-request]').dataset.ownerRequest);
    const result = await window.covoituriniApi.post('respond_booking.php', { booking_id: bookingId, action });
    if (!result.ok) {
      buttons.forEach((item, index) => {
        item.disabled = priorDisabled[index];
        item.removeAttribute('aria-busy');
      });
      showToast(getErrorText(result), true);
      return;
    }
    ride.seats_left = result.data.ride.seats_left;
    ride.status = result.data.ride.status;
    renderSeats();
    loadOwnerRequests();
    showToast(action === 'accept' ? t('booking.confirmed') : t('booking.rejected'));
    window.CovoituriniNotifications?.refresh();
  };

  const updatePolling = () => {
    if (document.hidden) {
      if (pollTimer !== null) clearInterval(pollTimer);
      pollTimer = null;
    } else if (pollTimer === null) {
      loadRide(true);
      pollTimer = setInterval(() => loadRide(true), 20000);
    }
  };

  if (!id || !/^[1-9]\d*$/.test(id)) {
    actionRoot.innerHTML = `<p class="booking-state">${escapeHtml(t('booking.notFound'))}</p>`;
    root.removeAttribute('aria-busy');
    return;
  }

  form.addEventListener('submit', submitBooking);
  form.addEventListener('input', event => {
    if (event.target.name === 'seats') updatePrice();
    if (event.target.name === 'message') $('[data-message-count]').textContent = String(event.target.value.length);
  });
  form.addEventListener('click', event => {
    const step = event.target.closest('[data-seat-step]');
    if (!step) return;
    const min = Number(seatsInput.min);
    const max = Number(seatsInput.max);
    seatsInput.value = String(Math.max(min, Math.min(max, Number(seatsInput.value) + Number(step.dataset.seatStep))));
    updatePrice();
  });
  closeButton.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => modalOpener?.focus());
  dialog.addEventListener('keydown', event => {
    if (event.key !== 'Tab') return;
    const focusable = [...dialog.querySelectorAll('button:not(:disabled),input:not(:disabled),textarea:not(:disabled),[href]')]
      .filter(element => !element.hidden);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  root.addEventListener('click', event => {
    if (event.target.closest('[data-open-booking]')) openDialog();
    if (event.target.closest('[data-open-requests]')) requestsRoot.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (event.target.closest('[data-cancel-booking]')) cancelBooking(event.target.closest('[data-cancel-booking]'));
    const responseButton = event.target.closest('[data-respond-booking]');
    if (responseButton) respondToBooking(responseButton, responseButton.dataset.respondBooking);
    if (event.target.closest('[data-retry-owner]')) loadOwnerRequests();
  });
  document.addEventListener('visibilitychange', updatePolling);
  document.addEventListener('covoiturini:languagechange', () => {
    if (ride) renderRide();
  });
  loadRide();
  updatePolling();
})();
