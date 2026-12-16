using Healthcare.Repository.Entities;

namespace Healthcare.Repository.Interfaces;

public interface IInvestigationRepository
{
    /// <summary>Orders the tests; returns all non-cancelled tests of the consultation.</summary>
    Task<IEnumerable<Investigation>> InsertAsync(int consultationId, IEnumerable<int> testIds, string? instructions, int? createdBy);

    /// <summary>Returns false when the investigation was not found.</summary>
    Task<bool> UpdateAsync(int investigationId, Investigation i, int? updatedBy);

    /// <summary>Returns "Deleted", "Cancelled" or "AlreadyCancelled"; null when not found.</summary>
    Task<string?> DeleteAsync(int investigationId, int? updatedBy);

    Task<Investigation?> GetByIdAsync(int investigationId);
    Task<IEnumerable<Investigation>> GetByConsultationAsync(int consultationId, bool includeCancelled = false);
    Task<IEnumerable<Investigation>> GetByVisitAsync(int visitId);
    Task<IEnumerable<Investigation>> GetByPatientAsync(int patientId);
}