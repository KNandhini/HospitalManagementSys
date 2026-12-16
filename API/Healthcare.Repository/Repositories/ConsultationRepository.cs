using Dapper;
using Healthcare.Repository.Constants;
using Healthcare.Repository.DbConnection;
using Healthcare.Repository.Entities;
using Healthcare.Repository.Interfaces;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Logging;
using System.Data;

namespace Healthcare.Repository.Repositories;

public class ConsultationRepository : IConsultationRepository
{
    private readonly DbConnectionFactory _db;
    private readonly ILogger<ConsultationRepository> _logger;

    public ConsultationRepository(DbConnectionFactory db, ILogger<ConsultationRepository> logger)
    {
        _db = db;
        _logger = logger;
    }

    public async Task<Consultation> InsertAsync(Consultation c, int? createdBy)
    {
        try
        {
            using var conn = _db.CreateConnection();
            var created = await conn.QueryFirstOrDefaultAsync<Consultation>(
                StoredProcedures.ConsultationInsert,
                new
                {
                    c.VisitId,
                    c.PatientId,
                    c.DoctorId,
                    c.ChiefComplaint,
                    c.ComplaintDurationValue,
                    c.ComplaintDurationUnit,
                    c.MedicalHistory,
                    c.Diagnosis,
                    c.DoctorNotes,
                    c.RevisitDate,
                    c.FollowUpType,
                    c.FollowUpInstructions,
                    c.Status,
                    CreatedBy = createdBy
                },
                commandType: CommandType.StoredProcedure);

            if (created is null)
            {
                _logger.LogError("{Procedure} completed without returning a row. VisitId={VisitId}",
                    StoredProcedures.ConsultationInsert, c.VisitId);
                throw new InvalidOperationException("Consultation insert did not return the expected row.");
            }

            _logger.LogInformation("{Procedure} succeeded. ConsultationId={ConsultationId}, VisitId={VisitId}",
                StoredProcedures.ConsultationInsert, created.ConsultationId, created.VisitId);
            return created;
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "SQL error in {Procedure}. VisitId={VisitId}",
                StoredProcedures.ConsultationInsert, c.VisitId);
            throw;
        }
    }

    public async Task<bool> UpdateAsync(int consultationId, Consultation c, int? updatedBy)
    {
        try
        {
            using var conn = _db.CreateConnection();
            var rows = await conn.ExecuteScalarAsync<int>(
                StoredProcedures.ConsultationUpdate,
                new
                {
                    ConsultationId = consultationId,
                    c.ChiefComplaint,
                    c.ComplaintDurationValue,
                    c.ComplaintDurationUnit,
                    c.MedicalHistory,
                    c.Diagnosis,
                    c.DoctorNotes,
                    c.RevisitDate,
                    c.FollowUpType,
                    c.FollowUpInstructions,
                    c.Status,
                    UpdatedBy = updatedBy
                },
                commandType: CommandType.StoredProcedure);
            return rows > 0;
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "SQL error in {Procedure} while updating ConsultationId {ConsultationId}.",
                StoredProcedures.ConsultationUpdate, consultationId);
            throw;
        }
    }

    public async Task<bool> DeleteAsync(int consultationId)
    {
        try
        {
            using var conn = _db.CreateConnection();
            var rows = await conn.ExecuteScalarAsync<int>(
                StoredProcedures.ConsultationDelete,
                new { ConsultationId = consultationId },
                commandType: CommandType.StoredProcedure);
            return rows > 0;
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "SQL error in {Procedure} while deleting ConsultationId {ConsultationId}.",
                StoredProcedures.ConsultationDelete, consultationId);
            throw;
        }
    }

    public async Task<Consultation?> GetByIdAsync(int consultationId)
    {
        var rows = await GetAsync(new { ConsultationId = (int?)consultationId, VisitId = (int?)null, PatientId = (int?)null });
        return rows.FirstOrDefault();
    }

    public async Task<Consultation?> GetByVisitAsync(int visitId)
    {
        var rows = await GetAsync(new { ConsultationId = (int?)null, VisitId = (int?)visitId, PatientId = (int?)null });
        return rows.FirstOrDefault();
    }

    public Task<IEnumerable<Consultation>> GetByPatientAsync(int patientId) =>
        GetAsync(new { ConsultationId = (int?)null, VisitId = (int?)null, PatientId = (int?)patientId });

    private async Task<IEnumerable<Consultation>> GetAsync(object parameters)
    {
        try
        {
            using var conn = _db.CreateConnection();
            return await conn.QueryAsync<Consultation>(
                StoredProcedures.ConsultationGet,
                parameters,
                commandType: CommandType.StoredProcedure);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "SQL error in {Procedure}.", StoredProcedures.ConsultationGet);
            throw;
        }
    }
}