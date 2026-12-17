import { createElement } from "@lwc/engine-dom";
import TestComponent from "c/testComponent";
import { createRecord } from "lightning/uiRecordApi";

jest.mock(
  "lightning/uiRecordApi",
  () => ({
    createRecord: jest.fn()
  }),
  { virtual: true }
);

// Wait for all pending promises (createRecord + re-render) to settle
// eslint-disable-next-line @lwc/lwc/no-async-operation
const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0));

function createComponent() {
  const element = createElement("c-test-component", { is: TestComponent });
  document.body.appendChild(element);
  return element;
}

function getInputs(element) {
  const inputs = element.shadowRoot.querySelectorAll("lightning-input");
  return {
    nameInput: [...inputs].find((i) => i.name === "Name"),
    websiteInput: [...inputs].find((i) => i.name === "Website")
  };
}

function setValidity(element, isValid) {
  element.shadowRoot.querySelectorAll("lightning-input").forEach((input) => {
    input.reportValidity = jest.fn(() => isValid);
  });
}

function typeInto(input, value) {
  input.value = value;
  input.dispatchEvent(new CustomEvent("change"));
}

function clickCreate(element) {
  element.shadowRoot.querySelector("lightning-button").click();
}

describe("c-test-component", () => {
  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
    jest.clearAllMocks();
  });

  it("renders Name, Website inputs and a Create button", () => {
    const element = createComponent();
    const { nameInput, websiteInput } = getInputs(element);
    const button = element.shadowRoot.querySelector("lightning-button");

    expect(nameInput).not.toBeUndefined();
    expect(nameInput.required).toBe(true);
    expect(websiteInput).not.toBeUndefined();
    expect(websiteInput.type).toBe("url");
    expect(button.label).toBe("Create");
  });

  it("does not create the account when inputs are invalid", async () => {
    const element = createComponent();
    setValidity(element, false);

    clickCreate(element);
    await flushPromises();

    expect(createRecord).not.toHaveBeenCalled();
  });

  it("creates the account, shows a success toast and clears the form", async () => {
    createRecord.mockResolvedValue({ id: "001000000000001AAA" });
    const element = createComponent();
    const toastHandler = jest.fn();
    element.addEventListener("lightning__showtoast", toastHandler);

    const { nameInput, websiteInput } = getInputs(element);
    typeInto(nameInput, "Acme");
    typeInto(websiteInput, "https://acme.com");
    setValidity(element, true);

    clickCreate(element);
    await flushPromises();

    expect(createRecord).toHaveBeenCalledWith({
      apiName: "Account",
      fields: { Name: "Acme", Website: "https://acme.com" }
    });
    expect(toastHandler).toHaveBeenCalledTimes(1);
    expect(toastHandler.mock.calls[0][0].detail.variant).toBe("success");
    expect(toastHandler.mock.calls[0][0].detail.message).toContain(
      "001000000000001AAA"
    );

    const cleared = getInputs(element);
    expect(cleared.nameInput.value).toBe("");
    expect(cleared.websiteInput.value).toBe("");
  });

  it("shows the server error message when creation fails", async () => {
    createRecord.mockRejectedValue({ body: { message: "Duplicate found" } });
    const element = createComponent();
    const toastHandler = jest.fn();
    element.addEventListener("lightning__showtoast", toastHandler);

    typeInto(getInputs(element).nameInput, "Acme");
    setValidity(element, true);

    clickCreate(element);
    await flushPromises();

    expect(toastHandler).toHaveBeenCalledTimes(1);
    expect(toastHandler.mock.calls[0][0].detail.variant).toBe("error");
    expect(toastHandler.mock.calls[0][0].detail.message).toBe(
      "Duplicate found"
    );
    // Button is enabled again after the failed save
    expect(element.shadowRoot.querySelector("lightning-button").disabled).toBe(
      false
    );
  });

  it("shows a default error message when the error has no body", async () => {
    createRecord.mockRejectedValue(new Error("network"));
    const element = createComponent();
    const toastHandler = jest.fn();
    element.addEventListener("lightning__showtoast", toastHandler);

    typeInto(getInputs(element).nameInput, "Acme");
    setValidity(element, true);

    clickCreate(element);
    await flushPromises();

    expect(toastHandler.mock.calls[0][0].detail.message).toBe(
      "Unable to create account"
    );
  });
});
