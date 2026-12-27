"use strict";

const form = document.getElementById("order-form");
const organization = document.getElementById("organization");
const pickupDate = document.getElementById("pickup-date");
const contact = document.getElementById("contact");
const additionalItems = document.getElementById("additional-items");
const pickupNotes = document.getElementById("pickup-notes");
const itemList = document.getElementById("order-item-list");
const itemTemplate = document.getElementById("order-item-template");
const initialItems = [
  "Portion Rice", "Instant Meals", "Soup & Stew", "Cold Bev", "Crackers",
  "Condiments", "Miscellaneous Snacks", "Juice", "Baby Food", "Pet Food",
  "Household Cleaning Products", "Unsorted General Mills Product", "Cereal",
];
const error = document.getElementById("order-error");
const ready = document.getElementById("order-ready");
const emailLink = document.getElementById("order-email-link");
const saveStatus = document.getElementById("order-save-status");
const retrySave = document.getElementById("retry-order-save");
let pendingOrder = null;

initialItems.forEach((name, index) => {
  const row = itemTemplate.content.firstElementChild.cloneNode(true);
  row.setAttribute("aria-label", `Item ${index + 1}`);
  row.querySelector(".item-name input").placeholder = `e.g. ${name}`;
  itemList.append(row);
});
const itemRows = Array.from(itemList.querySelectorAll(".order-item"));
document.getElementById("prepare-order").disabled = false;

function clearStatus() {
  error.textContent = "";
  ready.hidden = true;
  pendingOrder = null;
  saveStatus.textContent = "";
  retrySave.hidden = true;
}
form.addEventListener("input", clearStatus);
form.addEventListener("change", clearStatus);

function showSaveFailure(order) {
  if (pendingOrder !== order) return;
  saveStatus.textContent = "Your email draft is ready, but the request could not be saved to the order log. You can still send the email; retry saving this request here.";
  retrySave.hidden = false;
}

async function savePendingOrder() {
  const order = pendingOrder;
  const config = window.orderDatabaseConfig;
  if (!order) return;

  retrySave.disabled = true;
  retrySave.hidden = true;
  saveStatus.textContent = "Saving your request to the order log...";

  if (!config || !config.url || !config.publishableKey) {
    console.error("Order logging is not configured.");
    showSaveFailure(order);
    retrySave.disabled = false;
    return;
  }

  let response;
  try {
    response = await fetch(`${config.url}/rest/v1/orders`, {
      method: "POST",
      keepalive: true,
      headers: {
        apikey: config.publishableKey,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify(order),
    });
  } catch {
    console.error("Order log save failed due to a network error.");
    retrySave.disabled = false;
    showSaveFailure(order);
    return;
  }
  retrySave.disabled = false;

  if (pendingOrder !== order) return;
  if (response.status === 409) {
    saveStatus.textContent = "This request is already recorded in the order log.";
    return;
  }
  if (response.status === 429) {
    saveStatus.textContent = "Too many order requests from this network in the past hour. Please try again later.";
    return;
  }
  if (!response.ok) {
    console.error("Order log save failed with HTTP status", response.status);
    showSaveFailure(order);
    return;
  }

  saveStatus.textContent = "Your request has been saved to the order log.";
}

retrySave.addEventListener("click", () => {
  void savePendingOrder();
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  error.textContent = "";
  ready.hidden = true;

  const name = organization.value.trim();
  const contactValue = contact.value.trim();
  if (!name) {
    error.textContent = "Enter your organization name.";
    organization.focus();
    return;
  }

  const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactValue);
  const phone = /^[\d+().\s-]+$/.test(contactValue) && /^\d{7,15}$/.test(contactValue.replace(/\D/g, ""));
  if (!email && !phone) {
    error.textContent = "Enter a valid contact email address or phone number.";
    contact.focus();
    return;
  }

  const items = [];
  for (const row of itemRows) {
    const itemInput = row.querySelector(".item-name input");
    const unit = row.querySelector(".item-unit select");
    const quantity = row.querySelector(".item-quantity input");
    const item = itemInput.value.trim();

    if (!quantity.value && !unit.value && !item) continue;
    if (!item) {
      error.textContent = "Enter an item name for each requested quantity.";
      itemInput.focus();
      return;
    }
    if (!unit.value) {
      error.textContent = `Select a unit for ${item}.`;
      unit.focus();
      return;
    }
    if (!quantity.value || quantity.valueAsNumber <= 0) {
      error.textContent = `Enter a quantity greater than zero for ${item}.`;
      quantity.focus();
      return;
    }
    items.push({ name: item, quantity: Number(quantity.value), unit: unit.value });
  }
  const additional = additionalItems.value.trim();
  if (!items.length && !additional) {
    error.textContent = "Enter a quantity for at least one item or describe an additional item.";
    itemRows[0].querySelector(".item-quantity input").focus();
    return;
  }

  const lines = [
    "Organization pickup request",
    "",
    `Organization: ${name}`,
    `Requested pickup date: ${pickupDate.value}`,
    `Contact: ${contactValue}`,
    "",
    "Requested items:",
    ...items.map(({ name: item, quantity, unit }) => `- ${item}: ${quantity} ${unit}`),
  ];
  if (additional) lines.push("", "Additional items:", additional);
  if (pickupNotes.value.trim()) lines.push("", "Pickup notes:", pickupNotes.value.trim());
  lines.push("", "This is a request for staff review, not a confirmed pickup or reservation.");

  const url = `mailto:TGNOQW1@gmail.com?subject=${encodeURIComponent("Organization pickup request")}&body=${encodeURIComponent(lines.join("\n"))}`;
  if (url.length > 1800) {
    error.textContent = "The request is too long for an email link. Shorten the additional items or notes and try again.";
    return;
  }

  emailLink.href = url;
  pendingOrder = {
    request_id: crypto.randomUUID(),
    organization_name: name,
    pickup_date: pickupDate.value,
    contact: contactValue,
    items,
    additional_items: additional,
    pickup_notes: pickupNotes.value.trim(),
  };
  saveStatus.textContent = "Saving your request to the order log...";
  retrySave.hidden = true;
  ready.hidden = false;
  emailLink.click();
  void savePendingOrder();
});
