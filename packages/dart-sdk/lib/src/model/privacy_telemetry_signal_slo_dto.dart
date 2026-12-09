//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_telemetry_signal_slo_dto.g.dart';

/// PrivacyTelemetrySignalSloDto
///
/// Properties:
/// * [state]
/// * [ratio]
/// * [reason]
@BuiltValue()
abstract class PrivacyTelemetrySignalSloDto
    implements
        Built<
          PrivacyTelemetrySignalSloDto,
          PrivacyTelemetrySignalSloDtoBuilder
        > {
  @BuiltValueField(wireName: r'state')
  PrivacyTelemetrySignalSloDtoStateEnum get state;
  // enum stateEnum {  MET,  BREACHED,  UNKNOWN,  };

  @BuiltValueField(wireName: r'ratio')
  num? get ratio;

  @BuiltValueField(wireName: r'reason')
  PrivacyTelemetrySignalSloDtoReasonEnum? get reason;
  // enum reasonEnum {  NO_MEASUREMENTS,  SIGNAL_MISSING,  NO_TARGET,  };

  PrivacyTelemetrySignalSloDto._();

  factory PrivacyTelemetrySignalSloDto([
    void updates(PrivacyTelemetrySignalSloDtoBuilder b),
  ]) = _$PrivacyTelemetrySignalSloDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyTelemetrySignalSloDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyTelemetrySignalSloDto> get serializer =>
      _$PrivacyTelemetrySignalSloDtoSerializer();
}

class _$PrivacyTelemetrySignalSloDtoSerializer
    implements PrimitiveSerializer<PrivacyTelemetrySignalSloDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyTelemetrySignalSloDto,
    _$PrivacyTelemetrySignalSloDto,
  ];

  @override
  final String wireName = r'PrivacyTelemetrySignalSloDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyTelemetrySignalSloDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(PrivacyTelemetrySignalSloDtoStateEnum),
    );
    if (object.ratio != null) {
      yield r'ratio';
      yield serializers.serialize(
        object.ratio,
        specifiedType: const FullType(num),
      );
    }
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(PrivacyTelemetrySignalSloDtoReasonEnum),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyTelemetrySignalSloDto object, {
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
    required PrivacyTelemetrySignalSloDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrivacyTelemetrySignalSloDtoStateEnum,
                    ),
                  )
                  as PrivacyTelemetrySignalSloDtoStateEnum;
          result.state = valueDes;
          break;
        case r'ratio':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.ratio = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrivacyTelemetrySignalSloDtoReasonEnum,
                    ),
                  )
                  as PrivacyTelemetrySignalSloDtoReasonEnum;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyTelemetrySignalSloDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyTelemetrySignalSloDtoBuilder();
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

class PrivacyTelemetrySignalSloDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'MET')
  static const PrivacyTelemetrySignalSloDtoStateEnum MET =
      _$privacyTelemetrySignalSloDtoStateEnum_MET;
  @BuiltValueEnumConst(wireName: r'BREACHED')
  static const PrivacyTelemetrySignalSloDtoStateEnum BREACHED =
      _$privacyTelemetrySignalSloDtoStateEnum_BREACHED;
  @BuiltValueEnumConst(wireName: r'UNKNOWN')
  static const PrivacyTelemetrySignalSloDtoStateEnum UNKNOWN =
      _$privacyTelemetrySignalSloDtoStateEnum_UNKNOWN;

  static Serializer<PrivacyTelemetrySignalSloDtoStateEnum> get serializer =>
      _$privacyTelemetrySignalSloDtoStateEnumSerializer;

  const PrivacyTelemetrySignalSloDtoStateEnum._(String name) : super(name);

  static BuiltSet<PrivacyTelemetrySignalSloDtoStateEnum> get values =>
      _$privacyTelemetrySignalSloDtoStateEnumValues;
  static PrivacyTelemetrySignalSloDtoStateEnum valueOf(String name) =>
      _$privacyTelemetrySignalSloDtoStateEnumValueOf(name);
}

class PrivacyTelemetrySignalSloDtoReasonEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'NO_MEASUREMENTS')
  static const PrivacyTelemetrySignalSloDtoReasonEnum NO_MEASUREMENTS =
      _$privacyTelemetrySignalSloDtoReasonEnum_NO_MEASUREMENTS;
  @BuiltValueEnumConst(wireName: r'SIGNAL_MISSING')
  static const PrivacyTelemetrySignalSloDtoReasonEnum SIGNAL_MISSING =
      _$privacyTelemetrySignalSloDtoReasonEnum_SIGNAL_MISSING;
  @BuiltValueEnumConst(wireName: r'NO_TARGET')
  static const PrivacyTelemetrySignalSloDtoReasonEnum NO_TARGET =
      _$privacyTelemetrySignalSloDtoReasonEnum_NO_TARGET;

  static Serializer<PrivacyTelemetrySignalSloDtoReasonEnum> get serializer =>
      _$privacyTelemetrySignalSloDtoReasonEnumSerializer;

  const PrivacyTelemetrySignalSloDtoReasonEnum._(String name) : super(name);

  static BuiltSet<PrivacyTelemetrySignalSloDtoReasonEnum> get values =>
      _$privacyTelemetrySignalSloDtoReasonEnumValues;
  static PrivacyTelemetrySignalSloDtoReasonEnum valueOf(String name) =>
      _$privacyTelemetrySignalSloDtoReasonEnumValueOf(name);
}
