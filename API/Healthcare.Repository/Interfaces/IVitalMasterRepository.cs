using Healthcare.Repository.Entities;

namespace Healthcare.Repository.Interfaces;

public interface IVitalMasterRepository
{
    Task<IEnumerable<VitalMaster>> GetAllAsync(bool activeOnly);
    Task<int> CreateAsync(VitalMaster vital);          // returns the new VitalMasterId
    Task<bool> UpdateAsync(VitalMaster vital);         // false = not found
    Task<bool> DeleteAsync(int vitalMasterId);         // false = not found
}