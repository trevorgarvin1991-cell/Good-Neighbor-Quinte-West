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
}
form.addEventListener("input", clearStatus);
form.addEventListener("change", clearStatus);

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
    items.push(`- ${item}: ${quantity.value} ${unit.value}`);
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
    ...items,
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
  ready.hidden = false;
  emailLink.click();
});
