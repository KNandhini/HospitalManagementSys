import { useEffect, useState, useMemo } from "react";
import Swal from "sweetalert2";

import * as api from "../../api/testMasterApi";

import TestMasterFormModal from "./TestMasterFormModal";
import TestMasterDetails from "./TestMasterDetails";

/*
|--------------------------------------------------------------------------
| Common Functions
|--------------------------------------------------------------------------
*/
const emptyFilters = {
  search: "",
  department: "",
  category: "",
  sample: "",
  status: ""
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
| Test Master Component
|--------------------------------------------------------------------------
*/

export default function TestMaster() {

  /*
  |--------------------------------------------------------------------------
  | State Management
  |--------------------------------------------------------------------------
  */
  const [tests, setTests] = useState([]);
  const [masters, setMasters] = useState({
    departments: [],
    categories: [],
    samples: []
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
        testResponse,
        departmentResponse,
        categoryResponse,
        sampleResponse
      ] = await Promise.all([
        api.getTests(),
        api.getDepartments(),
        api.getCategories(),
        api.getSampleTypes()
      ]);
      setTests(testResponse.data);
      setMasters({
        departments: departmentResponse.data,
        categories: categoryResponse.data,
        samples: sampleResponse.data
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
  const totalTests = tests.length;
  const activeTests = tests.filter(
    (test) => test.isActive
  ).length;
  const inactiveTests = tests.filter(
    (test) => !test.isActive
  ).length;

  /*
  |--------------------------------------------------------------------------
  | Search and Filter
  |--------------------------------------------------------------------------
  */
  const filtered = useMemo(() => {
    return tests.filter((test) => {
      const searchText = [
        test.testName || "",
        test.testCode || "",
        test.shortName || ""
      ].join(" ").toLowerCase();
      const matchesSearch =
        searchText.includes(
          filters.search.trim().toLowerCase()
        );
      const matchesDepartment =
        !filters.department ||
        String(test.departmentId) === filters.department;
      const matchesCategory =
        !filters.category ||
        String(test.categoryId) === filters.category;
      const matchesSample =
        !filters.sample ||
        String(test.sampleTypeId) === filters.sample;
      const matchesStatus =
        !filters.status ||
        String(test.isActive) === filters.status;
      return (
        matchesSearch &&
        matchesDepartment &&
        matchesCategory &&
        matchesSample &&
        matchesStatus
      );
    });
  }, [tests, filters]);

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
  const paginatedTests = filtered.slice(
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
  | Add Test
  |--------------------------------------------------------------------------
  */

  function handleAdd() {
    setFormError("");
    setModal({
      test: null
    });
  }

  /*
  |--------------------------------------------------------------------------
  | View / Edit Test
  |--------------------------------------------------------------------------
  */

  async function openTest(testId, isEdit) {
    setBusy(true);
    setError("");

    try {
      const response = await api.getTestById(testId);

      if (isEdit) {
        setFormError("");
        setModal({
          test: response.data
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
  | Save Test
  |--------------------------------------------------------------------------
  */

  async function handleSave(data) {

    if (!modal || busy) {
      return;
    }
    setBusy(true);
    setFormError("");

    try {
      const isEdit = Boolean(modal.test);

      if (isEdit) {
        await api.updateTest(
          modal.test.testId,
          data
        );
      } else {
        await api.createTest(data);
      }
      setModal(null);
      const refreshed = await load();
      await Swal.fire({
        icon: refreshed ? "success" : "warning",

        title: isEdit
          ? "Test updated successfully"
          : "Test added successfully",

        text: refreshed
          ? undefined
          : "Test saved, but the list could not be refreshed.",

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
  | Deactivate Test
  |--------------------------------------------------------------------------
  */

  async function handleDeactivate(test) {
    const result = await Swal.fire({

      title: "Deactivate Test?",

      text: `Do you want to deactivate ${test.testName}?`,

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
      await api.deleteTest(test.testId);
      const refreshed = await load();
      await Swal.fire({

        icon: refreshed ? "success" : "warning",

        title: "Test deactivated successfully",

        text: refreshed
          ? undefined
          : "Test deactivated, but the list could not be refreshed.",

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
    <div className="app-page test-master-page">
      {/* ==============================
        Page Header
      ============================== */}
      <div className="app-header">
        <div>
          <h1>Test Master</h1>
          <p>
            Manage laboratory and diagnostic tests
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          disabled={loading || busy}
          onClick={handleAdd}
        >
          + Add Test
        </button>
      </div>
      {/* ==============================
        Summary Cards
      ============================== */}
      <div className="app-stats">
        {/* Total Tests */}
        <div className="app-stat-card total">
          <div className="app-stat-label">
            Total Tests
          </div>
          <div className="app-stat-value">
            {totalTests}
          </div>
        </div>
        {/* Active Tests */}
        <div className="app-stat-card active">
          <div className="app-stat-label">
            Active Tests
          </div>
          <div className="app-stat-value">
            {activeTests}
          </div>
        </div>
        {/* Inactive Tests */}
        <div className="app-stat-card inactive">
          <div className="app-stat-label">
            Inactive Tests
          </div>
          <div className="app-stat-value">
            {inactiveTests}
          </div>
        </div>
      </div>
      {/* ==============================
        Test Master Panel
      ============================== */}
      <section className="app-panel">
        <div className="app-panel-header">
          <h2>Diagnostic Test List</h2>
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
            aria-label="Search tests"
            placeholder="Search test name or code..."
            value={filters.search}
            onChange={(e) =>
              handleFilter(
                "search",
                e.target.value
              )
            }
          />
          {/* Department Filter */}
          <select
            className="app-filter-select"
            aria-label="Department"
            value={filters.department}
            onChange={(e) =>
              handleFilter(
                "department",
                e.target.value
              )
            }
          >
            <option value="">
              All Departments
            </option>
            {masters.departments.map((department) => (
              <option
                key={department.departmentId}
                value={department.departmentId}
              >
                {department.departmentName}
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
          {/* Sample Type Filter */}
          <select
            className="app-filter-select"
            aria-label="Sample Type"
            value={filters.sample}
            onChange={(e) =>
              handleFilter(
                "sample",
                e.target.value
              )
            }
          >
            <option value="">
              All Sample Types
            </option>
            {masters.samples.map((sample) => (
              <option
                key={sample.sampleTypeId}
                value={sample.sampleTypeId}
              >
                {sample.sampleTypeName}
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
          Test Master Table
        ============================== */}
        <div className="app-table-wrap">
          <table className="app-table">
            {/* Table Header */}
            <thead>
              <tr>
                <th>Code</th>
                <th>Test Name</th>
                <th>Department</th>
                <th>Category</th>
                <th>Sample Type</th>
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
                    Loading tests...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="app-empty"
                  >
                    {error
                      ? "Unable to load tests."
                      : tests.length
                        ? "No matching tests."
                        : "No tests available."}
                  </td>
                </tr>
              ) : (

                paginatedTests.map((test) => (
                  <tr key={test.testId}>
                    {/* Test Code */}
                    <td>
                      <span className="app-record-code">
                        {test.testCode || "—"}
                      </span>
                    </td>
                    {/* Test Name */}
                    <td>
                      <strong>
                        {test.testName}
                      </strong>
                      {test.shortName && (
                        <div>
                          <small>
                            {test.shortName}
                          </small>
                        </div>
                      )}
                    </td>
                    {/* Department */}
                    <td>
                      {test.departmentName || "—"}
                    </td>
                    {/* Category */}
                    <td>
                      {test.categoryName || "—"}
                    </td>
                    {/* Sample Type */}
                    <td>
                      {test.sampleTypeName || "—"}
                    </td>
                    {/* Price */}
                    <td>
                      <span className="app-record-price">
                        {formatPrice(test.price)}
                      </span>
                    </td>
                    {/* Status */}
                    <td>
                      <span
                        className={`badge ${
                          test.isActive
                            ? "badge-success"
                            : "badge-muted"
                        }`}
                      >
                        {test.isActive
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
                          title="View Test"
                          aria-label="View Test"
                          disabled={busy}
                          onClick={() =>
                            openTest(
                              test.testId,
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
                          title="Edit Test"
                          aria-label="Edit Test"
                          disabled={busy}
                          onClick={() =>
                            openTest(
                              test.testId,
                              true
                            )
                          }
                        >
                          <IconEdit />
                        </button>
                        {/* Deactivate Button */}
                        {test.isActive && (
                          <button
                            type="button"
                            className="btn btn-icon btn-delete"
                            title="Deactivate Test"
                            aria-label="Deactivate Test"
                            disabled={busy}
                            onClick={() =>
                              handleDeactivate(test)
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
        <TestMasterFormModal
          test={modal.test}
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
        <TestMasterDetails
          test={details}
          onClose={() => setDetails(null)}
        />
      )}
    </div>
  );
}
