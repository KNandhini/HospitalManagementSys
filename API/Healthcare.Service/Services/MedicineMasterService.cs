using Healthcare.DTOs.Medicine;
using Healthcare.Repository.Interfaces;
using Healthcare.Service.Interfaces;

namespace Healthcare.Service.Services;

public class MedicineMasterService : IMedicineMasterService
{
    private readonly IMedicineMasterRepository _repository;

    public MedicineMasterService(IMedicineMasterRepository repository)
    {
        _repository = repository;
    }

    /*
    |--------------------------------------------------------------------------
    | GetCategoriesAsync
    |--------------------------------------------------------------------------
    */
    public async Task<IEnumerable<MedicineCategoryDto>> GetCategoriesAsync()
    {
        return await _repository.GetCategoriesAsync();
    }

    /*
    |--------------------------------------------------------------------------
    | GetTypesAsync
    |--------------------------------------------------------------------------
    */
    public async Task<IEnumerable<MedicineTypeDto>> GetTypesAsync()
    {
        return await _repository.GetTypesAsync();
    }

    /*
    |--------------------------------------------------------------------------
    | GetUnitsAsync
    |--------------------------------------------------------------------------
    */
    public async Task<IEnumerable<MedicineUnitDto>> GetUnitsAsync()
    {
        return await _repository.GetUnitsAsync();
    }

    /*
    |--------------------------------------------------------------------------
    | GetAllAsync
    |--------------------------------------------------------------------------
    */
    public async Task<IEnumerable<MedicineMasterDto>> GetAllAsync(MedicineMasterFilter filter)
    {
        return await _repository.GetAllAsync(filter);
    }

    /*
    |--------------------------------------------------------------------------
    | GetByIdAsync
    |--------------------------------------------------------------------------
    */
    public async Task<MedicineMasterDto?> GetByIdAsync(int medicineId)
    {
        return await _repository.GetByIdAsync(medicineId);
    }

    /*
    |--------------------------------------------------------------------------
    | CreateAsync
    |--------------------------------------------------------------------------
    */
    public async Task<MedicineMasterResult> CreateAsync(MedicineMasterRequest request, int createdBy)
    {
        return await _repository.CreateAsync(request, createdBy);
    }

    /*
    |--------------------------------------------------------------------------
    | UpdateAsync
    |--------------------------------------------------------------------------
    */
    public async Task<MedicineMasterResult> UpdateAsync(int medicineId, MedicineMasterRequest request, int modifiedBy)
    {
        return await _repository.UpdateAsync(medicineId, request, modifiedBy);
    }

    /*
    |--------------------------------------------------------------------------
    | DeleteAsync
    |--------------------------------------------------------------------------
    */
    public async Task<MedicineMasterResult> DeleteAsync(int medicineId, int modifiedBy)
    {
        return await _repository.DeleteAsync(medicineId, modifiedBy);
    }

}
