using Healthcare.Repository.Entities;

namespace Healthcare.Repository.Interfaces;

public interface IConsultationRepository
{
    Task<Consultation> InsertAsync(Consultation consultation, int? createdBy);
    Task<bool> UpdateAsync(int consultationId, Consultation consultation, int? updatedBy);
    Task<bool> DeleteAsync(int consultationId);

    Task<Consultation?> GetByIdAsync(int consultationId);
    Task<Consultation?> GetByVisitAsync(int visitId);
    Task<IEnumerable<Consultation>> GetByPatientAsync(int patientId);
}