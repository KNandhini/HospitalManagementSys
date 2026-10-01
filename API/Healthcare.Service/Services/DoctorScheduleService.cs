using AutoMapper;
using Healthcare.DTOs.DoctorSchedule;
using Healthcare.Repository.Entities;
using Healthcare.Repository.Interfaces;
using Healthcare.Service.Interfaces;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Logging;

namespace Healthcare.Service.Services;

public class DoctorScheduleService : IDoctorScheduleService
{
    private readonly IDoctorScheduleRepository _repo;
    private readonly IMapper _mapper;
    private readonly ILogger<DoctorScheduleService> _logger;

    public DoctorScheduleService(IDoctorScheduleRepository repo, IMapper mapper, ILogger<DoctorScheduleService> logger)
    {
        _repo = repo;
        _mapper = mapper;
        _logger = logger;
    }

    // ------------------------------------------------------------------
    // Weekly template
    // ------------------------------------------------------------------

    public async Task<IEnumerable<DoctorConfigurationResponseDto>> GetConfigurationAsync(int doctorId)
    {
        _logger.LogInformation("DoctorScheduleService.GetConfigurationAsync — DoctorId={DoctorId}", doctorId);
        var rows = await _repo.GetConfigurationAsync(doctorId);
        return _mapper.Map<IEnumerable<DoctorConfigurationResponseDto>>(rows);
    }

    public async Task<IEnumerable<DoctorConfigurationResponseDto>> SaveConfigurationAsync(
        int doctorId, SaveDoctorConfigurationDto request)
    {
        _logger.LogInformation(
            "DoctorScheduleService.SaveConfigurationAsync — starting save. DoctorId={DoctorId}, Sessions={Count}",
            doctorId, request.Sessions.Count);

        var sessions = _mapper.Map<List<DoctorConfiguration>>(request.Sessions);

        try
        {
            await _repo.SaveConfigurationAsync(doctorId, sessions);

            var saved = await _repo.GetConfigurationAsync(doctorId);
            _logger.LogInformation("DoctorScheduleService.SaveConfigurationAsync — success. DoctorId={DoctorId}", doctorId);
            return _mapper.Map<IEnumerable<DoctorConfigurationResponseDto>>(saved);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "DoctorScheduleService.SaveConfigurationAsync — failed for DoctorId={DoctorId}", doctorId);
            throw;
        }
    }

    public async Task DeactivateConfigurationAsync(int doctorId)
    {
        _logger.LogInformation("DoctorScheduleService.DeactivateConfigurationAsync — DoctorId={DoctorId}", doctorId);

        try
        {
            await _repo.DeactivateConfigurationAsync(doctorId);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "DoctorScheduleService.DeactivateConfigurationAsync — failed for DoctorId={DoctorId}", doctorId);
            throw;
        }
    }

    // ------------------------------------------------------------------
    // Dated schedule
    // ------------------------------------------------------------------

    public async Task<IEnumerable<DoctorDailyScheduleDto>> GetScheduleAsync(int doctorId, DateTime dateFrom, DateTime dateTo)
    {
        _logger.LogInformation(
            "DoctorScheduleService.GetScheduleAsync — DoctorId={DoctorId}, DateFrom={DateFrom}, DateTo={DateTo}",
            doctorId, dateFrom, dateTo);

        var rows = await _repo.GetScheduleAsync(doctorId, dateFrom, dateTo);
        return _mapper.Map<IEnumerable<DoctorDailyScheduleDto>>(rows);
    }

    public async Task<IEnumerable<AvailableSlotDto>> GetAvailableSlotsAsync(int doctorId, DateTime date)
    {
        _logger.LogInformation(
            "DoctorScheduleService.GetAvailableSlotsAsync — DoctorId={DoctorId}, Date={Date}", doctorId, date);

        var rows = await _repo.GetAvailableSlotsAsync(doctorId, date);
        return _mapper.Map<IEnumerable<AvailableSlotDto>>(rows);
    }

    public async Task<IEnumerable<DoctorScheduleChangeResponseDto>> GetChangesAsync(
        int doctorId, DateTime? dateFrom, DateTime? dateTo)
    {
        _logger.LogInformation(
            "DoctorScheduleService.GetChangesAsync — DoctorId={DoctorId}, DateFrom={DateFrom}, DateTo={DateTo}",
            doctorId, dateFrom, dateTo);

        var rows = await _repo.GetChangesAsync(doctorId, dateFrom, dateTo);
        return _mapper.Map<IEnumerable<DoctorScheduleChangeResponseDto>>(rows);
    }

    public async Task<int> UpdateScheduleAsync(int doctorId, UpdateDoctorScheduleDto request)
    {
        _logger.LogInformation(
            "DoctorScheduleService.UpdateScheduleAsync — starting. DoctorId={DoctorId}, Date={Date}, EntryType={EntryType}",
            doctorId, request.ScheduleDate, request.EntryType);

        var sessions = _mapper.Map<List<DoctorSchedule>>(request.Sessions);

        try
        {
            var added = await _repo.UpdateScheduleAsync(
                doctorId, request.ScheduleDate, request.EntryType, sessions, request.Reason);

            _logger.LogInformation(
                "DoctorScheduleService.UpdateScheduleAsync — success. DoctorId={DoctorId}, SessionsAdded={Added}",
                doctorId, added);
            return added;
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "DoctorScheduleService.UpdateScheduleAsync — failed for DoctorId={DoctorId}", doctorId);
            throw;
        }
    }

    public async Task<DoctorBlockResultDto> CreateBlockAsync(int doctorId, CreateDoctorBlockDto request)
    {
        _logger.LogInformation(
            "DoctorScheduleService.CreateBlockAsync — starting. DoctorId={DoctorId}, BlockType={BlockType}",
            doctorId, request.BlockType);

        var entity = _mapper.Map<DoctorSchedule>(request);
        entity.DoctorId = doctorId;

        try
        {
            var created = await _repo.CreateBlockAsync(entity);
            _logger.LogInformation(
                "DoctorScheduleService.CreateBlockAsync — success. ScheduleId={ScheduleId}, AffectedAppointments={Affected}",
                created.ScheduleId, created.AffectedAppointments);
            return _mapper.Map<DoctorBlockResultDto>(created);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "DoctorScheduleService.CreateBlockAsync — failed for DoctorId={DoctorId}", doctorId);
            throw;
        }
    }

    public async Task<bool> CancelChangeAsync(int scheduleId)
    {
        _logger.LogInformation("DoctorScheduleService.CancelChangeAsync — cancelling ScheduleId={ScheduleId}", scheduleId);

        try
        {
            var success = await _repo.CancelChangeAsync(scheduleId);
            if (!success)
                _logger.LogWarning("DoctorScheduleService.CancelChangeAsync — ScheduleId={ScheduleId} not found", scheduleId);

            return success;
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "DoctorScheduleService.CancelChangeAsync — failed to cancel ScheduleId={ScheduleId}", scheduleId);
            throw;
        }
    }
}