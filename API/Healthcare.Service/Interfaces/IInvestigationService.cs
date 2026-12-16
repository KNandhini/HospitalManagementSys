using Healthcare.DTOs.Investigation;

namespace Healthcare.Service.Interfaces;

public interface IInvestigationService
{
    Task<IEnumerable<InvestigationDto>> CreateAsync(CreateInvestigationDto request, int? createdBy);
    Task<bool> UpdateAsync(int investigationId, UpdateInvestigationDto request, int? updatedBy);
    /// <summary>"Deleted", "Cancelled" or "AlreadyCancelled"; null when not found.</summary>
    Task<string?> DeleteAsync(int investigationId, int? updatedBy);
    Task<InvestigationDto?> GetByIdAsync(int investigationId);
    Task<IEnumerable<InvestigationDto>> GetByConsultationAsync(int consultationId, bool includeCancelled = false);
    Task<IEnumerable<InvestigationDto>> GetByVisitAsync(int visitId);
    Task<IEnumerable<InvestigationDto>> GetByPatientAsync(int patientId);
}