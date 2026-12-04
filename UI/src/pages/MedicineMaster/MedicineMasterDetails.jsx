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

function DetailField({ label, value, fullWidth, multiline }) {
  return (
    <div className={`medicine-details-field ${fullWidth ? "span-2" : ""}`}>
      <dt className="medicine-details-label">{label}</dt>
      <dd className={`medicine-details-value ${multiline ? "medicine-details-textarea" : ""}`}>{value == null || value === "" ? "—" : value}</dd>
    </div>
  );
}

/*
|--------------------------------------------------------------------------
| Main Component
|--------------------------------------------------------------------------
*/
export default function MedicineMasterDetails({ medicine, onClose }) {
  if (!medicine) return null;
  return (
    <div className="app-modal-overlay medicine-master-details">
      <section className="app-modal" role="dialog" aria-modal="true" aria-labelledby="medicine-details-title">
        <header className="app-modal-header">
          <div className="medicine-details-heading"><h2 id="medicine-details-title">Medicine Details</h2><p>View pharmacy and medicine information</p></div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close"><IconClose /></button>
        </header>
        <div className="app-modal-body">
          <dl className="medicine-details-grid">
            <DetailField label="Medicine Code" value={medicine.medicineCode} />
            <DetailField label="Medicine Name" value={medicine.medicineName} />
            <DetailField label="Generic Name" value={medicine.genericName} />
            <DetailField label="Brand Name" value={medicine.brandName} />
            <DetailField label="Category" value={medicine.categoryName} />
            <DetailField label="Medicine Type" value={medicine.typeName} />
            <DetailField label="Strength" value={medicine.strength} />
            <DetailField label="Unit" value={medicine.unitName} />
            <DetailField label="Manufacturer" value={medicine.manufacturer} />
            <DetailField label="Price (₹)" value={medicine.price == null ? null : Number(medicine.price).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} />
            <DetailField label="Prescription Required" value={medicine.prescriptionRequired ? "Yes" : "No"} />
            <DetailField label="Status" value={<span className={`badge ${medicine.isActive ? "badge-success" : "badge-muted"}`}>{medicine.isActive ? "Active" : "Inactive"}</span>} />
            <DetailField label="Description" value={medicine.description} fullWidth multiline />
            <DetailField label="Storage Instructions" value={medicine.storageInstructions} fullWidth multiline />
          </dl>
        </div>
        <footer className="app-modal-footer"><button type="button" className="btn btn-primary" onClick={onClose}>Close</button></footer>
      </section>
    </div>
  );
}
