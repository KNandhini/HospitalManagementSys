using Healthcare.Repository.Entities;

namespace Healthcare.Repository.Interfaces;

public interface IVisitRepository
{
    Task<Visit> CreateAsync(int appointmentId);              // the new VisitId and VisitNumber
    Task<Visit?> GetByIdAsync(int visitId);
    Task<Visit?> GetByAppointmentAsync(int appointmentId);

    // vital signs of one visit
    Task<IEnumerable<VisitVital>> GetVitalsAsync(int visitId);
    Task<bool> SaveVitalsAsync(int visitId, IEnumerable<VisitVitalValue> values, string? recordedBy);
    Task<bool> DeleteVitalAsync(int visitId, int vitalMasterId);
}