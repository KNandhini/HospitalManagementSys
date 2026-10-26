using AutoMapper;
using Healthcare.DTOs.Visit;
using Healthcare.Repository.Entities;
using Healthcare.Repository.Interfaces;
using Healthcare.Service.Interfaces;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Logging;

namespace Healthcare.Service.Services;

public class VisitService : IVisitService
{
    private readonly IVisitRepository _repo;
    private readonly IMapper _mapper;
    private readonly ILogger<VisitService> _logger;

    public VisitService(IVisitRepository repo, IMapper mapper, ILogger<VisitService> logger)
    {
        _repo = repo;
        _mapper = mapper;
        _logger = logger;
    }

    public async Task<VisitCreatedDto> CreateAsync(CreateVisitDto request)
    {
        _logger.LogInformation("VisitService.CreateAsync — starting. AppointmentId={AppointmentId}", request.AppointmentId);

        try
        {
            var created = await _repo.CreateAsync(request.AppointmentId);
            _logger.LogInformation(
                "VisitService.CreateAsync — success. VisitId={VisitId}, VisitNumber={VisitNumber}, AppointmentId={AppointmentId}",
                created.VisitId, created.VisitNumber, request.AppointmentId);
            return _mapper.Map<VisitCreatedDto>(created);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "VisitService.CreateAsync — failed for AppointmentId={AppointmentId}", request.AppointmentId);
            throw;
        }
    }

    public async Task<VisitDetailDto?> GetByIdAsync(int visitId)
    {
        _logger.LogInformation("VisitService.GetByIdAsync — VisitId={VisitId}", visitId);

        try
        {
            var visit = await _repo.GetByIdAsync(visitId);
            if (visit is null)
            {
                _logger.LogWarning("VisitService.GetByIdAsync — VisitId={VisitId} not found", visitId);
                return null;
            }
            return _mapper.Map<VisitDetailDto>(visit);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "VisitService.GetByIdAsync — failed for VisitId={VisitId}", visitId);
            throw;
        }
    }

    public async Task<VisitDetailDto?> GetByAppointmentAsync(int appointmentId)
    {
        _logger.LogInformation("VisitService.GetByAppointmentAsync — AppointmentId={AppointmentId}", appointmentId);

        try
        {
            var visit = await _repo.GetByAppointmentAsync(appointmentId);
            if (visit is null)
            {
                _logger.LogWarning("VisitService.GetByAppointmentAsync — no visit for AppointmentId={AppointmentId}", appointmentId);
                return null;
            }
            return _mapper.Map<VisitDetailDto>(visit);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "VisitService.GetByAppointmentAsync — failed for AppointmentId={AppointmentId}", appointmentId);
            throw;
        }
    }

    // ------------------------------ visit vitals ------------------------------

    public async Task<IEnumerable<VisitVitalDto>> GetVitalsAsync(int visitId)
    {
        _logger.LogInformation("VisitService.GetVitalsAsync — VisitId={VisitId}", visitId);
        try
        {
            var rows = await _repo.GetVitalsAsync(visitId);
            return _mapper.Map<IEnumerable<VisitVitalDto>>(rows);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "VisitService.GetVitalsAsync — failed for VisitId={VisitId}", visitId);
            throw;
        }
    }

    public async Task<bool> SaveVitalsAsync(int visitId, SaveVisitVitalsDto request, string? recordedBy)
    {
        _logger.LogInformation(
            "VisitService.SaveVitalsAsync — starting. VisitId={VisitId}, Count={Count}, RecordedBy={RecordedBy}",
            visitId, request.Vitals.Count, recordedBy);

        var values = _mapper.Map<List<VisitVitalValue>>(request.Vitals);

        try
        {
            var saved = await _repo.SaveVitalsAsync(visitId, values, recordedBy);
            if (!saved)
                _logger.LogWarning("VisitService.SaveVitalsAsync — VisitId={VisitId} not found, nothing saved", visitId);
            else
                _logger.LogInformation("VisitService.SaveVitalsAsync — success. VisitId={VisitId}", visitId);
            return saved;
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "VisitService.SaveVitalsAsync — failed for VisitId={VisitId}", visitId);
            throw;
        }
    }

    public async Task<bool> DeleteVitalAsync(int visitId, int vitalMasterId)
    {
        _logger.LogInformation(
            "VisitService.DeleteVitalAsync — VisitId={VisitId}, VitalMasterId={VitalMasterId}", visitId, vitalMasterId);
        try
        {
            var success = await _repo.DeleteVitalAsync(visitId, vitalMasterId);
            if (!success)
                _logger.LogWarning(
                    "VisitService.DeleteVitalAsync — nothing to delete. VisitId={VisitId}, VitalMasterId={VitalMasterId}",
                    visitId, vitalMasterId);
            return success;
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "VisitService.DeleteVitalAsync — failed for VisitId={VisitId}, VitalMasterId={VitalMasterId}",
                visitId, vitalMasterId);
            throw;
        }
    }
}