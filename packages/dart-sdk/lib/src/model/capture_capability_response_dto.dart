//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'capture_capability_response_dto.g.dart';

/// CaptureCapabilityResponseDto
///
/// Properties:
/// * [organizationId]
/// * [channel]
/// * [enabled]
/// * [impactAssessmentId]
/// * [accessibleAlternativeId]
@BuiltValue()
abstract class CaptureCapabilityResponseDto
    implements
        Built<
          CaptureCapabilityResponseDto,
          CaptureCapabilityResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'channel')
  CaptureCapabilityResponseDtoChannelEnum get channel;
  // enum channelEnum {  MANUAL,  QR,  CARD,  LOCATION,  BIOMETRIC,  };

  @BuiltValueField(wireName: r'enabled')
  bool get enabled;

  @BuiltValueField(wireName: r'impact_assessment_id')
  JsonObject? get impactAssessmentId;

  @BuiltValueField(wireName: r'accessible_alternative_id')
  JsonObject? get accessibleAlternativeId;

  CaptureCapabilityResponseDto._();

  factory CaptureCapabilityResponseDto([
    void updates(CaptureCapabilityResponseDtoBuilder b),
  ]) = _$CaptureCapabilityResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CaptureCapabilityResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CaptureCapabilityResponseDto> get serializer =>
      _$CaptureCapabilityResponseDtoSerializer();
}

class _$CaptureCapabilityResponseDtoSerializer
    implements PrimitiveSerializer<CaptureCapabilityResponseDto> {
  @override
  final Iterable<Type> types = const [
    CaptureCapabilityResponseDto,
    _$CaptureCapabilityResponseDto,
  ];

  @override
  final String wireName = r'CaptureCapabilityResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CaptureCapabilityResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(CaptureCapabilityResponseDtoChannelEnum),
    );
    yield r'enabled';
    yield serializers.serialize(
      object.enabled,
      specifiedType: const FullType(bool),
    );
    if (object.impactAssessmentId != null) {
      yield r'impact_assessment_id';
      yield serializers.serialize(
        object.impactAssessmentId,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
    if (object.accessibleAlternativeId != null) {
      yield r'accessible_alternative_id';
      yield serializers.serialize(
        object.accessibleAlternativeId,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CaptureCapabilityResponseDto object, {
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
    required CaptureCapabilityResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'channel':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
              CaptureCapabilityResponseDtoChannelEnum,
            ),
          ) as CaptureCapabilityResponseDtoChannelEnum;
          result.channel = valueDes;
          break;
        case r'enabled':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.enabled = valueDes;
          break;
        case r'impact_assessment_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(JsonObject),
          ) as JsonObject?;
          if (valueDes == null) continue;
          result.impactAssessmentId = valueDes;
          break;
        case r'accessible_alternative_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(JsonObject),
          ) as JsonObject?;
          if (valueDes == null) continue;
          result.accessibleAlternativeId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CaptureCapabilityResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CaptureCapabilityResponseDtoBuilder();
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

class CaptureCapabilityResponseDtoChannelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'MANUAL')
  static const CaptureCapabilityResponseDtoChannelEnum MANUAL =
      _$captureCapabilityResponseDtoChannelEnum_MANUAL;
  @BuiltValueEnumConst(wireName: r'QR')
  static const CaptureCapabilityResponseDtoChannelEnum QR =
      _$captureCapabilityResponseDtoChannelEnum_QR;
  @BuiltValueEnumConst(wireName: r'CARD')
  static const CaptureCapabilityResponseDtoChannelEnum CARD =
      _$captureCapabilityResponseDtoChannelEnum_CARD;
  @BuiltValueEnumConst(wireName: r'LOCATION')
  static const CaptureCapabilityResponseDtoChannelEnum LOCATION =
      _$captureCapabilityResponseDtoChannelEnum_LOCATION;
  @BuiltValueEnumConst(wireName: r'BIOMETRIC')
  static const CaptureCapabilityResponseDtoChannelEnum BIOMETRIC =
      _$captureCapabilityResponseDtoChannelEnum_BIOMETRIC;

  static Serializer<CaptureCapabilityResponseDtoChannelEnum> get serializer =>
      _$captureCapabilityResponseDtoChannelEnumSerializer;

  const CaptureCapabilityResponseDtoChannelEnum._(String name) : super(name);

  static BuiltSet<CaptureCapabilityResponseDtoChannelEnum> get values =>
      _$captureCapabilityResponseDtoChannelEnumValues;
  static CaptureCapabilityResponseDtoChannelEnum valueOf(String name) =>
      _$captureCapabilityResponseDtoChannelEnumValueOf(name);
}
