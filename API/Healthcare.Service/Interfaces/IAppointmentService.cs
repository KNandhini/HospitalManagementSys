using Healthcare.DTOs.Appointment;

namespace Healthcare.Service.Interfaces;

public interface IAppointmentService
{
    Task<int> CreateAsync(CreateAppointmentDto request);
    Task<AppointmentResponseDto?> GetByIdAsync(int id);
    Task<IEnumerable<AppointmentResponseDto>> GetByPatientAsync(int patientId);
    Task<bool> CancelAsync(int id);

    Task<IEnumerable<AppointmentSearchResultDto>> GetAllAsync();
    Task<IEnumerable<AppointmentSearchResultDto>> SearchAsync(AppointmentSearchRequestDto request);
    Task<IEnumerable<PatientSearchResultDto>> SearchPatientsAsync(string? term);
    Task<bool> RescheduleAsync(int id, RescheduleAppointmentDto request);
}