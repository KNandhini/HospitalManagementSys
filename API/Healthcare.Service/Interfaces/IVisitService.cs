using Healthcare.DTOs.Visit;

namespace Healthcare.Service.Interfaces;

public interface IVisitService
{
    Task<VisitCreatedDto> CreateAsync(CreateVisitDto request);
    Task<VisitDetailDto?> GetByIdAsync(int visitId);
    Task<VisitDetailDto?> GetByAppointmentAsync(int appointmentId);

    // vital signs of one visit
    Task<IEnumerable<VisitVitalDto>> GetVitalsAsync(int visitId);
    Task<bool> SaveVitalsAsync(int visitId, SaveVisitVitalsDto request, string? recordedBy);
    Task<bool> DeleteVitalAsync(int visitId, int vitalMasterId);
}