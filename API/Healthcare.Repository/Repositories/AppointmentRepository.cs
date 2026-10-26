using System.Data;
using Dapper;
using Healthcare.DTOs.Appointment;
using Healthcare.Repository.Constants;
using Healthcare.Repository.DbConnection;
using Healthcare.Repository.Interfaces;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Logging;

namespace Healthcare.Repository.Repositories;

public class AppointmentRepository : IAppointmentRepository
{
    private readonly DbConnectionFactory _db;
    private readonly ILogger<AppointmentRepository> _logger;

    public AppointmentRepository(DbConnectionFactory db, ILogger<AppointmentRepository> logger)
    {
        _db = db;
        _logger = logger;
    }

    public async Task<int> CreateAsync(CreateAppointmentDto request)
    {
        using var c = _db.CreateConnection();
        return await c.ExecuteScalarAsync<int>(StoredProcedures.AppointmentCreate, new
        {
            request.PatientId,
            request.DoctorId,
            request.AppointmentDate,
            request.Reason
        }, commandType: CommandType.StoredProcedure);
    }

    public async Task<AppointmentResponseDto?> GetByIdAsync(int appointmentId)
    {
        using var c = _db.CreateConnection();
        return await c.QueryFirstOrDefaultAsync<AppointmentResponseDto>(StoredProcedures.AppointmentGetById,
            new { AppointmentId = appointmentId }, commandType: CommandType.StoredProcedure);
    }

    public async Task<IEnumerable<AppointmentResponseDto>> GetByPatientAsync(int patientId)
    {
        using var c = _db.CreateConnection();
        return await c.QueryAsync<AppointmentResponseDto>(StoredProcedures.AppointmentGetByPatient,
            new { PatientId = patientId }, commandType: CommandType.StoredProcedure);
    }

    public async Task<bool> CancelAsync(int appointmentId)
    {
        using var c = _db.CreateConnection();
        return await c.ExecuteAsync(StoredProcedures.AppointmentCancel, new { AppointmentId = appointmentId },
            commandType: CommandType.StoredProcedure) > 0;
    }

    public async Task<IEnumerable<AppointmentSearchResultDto>> GetAllAsync()
    {
        try
        {
            using var c = _db.CreateConnection();
            return await c.QueryAsync<AppointmentSearchResultDto>(
                StoredProcedures.AppointmentSearch,
                new
                {
                    Query = (string?)null,
                    DoctorId = (int?)null,
                    Status = (string?)null,
                    DateFrom = (DateTime?)null,
                    DateTo = (DateTime?)null
                },
                commandType: CommandType.StoredProcedure);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "SQL error in {Procedure} while fetching all appointments.",
                StoredProcedures.AppointmentSearch);
            throw;
        }
    }

    public async Task<IEnumerable<AppointmentSearchResultDto>> SearchAsync(
        string? query, int? doctorId, string? status, DateTime? dateFrom, DateTime? dateTo)
    {
        try
        {
            using var c = _db.CreateConnection();
            return await c.QueryAsync<AppointmentSearchResultDto>(
                StoredProcedures.AppointmentSearch,
                new { Query = query, DoctorId = doctorId, Status = status, DateFrom = dateFrom, DateTo = dateTo },
                commandType: CommandType.StoredProcedure);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "SQL error in {Procedure} while searching appointments. Query={Query}, DoctorId={DoctorId}, Status={Status}, DateFrom={DateFrom}, DateTo={DateTo}.",
                StoredProcedures.AppointmentSearch, query, doctorId, status, dateFrom, dateTo);
            throw;
        }
    }

    public async Task<IEnumerable<PatientSearchResultDto>> SearchPatientsAsync(string term)
    {
        try
        {
            using var c = _db.CreateConnection();
            return await c.QueryAsync<PatientSearchResultDto>(
                StoredProcedures.AppointmentPatientSearch,
                new { Term = term },
                commandType: CommandType.StoredProcedure);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "SQL error in {Procedure} while searching patients. Term={Term}.",
                StoredProcedures.AppointmentPatientSearch, term);
            throw;
        }
    }
    public async Task<bool> RescheduleAsync(int appointmentId, DateTime appointmentDate, string? reason)
    {
        try
        {
            using var c = _db.CreateConnection();
            var updatedRows = await c.ExecuteScalarAsync<int>(
                StoredProcedures.AppointmentReschedule,
                new { AppointmentId = appointmentId, AppointmentDate = appointmentDate, Reason = reason },
                commandType: CommandType.StoredProcedure);

            return updatedRows > 0;
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "SQL error in {Procedure} while rescheduling AppointmentId {AppointmentId}.",
                StoredProcedures.AppointmentReschedule, appointmentId);
            throw;
        }
    }
}