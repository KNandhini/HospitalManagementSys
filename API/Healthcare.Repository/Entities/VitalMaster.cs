namespace Healthcare.Repository.Entities;

// one row of dbo.tbl_VitalMaster
public class VitalMaster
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
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}