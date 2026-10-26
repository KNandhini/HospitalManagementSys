using Healthcare.DTOs.VitalMaster;

namespace Healthcare.Service.Interfaces;

public interface IVitalMasterService
{
    Task<IEnumerable<VitalMasterDto>> GetAllAsync(bool activeOnly);
    Task<VitalMasterDto> CreateAsync(SaveVitalMasterDto request);
    Task<bool> UpdateAsync(int vitalMasterId, SaveVitalMasterDto request);
    Task<bool> DeleteAsync(int vitalMasterId);
}