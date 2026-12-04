import { useState } from "react";

/*
|--------------------------------------------------------------------------
| SVG Icons
|--------------------------------------------------------------------------
*/
function IconClose() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

/*
|--------------------------------------------------------------------------
| Common Functions
|--------------------------------------------------------------------------
*/
function nullableNumber(value) {
  return value === "" || value == null ? null : Number(value);
}

function nullableString(value) {
  return String(value ?? "").trim() || null;
}

function TextField({ label, name, form, onChange, required, maxLength, type = "text", step, min, fullWidth, multiline }) {
  const props = { value: form[name], onChange: (e) => onChange(name, e.target.value), required, maxLength };
  return (
    <label className={`field ${fullWidth ? "span-2" : ""}`}>
      <span>{label}{required ? " *" : ""}</span>
      {multiline ? <textarea {...props} rows={3} /> : <input {...props} type={type} step={step} min={min} />}
    </label>
  );
}

function LookupField({ label, name, items, idKey, nameKey, form, onChange, required }) {
  return (
    <label className="field">
      <span>{label}{required ? " *" : ""}</span>
      <select value={form[name]} onChange={(e) => onChange(name, e.target.value)} required={required}>
        <option value="">Select {label}</option>
        {items.map((item) => <option key={item[idKey]} value={item[idKey]}>{item[nameKey]}</option>)}
        {form[name] !== "" && !items.some((item) => String(item[idKey]) === String(form[name])) && (
          <option value={form[name]} disabled>Unavailable (select another)</option>
        )}
      </select>
    </label>
  );
}

function RadioField({ label, name, value, onChange, yes, no }) {
  return (
    <div className="field span-2">
      <span id={`${name}-label`}>{label} *</span>
      <div className="radio-group" role="radiogroup" aria-labelledby={`${name}-label`}>
        <label className="radio-option"><input type="radio" name={name} checked={value === true} onChange={() => onChange(name, true)} /><span>{yes}</span></label>
        <label className="radio-option"><input type="radio" name={name} checked={value === false} onChange={() => onChange(name, false)} /><span>{no}</span></label>
      </div>
    </div>
  );
}

/*
|--------------------------------------------------------------------------
| Main Component
|--------------------------------------------------------------------------
*/
export default function MedicineMasterFormModal({ medicine, masters, onSave, onClose, busy, error }) {
  const [form, setForm] = useState(() => ({
    medicineCode: medicine?.medicineCode ?? "",
    medicineName: medicine?.medicineName ?? "",
    genericName: medicine?.genericName ?? "",
    brandName: medicine?.brandName ?? "",
    categoryId: medicine?.categoryId ?? "",
    typeId: medicine?.typeId ?? "",
    strength: medicine?.strength ?? "",
    unitId: medicine?.unitId ?? "",
    manufacturer: medicine?.manufacturer ?? "",
    price: medicine?.price ?? "",
    description: medicine?.description ?? "",
    storageInstructions: medicine?.storageInstructions ?? "",
    prescriptionRequired: medicine?.prescriptionRequired ?? true,
    displayOrder: medicine?.displayOrder ?? 0,
    isActive: medicine?.isActive ?? true
  }));
  const [validationError, setValidationError] = useState("");

  function handleChange(key, value) {
    setForm((previous) => ({ ...previous, [key]: value }));
    setValidationError("");
  }

  /*
  |--------------------------------------------------------------------------
  | Validation and Save
  |--------------------------------------------------------------------------
  */
  function validateForm() {
    if (!form.medicineName.trim()) return "Medicine name is required.";
    if (form.isActive && (!form.medicineCode.trim() || !form.categoryId || !form.typeId || form.price === "")) return "Code, category, type and price are required for active medicines.";
    if (form.price !== "" && (!Number.isFinite(Number(form.price)) || Number(form.price) < 0)) return "Price must be non-negative.";
    if (form.strength !== "" && (!Number.isFinite(Number(form.strength)) || Number(form.strength) <= 0)) return "Strength must be greater than zero.";
    if ((form.strength === "") !== (form.unitId === "")) return "Strength and unit must be provided together.";
    for (const [key, items, id] of [["categoryId", masters.categories, "categoryId"], ["typeId", masters.types, "typeId"], ["unitId", masters.units, "unitId"]]) {
      if (form[key] !== "" && !items.some((item) => String(item[id]) === String(form[key]))) return "Please select an available category, type or unit.";
    }
    return "";
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (busy) return;
    const message = validateForm();
    if (message) { setValidationError(message); return; }
    await onSave({
      medicineCode: nullableString(form.medicineCode),
      medicineName: nullableString(form.medicineName),
      genericName: nullableString(form.genericName),
      brandName: nullableString(form.brandName),
      categoryId: nullableNumber(form.categoryId),
      typeId: nullableNumber(form.typeId),
      strength: nullableNumber(form.strength),
      unitId: nullableNumber(form.unitId),
      manufacturer: nullableString(form.manufacturer),
      price: nullableNumber(form.price),
      description: nullableString(form.description),
      storageInstructions: nullableString(form.storageInstructions),
      prescriptionRequired: form.prescriptionRequired,
      displayOrder: form.displayOrder,
      isActive: form.isActive
    });
  }

  /*
  |--------------------------------------------------------------------------
  | Render
  |--------------------------------------------------------------------------
  */
  return (
    <div className="app-modal-overlay medicine-master-form">
      <section className="app-modal" role="dialog" aria-modal="true" aria-labelledby="medicine-form-title">
        <header className="app-modal-header">
          <div className="medicine-form-heading">
            <h2 id="medicine-form-title">{medicine ? "Edit Medicine" : "Add New Medicine"}</h2>
            <p>Enter pharmacy and medicine information</p>
          </div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} disabled={busy} aria-label="Close"><IconClose /></button>
        </header>
        <form onSubmit={handleSubmit}>
          <div className="app-modal-body">
            <fieldset disabled={busy} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
              <div className="app-form-grid">
                <h3 className="medicine-form-section">Medicine Information</h3>
                <TextField label="Medicine Code" name="medicineCode" form={form} onChange={handleChange} maxLength={50} required={form.isActive} />
                <TextField label="Medicine Name" name="medicineName" form={form} onChange={handleChange} maxLength={200} required />
                <TextField label="Generic Name" name="genericName" form={form} onChange={handleChange} maxLength={200}  />
                <TextField label="Brand Name" name="brandName" form={form} onChange={handleChange} maxLength={150}  />
                <LookupField label="Category" name="categoryId" items={masters.categories} idKey="categoryId" nameKey="categoryName" form={form} onChange={handleChange} required={form.isActive} />
                <LookupField label="Medicine Type" name="typeId" items={masters.types} idKey="typeId" nameKey="typeName" form={form} onChange={handleChange} required={form.isActive} />
                <h3 className="medicine-form-section">Strength and Pricing</h3>
                <TextField label="Strength" name="strength" form={form} onChange={handleChange} type="number" step="0.0001" min="0.0001" />
                <LookupField label="Unit" name="unitId" items={masters.units} idKey="unitId" nameKey="unitName" form={form} onChange={handleChange} />
                <TextField label="Manufacturer" name="manufacturer" form={form} onChange={handleChange} maxLength={200} />
                <TextField label="Price (₹)" name="price" form={form} onChange={handleChange} type="number" step="0.01" min="0" required={form.isActive} />
                <h3 className="medicine-form-section">Additional Information</h3>
                <TextField label="Description" name="description" form={form} onChange={handleChange} maxLength={1000} fullWidth multiline />
                <TextField label="Storage Instructions" name="storageInstructions" form={form} onChange={handleChange} maxLength={1000} fullWidth multiline />
                <RadioField label="Prescription Required" name="prescriptionRequired" value={form.prescriptionRequired} onChange={handleChange} yes="Yes" no="No" />
                <RadioField label="Status" name="isActive" value={form.isActive} onChange={handleChange} yes="Active" no="Inactive" />
              </div>
            </fieldset>
            {(validationError || error) && <div className="app-error" role="alert">{validationError || error}</div>}
          </div>
          <footer className="app-modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Saving..." : medicine ? "Update Medicine" : "Save Medicine"}</button>
          </footer>
        </form>
      </section>
    </div>
  );
}
