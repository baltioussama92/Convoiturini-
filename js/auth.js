(() => {
  const form = document.querySelector('[data-auth-form]');
  if (!form) return;
  const password = form.querySelector('input[name="password"]');
  const isRegister = form.dataset.authMode === 'register';
  if (password && isRegister) {
    const meter = document.createElement('div');
    meter.className = 'password-meter';
    meter.setAttribute('aria-label', 'Force du mot de passe');
    password.after(meter);
    password.addEventListener('input', () => {
      const value = password.value;
      const score = [value.length >= 8, /[A-Z]/.test(value), /[0-9]/.test(value), /[^A-Za-z0-9]/.test(value)].filter(Boolean).length;
      meter.dataset.score = String(score);
    });
  }
  const bindPasswordToggle = input => {
    if (!input) return;
    const existingWrapper = input.closest('.password-field');
    const passwordWrapper = existingWrapper || document.createElement('div');
    if (!existingWrapper) {
      passwordWrapper.className = 'password-field';
      input.before(passwordWrapper);
      passwordWrapper.append(input);
    }
    const eye = document.createElement('button');
    eye.type = 'button';
    eye.className = 'password-toggle';
    eye.innerHTML = '<span aria-hidden="true">◉</span>';
    eye.setAttribute('aria-label', 'Afficher le mot de passe');
    passwordWrapper.append(eye);
    eye.addEventListener('click', () => {
      const visible = input.type === 'text';
      input.type = visible ? 'password' : 'text';
      eye.innerHTML = visible ? '<span aria-hidden="true">◉</span>' : '<span aria-hidden="true">◎</span>';
      eye.setAttribute('aria-label', visible ? 'Afficher le mot de passe' : 'Masquer le mot de passe');
    });
  };
  bindPasswordToggle(password);
  bindPasswordToggle(form.querySelector('input[name="password_confirm"]'));
})();
