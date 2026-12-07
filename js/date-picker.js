(() => {
  const names = {
    fr: { months:['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'], weekdays:['L','M','M','J','V','S','D'], previous:'Mois précédent', next:'Mois suivant', close:'Fermer', today:'Aujourd’hui' },
    ar: { months:['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'], weekdays:['ن','ث','ر','خ','ج','س','ح'], previous:'الشهر السابق', next:'الشهر التالي', close:'إغلاق', today:'اليوم' },
    en: { months:['January','February','March','April','May','June','July','August','September','October','November','December'], weekdays:['M','T','W','T','F','S','S'], previous:'Previous month', next:'Next month', close:'Close', today:'Today' },
  };
  const lang = () => document.documentElement.lang === 'ar' ? 'ar' : document.documentElement.lang === 'en' ? 'en' : 'fr';

  const closePopovers = () => document.querySelectorAll('.date-picker').forEach(node => node.remove());

  document.querySelectorAll('[data-date-picker]').forEach(button => {
    button.addEventListener('click', event => {
      event.preventDefault();
      closePopovers();
      const target = document.getElementById(button.dataset.dateTarget);
      if (!target) return;
      const dict = names[lang()];
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      let shown = target.value ? new Date(`${target.value}T00:00:00`) : new Date(today);

      const popover = document.createElement('div');
      popover.className = 'date-picker';
      popover.setAttribute('role', 'dialog');
      popover.setAttribute('aria-modal', 'false');
      button.setAttribute('aria-expanded', 'true');

      const render = () => {
        popover.innerHTML = '';
        const header = document.createElement('div');
        header.className = 'date-picker__header';
        const previous = document.createElement('button');
        previous.type = 'button'; previous.textContent = '‹'; previous.setAttribute('aria-label', dict.previous);
        const title = document.createElement('strong');
        title.textContent = `${dict.months[shown.getMonth()]} ${shown.getFullYear()}`;
        const next = document.createElement('button');
        next.type = 'button'; next.textContent = '›'; next.setAttribute('aria-label', dict.next);
        previous.addEventListener('click', () => { shown.setMonth(shown.getMonth() - 1); render(); });
        next.addEventListener('click', () => { shown.setMonth(shown.getMonth() + 1); render(); });
        header.append(previous, title, next);

        const grid = document.createElement('div');
        grid.className = 'date-picker__grid';
        dict.weekdays.forEach(day => {
          const weekday = document.createElement('span');
          weekday.className = 'date-picker__weekday'; weekday.textContent = day;
          grid.append(weekday);
        });
        const first = new Date(shown.getFullYear(), shown.getMonth(), 1);
        const mondayOffset = (first.getDay() + 6) % 7;
        for (let i = 0; i < mondayOffset; i++) grid.append(document.createElement('span'));
        const days = new Date(shown.getFullYear(), shown.getMonth() + 1, 0).getDate();
        for (let day = 1; day <= days; day++) {
          const date = new Date(shown.getFullYear(), shown.getMonth(), day);
          const dayButton = document.createElement('button');
          dayButton.type = 'button';
          dayButton.textContent = String(day);
          dayButton.setAttribute('aria-label', `${day} ${dict.months[shown.getMonth()]}`);
          if (date < today) {
            dayButton.disabled = true;
          } else {
            dayButton.addEventListener('click', () => {
              const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              target.value = iso;
              button.textContent = `${String(day).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`;
              popover.remove();
              button.setAttribute('aria-expanded', 'false');
              target.dispatchEvent(new Event('change', { bubbles: true }));
            });
          }
          grid.append(dayButton);
        }
        popover.append(header, grid);
      };
      render();
      button.insertAdjacentElement('afterend', popover);
    });
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closePopovers();
  });
  document.addEventListener('click', event => {
    if (!event.target.closest('.date-picker') && !event.target.closest('[data-date-picker]')) closePopovers();
  });
})();
