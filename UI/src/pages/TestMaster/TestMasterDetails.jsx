import "../../styles.css";

/*
|--------------------------------------------------------------------------
| Helper functions
|--------------------------------------------------------------------------
*/

function formatValue(value) {
  return value == null || value === "" ? "—" : value;
}

function formatPrice(value) {
  if (value == null || value === "") return "—";

  return Number(value).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/*
|--------------------------------------------------------------------------
| Small presentational pieces
|--------------------------------------------------------------------------
*/

function DetailField({ label, value, fullWidth = false, multiline = false }) {
  return (
    <div className={`test-details-field ${fullWidth ? "span-2" : ""}`}>
      <dt className="test-details-label">{label}</dt>
      <dd className={`test-details-value ${multiline ? "test-details-textarea" : ""}`}>
        {formatValue(value)}
      </dd>
    </div>
  );
}

function StatusBadge({ isActive }) {
  return (
    <span className={`test-details-status ${isActive ? "active" : "inactive"}`}>
      {isActive ? "Active" : "Inactive"}
    </span>
  );
}

/*
|--------------------------------------------------------------------------
| SVG Icons
|--------------------------------------------------------------------------
*/

function IconClose() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round"
      strokeLinejoin="round" aria-hidden="true">
      <path d="M18 6L6 18" />
      <path d="M6 6L18 18" />
    </svg>
  );
}

/*
|--------------------------------------------------------------------------
| Main component
|--------------------------------------------------------------------------
*/

export default function TestMasterDetails({ test, onClose }) {
  if (!test) return null;

  /*
  |--------------------------------------------------------------------------
  | Render
  |--------------------------------------------------------------------------
  */

  return (
    <div className="app-modal-overlay test-master-details">
      <section className="app-modal" role="dialog"
        aria-modal="true" aria-labelledby="test-details-title">

        {/* ============================== HEADER ============================== */}

        <header className="app-modal-header">
          <div className="test-details-heading">
            <h2 id="test-details-title">Test Details</h2>
            <p>View laboratory test information</p>
          </div>

          <button type="button" className="btn btn-ghost btn-icon"
            onClick={onClose} title="Close" aria-label="Close">
            <IconClose />
          </button>
        </header>

        {/* ============================== BODY ============================== */}

        <div className="app-modal-body">
          <dl className="test-details-grid">

            {/* ============================== BASIC INFORMATION ============================== */}

            <DetailField label="Test Code" value={test.testCode} />
            <DetailField label="Test Name" value={test.testName} />
            <DetailField label="Short Name" value={test.shortName} />
            <DetailField label="Department" value={test.departmentName} />
            <DetailField label="Category" value={test.categoryName} />
            <DetailField label="Sample Type" value={test.sampleTypeName} />

            {/* ============================== PRICING ============================== */}

            <DetailField label="Price (₹)" value={formatPrice(test.price)} />
            <DetailField label="Turnaround Time" value={test.turnaroundTime} />

            {/* ============================== ADDITIONAL INFORMATION ============================== */}

            <DetailField label="Description"
              value={test.description} fullWidth multiline />

            <DetailField label="Preparation Instructions"
              value={test.preparationInstructions} fullWidth multiline />

            {/* ============================== STATUS ============================== */}

            <div className="test-details-status-row span-2">
              <dt className="test-details-label">Status</dt>
              <dd>
                <StatusBadge isActive={test.isActive} />
              </dd>
            </div>

          </dl>
        </div>

        {/* ============================== FOOTER ============================== */}

        <footer className="app-modal-footer">
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Close
          </button>
        </footer>

      </section>
    </div>
  );
}