using System.ComponentModel.DataAnnotations;

namespace Healthcare.DTOs.VitalMaster;

// one row of the master list (response)
public class VitalMasterDto
{
    public int VitalMasterId { get; set; }
    public string VitalCode { get; set; } = string.Empty;
    public string VitalName { get; set; } = string.Empty;
    public string Unit { get; set; } = string.Empty;
    public decimal? MinValue { get; set; }
    public decimal? MaxValue { get; set; }
    public byte DecimalPlaces { get; set; }
    public int SortOrder { get; set; }
    public bool IsActive { get; set; }
}

// create / update body
public class SaveVitalMasterDto
{
    [Required, StringLength(20)] public string VitalCode { get; set; } = string.Empty;
    [Required, StringLength(100)] public string VitalName { get; set; } = string.Empty;
    [Required, StringLength(20)] public string Unit { get; set; } = string.Empty;
    public decimal? MinValue { get; set; }
    public decimal? MaxValue { get; set; }
    [Range(0, 4)] public byte DecimalPlaces { get; set; }
    public int SortOrder { get; set; }
    public bool IsActive { get; set; } = true;
}