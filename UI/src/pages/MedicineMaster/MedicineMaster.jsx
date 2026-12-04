import { useEffect, useState, useMemo } from "react";
import Swal from "sweetalert2";

import * as api from "../../api/medicineMasterApi";

import MedicineMasterFormModal from "./MedicineMasterFormModal";
import MedicineMasterDetails from "./MedicineMasterDetails";

/*
|--------------------------------------------------------------------------
| Common Functions
|--------------------------------------------------------------------------
*/
const emptyFilters = {
  search: "",
  type: "",
  category: "",
  unit: "",
  status: "",
  prescription: ""
};

function errorText(error) {
  return (
    error?.response?.data?.message ||
    Object.values(error?.response?.data?.errors || {})
      .flat()
      .join(" ") ||
    error?.message ||
    "Request failed"
  );
}

function formatPrice(value) {
  if (value == null) {
    return "—";
  }
  return `₹${Number(value).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

/*
|--------------------------------------------------------------------------
| View Icon
|--------------------------------------------------------------------------
*/

function IconEye() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
      <circle
        cx="12"
        cy="12"
        r="3"
      />
    </svg>
  );
}

/*
|--------------------------------------------------------------------------
| Edit Icon
|--------------------------------------------------------------------------
*/

function IconEdit() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L9 17l-4 1 1-4z" />
      <path d="M15 5l4 4" />
    </svg>
  );
}

/*
|--------------------------------------------------------------------------
| Deactivate Icon
|--------------------------------------------------------------------------
*/

function IconTrash() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 6h18" />
      <path d="M8 6V4h8v2" />
      <path d="M5 6l1 14h12l1-14" />
      <path d="M10 10v6" />
      <path d="M14 10v6" />
    </svg>
  );
}

/*
|--------------------------------------------------------------------------
| Medicine Master Component
|--------------------------------------------------------------------------
*/

export default function MedicineMaster() {

  /*
  |--------------------------------------------------------------------------
  | State Management
  |--------------------------------------------------------------------------
  */
  const [medicines, setMedicines] = useState([]);
  const [masters, setMasters] = useState({
    types: [],
    categories: [],
    units: []
  });
  const [filters, setFilters] = useState(emptyFilters);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [modal, setModal] = useState(null);
  const [details, setDetails] = useState(null);
  const pageSize = 10;

  /*
  |--------------------------------------------------------------------------
  | Load Master Data
  |--------------------------------------------------------------------------
  */

  async function load() {
    setLoading(true);
    setError("");

    try {
      const [
        medicineResponse,
        typeResponse,
        categoryResponse,
        unitResponse
      ] = await Promise.all([
        api.getMedicines(),
        api.getTypes(),
        api.getCategories(),
        api.getUnits()
      ]);
      setMedicines(medicineResponse.data);
      setMasters({
        types: typeResponse.data,
        categories: categoryResponse.data,
        units: unitResponse.data
      });
      return true;
    } catch (e) {
      setError(errorText(e));
      return false;
    } finally {
      setLoading(false);
    }
  }

  /*
  |--------------------------------------------------------------------------
  | Initial Page Load
  |--------------------------------------------------------------------------
  */

  useEffect(() => {
    load();
  }, []);

  /*
  |--------------------------------------------------------------------------
  | Summary Counts
  |--------------------------------------------------------------------------
  */
  const totalMedicines = medicines.length;
  const activeMedicines = medicines.filter(
    (medicine) => medicine.isActive
  ).length;
  const inactiveMedicines = medicines.filter(
    (medicine) => !medicine.isActive
  ).length;

  /*
  |--------------------------------------------------------------------------
  | Search and Filter
  |--------------------------------------------------------------------------
  */
  const filtered = useMemo(() => {
    return medicines.filter((medicine) => {
      const searchText = [
        medicine.medicineName || "",
        medicine.medicineCode || "",
        medicine.genericName || "",
        medicine.brandName || "",
        medicine.manufacturer || ""
      ].join(" ").toLowerCase();
      const matchesSearch =
        searchText.includes(
          filters.search.trim().toLowerCase()
        );
      const matchesType =
        !filters.type ||
        String(medicine.typeId) === filters.type;
      const matchesCategory =
        !filters.category ||
        String(medicine.categoryId) === filters.category;
      const matchesUnit =
        !filters.unit ||
        String(medicine.unitId) === filters.unit;
      const matchesStatus =
        !filters.status ||
        String(medicine.isActive) === filters.status;
      return (
        matchesSearch &&
        matchesType &&
        matchesCategory &&
        matchesUnit &&
        matchesStatus &&
        (!filters.prescription || String(medicine.prescriptionRequired) === filters.prescription)
      );
    });
  }, [medicines, filters]);

  /*
  |--------------------------------------------------------------------------
  | Pagination
  |--------------------------------------------------------------------------
  */
  const pages = Math.max(
    1,
    Math.ceil(filtered.length / pageSize)
  );
  const current = Math.min(page, pages);
  const paginatedMedicines = filtered.slice(
    (current - 1) * pageSize,
    current * pageSize
  );

  /*
  |--------------------------------------------------------------------------
  | Handle Filter Change
  |--------------------------------------------------------------------------
  */

  function handleFilter(key, value) {
    setFilters((previous) => ({
      ...previous,
      [key]: value
    }));
    setPage(1);
  }

  /*
  |--------------------------------------------------------------------------
  | Reset Filters
  |--------------------------------------------------------------------------
  */

  function handleReset() {
    setFilters(emptyFilters);
    setPage(1);
  }

  /*
  |--------------------------------------------------------------------------
  | Add Medicine
  |--------------------------------------------------------------------------
  */

  function handleAdd() {
    setFormError("");
    setModal({
      medicine: null
    });
  }

  /*
  |--------------------------------------------------------------------------
  | View / Edit Medicine
  |--------------------------------------------------------------------------
  */

  async function openMedicine(medicineId, isEdit) {
    setBusy(true);
    setError("");

    try {
      const response = await api.getMedicineById(medicineId);

      if (isEdit) {
        setFormError("");
        setModal({
          medicine: response.data
        });
      } else {
        setDetails(response.data);
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  /*
  |--------------------------------------------------------------------------
  | Save Medicine
  |--------------------------------------------------------------------------
  */

  async function handleSave(data) {

    if (!modal || busy) {
      return;
    }
    setBusy(true);
    setFormError("");

    try {
      const isEdit = Boolean(modal.medicine);

      if (isEdit) {
        await api.updateMedicine(
          modal.medicine.medicineId,
          data
        );
      } else {
        await api.createMedicine(data);
      }
      setModal(null);
      const refreshed = await load();
      await Swal.fire({
        icon: refreshed ? "success" : "warning",

        title: isEdit
          ? "Medicine updated successfully"
          : "Medicine added successfully",

        text: refreshed
          ? undefined
          : "Medicine saved, but the list could not be refreshed.",

        timer: refreshed ? 1500 : undefined,

        showConfirmButton: !refreshed
      });
    } catch (e) {
      setFormError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  /*
  |--------------------------------------------------------------------------
  | Deactivate Medicine
  |--------------------------------------------------------------------------
  */

  async function handleDeactivate(medicine) {
    const result = await Swal.fire({

      title: "Deactivate Medicine?",

      text: `Do you want to deactivate ${medicine.medicineName}?`,

      icon: "warning",

      showCancelButton: true,

      confirmButtonText: "Deactivate",

      cancelButtonText: "Cancel",

      confirmButtonColor: "#dc2626"
    });

    if (!result.isConfirmed) {
      return;
    }
    setBusy(true);
    setError("");

    try {
      await api.deleteMedicine(medicine.medicineId);
      const refreshed = await load();
      await Swal.fire({

        icon: refreshed ? "success" : "warning",

        title: "Medicine deactivated successfully",

        text: refreshed
          ? undefined
          : "Medicine deactivated, but the list could not be refreshed.",

        timer: refreshed ? 1500 : undefined,

        showConfirmButton: !refreshed
      });
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  /*
  |--------------------------------------------------------------------------
  | Page UI
  |--------------------------------------------------------------------------
  */
  return (
    <div className="app-page medicine-master-page">
      {/* ==============================
        Page Header
      ============================== */}
      <div className="app-header">
        <div>
          <h1>Medicine Master</h1>
          <p>
            Manage pharmacy and medicine information
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          disabled={loading || busy}
          onClick={handleAdd}
        >
          + Add Medicine
        </button>
      </div>
      {/* ==============================
        Summary Cards
      ============================== */}
      <div className="app-stats">
        {/* Total Medicines */}
        <div className="app-stat-card total">
          <div className="app-stat-label">
            Total Medicines
          </div>
          <div className="app-stat-value">
            {totalMedicines}
          </div>
        </div>
        {/* Active Medicines */}
        <div className="app-stat-card active">
          <div className="app-stat-label">
            Active Medicines
          </div>
          <div className="app-stat-value">
            {activeMedicines}
          </div>
        </div>
        {/* Inactive Medicines */}
        <div className="app-stat-card inactive">
          <div className="app-stat-label">
            Inactive Medicines
          </div>
          <div className="app-stat-value">
            {inactiveMedicines}
          </div>
        </div>
      </div>
      {/* ==============================
        Medicine Master Panel
      ============================== */}
      <section className="app-panel">
        <div className="app-panel-header">
          <h2>Medicine List</h2>
          <span>{filtered.length} Records</span>
        </div>
        {/* ==============================
          Search and Filters
        ============================== */}
        <div className="app-toolbar">
          {/* Search */}
          <input
            type="text"
            className="app-search"
            aria-label="Search medicines"
            placeholder="Search medicine name or code..."
            value={filters.search}
            onChange={(e) =>
              handleFilter(
                "search",
                e.target.value
              )
            }
          />
          {/* Type Filter */}
          <select
            className="app-filter-select"
            aria-label="Type"
            value={filters.type}
            onChange={(e) =>
              handleFilter(
                "type",
                e.target.value
              )
            }
          >
            <option value="">
              All Types
            </option>
            {masters.types.map((type) => (
              <option
                key={type.typeId}
                value={type.typeId}
              >
                {type.typeName}
              </option>
            ))}
          </select>
          {/* Category Filter */}
          <select
            className="app-filter-select"
            aria-label="Category"
            value={filters.category}
            onChange={(e) =>
              handleFilter(
                "category",
                e.target.value
              )
            }
          >
            <option value="">
              All Categories
            </option>
            {masters.categories.map((category) => (
              <option
                key={category.categoryId}
                value={category.categoryId}
              >
                {category.categoryName}
              </option>
            ))}
          </select>
          {/* Strength Filter */}
          <select
            className="app-filter-select"
            aria-label="Unit"
            value={filters.unit}
            onChange={(e) =>
              handleFilter(
                "unit",
                e.target.value
              )
            }
          >
            <option value="">
              All Units
            </option>
            {masters.units.map((unit) => (
              <option
                key={unit.unitId}
                value={unit.unitId}
              >
                {unit.unitName}
              </option>
            ))}
          </select>
          {/* Status Filter */}
          <select
            className="app-filter-select"
            aria-label="Status"
            value={filters.status}
            onChange={(e) =>
              handleFilter(
                "status",
                e.target.value
              )
            }
          >
            <option value="">
              All Status
            </option>
            <option value="true">
              Active
            </option>
            <option value="false">
              Inactive
            </option>
          </select>
          <select className="app-filter-select" aria-label="Prescription requirement"
            value={filters.prescription} onChange={(e) => handleFilter("prescription", e.target.value)}>
            <option value="">All Prescription Types</option>
            <option value="true">Prescription Required</option>
            <option value="false">Not Required</option>
          </select>
          {/* Reset Button */}
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleReset}
          >
            Reset
          </button>
        </div>
        {/* ==============================
          Error Message
        ============================== */}
        {error && (
          <div
            className="app-error"
            role="alert"
          >
            <span>{error}</span>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={load}
              disabled={loading || busy}
            >
              Retry
            </button>
          </div>
        )}
        {/* ==============================
          Medicine Master Table
        ============================== */}
        <div className="app-table-wrap">
          <table className="app-table">
            {/* Table Header */}
            <thead>
              <tr>
                <th>Code</th>
                <th>Medicine Name</th>
                <th>Type</th>
                <th>Category</th>
                <th>Strength</th>
                <th>Price</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            {/* Table Body */}
            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={8}
                    className="app-empty"
                  >
                    Loading medicines...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="app-empty"
                  >
                    {error
                      ? "Unable to load medicines."
                      : medicines.length
                        ? "No matching medicines."
                        : "No medicines available."}
                  </td>
                </tr>
              ) : (

                paginatedMedicines.map((medicine) => (
                  <tr key={medicine.medicineId}>
                    {/* Medicine Code */}
                    <td>
                      <span className="app-record-code">
                        {medicine.medicineCode || "—"}
                      </span>
                    </td>
                    {/* Medicine Name */}
                    <td>
                      <strong>
                        {medicine.medicineName}
                      </strong>
                      {medicine.genericName && (
                        <div>
                          <small>
                            {medicine.genericName}
                          </small>
                        </div>
                      )}
                    </td>
                    {/* Type */}
                    <td>
                      {medicine.typeName || "—"}
                    </td>
                    {/* Category */}
                    <td>
                      {medicine.categoryName || "—"}
                    </td>
                    {/* Strength */}
                    <td>
                      {medicine.strength == null ? "—" : `${medicine.strength} ${medicine.unitName || ""}`}
                    </td>
                    {/* Price */}
                    <td>
                      <span className="app-record-price">
                        {formatPrice(medicine.price)}
                      </span>
                    </td>
                    {/* Status */}
                    <td>
                      <span
                        className={`badge ${
                          medicine.isActive
                            ? "badge-success"
                            : "badge-muted"
                        }`}
                      >
                        {medicine.isActive
                          ? "Active"
                          : "Inactive"}
                      </span>
                    </td>
                    {/* Action Buttons */}
                    <td>
                      <div className="app-actions-cell">
                        {/* View Button */}
                        <button
                          type="button"
                          className="btn btn-icon btn-view"
                          title="View Medicine"
                          aria-label="View Medicine"
                          disabled={busy}
                          onClick={() =>
                            openMedicine(
                              medicine.medicineId,
                              false
                            )
                          }
                        >
                          <IconEye />
                        </button>
                        {/* Edit Button */}
                        <button
                          type="button"
                          className="btn btn-icon btn-edit"
                          title="Edit Medicine"
                          aria-label="Edit Medicine"
                          disabled={busy}
                          onClick={() =>
                            openMedicine(
                              medicine.medicineId,
                              true
                            )
                          }
                        >
                          <IconEdit />
                        </button>
                        {/* Deactivate Button */}
                        {medicine.isActive && (
                          <button
                            type="button"
                            className="btn btn-icon btn-delete"
                            title="Deactivate Medicine"
                            aria-label="Deactivate Medicine"
                            disabled={busy}
                            onClick={() =>
                              handleDeactivate(medicine)
                            }
                          >
                            <IconTrash />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {/* ==============================
          Pagination
        ============================== */}
        <div className="app-pagination">
          <span className="app-pagination-info">
            {filtered.length} records
            {" · "}
            Page {current} of {pages}
          </span>
          <div className="app-pagination-actions">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={current === 1 || loading}
              onClick={() =>
                setPage(current - 1)
              }
            >
              Previous
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={current === pages || loading}
              onClick={() =>
                setPage(current + 1)
              }
            >
              Next
            </button>
          </div>
        </div>
      </section>
      {/* ==============================
        Add / Edit Modal
      ============================== */}
      {modal && (
        <MedicineMasterFormModal
          medicine={modal.medicine}
          masters={masters}
          busy={busy}
          error={formError}
          onSave={handleSave}
          onClose={() => setModal(null)}
        />
      )}
      {/* ==============================
        View Details Modal
      ============================== */}
      {details && (
        <MedicineMasterDetails
          medicine={details}
          onClose={() => setDetails(null)}
        />
      )}
    </div>
  );
}
