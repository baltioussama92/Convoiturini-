(() => {
  const root = document.querySelector('[data-profile]');
  if (!root || !window.covoituriniApi) return;

  const $ = (selector, context = document) => context.querySelector(selector);
  const ridesRoot = $('[data-profile-rides]');
  const bookingsRoot = $('[data-passenger-bookings]');
  const requestsRoot = $('[data-driver-requests]');
  const toast = $('[data-profile-toast]');
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;',
  }[char]));
  const t = (key, values) => window.covoituriniI18n?.t(key, values) || key;
  let rides = [];
  let bookings = [];
  let requests = [];
  let activeDriverTab = 'pending';
  let toastTimer;

  const showToast = (message, isError = false) => {
    toast.textContent = message;
    toast.classList.toggle('toast--error', isError);
    toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 3500);
  };

  const stateHtml = (kind, message, retry = false) => {
    if (kind === 'loading') {
      return `<div class="booking-loading" aria-label="${esc(t('profile.loading'))}"><div class="booking-skeleton"></div><div class="booking-skeleton"></div></div>`;
    }
    return `<div class="booking-state" ${kind === 'error' ? 'role="alert"' : ''}>${esc(message)}${retry ? `<br><button class="button button--ghost button--small" type="button" data-retry-list="${esc(retry)}">${esc(t('profile.retry'))}</button>` : ''}</div>`;
  };

  const relativeTime = date => {
    const time = new Date(String(date).replace(' ', 'T')).getTime();
    if (!Number.isFinite(time)) return '';
    const seconds = Math.round((time - Date.now()) / 1000);
    const units = [
      ['year', 31536000], ['month', 2592000], ['week', 604800],
      ['day', 86400], ['hour', 3600], ['minute', 60],
    ];
    const language = document.documentElement.lang || 'fr';
    const formatter = new Intl.RelativeTimeFormat(language, { numeric: 'auto' });
    for (const [unit, size] of units) {
      if (Math.abs(seconds) >= size) return formatter.format(Math.round(seconds / size), unit);
    }
    return formatter.format(seconds, 'second');
  };

  const renderRides = () => {
    if (!ridesRoot) return;
    ridesRoot.innerHTML = rides.length
      ? rides.map(ride => `<article class="profile-ride" data-profile-ride="${Number(ride.id)}">
          <div class="profile-ride__route"><span>${esc(ride.start_name)}</span><b>→</b><span>${esc(ride.end_name)}</span></div>
          <p>${esc(ride.ride_date)} · ${esc(String(ride.ride_time).slice(0, 5))} · ${esc(t('booking.seatsLeft', { count: ride.seats_left }))} · ${esc(ride.price)} TND</p>
              <span class="booking-status ${ride.status === 'active' ? 'booking-status--accepted' : 'booking-status--cancelled'}">${esc(t(`profile.rideStatus.${ride.status}`))}</span>
              <div class="booking-card__actions"><a class="button button--ghost button--small" href="ride.html?id=${Number(ride.id)}">${esc(t('profile.viewRide'))}</a><button type="button" class="text-button profile-delete" data-delete-ride="${Number(ride.id)}">${esc(t('profile.deleteRide'))}</button></div>
        </article>`).join('')
      : stateHtml('empty', t('profile.noRides'));
  };

  const renderBookings = () => {
    if (!bookingsRoot) return;
    bookingsRoot.innerHTML = bookings.length
      ? bookings.map(booking => {
        const status = String(booking.status);
        const phone = status === 'accepted' ? booking.driver_phone : '';
        const call = phone ? `<a class="button button--ghost button--small" href="tel:${encodeURIComponent(phone)}">${esc(t('booking.call'))} · ${esc(phone)}</a>` : '';
        const cancel = ['pending', 'accepted'].includes(status)
          ? `<button type="button" class="button button--ghost button--small" data-cancel-passenger-booking="${Number(booking.id)}">${esc(t('profile.cancelBooking'))}</button>`
          : '';
        return `<article class="booking-card" data-passenger-booking="${Number(booking.id)}">
          <div class="profile-ride__route"><span>${esc(booking.start_name)}</span><b>→</b><span>${esc(booking.end_name)}</span></div>
          <p>${esc(booking.ride_date)} · ${esc(String(booking.ride_time).slice(0, 5))} · ${esc(t('profile.requestedSeats', { count: booking.seats }))}</p>
          <p>${esc(booking.driver_name)} · ${esc(booking.price)} TND</p>
          <span class="booking-status booking-status--${esc(status)}">${esc(t(`profile.status.${status}`))}</span>
          <div class="booking-card__actions">${call}${cancel}<a class="button button--ghost button--small" href="ride.html?id=${Number(booking.ride_id)}">${esc(t('profile.viewRide'))}</a></div>
        </article>`;
      }).join('')
      : stateHtml('empty', t('profile.noBookings'));
  };

  const renderDriverRequests = () => {
    if (!requestsRoot) return;
    const tabs = [
      ['pending', t('booking.tabsPending')],
      ['accepted', t('booking.tabsAccepted')],
      ['rejected', t('booking.tabsRejected')],
    ];
    const filtered = requests.filter(request => request.status === activeDriverTab);
    const groups = new Map();
    filtered.forEach(request => {
      const key = String(request.ride_id);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(request);
    });
    const tabMarkup = `<div class="booking-tabs" role="tablist" aria-label="${esc(t('profile.receivedRequests'))}">${tabs.map(([status, label]) =>
      `<button type="button" role="tab" aria-selected="${status === activeDriverTab}" data-request-tab="${status}">${esc(label)}</button>`).join('')}</div>`;
    const groupsMarkup = [...groups.entries()].map(([rideId, items]) => {
      const first = items[0];
      return `<section class="booking-group" data-request-ride="${Number(rideId)}">
        <h3>${esc(first.start_name)} → ${esc(first.end_name)} · ${esc(first.ride_date)} · ${esc(String(first.ride_time).slice(0, 5))}</h3>
        ${items.map(request => {
          const enoughSeats = Number(request.seats_left) >= Number(request.seats) && request.ride_status === 'active';
          const disabled = activeDriverTab !== 'pending' || !enoughSeats;
          const phone = request.status === 'accepted' && request.passenger_phone
            ? `<p>${esc(t('profile.driverPhone'))}: <a href="tel:${encodeURIComponent(request.passenger_phone)}">${esc(request.passenger_phone)}</a></p>`
            : '';
          const actions = request.status === 'pending'
            ? `<div class="booking-card__actions"><button type="button" class="button booking-accept" data-respond-booking="accept" data-booking-id="${Number(request.booking_id)}" ${disabled ? 'disabled' : ''}>${esc(enoughSeats ? t('booking.accept') : t('booking.notEnough'))}</button><button type="button" class="button booking-reject" data-respond-booking="reject" data-booking-id="${Number(request.booking_id)}">${esc(t('booking.reject'))}</button></div>`
            : '';
          return `<article class="booking-card">
            <strong>${esc(request.passenger_name)}</strong>
            <p>${esc(t('profile.requestedSeats', { count: request.seats }))} · ${esc(t('profile.since', { time: relativeTime(request.created_at) }))}</p>
            ${request.message ? `<p>${esc(t('profile.requestMessage'))}: ${esc(request.message)}</p>` : ''}
            ${phone}
            <span class="booking-status booking-status--${esc(request.status)}">${esc(t(`profile.status.${request.status}`))}</span>
            ${!enoughSeats && request.status === 'pending' ? `<p class="booking-error">${esc(t('booking.notEnough'))}</p>` : ''}
            ${actions}
          </article>`;
        }).join('')}
      </section>`;
    }).join('');
    requestsRoot.innerHTML = `${tabMarkup}${groupsMarkup || stateHtml('empty', t('profile.noRequests'))}`;
  };

  const retryList = async name => {
    const target = name === 'rides' ? ridesRoot : name === 'bookings' ? bookingsRoot : requestsRoot;
    target.innerHTML = stateHtml('loading', '');
    const endpoint = name === 'rides' ? 'my_rides.php' : name === 'bookings' ? 'my_bookings.php' : 'ride_requests.php';
    const result = await window.covoituriniApi(endpoint);
    if (!result.ok) {
      if (result.status === 401) localStorage.removeItem('covoiturini-session');
      target.innerHTML = stateHtml('error', t('profile.error'), name);
      return;
    }
    if (name === 'rides') {
      rides = result.data.rides || [];
      updateStats();
      renderRides();
    } else if (name === 'bookings') {
      bookings = result.data.bookings || [];
      renderBookings();
      window.CovoituriniNotifications?.refresh();
    } else {
      requests = result.data.requests || [];
      renderDriverRequests();
    }
  };

  const updateStats = () => {
    $('[data-profile-ride-count]').textContent = String(rides.length);
    $('[data-profile-seats]').textContent = String(rides.reduce((sum, ride) => sum + Number(ride.seats_left), 0));
    $('[data-profile-active]').textContent = String(rides.filter(ride => ride.status === 'active').length);
  };

  const loadProfile = async () => {
    const me = await window.covoituriniApi('me.php');
    if (!me.ok) {
      if (me.status === 401) {
        location.href = 'login.html?return=profile.html';
        return;
      }
      root.innerHTML = stateHtml('error', t('profile.error'), 'profile');
      return;
    }
    const user = me.data.user;
    $('[data-profile-name]').textContent = user.name;
    $('[data-profile-initial]').textContent = user.name.charAt(0).toUpperCase();
    $('[data-profile-meta]').textContent = `${user.email} · ${user.phone}`;
    await Promise.all(['rides', 'bookings', 'requests'].map(name => retryList(name)));
  };

  const handleRespond = async button => {
    if (button.disabled) return;
    const action = button.dataset.respondBooking;
    if (action === 'reject' && !window.confirm(t('booking.rejectConfirm'))) return;
    const buttons = [...button.closest('.booking-card__actions').querySelectorAll('[data-respond-booking]')];
    const priorDisabled = buttons.map(item => item.disabled);
    buttons.forEach(item => {
      item.disabled = true;
      item.setAttribute('aria-busy', 'true');
    });
    const result = await window.covoituriniApi.post('respond_booking.php', {
      booking_id: Number(button.dataset.bookingId),
      action,
    });
    if (!result.ok) {
      buttons.forEach((item, index) => {
        item.disabled = priorDisabled[index];
        item.removeAttribute('aria-busy');
      });
      showToast(result.error === 'not_enough_seats' ? t('booking.notEnough') : t('booking.actionError'), true);
      return;
    }
    showToast(action === 'accept' ? t('booking.confirmed') : t('booking.rejected'));
    await Promise.all([retryList('requests'), retryList('rides')]);
    window.CovoituriniNotifications?.refresh();
  };

  root.addEventListener('click', async event => {
    const retry = event.target.closest('[data-retry-list]');
    if (retry) {
      if (retry.dataset.retryList === 'profile') {
        location.reload();
      } else {
        await retryList(retry.dataset.retryList);
      }
      return;
    }
    const tab = event.target.closest('[data-request-tab]');
    if (tab) {
      activeDriverTab = tab.dataset.requestTab;
      renderDriverRequests();
      return;
    }
    const responseButton = event.target.closest('[data-respond-booking]');
    if (responseButton) {
      await handleRespond(responseButton);
      return;
    }
    const cancelButton = event.target.closest('[data-cancel-passenger-booking]');
    if (cancelButton) {
      if (cancelButton.disabled || !window.confirm(t('profile.cancelConfirm'))) return;
      cancelButton.disabled = true;
      const result = await window.covoituriniApi.post('cancel_booking.php', {
        booking_id: Number(cancelButton.dataset.cancelPassengerBooking),
      });
      if (!result.ok) {
        cancelButton.disabled = false;
        showToast(t('booking.actionError'), true);
        return;
      }
      showToast(t('booking.cancelledToast'));
      await Promise.all([retryList('bookings'), retryList('rides')]);
      return;
    }
    const deleteButton = event.target.closest('[data-delete-ride]');
    if (deleteButton) {
      if (deleteButton.disabled || !window.confirm(t('profile.deleteConfirm'))) return;
      deleteButton.disabled = true;
      const deletion = await window.covoituriniApi.post('delete_ride.php', { ride_id: Number(deleteButton.dataset.deleteRide) });
      if (!deletion.ok) {
        deleteButton.disabled = false;
        showToast(t('profile.deleteFailed'), true);
        return;
      }
      await retryList('rides');
    }
  });

  $('[data-logout]')?.addEventListener('click', async event => {
    const button = event.currentTarget;
    button.disabled = true;
    const result = await window.covoituriniApi.post('logout.php', {});
    if (!result.ok) {
      button.disabled = false;
      showToast(t('booking.actionError'), true);
      return;
    }
    localStorage.removeItem('covoiturini-session');
    location.href = 'index.html';
  });

  document.addEventListener('covoiturini:languagechange', () => {
    renderRides();
    renderBookings();
    renderDriverRequests();
  });
  ridesRoot.innerHTML = stateHtml('loading', '');
  bookingsRoot.innerHTML = stateHtml('loading', '');
  requestsRoot.innerHTML = stateHtml('loading', '');
  loadProfile();
})();
