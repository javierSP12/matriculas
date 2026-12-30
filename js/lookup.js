// Search box of the reference pages: opens the car with that plate.
const form = document.querySelector('.lookup');
form.addEventListener('submit', (e) => {
  e.preventDefault(); const v = form.elements.plate.value.trim();
  if (v) location.href = `${form.getAttribute('action')}#${form.dataset.country || ''}${encodeURIComponent(v.replace(/ /g, '-'))}`;
});
