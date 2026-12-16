using Dapper;
using Healthcare.Repository.Constants;
using Healthcare.Repository.DbConnection;
using Healthcare.Repository.Entities;
using Healthcare.Repository.Interfaces;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Logging;
using System.Data;

namespace Healthcare.Repository.Repositories;

public class PrescriptionRepository : IPrescriptionRepository
{
    private readonly DbConnectionFactory _db;
    private readonly ILogger<PrescriptionRepository> _logger;

    public PrescriptionRepository(DbConnectionFactory db, ILogger<PrescriptionRepository> logger)
    {
        _db = db;
        _logger = logger;
    }

    public async Task<Prescription> InsertAsync(Prescription p, int? createdBy)
    {
        try
        {
            using var c = _db.CreateConnection();
            var created = await c.QueryFirstOrDefaultAsync<Prescription>(
                StoredProcedures.PrescriptionInsert,
                new
                {
                    p.VisitId,
                    p.ConsultationId,           // NEW
                    p.PatientId,
                    p.DoctorId,
                    p.MedicineId,
                    p.Dosage,
                    p.Route,
                    p.Frequency,
                    p.FoodInstruction,
                    p.Duration,
                    p.Quantity,
                    p.SpecialInstructions,
                    CreatedBy = createdBy
                },
                commandType: CommandType.StoredProcedure);

            if (created is null)
            {
                _logger.LogError("{Procedure} completed without returning a row. VisitId={VisitId}",
                    StoredProcedures.PrescriptionInsert, p.VisitId);
                throw new InvalidOperationException("Prescription insert did not return the expected row.");
            }

            _logger.LogInformation(
                "{Procedure} succeeded. PrescriptionId={PrescriptionId}, ConsultationId={ConsultationId}, MedicineId={MedicineId}",
                StoredProcedures.PrescriptionInsert, created.PrescriptionId, created.ConsultationId, created.MedicineId);
            return created;
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "SQL error in {Procedure}. VisitId={VisitId}, ConsultationId={ConsultationId}, MedicineId={MedicineId}",
                StoredProcedures.PrescriptionInsert, p.VisitId, p.ConsultationId, p.MedicineId);
            throw;
        }
    }

    public async Task<bool> UpdateAsync(int prescriptionId, Prescription p, int? updatedBy)
    {
        try
        {
            using var c = _db.CreateConnection();
            var rows = await c.ExecuteScalarAsync<int>(
                StoredProcedures.PrescriptionUpdate,
                new
                {
                    PrescriptionId = prescriptionId,
                    p.MedicineId,
                    p.Dosage,
                    p.Route,
                    p.Frequency,
                    p.FoodInstruction,
                    p.Duration,
                    p.Quantity,
                    p.SpecialInstructions,
                    UpdatedBy = updatedBy
                },
                commandType: CommandType.StoredProcedure);
            return rows > 0;
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "SQL error in {Procedure} while updating PrescriptionId {PrescriptionId}.",
                StoredProcedures.PrescriptionUpdate, prescriptionId);
            throw;
        }
    }

    public async Task<bool> DeleteAsync(int prescriptionId)
    {
        try
        {
            using var c = _db.CreateConnection();
            var rows = await c.ExecuteScalarAsync<int>(
                StoredProcedures.PrescriptionDelete,
                new { PrescriptionId = prescriptionId },
                commandType: CommandType.StoredProcedure);
            return rows > 0;
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "SQL error in {Procedure} while deleting PrescriptionId {PrescriptionId}.",
                StoredProcedures.PrescriptionDelete, prescriptionId);
            throw;
        }
    }

    public async Task<Prescription?> GetByIdAsync(int prescriptionId)
    {
        var rows = await GetAsync(new { PrescriptionId = (int?)prescriptionId, VisitId = (int?)null, PatientId = (int?)null, ConsultationId = (int?)null });
        return rows.FirstOrDefault();
    }

    public Task<IEnumerable<Prescription>> GetByVisitAsync(int visitId) =>
        GetAsync(new { PrescriptionId = (int?)null, VisitId = (int?)visitId, PatientId = (int?)null, ConsultationId = (int?)null });

    // NEW
    public Task<IEnumerable<Prescription>> GetByConsultationAsync(int consultationId) =>
        GetAsync(new { PrescriptionId = (int?)null, VisitId = (int?)null, PatientId = (int?)null, ConsultationId = (int?)consultationId });

    public Task<IEnumerable<Prescription>> GetByPatientAsync(int patientId) =>
        GetAsync(new { PrescriptionId = (int?)null, VisitId = (int?)null, PatientId = (int?)patientId, ConsultationId = (int?)null });

    private async Task<IEnumerable<Prescription>> GetAsync(object parameters)
    {
        try
        {
            using var c = _db.CreateConnection();
            return await c.QueryAsync<Prescription>(
                StoredProcedures.PrescriptionGet,
                parameters,
                commandType: CommandType.StoredProcedure);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "SQL error in {Procedure}.", StoredProcedures.PrescriptionGet);
            throw;
        }
    }
}