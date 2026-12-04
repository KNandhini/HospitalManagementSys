using Healthcare.DTOs.Master;
using Healthcare.DTOs.Test;

namespace Healthcare.Service.Interfaces;

public interface ITestMasterService
{
    // =========================
    // Master Dropdowns
    // =========================

    Task<IEnumerable<DepartmentDto>> GetDepartmentsAsync();

    Task<IEnumerable<CategoryDto>> GetCategoriesAsync();

    Task<IEnumerable<SampleTypeDto>> GetSampleTypesAsync();

    // =========================
    // Test Master CRUD
    // =========================

    Task<IEnumerable<TestMasterDto>> GetAllAsync(
        TestMasterFilter filter);

    Task<TestMasterDto?> GetByIdAsync(int testId);

    Task<TestMasterResult> CreateAsync(
        TestMasterRequest request, int userId);

    Task<TestMasterResult> UpdateAsync(
        int testId, TestMasterRequest request, int userId);

    Task<TestMasterResult> DeleteAsync(
        int testId, int userId);
}