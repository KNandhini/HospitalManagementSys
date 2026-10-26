using Dapper;
using Healthcare.Repository.Constants;
using Healthcare.Repository.DbConnection;
using Healthcare.Repository.Entities;
using Healthcare.Repository.Interfaces;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Logging;
using System.Data;

namespace Healthcare.Repository.Repositories;

public class DoctorScheduleRepository : IDoctorScheduleRepository
{
    private readonly DbConnectionFactory _db;
    private readonly ILogger<DoctorScheduleRepository> _logger;

    public DoctorScheduleRepository(DbConnectionFactory db, ILogger<DoctorScheduleRepository> logger)
    {
        _db = db;
        _logger = logger;
    }

    // ------------------------------------------------------------------
    // Weekly template
    // ------------------------------------------------------------------

    public async Task<IEnumerable<DoctorConfiguration>> GetConfigurationAsync(int doctorId)
    {
        try
        {
            using var c = _db.CreateConnection();
            return await c.QueryAsync<DoctorConfiguration>(
                StoredProcedures.ConfigurationGet,
                new { DoctorId = doctorId },
                commandType: CommandType.StoredProcedure);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "SQL error in {Procedure} while fetching configuration for DoctorId {DoctorId}.",
                StoredProcedures.ConfigurationGet, doctorId);
            throw;
        }
    }

    public async Task SaveConfigurationAsync(int doctorId, IEnumerable<DoctorConfiguration> sessions)
    {
        try
        {
            // Matches dbo.ConfigSessionType
            var table = new DataTable();
            table.Columns.Add("DayOfWeek", typeof(byte));
            table.Columns.Add("StartTime", typeof(TimeSpan));
            table.Columns.Add("EndTime", typeof(TimeSpan));
            table.Columns.Add("SlotMinutes", typeof(short));
            table.Columns.Add("BreakStartTime", typeof(TimeSpan));
            table.Columns.Add("BreakEndTime", typeof(TimeSpan));
            table.Columns.Add("AllowBooking", typeof(bool));

            foreach (var s in sessions)
                table.Rows.Add((byte)s.DayOfWeek, s.StartTime, s.EndTime, (short)s.SlotMinutes,
                    (object?)s.BreakStartTime ?? DBNull.Value,
                    (object?)s.BreakEndTime ?? DBNull.Value,
                    s.AllowBooking);

            using var c = _db.CreateConnection();
            await c.ExecuteAsync(
                StoredProcedures.ConfigurationSave,
                new
                {
                    DoctorId = doctorId,
                    Sessions = table.AsTableValuedParameter("dbo.ConfigSessionType")
                },
                commandType: CommandType.StoredProcedure);

            _logger.LogInformation("{Procedure} succeeded. DoctorId={DoctorId}, Sessions={Count}",
                StoredProcedures.ConfigurationSave, doctorId, table.Rows.Count);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "SQL error in {Procedure} while saving configuration for DoctorId {DoctorId}.",
                StoredProcedures.ConfigurationSave, doctorId);
            throw;
        }
    }

    public async Task DeactivateConfigurationAsync(int doctorId)
    {
        try
        {
            using var c = _db.CreateConnection();
            await c.ExecuteAsync(
                StoredProcedures.ConfigurationDeactivate,
                new { DoctorId = doctorId },
                commandType: CommandType.StoredProcedure);

            _logger.LogInformation("{Procedure} succeeded — DoctorId={DoctorId} template set to inactive.",
                StoredProcedures.ConfigurationDeactivate, doctorId);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "SQL error in {Procedure} while deactivating DoctorId {DoctorId}.",
                StoredProcedures.ConfigurationDeactivate, doctorId);
            throw;
        }
    }

    // ------------------------------------------------------------------
    // Dated schedule
    // ------------------------------------------------------------------

    public async Task<IEnumerable<DoctorDailySchedule>> GetScheduleAsync(int doctorId, DateTime dateFrom, DateTime dateTo)
    {
        try
        {
            using var c = _db.CreateConnection();
            return await c.QueryAsync<DoctorDailySchedule>(
                StoredProcedures.ScheduleGet,
                new { DoctorId = doctorId, FromDate = dateFrom.Date, ToDate = dateTo.Date },
                commandType: CommandType.StoredProcedure);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "SQL error in {Procedure} while fetching schedule for DoctorId {DoctorId}.",
                StoredProcedures.ScheduleGet, doctorId);
            throw;
        }
    }

    public async Task<IEnumerable<AvailableSlot>> GetAvailableSlotsAsync(int doctorId, DateTime date)
    {
        try
        {
            using var c = _db.CreateConnection();
            return await c.QueryAsync<AvailableSlot>(
                StoredProcedures.ScheduleGetAvailableSlots,
                new { DoctorId = doctorId, Date = date.Date },
                commandType: CommandType.StoredProcedure);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "SQL error in {Procedure} while fetching slots for DoctorId {DoctorId}.",
                StoredProcedures.ScheduleGetAvailableSlots, doctorId);
            throw;
        }
    }

    public async Task<IEnumerable<DoctorSchedule>> GetChangesAsync(int doctorId, DateTime? dateFrom, DateTime? dateTo)
    {
        try
        {
            using var c = _db.CreateConnection();
            return await c.QueryAsync<DoctorSchedule>(
                StoredProcedures.ScheduleGetChanges,
                new { DoctorId = doctorId, DateFrom = dateFrom?.Date, DateTo = dateTo?.Date },
                commandType: CommandType.StoredProcedure);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "SQL error in {Procedure} while fetching changes for DoctorId {DoctorId}.",
                StoredProcedures.ScheduleGetChanges, doctorId);
            throw;
        }
    }

    public async Task<int> UpdateScheduleAsync(int doctorId, DateTime scheduleDate, string entryType,
        IEnumerable<DoctorSchedule> sessions, string? reason)
    {
        try
        {
            // Matches dbo.DateSessionType
            var table = new DataTable();
            table.Columns.Add("StartTime", typeof(TimeSpan));
            table.Columns.Add("EndTime", typeof(TimeSpan));
            table.Columns.Add("SlotMinutes", typeof(short));
            table.Columns.Add("AllowBooking", typeof(bool));

            foreach (var s in sessions)
                table.Rows.Add(s.StartTime.GetValueOrDefault(), s.EndTime.GetValueOrDefault(),
                    (short)s.SlotMinutes.GetValueOrDefault(), s.AllowBooking);

            using var c = _db.CreateConnection();
            var added = await c.QueryFirstOrDefaultAsync<int>(
                StoredProcedures.ScheduleUpdate,
                new
                {
                    DoctorId = doctorId,
                    ScheduleDate = scheduleDate.Date,
                    EntryType = entryType,
                    Sessions = table.AsTableValuedParameter("dbo.DateSessionType"),
                    Reason = reason
                },
                commandType: CommandType.StoredProcedure);

            _logger.LogInformation(
                "{Procedure} succeeded. DoctorId={DoctorId}, Date={Date}, EntryType={EntryType}, SessionsAdded={Added}",
                StoredProcedures.ScheduleUpdate, doctorId, scheduleDate.Date, entryType, added);

            return added;
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "SQL error in {Procedure} while updating schedule for DoctorId {DoctorId}.",
                StoredProcedures.ScheduleUpdate, doctorId);
            throw;
        }
    }

    public async Task<DoctorBlockResult> CreateBlockAsync(DoctorSchedule block)
    {
        try
        {
            using var c = _db.CreateConnection();
            var created = await c.QueryFirstOrDefaultAsync<DoctorBlockResult>(
                StoredProcedures.ScheduleBlockCreate,
                new
                {
                    block.DoctorId,
                    DateFrom = block.DateFrom.Date,
                    DateTo = block.DateTo.Date,
                    BlockType = block.EntryType,
                    TimeFrom = block.StartTime,
                    TimeTo = block.EndTime,
                    block.Reason
                },
                commandType: CommandType.StoredProcedure);

            if (created is null)
            {
                _logger.LogError(
                    "{Procedure} completed without returning a row. DoctorId={DoctorId}",
                    StoredProcedures.ScheduleBlockCreate, block.DoctorId);
                throw new InvalidOperationException("Doctor block create did not return the expected row.");
            }

            _logger.LogInformation(
                "{Procedure} succeeded. New ScheduleId={ScheduleId}, DoctorId={DoctorId}, AffectedAppointments={Affected}",
                StoredProcedures.ScheduleBlockCreate, created.ScheduleId, block.DoctorId, created.AffectedAppointments);

            return created;
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "SQL error in {Procedure} while creating block for DoctorId {DoctorId}.",
                StoredProcedures.ScheduleBlockCreate, block.DoctorId);
            throw;
        }
    }

    public async Task<bool> CancelChangeAsync(int scheduleId)
    {
        try
        {
            using var c = _db.CreateConnection();
            await c.ExecuteAsync(
                StoredProcedures.ScheduleCancelChange,
                new { ScheduleId = scheduleId },
                commandType: CommandType.StoredProcedure);

            _logger.LogInformation("{Procedure} succeeded — ScheduleId={ScheduleId} set to Cancelled.",
                StoredProcedures.ScheduleCancelChange, scheduleId);
            return true;
        }
        catch (SqlException ex) when (ex.Number == 50050)   // no active manual change with that id
        {
            _logger.LogWarning("{Procedure} found no active manual change for ScheduleId={ScheduleId}.",
                StoredProcedures.ScheduleCancelChange, scheduleId);
            return false;
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "SQL error in {Procedure} while cancelling ScheduleId {ScheduleId}.",
                StoredProcedures.ScheduleCancelChange, scheduleId);
            throw;
        }
    }
}