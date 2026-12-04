using Dapper;
using Healthcare.DTOs.Master;
using Healthcare.DTOs.Test;
using Healthcare.Repository.Constants;
using Healthcare.Repository.DbConnection;
using Healthcare.Repository.Interfaces;
using System.Data;

namespace Healthcare.Repository.Repositories;

public class TestMasterRepository : ITestMasterRepository
{
    private readonly DbConnectionFactory _db;

    public TestMasterRepository(DbConnectionFactory db)
        => _db = db;

    // =========================
    // Get Departments
    // =========================

    public async Task<IEnumerable<DepartmentDto>> GetDepartmentsAsync()
    {
        using var c = _db.CreateConnection();

        return await c.QueryAsync<DepartmentDto>(
            StoredProcedures.GetDepartments,
            commandType: CommandType.StoredProcedure);
    }

    // =========================
    // Get Categories
    // =========================

    public async Task<IEnumerable<CategoryDto>> GetCategoriesAsync()
    {
        using var c = _db.CreateConnection();

        return await c.QueryAsync<CategoryDto>(
            StoredProcedures.GetCategories,
            commandType: CommandType.StoredProcedure);
    }

    // =========================
    // Get Sample Types
    // =========================

    public async Task<IEnumerable<SampleTypeDto>> GetSampleTypesAsync()
    {
        using var c = _db.CreateConnection();

        return await c.QueryAsync<SampleTypeDto>(
            StoredProcedures.GetSampleTypes,
            commandType: CommandType.StoredProcedure);
    }

    // =========================
    // Get All Tests
    // =========================

    public async Task<IEnumerable<TestMasterDto>> GetAllAsync(
        TestMasterFilter filter)
    {
        using var c = _db.CreateConnection();

        var p = new DynamicParameters();

        p.Add("@TestId", filter.TestId, DbType.Int32);

        p.Add("@DepartmentId",
            filter.DepartmentId, DbType.Int32);

        p.Add("@CategoryId",
            filter.CategoryId, DbType.Int32);

        p.Add("@SampleTypeId",
            filter.SampleTypeId, DbType.Int32);

        p.Add("@IsActive",
            filter.IsActive, DbType.Boolean);

        p.Add("@SearchText",
            filter.SearchText, DbType.String, size: 200);

        return await c.QueryAsync<TestMasterDto>(
            StoredProcedures.GetTestMaster,
            p,
            commandType: CommandType.StoredProcedure);
    }

    // =========================
    // Get Test By Id
    // =========================

    public async Task<TestMasterDto?> GetByIdAsync(int testId)
    {
        using var c = _db.CreateConnection();

        return await c.QuerySingleOrDefaultAsync<TestMasterDto>(
            StoredProcedures.GetTestMaster,
            new
            {
                TestId = testId
            },
            commandType: CommandType.StoredProcedure);
    }

    // =========================
    // Create Test
    // =========================

    public async Task<TestMasterResult> CreateAsync(
        TestMasterRequest request, int userId)
    {
        using var c = _db.CreateConnection();

        var p = GetParameters(request);

        p.Add("@CreatedBy", userId, DbType.Int32);

        return await c.QuerySingleAsync<TestMasterResult>(
            StoredProcedures.InsertTestMaster,
            p,
            commandType: CommandType.StoredProcedure);
    }

    // =========================
    // Update Test
    // =========================

    public async Task<TestMasterResult> UpdateAsync(
        int testId, TestMasterRequest request, int userId)
    {
        using var c = _db.CreateConnection();

        var p = GetParameters(request);

        p.Add("@TestId", testId, DbType.Int32);

        p.Add("@ModifiedBy", userId, DbType.Int32);

        return await c.QuerySingleAsync<TestMasterResult>(
            StoredProcedures.UpdateTestMaster,
            p,
            commandType: CommandType.StoredProcedure);
    }

    // =========================
    // Delete / Deactivate Test
    // =========================

    public async Task<TestMasterResult> DeleteAsync(
        int testId, int userId)
    {
        using var c = _db.CreateConnection();

        var p = new DynamicParameters();

        p.Add("@TestId", testId, DbType.Int32);

        p.Add("@ModifiedBy", userId, DbType.Int32);

        return await c.QuerySingleAsync<TestMasterResult>(
            StoredProcedures.DeleteTestMaster,
            p,
            commandType: CommandType.StoredProcedure);
    }

    // =========================
    // Common Insert and Update Parameters
    // =========================

    private static DynamicParameters GetParameters(
        TestMasterRequest request)
    {
        var p = new DynamicParameters();

        p.Add(
            "@TestCode",
            request.TestCode,
            DbType.String,
            size: 50);

        p.Add(
            "@TestName",
            request.TestName,
            DbType.String,
            size: 200);

        p.Add(
            "@ShortName",
            request.ShortName,
            DbType.String,
            size: 100);

        p.Add(
            "@DepartmentId",
            request.DepartmentId,
            DbType.Int32);

        p.Add(
            "@CategoryId",
            request.CategoryId,
            DbType.Int32);

        p.Add(
            "@SampleTypeId",
            request.SampleTypeId,
            DbType.Int32);

        p.Add(
            "@Price",
            request.Price,
            DbType.Decimal,
            precision: 18,
            scale: 2);

        p.Add(
            "@Description",
            request.Description,
            DbType.String,
            size: 1000);

        p.Add(
            "@TurnaroundTime",
            request.TurnaroundTime,
            DbType.String,
            size: 100);

        p.Add(
            "@PreparationInstructions",
            request.PreparationInstructions,
            DbType.String,
            size: 2000);

        p.Add(
            "@DisplayOrder",
            request.DisplayOrder,
            DbType.Int32);

        p.Add(
            "@IsActive",
            request.IsActive,
            DbType.Boolean);

        return p;
    }
}