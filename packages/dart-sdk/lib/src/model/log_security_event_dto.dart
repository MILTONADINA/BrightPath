//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'log_security_event_dto.g.dart';

/// LogSecurityEventDto
///
/// Properties:
/// * [userId] - User ID associated with the event. When supplied and different from the caller, it MUST resolve to a live profile in the caller’s tenant (enforced server-side: a 400 is returned otherwise). Defaults to the authenticated caller when omitted.
/// * [eventType] - Type of security event
/// * [severity] - Severity level
/// * [description] - Human-readable description of the event
@BuiltValue()
abstract class LogSecurityEventDto
    implements Built<LogSecurityEventDto, LogSecurityEventDtoBuilder> {
  /// User ID associated with the event. When supplied and different from the caller, it MUST resolve to a live profile in the caller’s tenant (enforced server-side: a 400 is returned otherwise). Defaults to the authenticated caller when omitted.
  @BuiltValueField(wireName: r'user_id')
  String? get userId;

  /// Type of security event
  @BuiltValueField(wireName: r'event_type')
  String get eventType;

  /// Severity level
  @BuiltValueField(wireName: r'severity')
  LogSecurityEventDtoSeverityEnum? get severity;
  // enum severityEnum {  low,  medium,  high,  critical,  };

  /// Human-readable description of the event
  @BuiltValueField(wireName: r'description')
  String get description;

  LogSecurityEventDto._();

  factory LogSecurityEventDto([void updates(LogSecurityEventDtoBuilder b)]) =
      _$LogSecurityEventDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LogSecurityEventDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LogSecurityEventDto> get serializer =>
      _$LogSecurityEventDtoSerializer();
}

class _$LogSecurityEventDtoSerializer
    implements PrimitiveSerializer<LogSecurityEventDto> {
  @override
  final Iterable<Type> types = const [
    LogSecurityEventDto,
    _$LogSecurityEventDto,
  ];

  @override
  final String wireName = r'LogSecurityEventDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LogSecurityEventDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.userId != null) {
      yield r'user_id';
      yield serializers.serialize(
        object.userId,
        specifiedType: const FullType(String),
      );
    }
    yield r'event_type';
    yield serializers.serialize(
      object.eventType,
      specifiedType: const FullType(String),
    );
    if (object.severity != null) {
      yield r'severity';
      yield serializers.serialize(
        object.severity,
        specifiedType: const FullType(LogSecurityEventDtoSeverityEnum),
      );
    }
    yield r'description';
    yield serializers.serialize(
      object.description,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LogSecurityEventDto object, {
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
    required LogSecurityEventDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.userId = valueDes;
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
        case r'severity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LogSecurityEventDtoSeverityEnum,
                    ),
                  )
                  as LogSecurityEventDtoSeverityEnum;
          result.severity = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LogSecurityEventDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LogSecurityEventDtoBuilder();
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

class LogSecurityEventDtoSeverityEnum extends EnumClass {
  /// Severity level
  @BuiltValueEnumConst(wireName: r'low')
  static const LogSecurityEventDtoSeverityEnum low =
      _$logSecurityEventDtoSeverityEnum_low;

  /// Severity level
  @BuiltValueEnumConst(wireName: r'medium')
  static const LogSecurityEventDtoSeverityEnum medium =
      _$logSecurityEventDtoSeverityEnum_medium;

  /// Severity level
  @BuiltValueEnumConst(wireName: r'high')
  static const LogSecurityEventDtoSeverityEnum high =
      _$logSecurityEventDtoSeverityEnum_high;

  /// Severity level
  @BuiltValueEnumConst(wireName: r'critical')
  static const LogSecurityEventDtoSeverityEnum critical =
      _$logSecurityEventDtoSeverityEnum_critical;

  static Serializer<LogSecurityEventDtoSeverityEnum> get serializer =>
      _$logSecurityEventDtoSeverityEnumSerializer;

  const LogSecurityEventDtoSeverityEnum._(String name) : super(name);

  static BuiltSet<LogSecurityEventDtoSeverityEnum> get values =>
      _$logSecurityEventDtoSeverityEnumValues;
  static LogSecurityEventDtoSeverityEnum valueOf(String name) =>
      _$logSecurityEventDtoSeverityEnumValueOf(name);
}
