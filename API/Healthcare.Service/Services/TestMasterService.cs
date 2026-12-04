using Healthcare.DTOs.Master;
using Healthcare.DTOs.Test;
using Healthcare.Repository.Interfaces;
using Healthcare.Service.Interfaces;

namespace Healthcare.Service.Services;

public class TestMasterService : ITestMasterService
{
    private readonly ITestMasterRepository _repo;

    public TestMasterService(ITestMasterRepository repo)
        => _repo = repo;

    // =========================
    // Get Departments
    // =========================

    public async Task<IEnumerable<DepartmentDto>> GetDepartmentsAsync()
    {
        return await _repo.GetDepartmentsAsync();
    }

    // =========================
    // Get Categories
    // =========================

    public async Task<IEnumerable<CategoryDto>> GetCategoriesAsync()
    {
        return await _repo.GetCategoriesAsync();
    }

    // =========================
    // Get Sample Types
    // =========================

    public async Task<IEnumerable<SampleTypeDto>> GetSampleTypesAsync()
    {
        return await _repo.GetSampleTypesAsync();
    }

    // =========================
    // Get All Tests
    // =========================

    public async Task<IEnumerable<TestMasterDto>> GetAllAsync(
        TestMasterFilter filter)
    {
        return await _repo.GetAllAsync(filter);
    }

    // =========================
    // Get Test By Id
    // =========================

    public async Task<TestMasterDto?> GetByIdAsync(int testId)
    {
        return await _repo.GetByIdAsync(testId);
    }

    // =========================
    // Create Test
    // =========================

    public async Task<TestMasterResult> CreateAsync(
        TestMasterRequest request, int userId)
    {
        return await _repo.CreateAsync(request, userId);
    }

    // =========================
    // Update Test
    // =========================

    public async Task<TestMasterResult> UpdateAsync(
        int testId, TestMasterRequest request, int userId)
    {
        return await _repo.UpdateAsync(
            testId, request, userId);
    }

    // =========================
    // Delete / Deactivate Test
    // =========================

    public async Task<TestMasterResult> DeleteAsync(
        int testId, int userId)
    {
        return await _repo.DeleteAsync(testId, userId);
    }
}