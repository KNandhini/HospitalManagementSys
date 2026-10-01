using Healthcare.Repository.Entities;

namespace Healthcare.Repository.Interfaces;

public interface IDoctorScheduleRepository
{
    // Weekly template (tbl_DoctorConfiguration)
    Task<IEnumerable<DoctorConfiguration>> GetConfigurationAsync(int doctorId);
    Task SaveConfigurationAsync(int doctorId, IEnumerable<DoctorConfiguration> sessions);
    Task DeactivateConfigurationAsync(int doctorId);

    // Dated schedule (tbl_DoctorScheduleNew)
    Task<IEnumerable<DoctorDailySchedule>> GetScheduleAsync(int doctorId, DateTime dateFrom, DateTime dateTo);
    Task<IEnumerable<AvailableSlot>> GetAvailableSlotsAsync(int doctorId, DateTime date);
    Task<IEnumerable<DoctorSchedule>> GetChangesAsync(int doctorId, DateTime? dateFrom, DateTime? dateTo);

    /// <summary>Returns the number of sessions added.</summary>
    Task<int> UpdateScheduleAsync(int doctorId, DateTime scheduleDate, string entryType,
        IEnumerable<DoctorSchedule> sessions, string? reason);

    Task<DoctorBlockResult> CreateBlockAsync(DoctorSchedule block);

    /// <summary>Returns false when no active manual change exists with that id.</summary>
    Task<bool> CancelChangeAsync(int scheduleId);
}