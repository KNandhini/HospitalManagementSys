using Healthcare.DTOs.Medicine;

namespace Healthcare.Service.Interfaces;

public interface IMedicineMasterService
{
    Task<IEnumerable<MedicineCategoryDto>> GetCategoriesAsync();

    Task<IEnumerable<MedicineTypeDto>> GetTypesAsync();

    Task<IEnumerable<MedicineUnitDto>> GetUnitsAsync();

    Task<IEnumerable<MedicineMasterDto>> GetAllAsync(MedicineMasterFilter filter);

    Task<MedicineMasterDto?> GetByIdAsync(int medicineId);

    Task<MedicineMasterResult> CreateAsync(MedicineMasterRequest request, int createdBy);

    Task<MedicineMasterResult> UpdateAsync(int medicineId, MedicineMasterRequest request, int modifiedBy);

    Task<MedicineMasterResult> DeleteAsync(int medicineId, int modifiedBy);
}
