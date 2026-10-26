using Dapper;
using Healthcare.Repository.Constants;
using Healthcare.Repository.DbConnection;
using Healthcare.Repository.Entities;
using Healthcare.Repository.Interfaces;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Logging;
using System.Data;
using System.Text.Json;

namespace Healthcare.Repository.Repositories;

public class VisitRepository : IVisitRepository
{
    private readonly DbConnectionFactory _db;
    private readonly ILogger<VisitRepository> _logger;

    public VisitRepository(DbConnectionFactory db, ILogger<VisitRepository> logger)
    {
        _db = db;
        _logger = logger;
    }

    public async Task<Visit> CreateAsync(int appointmentId)
    {
        try
        {
            using var c = _db.CreateConnection();
            var created = await c.QueryFirstOrDefaultAsync<Visit>(
                StoredProcedures.VisitCreate,
                new { AppointmentId = appointmentId },
                commandType: CommandType.StoredProcedure);

            if (created is null)
            {
                _logger.LogError("{Procedure} completed without returning a row. AppointmentId={AppointmentId}",
                    StoredProcedures.VisitCreate, appointmentId);
                throw new InvalidOperationException("Visit create did not return the expected row.");
            }

            _logger.LogInformation("{Procedure} succeeded. VisitId={VisitId}, VisitNumber={VisitNumber}",
                StoredProcedures.VisitCreate, created.VisitId, created.VisitNumber);
            return created;
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "SQL error in {Procedure} while creating a visit for AppointmentId {AppointmentId}.",
                StoredProcedures.VisitCreate, appointmentId);
            throw;
        }
    }

    public async Task<Visit?> GetByIdAsync(int visitId)
    {
        try
        {
            using var c = _db.CreateConnection();
            return await c.QueryFirstOrDefaultAsync<Visit>(
                StoredProcedures.VisitGet,
                new { VisitId = visitId, AppointmentId = (int?)null },
                commandType: CommandType.StoredProcedure);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "SQL error in {Procedure} while fetching VisitId {VisitId}.",
                StoredProcedures.VisitGet, visitId);
            throw;
        }
    }

    public async Task<Visit?> GetByAppointmentAsync(int appointmentId)
    {
        try
        {
            using var c = _db.CreateConnection();
            return await c.QueryFirstOrDefaultAsync<Visit>(
                StoredProcedures.VisitGet,
                new { VisitId = (int?)null, AppointmentId = appointmentId },
                commandType: CommandType.StoredProcedure);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "SQL error in {Procedure} while fetching the visit of AppointmentId {AppointmentId}.",
                StoredProcedures.VisitGet, appointmentId);
            throw;
        }
    }

    // ------------------------------ visit vitals ------------------------------

    public async Task<IEnumerable<VisitVital>> GetVitalsAsync(int visitId)
    {
        try
        {
            using var c = _db.CreateConnection();
            return await c.QueryAsync<VisitVital>(
                StoredProcedures.VisitVitalGet,
                new { VisitId = visitId },
                commandType: CommandType.StoredProcedure);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "SQL error in {Procedure} while fetching the vitals of VisitId {VisitId}.",
                StoredProcedures.VisitVitalGet, visitId);
            throw;
        }
    }

    public async Task<bool> SaveVitalsAsync(int visitId, IEnumerable<VisitVitalValue> values, string? recordedBy)
    {
        try
        {
            // the procedure reads the list with OPENJSON
            var json = JsonSerializer.Serialize(
                values.Select(v => new { vitalMasterId = v.VitalMasterId, value = v.VitalValue }));

            using var c = _db.CreateConnection();
            var saved = await c.ExecuteScalarAsync<int>(
                StoredProcedures.VisitVitalSave,
                new { VisitId = visitId, VitalsJson = json, RecordedBy = recordedBy },
                commandType: CommandType.StoredProcedure);
            return saved > 0;
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "SQL error in {Procedure} while saving the vitals of VisitId {VisitId}.",
                StoredProcedures.VisitVitalSave, visitId);
            throw;
        }
    }

    public async Task<bool> DeleteVitalAsync(int visitId, int vitalMasterId)
    {
        try
        {
            using var c = _db.CreateConnection();
            var rows = await c.ExecuteScalarAsync<int>(
                StoredProcedures.VisitVitalDelete,
                new { VisitId = visitId, VitalMasterId = vitalMasterId },
                commandType: CommandType.StoredProcedure);
            return rows > 0;
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "SQL error in {Procedure} while deleting VitalMasterId {VitalMasterId} of VisitId {VisitId}.",
                StoredProcedures.VisitVitalDelete, vitalMasterId, visitId);
            throw;
        }
    }
}