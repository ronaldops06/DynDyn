using System;
using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Api.Application.Json
{
    public sealed class SaoPauloDateTimeConverter : JsonConverter<DateTime>
    {
        private const string Format = "yyyy-MM-dd HH:mm:ss";
        private static readonly TimeZoneInfo TimeZone =
            TimeZoneInfo.FindSystemTimeZoneById("America/Sao_Paulo");

        public override DateTime Read(
            ref Utf8JsonReader reader,
            Type typeToConvert,
            JsonSerializerOptions options)
        {
            var value = reader.GetString();
            if (value is null)
                throw new JsonException("A date value cannot be null.");

            if (DateTime.TryParseExact(
                value,
                Format,
                CultureInfo.InvariantCulture,
                DateTimeStyles.None,
                out var localDateTime))
            {
                return TimeZoneInfo.ConvertTimeToUtc(
                    DateTime.SpecifyKind(localDateTime, DateTimeKind.Unspecified),
                    TimeZone);
            }

            return DateTimeOffset.Parse(
                value,
                CultureInfo.InvariantCulture,
                DateTimeStyles.AssumeUniversal).UtcDateTime;
        }

        public override void Write(
            Utf8JsonWriter writer,
            DateTime value,
            JsonSerializerOptions options)
        {
            var utcDateTime = value.Kind switch
            {
                DateTimeKind.Utc => value,
                DateTimeKind.Local => value.ToUniversalTime(),
                _ => DateTime.SpecifyKind(value, DateTimeKind.Utc)
            };

            var localDateTime = TimeZoneInfo.ConvertTimeFromUtc(utcDateTime, TimeZone);
            writer.WriteStringValue(localDateTime.ToString(Format, CultureInfo.InvariantCulture));
        }
    }
}
