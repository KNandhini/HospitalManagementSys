using System.Data;
using Dapper;
using Healthcare.Repository.Constants;
using Healthcare.Repository.DbConnection;
using Healthcare.Repository.Entities;
using Healthcare.Repository.Interfaces;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Logging;

namespace Healthcare.Repository.Repositories;

public class VitalMasterRepository : IVitalMasterRepository
{
    private readonly DbConnectionFactory _db;
    private readonly ILogger<VitalMasterRepository> _logger;

    public VitalMasterRepository(DbConnectionFactory db, ILogger<VitalMasterRepository> logger)
    {
        _db = db;
        _logger = logger;
    }

    public async Task<IEnumerable<VitalMaster>> GetAllAsync(bool activeOnly)
    {
        try
        {
            using var c = _db.CreateConnection();
            return await c.QueryAsync<VitalMaster>(
                StoredProcedures.VitalMasterGetAll,
                new { ActiveOnly = activeOnly },
                commandType: CommandType.StoredProcedure);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "SQL error in {Procedure} while fetching the vital sign master list.",
                StoredProcedures.VitalMasterGetAll);
            throw;
        }
    }

    public async Task<int> CreateAsync(VitalMaster vital)
    {
        try
        {
            using var c = _db.CreateConnection();
            var id = await c.ExecuteScalarAsync<int>(
                StoredProcedures.VitalMasterCreate,
                new
                {
                    vital.VitalCode,
                    vital.VitalName,
                    vital.Unit,
                    vital.MinValue,
                    vital.MaxValue,
                    vital.DecimalPlaces,
                    vital.SortOrder,
                    vital.IsActive
                },
                commandType: CommandType.StoredProcedure);

            _logger.LogInformation("{Procedure} succeeded. New VitalMasterId={VitalMasterId}, VitalCode={VitalCode}",
                StoredProcedures.VitalMasterCreate, id, vital.VitalCode);
            return id;
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "SQL error in {Procedure} while creating vital sign {VitalCode}.",
                StoredProcedures.VitalMasterCreate, vital.VitalCode);
            throw;
        }
    }

    public async Task<bool> UpdateAsync(VitalMaster vital)
    {
        try
        {
            using var c = _db.CreateConnection();
            var rows = await c.ExecuteScalarAsync<int>(
                StoredProcedures.VitalMasterUpdate,
                new
                {
                    vital.VitalMasterId,
                    vital.VitalCode,
                    vital.VitalName,
                    vital.Unit,
                    vital.MinValue,
                    vital.MaxValue,
                    vital.DecimalPlaces,
                    vital.SortOrder,
                    vital.IsActive
                },
                commandType: CommandType.StoredProcedure);

            if (rows == 0)
                _logger.LogWarning("{Procedure} found no row for VitalMasterId={VitalMasterId}.",
                    StoredProcedures.VitalMasterUpdate, vital.VitalMasterId);

            return rows > 0;
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "SQL error in {Procedure} while updating VitalMasterId {VitalMasterId}.",
                StoredProcedures.VitalMasterUpdate, vital.VitalMasterId);
            throw;
        }
    }

    public async Task<bool> DeleteAsync(int vitalMasterId)
    {
        try
        {
            using var c = _db.CreateConnection();
            var rows = await c.ExecuteScalarAsync<int>(
                StoredProcedures.VitalMasterDelete,
                new { VitalMasterId = vitalMasterId },
                commandType: CommandType.StoredProcedure);

            if (rows == 0)
                _logger.LogWarning("{Procedure} found no row for VitalMasterId={VitalMasterId}.",
                    StoredProcedures.VitalMasterDelete, vitalMasterId);

            return rows > 0;
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "SQL error in {Procedure} while deleting VitalMasterId {VitalMasterId}.",
                StoredProcedures.VitalMasterDelete, vitalMasterId);
            throw;
        }
    }
}