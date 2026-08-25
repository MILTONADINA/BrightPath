//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_nap_log_dto.g.dart';

/// RecordNapLogDto
///
/// Properties:
/// * [studentId] - Student identifier
/// * [startTime] - Nap start time in ISO 8601 format
/// * [endTime] - Nap end time in ISO 8601 format
/// * [quality] - Sleep quality
/// * [notes] - Additional notes
/// * [logDate] - Log date in ISO 8601 format
/// * [durationMinutes] - Duration in minutes
@BuiltValue()
abstract class RecordNapLogDto
    implements Built<RecordNapLogDto, RecordNapLogDtoBuilder> {
  /// Student identifier
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Nap start time in ISO 8601 format
  @BuiltValueField(wireName: r'start_time')
  String get startTime;

  /// Nap end time in ISO 8601 format
  @BuiltValueField(wireName: r'end_time')
  String? get endTime;

  /// Sleep quality
  @BuiltValueField(wireName: r'quality')
  String? get quality;

  /// Additional notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  /// Log date in ISO 8601 format
  @BuiltValueField(wireName: r'log_date')
  String get logDate;

  /// Duration in minutes
  @BuiltValueField(wireName: r'duration_minutes')
  num? get durationMinutes;

  RecordNapLogDto._();

  factory RecordNapLogDto([void updates(RecordNapLogDtoBuilder b)]) =
      _$RecordNapLogDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordNapLogDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordNapLogDto> get serializer =>
      _$RecordNapLogDtoSerializer();
}

class _$RecordNapLogDtoSerializer
    implements PrimitiveSerializer<RecordNapLogDto> {
  @override
  final Iterable<Type> types = const [RecordNapLogDto, _$RecordNapLogDto];

  @override
  final String wireName = r'RecordNapLogDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordNapLogDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'start_time';
    yield serializers.serialize(
      object.startTime,
      specifiedType: const FullType(String),
    );
    if (object.endTime != null) {
      yield r'end_time';
      yield serializers.serialize(
        object.endTime,
        specifiedType: const FullType(String),
      );
    }
    if (object.quality != null) {
      yield r'quality';
      yield serializers.serialize(
        object.quality,
        specifiedType: const FullType(String),
      );
    }
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
    yield r'log_date';
    yield serializers.serialize(
      object.logDate,
      specifiedType: const FullType(String),
    );
    if (object.durationMinutes != null) {
      yield r'duration_minutes';
      yield serializers.serialize(
        object.durationMinutes,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordNapLogDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required RecordNapLogDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'start_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.startTime = valueDes;
          break;
        case r'end_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.endTime = valueDes;
          break;
        case r'quality':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.quality = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notes = valueDes;
          break;
        case r'log_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.logDate = valueDes;
          break;
        case r'duration_minutes':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.durationMinutes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordNapLogDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordNapLogDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
