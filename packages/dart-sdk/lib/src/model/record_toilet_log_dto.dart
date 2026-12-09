//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_toilet_log_dto.g.dart';

/// RecordToiletLogDto
///
/// Properties:
/// * [studentId] - Student identifier
/// * [logTime] - Log time in ISO 8601 format
/// * [type] - Toilet event type
/// * [successful] - Whether the attempt was successful
/// * [notes] - Additional notes
/// * [logDate] - Log date in ISO 8601 format
/// * [eventType] - Event type identifier
/// * [initiatedBy] - Who initiated the event
@BuiltValue()
abstract class RecordToiletLogDto
    implements Built<RecordToiletLogDto, RecordToiletLogDtoBuilder> {
  /// Student identifier
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Log time in ISO 8601 format
  @BuiltValueField(wireName: r'log_time')
  String get logTime;

  /// Toilet event type
  @BuiltValueField(wireName: r'type')
  String get type;

  /// Whether the attempt was successful
  @BuiltValueField(wireName: r'successful')
  bool? get successful;

  /// Additional notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  /// Log date in ISO 8601 format
  @BuiltValueField(wireName: r'log_date')
  String get logDate;

  /// Event type identifier
  @BuiltValueField(wireName: r'event_type')
  String get eventType;

  /// Who initiated the event
  @BuiltValueField(wireName: r'initiated_by')
  String? get initiatedBy;

  RecordToiletLogDto._();

  factory RecordToiletLogDto([void updates(RecordToiletLogDtoBuilder b)]) =
      _$RecordToiletLogDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordToiletLogDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordToiletLogDto> get serializer =>
      _$RecordToiletLogDtoSerializer();
}

class _$RecordToiletLogDtoSerializer
    implements PrimitiveSerializer<RecordToiletLogDto> {
  @override
  final Iterable<Type> types = const [RecordToiletLogDto, _$RecordToiletLogDto];

  @override
  final String wireName = r'RecordToiletLogDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordToiletLogDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'log_time';
    yield serializers.serialize(
      object.logTime,
      specifiedType: const FullType(String),
    );
    yield r'type';
    yield serializers.serialize(
      object.type,
      specifiedType: const FullType(String),
    );
    if (object.successful != null) {
      yield r'successful';
      yield serializers.serialize(
        object.successful,
        specifiedType: const FullType(bool),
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
    yield r'event_type';
    yield serializers.serialize(
      object.eventType,
      specifiedType: const FullType(String),
    );
    if (object.initiatedBy != null) {
      yield r'initiated_by';
      yield serializers.serialize(
        object.initiatedBy,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordToiletLogDto object, {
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
    required RecordToiletLogDtoBuilder result,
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
        case r'log_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.logTime = valueDes;
          break;
        case r'type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.type = valueDes;
          break;
        case r'successful':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.successful = valueDes;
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
        case r'event_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.eventType = valueDes;
          break;
        case r'initiated_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.initiatedBy = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordToiletLogDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordToiletLogDtoBuilder();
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
