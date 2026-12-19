import "@testing-library/jest-dom/vitest";

// JSDOM does not implement the dialog top layer.
HTMLDialogElement.prototype.showModal ??= function () {
  this.open = true;
};
HTMLDialogElement.prototype.close ??= function () {
  this.open = false;
};
