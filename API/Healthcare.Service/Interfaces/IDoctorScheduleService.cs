using Healthcare.DTOs.DoctorSchedule;

namespace Healthcare.Service.Interfaces;

public interface IDoctorScheduleService
{
    // Weekly template
    Task<IEnumerable<DoctorConfigurationResponseDto>> GetConfigurationAsync(int doctorId);
    Task<IEnumerable<DoctorConfigurationResponseDto>> SaveConfigurationAsync(int doctorId, SaveDoctorConfigurationDto request);
    Task DeactivateConfigurationAsync(int doctorId);

    // Dated schedule
    Task<IEnumerable<DoctorDailyScheduleDto>> GetScheduleAsync(int doctorId, DateTime dateFrom, DateTime dateTo);
    Task<IEnumerable<AvailableSlotDto>> GetAvailableSlotsAsync(int doctorId, DateTime date);
    Task<IEnumerable<DoctorScheduleChangeResponseDto>> GetChangesAsync(int doctorId, DateTime? dateFrom, DateTime? dateTo);

    /// <summary>Returns the number of sessions added.</summary>
    Task<int> UpdateScheduleAsync(int doctorId, UpdateDoctorScheduleDto request);

    Task<DoctorBlockResultDto> CreateBlockAsync(int doctorId, CreateDoctorBlockDto request);

    /// <summary>Returns false when no active manual change exists with that id.</summary>
    Task<bool> CancelChangeAsync(int scheduleId);
}