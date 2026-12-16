using Healthcare.DTOs.Consultation;

namespace Healthcare.Service.Interfaces;

public interface IConsultationService
{
    Task<ConsultationDto> CreateAsync(CreateConsultationDto request, int? createdBy);
    Task<bool> UpdateAsync(int consultationId, UpdateConsultationDto request, int? updatedBy);
    Task<bool> DeleteAsync(int consultationId);

    Task<ConsultationDto?> GetByIdAsync(int consultationId);
    Task<ConsultationDto?> GetByVisitAsync(int visitId);
    Task<IEnumerable<ConsultationDto>> GetByPatientAsync(int patientId);
}