using Dapper;
using Healthcare.Repository.Constants;
using Healthcare.Repository.DbConnection;
using Healthcare.Repository.Entities;
using Healthcare.Repository.Interfaces;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Logging;
using System.Data;

namespace Healthcare.Repository.Repositories;

public class InvestigationRepository : IInvestigationRepository
{
    private const int NotFoundErrorNumber = 50003;   // raised by sp_Investigation_Update / _Delete

    private readonly DbConnectionFactory _db;
    private readonly ILogger<InvestigationRepository> _logger;

    public InvestigationRepository(DbConnectionFactory db, ILogger<InvestigationRepository> logger)
    {
        _db = db;
        _logger = logger;
    }

    public async Task<IEnumerable<Investigation>> InsertAsync(
        int consultationId, IEnumerable<int> testIds, string? instructions, int? createdBy)
    {
        try
        {
            using var c = _db.CreateConnection();
            var rows = await c.QueryAsync<Investigation>(
                StoredProcedures.InvestigationInsert,
                new
                {
                    ConsultationId = consultationId,
                    TestIds = string.Join(",", testIds.Distinct()),
                    Instructions = instructions,
                    CreatedBy = createdBy
                },
                commandType: CommandType.StoredProcedure);

            _logger.LogInformation("{Procedure} succeeded. ConsultationId={ConsultationId}",
                StoredProcedures.InvestigationInsert, consultationId);
            return rows;
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "SQL error in {Procedure}. ConsultationId={ConsultationId}",
                StoredProcedures.InvestigationInsert, consultationId);
            throw;
        }
    }

    public async Task<bool> UpdateAsync(int investigationId, Investigation i, int? updatedBy)
    {
        try
        {
            using var c = _db.CreateConnection();
            var rows = await c.ExecuteScalarAsync<int>(
                StoredProcedures.InvestigationUpdate,
                new
                {
                    InvestigationId = investigationId,
                    i.Status,
                    i.IsTakenInHospital,
                    i.ExternalLabName,
                    i.Instructions,
                    i.TestDate,
                    i.ResultDate,
                    i.ResultValue,
                    i.ResultNotes,
                    i.ReportFilePath,
                    UpdatedBy = updatedBy
                },
                commandType: CommandType.StoredProcedure);
            return rows > 0;
        }
        catch (SqlException ex) when (ex.Number == NotFoundErrorNumber)
        {
            _logger.LogWarning("{Procedure} — InvestigationId {InvestigationId} not found.",
                StoredProcedures.InvestigationUpdate, investigationId);
            return false;
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "SQL error in {Procedure} while updating InvestigationId {InvestigationId}.",
                StoredProcedures.InvestigationUpdate, investigationId);
            throw;
        }
    }

    public async Task<string?> DeleteAsync(int investigationId, int? updatedBy)
    {
        try
        {
            using var c = _db.CreateConnection();
            return await c.ExecuteScalarAsync<string>(
                StoredProcedures.InvestigationDelete,
                new { InvestigationId = investigationId, UpdatedBy = updatedBy },
                commandType: CommandType.StoredProcedure);
        }
        catch (SqlException ex) when (ex.Number == NotFoundErrorNumber)
        {
            _logger.LogWarning("{Procedure} — InvestigationId {InvestigationId} not found.",
                StoredProcedures.InvestigationDelete, investigationId);
            return null;
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "SQL error in {Procedure} while deleting InvestigationId {InvestigationId}.",
                StoredProcedures.InvestigationDelete, investigationId);
            throw;
        }
    }

    public async Task<Investigation?> GetByIdAsync(int investigationId)
    {
        var rows = await GetAsync(new { InvestigationId = investigationId, IncludeCancelled = true });
        return rows.FirstOrDefault();
    }

    public Task<IEnumerable<Investigation>> GetByConsultationAsync(int consultationId, bool includeCancelled = false) =>
        GetAsync(new { ConsultationId = consultationId, IncludeCancelled = includeCancelled });

    public Task<IEnumerable<Investigation>> GetByVisitAsync(int visitId) =>
        GetAsync(new { VisitId = visitId });

    public Task<IEnumerable<Investigation>> GetByPatientAsync(int patientId) =>
        GetAsync(new { PatientId = patientId });

    private async Task<IEnumerable<Investigation>> GetAsync(object parameters)
    {
        try
        {
            using var c = _db.CreateConnection();
            return await c.QueryAsync<Investigation>(
                StoredProcedures.InvestigationGet,
                parameters,
                commandType: CommandType.StoredProcedure);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "SQL error in {Procedure}.", StoredProcedures.InvestigationGet);
            throw;
        }
    }
}