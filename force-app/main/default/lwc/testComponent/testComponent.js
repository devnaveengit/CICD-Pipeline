import { LightningElement } from "lwc";
import { createRecord } from "lightning/uiRecordApi";
import { ShowToastEvent } from "lightning/platformShowToastEvent";
import ACCOUNT_OBJECT from "@salesforce/schema/Account";
import NAME_FIELD from "@salesforce/schema/Account.Name";
import WEBSITE_FIELD from "@salesforce/schema/Account.Website";

export default class TestComponent extends LightningElement {
  name = "";
  website = "";
  isSaving = false;

  handleChange(event) {
    const { name, value } = event.target;
    if (name === "Name") {
      this.name = value;
    } else if (name === "Website") {
      this.website = value;
    }
  }

  async handleCreate() {
    const inputs = [...this.template.querySelectorAll("lightning-input")];
    const allValid = inputs.every((input) => input.reportValidity());
    if (!allValid) {
      return;
    }

    const fields = {
      [NAME_FIELD.fieldApiName]: this.name,
      [WEBSITE_FIELD.fieldApiName]: this.website
    };

    this.isSaving = true;
    try {
      const account = await createRecord({
        apiName: ACCOUNT_OBJECT.objectApiName,
        fields
      });
      this.showToast("Success", `Account created: ${account.id}`, "success");
      this.name = "";
      this.website = "";
    } catch (error) {
      const message = error?.body?.message || "Unable to create account";
      this.showToast("Error", message, "error");
    } finally {
      this.isSaving = false;
    }
  }

  showToast(title, message, variant) {
    this.dispatchEvent(new ShowToastEvent({ title, message, variant }));
  }
}
