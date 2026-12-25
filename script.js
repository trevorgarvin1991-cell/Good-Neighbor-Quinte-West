const menuToggle = document.querySelector('.menu-toggle');
const navigation = document.querySelector('.primary-navigation');

function closeMenu() {
  menuToggle.setAttribute('aria-expanded', 'false');
  navigation.classList.remove('is-open');
}

menuToggle.addEventListener('click', () => {
  const isOpen = menuToggle.getAttribute('aria-expanded') === 'true';
  menuToggle.setAttribute('aria-expanded', String(!isOpen));
  navigation.classList.toggle('is-open', !isOpen);
});

navigation.querySelectorAll('a').forEach((link) => {
  link.addEventListener('click', closeMenu);
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    closeMenu();
    menuToggle.focus();
  }
});

document.querySelectorAll('a[href^="#"]').forEach((link) => {
  link.addEventListener('click', (event) => {
    const targetId = link.getAttribute('href');
    if (targetId === '#') return;
    const target = document.querySelector(targetId);
    if (!target) return;
    event.preventDefault();
    target.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
});

const revealElements = document.querySelectorAll('.reveal');
if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  revealElements.forEach((element) => revealObserver.observe(element));
} else {
  revealElements.forEach((element) => element.classList.add('is-visible'));
}

document.querySelector('#copyright-year').textContent = new Date().getFullYear();

const volunteerForm = document.querySelector('#volunteer-form');
const formStatus = document.querySelector('#form-status');

function escapeHtml(value) {
  const element = document.createElement('span');
  element.textContent = value;
  return element.innerHTML;
}

function setFieldError(fieldId, message) {
  const field = document.querySelector(`#${fieldId}`);
  const error = document.querySelector(`#${fieldId}-error`);
  if (!field || !error) return;
  field.setAttribute('aria-invalid', message ? 'true' : 'false');
  field.setAttribute('aria-describedby', `${fieldId}-error`);
  error.textContent = message;
}

volunteerForm.addEventListener('submit', (event) => {
  event.preventDefault();

  const name = volunteerForm.elements.name;
  const email = volunteerForm.elements.email;
  const phone = volunteerForm.elements.phone;
  const interest = volunteerForm.elements.interest;
  const message = volunteerForm.elements.message;

  const nameValue = name.value.trim();
  const emailValue = email.value.trim();
  const interestValue = interest.value;

  setFieldError('name', nameValue ? '' : 'Please enter your name.');
  setFieldError('email', emailValue ? (email.validity.valid ? '' : 'Please enter a valid email address.') : 'Please enter your email address.');
  setFieldError('interest', interestValue ? '' : 'Please choose an area of interest.');

  if (!nameValue || !emailValue || !email.validity.valid || !interestValue) {
    formStatus.textContent = 'Please complete the required fields above.';
    volunteerForm.querySelector('[aria-invalid="true"]')?.focus();
    return;
  }

  const subject = `Volunteer interest: ${interestValue}`;
  const body = [
    `Name: ${nameValue}`,
    `Email: ${emailValue}`,
    `Phone: ${phone.value.trim() || 'Not provided'}`,
    `Area of Interest: ${interestValue}`,
    '',
    message.value.trim() || 'No additional message provided.'
  ].join('\n');
  const mailtoUrl = `mailto:TGNOQW1@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  formStatus.innerHTML = `Thank you, ${escapeHtml(nameValue)}. Your interest has been prepared. <a href="${mailtoUrl}">Open your email app to send it</a>.`;
});
