const showAlert = (containerId, type, message) => {
  const container = document.getElementById(containerId);
  if (!container) return;
  container.innerHTML = `<div class="alert-banner alert-banner--${type}">${message}</div>`;
  window.setTimeout(() => {
    container.innerHTML = '';
  }, 6000);
};

const postJSON = async (url, body) => {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Something went wrong');
  return data;
};

// ---------- Property "Contact Owner" enquiry form ----------
const enquiryForm = document.getElementById('enquiry-form');
if (enquiryForm) {
  enquiryForm.addEventListener('submit', async e => {
    e.preventDefault();
    try {
      await postJSON(`/api/v1/properties/${PROPERTY_ID}/enquiries`, {
        name: document.getElementById('enq-name').value,
        email: document.getElementById('enq-email').value,
        phone: document.getElementById('enq-phone').value,
        message: document.getElementById('enq-message').value
      });
      showAlert(
        'enquiry-alert',
        'success',
        'Your enquiry has been sent. The owner will contact you shortly.'
      );
      enquiryForm.reset();
    } catch (err) {
      showAlert('enquiry-alert', 'error', err.message);
    }
  });
}

// ---------- Token payment (Stripe checkout) ----------
const tokenPaymentForm = document.getElementById('token-payment-form');
if (tokenPaymentForm) {
  tokenPaymentForm.addEventListener('submit', async e => {
    e.preventDefault();
    const payBtn = document.getElementById('pay-btn');
    const originalText = payBtn.textContent;
    payBtn.textContent = 'Processing...';
    payBtn.disabled = true;

    try {
      const data = await postJSON(
        `/api/v1/bookings/checkout-session/${PROPERTY_ID}`,
        {
          name: document.getElementById('pay-name').value,
          email: document.getElementById('pay-email').value,
          phone: document.getElementById('pay-phone').value
        }
      );
      window.location.href = data.session.url;
    } catch (err) {
      showAlert('payment-alert', 'error', err.message);
      payBtn.textContent = originalText;
      payBtn.disabled = false;
    }
  });
}

// ---------- General contact form ----------
const contactForm = document.getElementById('contact-form');
if (contactForm) {
  contactForm.addEventListener('submit', async e => {
    e.preventDefault();
    try {
      await postJSON('/api/v1/enquiries', {
        type: 'general',
        name: document.getElementById('c-name').value,
        email: document.getElementById('c-email').value,
        phone: document.getElementById('c-phone').value,
        message: document.getElementById('c-message').value
      });
      showAlert(
        'contact-alert',
        'success',
        "Thanks for reaching out — we'll get back to you soon."
      );
      contactForm.reset();
    } catch (err) {
      showAlert('contact-alert', 'error', err.message);
    }
  });
}

// ---------- Construction quote request ----------
document.querySelectorAll('.quote-form').forEach(form => {
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const serviceId = form.dataset.serviceId;
    const alertId = `quote-alert-${serviceId}`;
    try {
      await postJSON(`/api/v1/construction-services/${serviceId}/enquiries`, {
        name: form.querySelector('.q-name').value,
        email: form.querySelector('.q-email').value,
        phone: form.querySelector('.q-phone').value,
        message: form.querySelector('.q-message').value
      });
      showAlert(alertId, 'success', 'Quote request sent successfully.');
      form.reset();
      form.closest('.modal') && form.closest('.modal').classList.remove('modal--open');
    } catch (err) {
      showAlert(alertId, 'error', err.message);
    }
  });
});
