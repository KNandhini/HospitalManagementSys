using Healthcare.DTOs.Appointment;

namespace Healthcare.Repository.Interfaces;

public interface IAppointmentRepository
{
    Task<int> CreateAsync(CreateAppointmentDto request);
    Task<AppointmentResponseDto?> GetByIdAsync(int appointmentId);
    Task<IEnumerable<AppointmentResponseDto>> GetByPatientAsync(int patientId);
    Task<bool> CancelAsync(int appointmentId);

    Task<IEnumerable<AppointmentSearchResultDto>> GetAllAsync();
    Task<IEnumerable<AppointmentSearchResultDto>> SearchAsync(
        string? query, int? doctorId, string? status, DateTime? dateFrom, DateTime? dateTo);
    Task<IEnumerable<PatientSearchResultDto>> SearchPatientsAsync(string term);
    Task<bool> RescheduleAsync(int appointmentId, DateTime appointmentDate, string? reason);
}