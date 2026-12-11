/* Tamarind Table: navigation, menu filters, opening status and booking form */
(() => {
  "use strict";

  const CLOSED_DAY = 2;            // Tuesday (Sunday is 0)
  const OPEN = 12 * 60;            // times are minutes after midnight
  const CLOSE = 23 * 60;
  const LAST_BOOKING = 21 * 60 + 30;
  const MAX_DAYS_AHEAD = 60;

  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => document.querySelectorAll(selector);

  const minutesNow = () => {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  };

  // Local YYYY-MM-DD (toISOString would shift the date to UTC)
  const toDateValue = (date) => [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")
  ].join("-");

  const fromDateValue = (value) => {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(year, month - 1, day);
  };

  const formatTime = (minutes) => {
    const hour = Math.floor(minutes / 60);
    const mins = String(minutes % 60).padStart(2, "0");
    return `${hour % 12 || 12}:${mins} ${hour < 12 ? "am" : "pm"}`;
  };

  /* ---------- Mobile navigation ---------- */
  function initNav() {
    const toggle = $(".nav-toggle");
    const links = $("#nav-links");

    const setOpen = (open) => {
      links.classList.toggle("open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.textContent = open ? "Close" : "Menu";
    };

    document.documentElement.classList.add("js");
    toggle.addEventListener("click", () => setOpen(!links.classList.contains("open")));
    links.addEventListener("click", (event) => {
      if (event.target.closest("a")) setOpen(false);
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && links.classList.contains("open")) {
        setOpen(false);
        toggle.focus();
      }
    });
    window.matchMedia("(min-width: 761px)").addEventListener("change", () => setOpen(false));
  }

  /* ---------- Menu filters ---------- */
  function initMenu() {
    const buttons = $$("[data-filter]");
    const dishes = $$("[data-category]");
    const vegOnly = $("#veg-only");
    let category = "all";

    const render = () => {
      let visible = 0;
      dishes.forEach((dish) => {
        const show = (category === "all" || dish.dataset.category === category) &&
          (!vegOnly.checked || dish.dataset.veg === "true");
        dish.hidden = !show;
        if (show) visible += 1;
      });
      buttons.forEach((button) => {
        button.setAttribute("aria-pressed", String(button.dataset.filter === category));
      });
      $("#empty").hidden = visible > 0;
      $("#count").textContent = `${visible} ${visible === 1 ? "dish" : "dishes"} shown`;
    };

    buttons.forEach((button) => button.addEventListener("click", () => {
      category = button.dataset.filter;
      render();
    }));
    vegOnly.addEventListener("change", render);
    render();
  }

  /* ---------- Open or closed right now (uses the visitor's clock) ---------- */
  function initStatus() {
    const update = () => {
      const today = new Date().getDay();
      const now = minutesNow();
      let text;

      if (today === CLOSED_DAY) text = "Closed today. Back Wednesday at 12 pm.";
      else if (now < OPEN) text = "Closed now. Opens today at 12 pm.";
      else if (now < CLOSE) text = "Open now until 11 pm";
      else if ((today + 1) % 7 === CLOSED_DAY) text = "Closed now. Back Wednesday at 12 pm.";
      else text = "Closed now. Opens tomorrow at 12 pm.";

      $("#status").textContent = text;
    };
    update();
    setInterval(update, 60000);
  }

  /* ---------- Booking form ---------- */
  function initBooking() {
    const form = $("#booking");
    const { name, phone, date, time, guests } = form.elements;
    const success = $("#success");
    const fields = [name, phone, date, time, guests];

    const setDateLimits = () => {
      const last = new Date();
      last.setDate(last.getDate() + MAX_DAYS_AHEAD);
      date.min = toDateValue(new Date());
      date.max = toDateValue(last);
    };

    // Each validator returns an error message, or "" when the value is fine
    const validators = {
      name: (value) => /^\p{L}[\p{L}\p{M} .'’-]+$/u.test(value) ? "" : "Enter your name using at least 2 letters.",
      phone: (value) => /^(\+91)?[6-9]\d{9}$/.test(value.replace(/[\s-]/g, "")) ? "" : "Enter a 10-digit Indian mobile number.",
      date: (value) => {
        if (!value) return "Choose a date.";
        if (value < date.min || value > date.max) return `Choose a date within the next ${MAX_DAYS_AHEAD} days.`;
        return fromDateValue(value).getDay() === CLOSED_DAY ? "We’re closed on Tuesdays. Pick another day." : "";
      },
      time: (value) => {
        if (!value) return "Choose an available time.";
        const passed = date.value === toDateValue(new Date()) && Number(value) <= minutesNow();
        return passed ? "That time has passed. Pick a later one." : "";
      },
      guests: (value) => {
        const count = Number(value);
        return Number.isInteger(count) && count >= 1 && count <= 8 ? "" : "Enter a whole number from 1 to 8.";
      }
    };

    const validate = (field) => {
      const message = validators[field.name](field.value.trim());
      field.setAttribute("aria-invalid", String(Boolean(message)));
      $(`#${field.name}-error`).textContent = message;
      return !message;
    };

    // Offer only the times that can still be booked on the chosen date
    const fillTimes = () => {
      const selected = time.value;
      const slots = [];
      const valid = date.value && !validators.date(date.value);

      if (valid) {
        const earliest = date.value === toDateValue(new Date()) ? minutesNow() : 0;
        for (let slot = OPEN; slot <= LAST_BOOKING; slot += 30) {
          if (slot > earliest) slots.push(slot);
        }
      }
      let prompt = "Choose a date first";
      if (valid) prompt = slots.length ? "Select a time" : "No times left that day";

      time.replaceChildren(new Option(prompt, ""), ...slots.map((s) => new Option(formatTime(s), s)));
      if (slots.includes(Number(selected))) time.value = selected;
    };

    form.noValidate = true;
    setDateLimits();
    fillTimes();

    date.addEventListener("change", () => {
      fillTimes();
      validate(date);
    });

    form.addEventListener("input", (event) => {
      success.hidden = true;
      if (event.target.getAttribute("aria-invalid") === "true") validate(event.target);
    });

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      setDateLimits(); // the page may have been left open past midnight
      const invalid = fields.filter((field) => !validate(field));
      success.hidden = true;
      if (invalid.length) {
        invalid[0].focus();
        return;
      }

      const day = fromDateValue(date.value).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
      success.textContent = `Thanks, ${name.value.trim()}. Your details for ${guests.value} on ${day} at ${formatTime(Number(time.value))} look good. This demo doesn’t send bookings yet, so no table is reserved.`;
      success.hidden = false;
      form.reset();
      fillTimes();
      fields.forEach((field) => field.removeAttribute("aria-invalid"));
    });
  }

  $("#year").textContent = new Date().getFullYear();
  initNav();
  initMenu();
  initStatus();
  initBooking();
})();
