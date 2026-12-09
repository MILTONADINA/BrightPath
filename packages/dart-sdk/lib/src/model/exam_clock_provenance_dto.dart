//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'exam_clock_provenance_dto.g.dart';

/// ExamClockProvenanceDto
///
/// Properties:
/// * [registeredInstant] - Authoritative instant (server UTC)
/// * [registeredLocalTime] - School-local wall time stored as the UTC representation of its components
/// * [clockTimezone] - IANA timezone of the school clock
/// * [calendarId]
/// * [clockSource]
@BuiltValue()
abstract class ExamClockProvenanceDto
    implements Built<ExamClockProvenanceDto, ExamClockProvenanceDtoBuilder> {
  /// Authoritative instant (server UTC)
  @BuiltValueField(wireName: r'registered_instant')
  DateTime get registeredInstant;

  /// School-local wall time stored as the UTC representation of its components
  @BuiltValueField(wireName: r'registered_local_time')
  DateTime get registeredLocalTime;

  /// IANA timezone of the school clock
  @BuiltValueField(wireName: r'clock_timezone')
  String get clockTimezone;

  @BuiltValueField(wireName: r'calendar_id')
  ExamClockProvenanceDtoCalendarIdEnum get calendarId;
  // enum calendarIdEnum {  gregorian,  };

  @BuiltValueField(wireName: r'clock_source')
  ExamClockProvenanceDtoClockSourceEnum get clockSource;
  // enum clockSourceEnum {  server_utc,  };

  ExamClockProvenanceDto._();

  factory ExamClockProvenanceDto([
    void updates(ExamClockProvenanceDtoBuilder b),
  ]) = _$ExamClockProvenanceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ExamClockProvenanceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ExamClockProvenanceDto> get serializer =>
      _$ExamClockProvenanceDtoSerializer();
}

class _$ExamClockProvenanceDtoSerializer
    implements PrimitiveSerializer<ExamClockProvenanceDto> {
  @override
  final Iterable<Type> types = const [
    ExamClockProvenanceDto,
    _$ExamClockProvenanceDto,
  ];

  @override
  final String wireName = r'ExamClockProvenanceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ExamClockProvenanceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'registered_instant';
    yield serializers.serialize(
      object.registeredInstant,
      specifiedType: const FullType(DateTime),
    );
    yield r'registered_local_time';
    yield serializers.serialize(
      object.registeredLocalTime,
      specifiedType: const FullType(DateTime),
    );
    yield r'clock_timezone';
    yield serializers.serialize(
      object.clockTimezone,
      specifiedType: const FullType(String),
    );
    yield r'calendar_id';
    yield serializers.serialize(
      object.calendarId,
      specifiedType: const FullType(ExamClockProvenanceDtoCalendarIdEnum),
    );
    yield r'clock_source';
    yield serializers.serialize(
      object.clockSource,
      specifiedType: const FullType(ExamClockProvenanceDtoClockSourceEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ExamClockProvenanceDto object, {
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
    required ExamClockProvenanceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'registered_instant':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.registeredInstant = valueDes;
          break;
        case r'registered_local_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.registeredLocalTime = valueDes;
          break;
        case r'clock_timezone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.clockTimezone = valueDes;
          break;
        case r'calendar_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ExamClockProvenanceDtoCalendarIdEnum,
                    ),
                  )
                  as ExamClockProvenanceDtoCalendarIdEnum;
          result.calendarId = valueDes;
          break;
        case r'clock_source':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ExamClockProvenanceDtoClockSourceEnum,
                    ),
                  )
                  as ExamClockProvenanceDtoClockSourceEnum;
          result.clockSource = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ExamClockProvenanceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ExamClockProvenanceDtoBuilder();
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

class ExamClockProvenanceDtoCalendarIdEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'gregorian')
  static const ExamClockProvenanceDtoCalendarIdEnum gregorian =
      _$examClockProvenanceDtoCalendarIdEnum_gregorian;

  static Serializer<ExamClockProvenanceDtoCalendarIdEnum> get serializer =>
      _$examClockProvenanceDtoCalendarIdEnumSerializer;

  const ExamClockProvenanceDtoCalendarIdEnum._(String name) : super(name);

  static BuiltSet<ExamClockProvenanceDtoCalendarIdEnum> get values =>
      _$examClockProvenanceDtoCalendarIdEnumValues;
  static ExamClockProvenanceDtoCalendarIdEnum valueOf(String name) =>
      _$examClockProvenanceDtoCalendarIdEnumValueOf(name);
}

class ExamClockProvenanceDtoClockSourceEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'server_utc')
  static const ExamClockProvenanceDtoClockSourceEnum serverUtc =
      _$examClockProvenanceDtoClockSourceEnum_serverUtc;

  static Serializer<ExamClockProvenanceDtoClockSourceEnum> get serializer =>
      _$examClockProvenanceDtoClockSourceEnumSerializer;

  const ExamClockProvenanceDtoClockSourceEnum._(String name) : super(name);

  static BuiltSet<ExamClockProvenanceDtoClockSourceEnum> get values =>
      _$examClockProvenanceDtoClockSourceEnumValues;
  static ExamClockProvenanceDtoClockSourceEnum valueOf(String name) =>
      _$examClockProvenanceDtoClockSourceEnumValueOf(name);
}
