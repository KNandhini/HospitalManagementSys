using Healthcare.DTOs.Appointment;
using Healthcare.Repository.Interfaces;
using Healthcare.Service.Interfaces;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Logging;

namespace Healthcare.Service.Services;

public class AppointmentService : IAppointmentService
{
    private const int MinPatientSearchLength = 3; // same rule as sp_SearchPatients

    private readonly IAppointmentRepository _repo;
    private readonly ILogger<AppointmentService> _logger;

    public AppointmentService(IAppointmentRepository repo, ILogger<AppointmentService> logger)
    {
        _repo = repo;
        _logger = logger;
    }

    // ------------------------------------------------------------------
    // Create / read / cancel / reschedule
    // ------------------------------------------------------------------

    public async Task<int> CreateAsync(CreateAppointmentDto request)
    {
        _logger.LogInformation(
            "AppointmentService.CreateAsync — starting create. PatientId={PatientId}, DoctorId={DoctorId}, AppointmentDate={AppointmentDate}",
            request.PatientId, request.DoctorId, request.AppointmentDate);

        try
        {
            var id = await _repo.CreateAsync(request);
            _logger.LogInformation(
                "AppointmentService.CreateAsync — success. AppointmentId={AppointmentId}, DoctorId={DoctorId}",
                id, request.DoctorId);
            return id;
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "AppointmentService.CreateAsync — failed to create appointment. PatientId={PatientId}, DoctorId={DoctorId}, AppointmentDate={AppointmentDate}",
                request.PatientId, request.DoctorId, request.AppointmentDate);
            throw;
        }
    }

    public async Task<AppointmentResponseDto?> GetByIdAsync(int id)
    {
        _logger.LogInformation("AppointmentService.GetByIdAsync — AppointmentId={AppointmentId}", id);

        try
        {
            var appointment = await _repo.GetByIdAsync(id);
            if (appointment is null)
                _logger.LogWarning("AppointmentService.GetByIdAsync — AppointmentId={AppointmentId} not found", id);

            return appointment;
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "AppointmentService.GetByIdAsync — failed for AppointmentId={AppointmentId}", id);
            throw;
        }
    }

    public async Task<IEnumerable<AppointmentResponseDto>> GetByPatientAsync(int patientId)
    {
        _logger.LogInformation("AppointmentService.GetByPatientAsync — PatientId={PatientId}", patientId);

        try
        {
            return await _repo.GetByPatientAsync(patientId);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "AppointmentService.GetByPatientAsync — failed for PatientId={PatientId}", patientId);
            throw;
        }
    }

    public async Task<bool> CancelAsync(int id)
    {
        _logger.LogInformation("AppointmentService.CancelAsync — cancelling AppointmentId={AppointmentId}", id);

        try
        {
            var success = await _repo.CancelAsync(id);
            if (!success)
                _logger.LogWarning("AppointmentService.CancelAsync — AppointmentId={AppointmentId} not found", id);
            else
                _logger.LogInformation("AppointmentService.CancelAsync — success. AppointmentId={AppointmentId}", id);

            return success;
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "AppointmentService.CancelAsync — failed to cancel AppointmentId={AppointmentId}", id);
            throw;
        }
    }

    public async Task<bool> RescheduleAsync(int id, RescheduleAppointmentDto request)
    {
        _logger.LogInformation(
            "AppointmentService.RescheduleAsync — starting. AppointmentId={AppointmentId}, NewDate={NewDate}",
            id, request.AppointmentDate);

        try
        {
            var success = await _repo.RescheduleAsync(id, request.AppointmentDate, request.Reason?.Trim());
            if (!success)
            {
                _logger.LogWarning(
                    "AppointmentService.RescheduleAsync — AppointmentId={AppointmentId} not found, no update applied", id);
                return false;
            }

            _logger.LogInformation(
                "AppointmentService.RescheduleAsync — success. AppointmentId={AppointmentId}, NewDate={NewDate}",
                id, request.AppointmentDate);
            return true;
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "AppointmentService.RescheduleAsync — failed for AppointmentId={AppointmentId}", id);
            throw;
        }
    }

    // ------------------------------------------------------------------
    // Appointment list / search
    // ------------------------------------------------------------------

    public async Task<IEnumerable<AppointmentSearchResultDto>> GetAllAsync()
    {
        _logger.LogInformation("AppointmentService.GetAllAsync — fetching all appointments");

        try
        {
            return await _repo.GetAllAsync();
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "AppointmentService.GetAllAsync — failed to fetch appointments");
            throw;
        }
    }

    public async Task<IEnumerable<AppointmentSearchResultDto>> SearchAsync(AppointmentSearchRequestDto request)
    {
        _logger.LogInformation(
            "AppointmentService.SearchAsync — Query={Query}, DoctorId={DoctorId}, Status={Status}, DateFrom={DateFrom}, DateTo={DateTo}",
            request.Query, request.DoctorId, request.Status, request.DateFrom, request.DateTo);

        // Guard against a reversed date range
        if (request.DateFrom.HasValue && request.DateTo.HasValue && request.DateFrom > request.DateTo)
        {
            _logger.LogWarning(
                "AppointmentService.SearchAsync — DateFrom is after DateTo, swapping the two dates");
            (request.DateFrom, request.DateTo) = (request.DateTo, request.DateFrom);
        }

        try
        {
            return await _repo.SearchAsync(
                request.Query?.Trim(),
                request.DoctorId,
                request.Status,
                request.DateFrom,
                request.DateTo);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "AppointmentService.SearchAsync — failed. Query={Query}, DoctorId={DoctorId}, Status={Status}",
                request.Query, request.DoctorId, request.Status);
            throw;
        }
    }

    // ------------------------------------------------------------------
    // Patient search for booking (phone number or MRN)
    // ------------------------------------------------------------------

    public async Task<IEnumerable<PatientSearchResultDto>> SearchPatientsAsync(string? term)
    {
        var trimmed = term?.Trim() ?? string.Empty;

        // Too short: skip the database call, the procedure would return nothing anyway
        if (trimmed.Length < MinPatientSearchLength)
        {
            _logger.LogInformation(
                "AppointmentService.SearchPatientsAsync — term shorter than {Min} characters, returning empty list.",
                MinPatientSearchLength);
            return Enumerable.Empty<PatientSearchResultDto>();
        }

        // phone number / MRN is personal data, so only its length is logged
        _logger.LogInformation(
            "AppointmentService.SearchPatientsAsync — searching patients. TermLength={Length}", trimmed.Length);

        try
        {
            return await _repo.SearchPatientsAsync(trimmed);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "AppointmentService.SearchPatientsAsync — failed. TermLength={Length}", trimmed.Length);
            throw;
        }
    }
}