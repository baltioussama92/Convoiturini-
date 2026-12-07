(() => {
  const form = document.querySelector('[data-publish-form]');
  if (!form) return;

  let step = 1;
  let publishMap = null;
  let startMarker = null;
  let endMarker = null;
  let routeLine = null;
  let connectors = [];
  let startPoint = null;
  let endPoint = null;
  let routeData = null;
  let placeMode = 'start';
  let routeRequest = 0;
  let reverseTimer = null;

  const steps = [...document.querySelectorAll('[data-step]')];
  const bar = [...document.querySelectorAll('.progress span')];
  const continueButton = form.querySelector('.publish-continue');
  const instruction = document.querySelector('[data-map-instruction]');
  const selection = document.querySelector('[data-map-selection]');
  const routeSummary = document.querySelector('[data-route-summary]');
  const mapError = document.querySelector('[data-map-error]');
  const retryButton = document.querySelector('[data-route-retry]');

  const today = new Date();
  const todayValue = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  if (form.elements.date) form.elements.date.min = todayValue;

  const haversineKm = (a, b) => {
    const earthRadius = 6371;
    const lat1 = a.lat * Math.PI / 180;
    const lat2 = b.lat * Math.PI / 180;
    const deltaLat = (b.lat - a.lat) * Math.PI / 180;
    const deltaLng = (b.lng - a.lng) * Math.PI / 180;
    const value = Math.sin(deltaLat / 2) ** 2
      + Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLng / 2) ** 2;
    return 2 * earthRadius * Math.asin(Math.sqrt(value));
  };

  const formatDuration = minutes => minutes >= 60
    ? `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`
    : `${minutes} min`;

  const invalidateMap = () => {
    if (publishMap) requestAnimationFrame(() => publishMap.invalidateSize());
  };

  const updateInstruction = () => {
    if (!startPoint) instruction.textContent = 'Cliquez pour placer le départ';
    else if (!endPoint) instruction.textContent = 'Cliquez pour placer la destination';
    else instruction.textContent = 'Itinéraire prêt, glissez les épingles pour ajuster';
  };

  const validateDistance = () => {
    if (!startPoint || !endPoint) return true;
    if (haversineKm(startPoint, endPoint) < 1) {
      mapError.textContent = 'Le départ et la destination doivent être distants d’au moins 1 km.';
      if (continueButton) continueButton.disabled = true;
      return false;
    }
    mapError.textContent = '';
    return true;
  };

  const updateContinue = () => {
    const valid = Boolean(
      form.elements.title.value.trim().length >= 3
      && startPoint
      && endPoint
      && routeData
      && validateDistance()
    );
    if (continueButton) continueButton.disabled = !valid;
  };

  const clearRoute = () => {
    if (routeLine && publishMap) publishMap.removeLayer(routeLine);
    connectors.forEach(layer => publishMap?.removeLayer(layer));
    routeLine = null;
    connectors = [];
    routeData = null;
  };

  const recalculateRoute = async () => {
    if (!startPoint || !endPoint || !publishMap) {
      updateContinue();
      return;
    }
    if (!validateDistance()) {
      clearRoute();
      routeSummary.textContent = 'Distance insuffisante';
      updateContinue();
      return;
    }

    clearRoute();
    const requestId = ++routeRequest;
    mapError.textContent = '';
    routeSummary.textContent = 'Calcul du trajet…';
    retryButton.hidden = true;
    try {
      routeData = await CovoituriniMap.getRoute(startPoint, endPoint);
      if (requestId !== routeRequest) return;
      routeLine = CovoituriniMap.drawRoute(publishMap, routeData.points, '#e65d50');
      connectors = CovoituriniMap.drawPinConnectors
        ? CovoituriniMap.drawPinConnectors(publishMap, startPoint, endPoint, routeData.points)
        : [];
      routeSummary.textContent = `${routeData.distanceKm.toFixed(1)} km · ${formatDuration(routeData.durationMin)}`;
      updateContinue();
    } catch {
      if (requestId !== routeRequest) return;
      routeData = null;
      mapError.textContent = 'Impossible de calculer le trajet. Réessayez.';
      routeSummary.textContent = 'Aucun itinéraire';
      retryButton.hidden = false;
      updateContinue();
    }
  };

  const addOrMoveMarker = (type, latLng) => {
    const point = { lat: latLng.lat, lng: latLng.lng };
    if (type === 'start') {
      if (startMarker) {
        startMarker.setLatLng(latLng);
      } else {
        startMarker = L.marker(latLng, {
          draggable: true,
          icon: CovoituriniMap.createPin('start'),
          keyboard: true,
        }).addTo(publishMap);
        startMarker.bindTooltip('Départ', { permanent: true, direction: 'right', offset: [12, 0] });
        startMarker.on('dragstart', () => publishMap.dragging.disable());
        startMarker.on('dragend', event => {
          publishMap.dragging.enable();
          const position = event.target.getLatLng();
          startPoint = { lat: position.lat, lng: position.lng };
          reverseGeocodeSoon(position.lat, position.lng, 'start');
          recalculateRoute();
        });
      }
      startPoint = point;
    } else {
      if (endMarker) {
        endMarker.setLatLng(latLng);
      } else {
        endMarker = L.marker(latLng, {
          draggable: true,
          icon: CovoituriniMap.createPin('end'),
          keyboard: true,
        }).addTo(publishMap);
        endMarker.bindTooltip('Arrivée', { permanent: true, direction: 'left', offset: [-12, 0] });
        endMarker.on('dragstart', () => publishMap.dragging.disable());
        endMarker.on('dragend', event => {
          publishMap.dragging.enable();
          const position = event.target.getLatLng();
          endPoint = { lat: position.lat, lng: position.lng };
          reverseGeocodeSoon(position.lat, position.lng, 'end');
          recalculateRoute();
        });
      }
      endPoint = point;
    }
    selection.textContent = startPoint && endPoint
      ? 'Départ et destination sélectionnés'
      : startPoint ? 'Départ sélectionné · choisissez la destination' : 'Aucun point sélectionné';
    updateInstruction();
  };

  const reverseGeocodeSoon = (lat, lng, type) => {
    clearTimeout(reverseTimer);
    reverseTimer = setTimeout(async () => {
      const name = await CovoituriniMap.reverseGeocode(lat, lng);
      if (type === 'start') form.from.value = name;
      else form.to.value = name;
      sessionStorage.setItem('covoiturini-publish-draft', JSON.stringify(Object.fromEntries(new FormData(form))));
    }, 500);
  };

  const setPointFromClick = latLng => {
    if (startPoint && endPoint) return;
    if (!startPoint) {
      addOrMoveMarker('start', latLng);
      placeMode = 'end';
      setPlaceMode('end');
      reverseGeocodeSoon(latLng.lat, latLng.lng, 'start');
    } else if (!endPoint) {
      addOrMoveMarker('end', latLng);
      placeMode = 'end';
      reverseGeocodeSoon(latLng.lat, latLng.lng, 'end');
      recalculateRoute();
    }
  };

  const setPlaceMode = mode => {
    placeMode = mode;
    document.querySelectorAll('[data-place-mode]').forEach(button => {
      button.classList.toggle('is-active', button.dataset.placeMode === mode);
    });
  };

  const initializeMap = () => {
    if (publishMap) {
      invalidateMap();
      return;
    }
    publishMap = CovoituriniMap.createMap('publish-map');
    publishMap.off('click');
    publishMap.on('click', event => setPointFromClick(event.latlng));
  };

  const reset = () => {
    routeRequest++;
    clearRoute();
    if (startMarker) publishMap.removeLayer(startMarker);
    if (endMarker) publishMap.removeLayer(endMarker);
    startMarker = null;
    endMarker = null;
    startPoint = null;
    endPoint = null;
    placeMode = 'start';
    form.from.value = '';
    form.to.value = '';
    selection.textContent = 'Aucun point sélectionné';
    routeSummary.textContent = 'Le trajet apparaîtra ici';
    mapError.textContent = '';
    retryButton.hidden = true;
    setPlaceMode('start');
    updateInstruction();
    updateContinue();
    publishMap.setView(window.TUNISIA_CENTER, 6);
  };

  const setupPlaceSearch = (input, results, type) => {
    let timer = null;
    input.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        if (!input.value.trim()) {
          results.innerHTML = '';
          return;
        }
        const found = await CovoituriniMap.searchPlace(input.value);
        results.innerHTML = '';
        found.forEach(result => {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'place-result';
          button.textContent = result.name;
          button.addEventListener('click', () => {
            input.value = result.cityName || result.name;
            results.innerHTML = '';
            const latLng = L.latLng(result.lat, result.lng);
            addOrMoveMarker(type, latLng);
            if (type === 'start') {
              form.from.value = result.cityName || result.name;
              placeMode = 'end';
              setPlaceMode('end');
            } else {
              form.to.value = result.cityName || result.name;
              recalculateRoute();
            }
            publishMap.flyTo([result.lat, result.lng], 13);
            updateContinue();
          });
          results.append(button);
        });
      }, 500);
    });
  };

  initializeMap();
  const mapContainer = document.getElementById('publish-map');
  if ('ResizeObserver' in window) {
    new ResizeObserver(invalidateMap).observe(mapContainer);
  }
  window.addEventListener('resize', invalidateMap);
  document.querySelector('[data-step="1"]')?.addEventListener('transitionend', invalidateMap);

  setupPlaceSearch(document.querySelector('#place-start'), document.querySelector('[data-start-results]'), 'start');
  setupPlaceSearch(document.querySelector('#place-end'), document.querySelector('[data-end-results]'), 'end');
  form.addEventListener('input', () => updateContinue());

  document.querySelectorAll('[data-place-mode]').forEach(button => {
    button.addEventListener('click', () => setPlaceMode(button.dataset.placeMode));
  });
  document.querySelector('[data-reset]')?.addEventListener('click', reset);
  retryButton?.addEventListener('click', recalculateRoute);

  document.querySelector('[data-map-expand]')?.addEventListener('click', event => {
    const panel = document.querySelector('.publish-map-panel');
    if (!document.fullscreenElement) {
      panel.requestFullscreen?.();
      event.currentTarget.textContent = '×';
    } else {
      document.exitFullscreen?.();
      event.currentTarget.textContent = '⛶';
    }
  });
  document.addEventListener('fullscreenchange', () => requestAnimationFrame(invalidateMap));

  const locationButton = document.querySelector('[data-location]');
  locationButton?.addEventListener('click', () => {
    if (!navigator.geolocation) {
      mapError.textContent = 'La géolocalisation n’est pas disponible.';
      return;
    }
    locationButton.disabled = true;
    locationButton.querySelector('[data-location-label]').textContent = 'Localisation…';
    navigator.geolocation.getCurrentPosition(position => {
      const latLng = L.latLng(position.coords.latitude, position.coords.longitude);
      addOrMoveMarker('start', latLng);
      placeMode = 'end';
      setPlaceMode('end');
      reverseGeocodeSoon(position.coords.latitude, position.coords.longitude, 'start');
      publishMap.flyTo([position.coords.latitude, position.coords.longitude], 13);
      locationButton.disabled = false;
      locationButton.querySelector('[data-location-label]').textContent = 'Utiliser ma position';
    }, error => {
      mapError.textContent = error.code === 1
        ? 'Autorisation refusée. Activez la position dans votre navigateur.'
        : 'Géolocalisation indisponible. Utilisez HTTPS ou localhost.';
      locationButton.disabled = false;
      locationButton.querySelector('[data-location-label]').textContent = 'Utiliser ma position';
    }, { enableHighAccuracy: true, timeout: 8000 });
  });

  document.querySelector('[data-swap-place]')?.addEventListener('click', () => {
    if (!startPoint || !endPoint) {
      [form.from.value, form.to.value] = [form.to.value, form.from.value];
      return;
    }
    [startPoint, endPoint] = [endPoint, startPoint];
    startMarker.setLatLng([startPoint.lat, startPoint.lng]);
    endMarker.setLatLng([endPoint.lat, endPoint.lng]);
    [form.from.value, form.to.value] = [form.to.value, form.from.value];
    recalculateRoute();
  });

  document.querySelectorAll('[data-next]').forEach(button => button.addEventListener('click', () => {
    if (button.disabled) return;
    if (step < 3) {
      if (step === 1 && (!startPoint || !endPoint || !routeData || !validateDistance())) return;
      step++;
      steps.forEach(element => element.classList.toggle('is-active', +element.dataset.step === step));
      bar.forEach((element, index) => element.classList.toggle('is-active', index < step));
      invalidateMap();
      const summaryRoute = document.querySelector('[data-summary-route]');
      if (summaryRoute) summaryRoute.textContent = `${form.from.value || 'Départ'} → ${form.to.value || 'Destination'}`;
    }
  }));
  document.querySelectorAll('[data-prev]').forEach(button => button.addEventListener('click', () => {
    if (step > 1) {
      step--;
      steps.forEach(element => element.classList.toggle('is-active', +element.dataset.step === step));
      bar.forEach((element, index) => element.classList.toggle('is-active', index < step));
      invalidateMap();
    }
  }));

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    if (!startPoint || !endPoint || !routeData || !validateDistance()) {
      mapError.textContent = 'Placez deux points valides avant de publier.';
      step = 1;
      steps.forEach(element => element.classList.toggle('is-active', +element.dataset.step === step));
      return;
    }
    const submitButton = form.querySelector('[type="submit"]');
    submitButton.disabled = true;
    submitButton.setAttribute('aria-busy', 'true');
    const routePoints = routeData.points.map(([lat, lng]) => ({ lat, lng }));
    if (routePoints.length < 30 || routePoints.length > 40) {
      mapError.textContent = 'La route doit contenir entre 30 et 40 points.';
      submitButton.disabled = false;
      submitButton.removeAttribute('aria-busy');
      return;
    }
    const payload = {
      title: form.elements.title.value.trim(),
      start_name: form.from.value,
      start_lat: startPoint.lat,
      start_lng: startPoint.lng,
      end_name: form.to.value,
      end_lat: endPoint.lat,
      end_lng: endPoint.lng,
      ride_date: form.elements.date.value,
      ride_time: form.elements.time.value,
      seats_total: Number(form.elements.seats.value),
      seats_left: Number(form.elements.seats.value),
      price: String(form.elements.price.value),
      gender_allowed: form.elements.gender_allowed.value,
      phone: form.elements.phone.value,
      distance_km: routeData.distanceKm,
      duration_min: routeData.durationMin,
      is_recurring: Boolean(form.elements.is_recurring?.checked),
      route_points: routePoints,
      publish_key: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
    };
    const result = await window.covoituriniApi.post('add_ride.php', payload);
    if (!result.ok) {
      if (result.status === 401) {
        sessionStorage.setItem('covoiturini-publish-draft', JSON.stringify(Object.fromEntries(new FormData(form))));
        location.href = 'login.html?return=publish.html';
        return;
      }
      mapError.textContent = result.error === 'authentication_required'
        ? 'Votre session a expiré. Connectez-vous pour publier.'
        : 'La publication a échoué. Vérifiez les informations.';
      submitButton.disabled = false;
      submitButton.removeAttribute('aria-busy');
      return;
    }
    sessionStorage.removeItem('covoiturini-publish-draft');
    location.href = 'profile.html';
  });

  updateInstruction();
  updateContinue();
})();
