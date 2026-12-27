/**
 * The Good Neighbor of Quinte West
 * Front-end interactions: mobile menu, scroll reveals, and Volunteer Application validation.
 */

document.addEventListener("DOMContentLoaded", () => {
  /* -------------------------------------------
   * 1. Mobile Hamburger Menu Toggle
   * ------------------------------------------- */
  const navToggle = document.getElementById("navToggle");
  const primaryNav = document.getElementById("primaryNav");

  if (navToggle && primaryNav) {
    navToggle.addEventListener("click", () => {
      const isExpanded = navToggle.getAttribute("aria-expanded") === "true";
      navToggle.setAttribute("aria-expanded", String(!isExpanded));
      primaryNav.classList.toggle("is-open", !isExpanded);
    });

    // Close mobile menu when a nav link is selected
    primaryNav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        navToggle.setAttribute("aria-expanded", "false");
        primaryNav.classList.remove("is-open");
      });
    });

    // Close mobile menu on Escape key
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && primaryNav.classList.contains("is-open")) {
        navToggle.setAttribute("aria-expanded", "false");
        primaryNav.classList.remove("is-open");
        navToggle.focus();
      }
    });
  }

  /* -------------------------------------------
   * 2. Subtle Scroll Reveal Animations
   * ------------------------------------------- */
  const revealItems = document.querySelectorAll(".reveal");

  if ("IntersectionObserver" in window && revealItems.length > 0) {
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );

    revealItems.forEach((item) => revealObserver.observe(item));
  } else {
    revealItems.forEach((item) => item.classList.add("is-visible"));
  }

  /* -------------------------------------------
   * 3. Volunteer Application Form Validation
   * ------------------------------------------- */
  const volunteerForm = document.getElementById("volunteerForm");
  const formSuccess = document.getElementById("formSuccess");
  const mailtoFallback = document.getElementById("mailtoFallback");
  const resetFormBtn = document.getElementById("resetFormBtn");
  const volunteerConsent = document.getElementById("volunteerConsent");
  const consentError = document.getElementById("consentError");
  const volunteerSaveStatus = document.getElementById("volunteerSaveStatus");
  const retryVolunteerSave = document.getElementById("retryVolunteerSave");
  let pendingVolunteerApplication = null;

  const localDate = () => {
    const now = new Date();
    const offset = now.getTimezoneOffset() * 60000;
    return new Date(now.getTime() - offset).toISOString().split("T")[0];
  };
  const volDateInput = document.getElementById("volDate");
  if (volDateInput && !volDateInput.value) {
    volDateInput.value = localDate();
  }

  const fields = {
    name: {
      input: document.getElementById("volName"),
      error: document.getElementById("nameError"),
      validate: (val) => (val.trim().length >= 2 ? "" : "Please enter your full name."),
    },
    address: {
      input: document.getElementById("volAddress"),
      error: document.getElementById("addressError"),
      validate: (val) =>
        val.trim().length >= 5
          ? ""
          : "Please enter your street address, city, province and postal code.",
    },
    phone: {
      input: document.getElementById("volPhone"),
      error: document.getElementById("phoneError"),
      validate: (val) =>
        /^[0-9+\-().\s]{7,20}$/.test(val.trim())
          ? ""
          : "Please enter a valid phone number.",
    },
    experience: {
      input: document.getElementById("volExperience"),
      error: document.getElementById("experienceError"),
      validate: (val) =>
        val.trim().length >= 1
          ? ""
          : "Please describe your experience, or write 'None.'",
    },
    signature: {
      input: document.getElementById("volSignature"),
      error: document.getElementById("signatureError"),
      validate: (val) =>
        val.trim().length >= 2 ? "" : "Please type your full name as your signature.",
    },
    date: {
      input: volDateInput,
      error: document.getElementById("dateError"),
      validate: (val) => (val.trim() ? "" : "Please select today's date."),
    },
  };

  const positionsError = document.getElementById("positionsError");
  const positionsFieldset = positionsError.closest("fieldset");
  const getCheckedPositions = () =>
    Array.from(document.querySelectorAll('input[name="positions"]:checked')).map(
      (cb) => cb.value
    );

  function validatePositions() {
    const selected = getCheckedPositions();
    const message =
      selected.length > 0 ? "" : "Please select at least one position of interest.";
    if (positionsError) positionsError.textContent = message;
    positionsFieldset.setAttribute("aria-invalid", String(Boolean(message)));
    return !message;
  }

  function validateConsent() {
    const message = volunteerConsent.checked
      ? ""
      : "Please consent to storing your application details for up to one year.";
    consentError.textContent = message;
    volunteerConsent.setAttribute("aria-invalid", String(Boolean(message)));
    return !message;
  }

  function showVolunteerSaveFailure(application) {
    if (pendingVolunteerApplication !== application) return;
    volunteerSaveStatus.textContent = "Your email draft may have opened, but the application could not be saved. Retry saving the application here.";
    retryVolunteerSave.hidden = false;
  }

  async function saveVolunteerApplication() {
    const application = pendingVolunteerApplication;
    const config = window.orderDatabaseConfig;
    if (!application) return;

    retryVolunteerSave.disabled = true;
    retryVolunteerSave.hidden = true;
    volunteerSaveStatus.textContent = "Saving your application...";

    if (!config || !config.url || !config.publishableKey) {
      console.error("Volunteer application logging is not configured.");
      showVolunteerSaveFailure(application);
      retryVolunteerSave.disabled = false;
      return;
    }

    let response;
    try {
      response = await fetch(`${config.url}/rest/v1/volunteer_applications`, {
        method: "POST",
        keepalive: true,
        headers: {
          apikey: config.publishableKey,
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        },
        body: JSON.stringify(application),
      });
    } catch {
      console.error("Volunteer application save failed due to a network error.");
      retryVolunteerSave.disabled = false;
      showVolunteerSaveFailure(application);
      return;
    }
    retryVolunteerSave.disabled = false;

    if (pendingVolunteerApplication !== application) return;
    if (response.status === 409) {
      volunteerSaveStatus.textContent = "This application is already recorded.";
      return;
    }
    if (response.status === 429) {
      volunteerSaveStatus.textContent = "Too many volunteer applications from this network in the past hour. Please try again later.";
      return;
    }
    if (!response.ok) {
      console.error("Volunteer application save failed with HTTP status", response.status);
      showVolunteerSaveFailure(application);
      return;
    }

    volunteerSaveStatus.textContent = "Your application has been saved for the organization to review.";
  }

  volunteerConsent.addEventListener("change", validateConsent);

  function validateField(key) {
    const field = fields[key];
    if (!field || !field.input) return true;
    const message = field.validate(field.input.value);
    field.error.textContent = message;
    field.input.classList.toggle("input-error", Boolean(message));
    field.input.setAttribute("aria-invalid", String(Boolean(message)));
    return !message;
  }

  Object.keys(fields).forEach((key) => {
    if (!fields[key].input) return;
    fields[key].input.addEventListener("blur", () => validateField(key));
    fields[key].input.addEventListener("input", () => {
      if (fields[key].error.textContent) {
        validateField(key);
      }
    });
  });

  document.querySelectorAll('input[name="positions"]').forEach((checkbox) => {
    checkbox.addEventListener("change", () => {
      if (positionsError && positionsError.textContent) {
        validatePositions();
      }
    });
  });

  if (volunteerForm && formSuccess && mailtoFallback) {
    volunteerForm.addEventListener("submit", (event) => {
      event.preventDefault();

      let isFormValid = true;
      let firstInvalid = null;

      Object.keys(fields).forEach((key) => {
        const valid = validateField(key);
        if (!valid) {
          isFormValid = false;
          if (!firstInvalid) firstInvalid = fields[key].input;
        }
      });

      const positionsValid = validatePositions();
      if (!positionsValid) {
        isFormValid = false;
        if (!firstInvalid || positionsFieldset.compareDocumentPosition(firstInvalid) & Node.DOCUMENT_POSITION_FOLLOWING) {
          firstInvalid = document.querySelector('input[name="positions"]');
        }
      }

      const consentValid = validateConsent();
      if (!consentValid) {
        isFormValid = false;
        if (!firstInvalid) firstInvalid = volunteerConsent;
      }

      if (!isFormValid) {
        firstInvalid?.focus();
        return;
      }

      const name = fields.name.input.value.trim();
      const address = fields.address.input.value.trim();
      const phone = fields.phone.input.value.trim();
      const positions = getCheckedPositions().join(", ");
      const experience = fields.experience.input.value.trim();
      const availability =
        document.getElementById("volAvailability")?.value.trim() || "Not specified";
      const signature = fields.signature.input.value.trim();
      const date = fields.date.input.value.trim();

      // Build pre-filled mailto fallback link matching Keith's Volunteer Application
      const subject = encodeURIComponent(`Volunteer Application - ${name}`);
      const body = encodeURIComponent(
        `The Good Neighbour of Quinte West Inc. - Volunteer Application\n\n` +
          `Full name: ${name}\n` +
          `Address: ${address}\n` +
          `Phone number: ${phone}\n\n` +
          `Position(s) applied for:\n${positions}\n\n` +
          `Food redistribution experience:\n${experience}\n\n` +
          `Availability (optional):\n${availability}\n\n` +
          `Confirmation: I confirm that the information I have provided is accurate.\n` +
          `Signature: ${signature}\n` +
          `Date: ${date}\n`
      );

      mailtoFallback.href = `mailto:TGNOQW1@gmail.com?subject=${subject}&body=${body}`;

      pendingVolunteerApplication = {
        application_id: crypto.randomUUID(),
        full_name: name,
        address,
        phone,
        positions: getCheckedPositions(),
        experience,
        availability: availability === "Not specified" ? "" : availability,
        signature,
        signed_date: date,
        consent: true,
      };

      volunteerForm.hidden = true;
      formSuccess.hidden = false;
      // Navigate to the mailto URL in the submit gesture before async work can block it.
      window.location.assign(mailtoFallback.href);
      formSuccess.focus();
      void saveVolunteerApplication();
    });
  }

  if (retryVolunteerSave) {
    retryVolunteerSave.addEventListener("click", () => {
      void saveVolunteerApplication();
    });
  }

  if (resetFormBtn && volunteerForm && formSuccess) {
    resetFormBtn.addEventListener("click", () => {
      pendingVolunteerApplication = null;
      volunteerSaveStatus.textContent = "";
      retryVolunteerSave.hidden = true;
      retryVolunteerSave.disabled = false;
      volunteerForm.reset();
      consentError.textContent = "";
      volunteerConsent.setAttribute("aria-invalid", "false");
      if (volDateInput) {
        volDateInput.value = localDate();
      }
      Object.keys(fields).forEach((key) => {
        if (!fields[key].input) return;
        fields[key].error.textContent = "";
        fields[key].input.classList.remove("input-error");
        fields[key].input.setAttribute("aria-invalid", "false");
      });
      if (positionsError) positionsError.textContent = "";
      positionsFieldset.removeAttribute("aria-invalid");
      formSuccess.hidden = true;
      volunteerForm.hidden = false;
      fields.name.input.focus();
    });
  }

  /* -------------------------------------------
   * 4. Dynamic Footer Year
   * ------------------------------------------- */
  const yearEl = document.getElementById("currentYear");
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }
});
