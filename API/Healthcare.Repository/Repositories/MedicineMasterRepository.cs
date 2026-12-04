using System.Data;
using Dapper;
using Healthcare.DTOs.Medicine;
using Healthcare.Repository.DbConnection;
using Healthcare.Repository.Constants;
using Healthcare.Repository.Interfaces;

namespace Healthcare.Repository.Repositories;

public class MedicineMasterRepository : IMedicineMasterRepository
{
    private readonly DbConnectionFactory _db;

    public MedicineMasterRepository(DbConnectionFactory db)
    {
        _db = db;
    }

    /*
    |--------------------------------------------------------------------------
    | GetCategoriesAsync
    |--------------------------------------------------------------------------
    */
    public async Task<IEnumerable<MedicineCategoryDto>> GetCategoriesAsync()
    {
        using var connection = _db.CreateConnection();

        return await connection.QueryAsync<MedicineCategoryDto>(
            StoredProcedures.GetMedicineCategories,
            commandType: CommandType.StoredProcedure);
    }

    /*
    |--------------------------------------------------------------------------
    | GetTypesAsync
    |--------------------------------------------------------------------------
    */
    public async Task<IEnumerable<MedicineTypeDto>> GetTypesAsync()
    {
        using var connection = _db.CreateConnection();

        return await connection.QueryAsync<MedicineTypeDto>(
            StoredProcedures.GetMedicineTypes,
            commandType: CommandType.StoredProcedure);
    }

    /*
    |--------------------------------------------------------------------------
    | GetUnitsAsync
    |--------------------------------------------------------------------------
    */
    public async Task<IEnumerable<MedicineUnitDto>> GetUnitsAsync()
    {
        using var connection = _db.CreateConnection();

        return await connection.QueryAsync<MedicineUnitDto>(
            StoredProcedures.GetMedicineUnits,
            commandType: CommandType.StoredProcedure);
    }

    /*
    |--------------------------------------------------------------------------
    | GetAllAsync
    |--------------------------------------------------------------------------
    */
    public async Task<IEnumerable<MedicineMasterDto>> GetAllAsync(MedicineMasterFilter filter)
    {
        using var connection = _db.CreateConnection();

        return await connection.QueryAsync<MedicineMasterDto>(
            StoredProcedures.GetMedicineMaster,
            filter,
            commandType: CommandType.StoredProcedure);
    }

    /*
    |--------------------------------------------------------------------------
    | GetByIdAsync
    |--------------------------------------------------------------------------
    */
    public async Task<MedicineMasterDto?> GetByIdAsync(int medicineId)
    {
        using var connection = _db.CreateConnection();

        return await connection.QuerySingleOrDefaultAsync<MedicineMasterDto>(
            StoredProcedures.GetMedicineMaster,
            new { MedicineId = medicineId },
            commandType: CommandType.StoredProcedure);
    }

    /*
    |--------------------------------------------------------------------------
    | CreateAsync
    |--------------------------------------------------------------------------
    */
    public async Task<MedicineMasterResult> CreateAsync(MedicineMasterRequest request, int createdBy)
    {
        using var connection = _db.CreateConnection();

        var parameters = BuildParameters(request);
        parameters.Add("CreatedBy", createdBy);
        return await connection.QuerySingleAsync<MedicineMasterResult>(
            StoredProcedures.InsertMedicineMaster,
            parameters,
            commandType: CommandType.StoredProcedure);
    }

    /*
    |--------------------------------------------------------------------------
    | UpdateAsync
    |--------------------------------------------------------------------------
    */
    public async Task<MedicineMasterResult> UpdateAsync(int medicineId, MedicineMasterRequest request, int modifiedBy)
    {
        using var connection = _db.CreateConnection();

        var parameters = BuildParameters(request);
        parameters.Add("MedicineId", medicineId);
        parameters.Add("ModifiedBy", modifiedBy);
        return await connection.QuerySingleAsync<MedicineMasterResult>(
            StoredProcedures.UpdateMedicineMaster,
            parameters,
            commandType: CommandType.StoredProcedure);
    }

    /*
    |--------------------------------------------------------------------------
    | DeleteAsync
    |--------------------------------------------------------------------------
    */
    public async Task<MedicineMasterResult> DeleteAsync(int medicineId, int modifiedBy)
    {
        using var connection = _db.CreateConnection();

        return await connection.QuerySingleAsync<MedicineMasterResult>(
            StoredProcedures.DeleteMedicineMaster,
            new { MedicineId = medicineId, ModifiedBy = modifiedBy },
            commandType: CommandType.StoredProcedure);
    }

    /*
    |--------------------------------------------------------------------------
    | Common parameters
    |--------------------------------------------------------------------------
    */
    private static DynamicParameters BuildParameters(MedicineMasterRequest request)
    {
        var parameters = new DynamicParameters(request);
        parameters.Add("Strength", request.Strength, DbType.Decimal, precision: 18, scale: 4);
        parameters.Add("Price", request.Price, DbType.Decimal, precision: 18, scale: 2);
        return parameters;
    }
}
