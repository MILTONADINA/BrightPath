//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_rights_export_capability_dto.g.dart';

/// PrivacyRightsExportCapabilityDto
///
/// Properties:
/// * [capabilityId]
/// * [caseId]
/// * [token] - Shown once; only its digest is stored
/// * [expiresAt]
/// * [delivery]
/// * [noticeKey] - Irreversibility notice i18n key
@BuiltValue()
abstract class PrivacyRightsExportCapabilityDto
    implements
        Built<
          PrivacyRightsExportCapabilityDto,
          PrivacyRightsExportCapabilityDtoBuilder
        > {
  @BuiltValueField(wireName: r'capability_id')
  String get capabilityId;

  @BuiltValueField(wireName: r'case_id')
  String get caseId;

  /// Shown once; only its digest is stored
  @BuiltValueField(wireName: r'token')
  String get token;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  @BuiltValueField(wireName: r'delivery')
  PrivacyRightsExportCapabilityDtoDeliveryEnum get delivery;
  // enum deliveryEnum {  MANUAL_THROUGH_SCHOOL,  };

  /// Irreversibility notice i18n key
  @BuiltValueField(wireName: r'notice_key')
  String get noticeKey;

  PrivacyRightsExportCapabilityDto._();

  factory PrivacyRightsExportCapabilityDto([
    void updates(PrivacyRightsExportCapabilityDtoBuilder b),
  ]) = _$PrivacyRightsExportCapabilityDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyRightsExportCapabilityDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyRightsExportCapabilityDto> get serializer =>
      _$PrivacyRightsExportCapabilityDtoSerializer();
}

class _$PrivacyRightsExportCapabilityDtoSerializer
    implements PrimitiveSerializer<PrivacyRightsExportCapabilityDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyRightsExportCapabilityDto,
    _$PrivacyRightsExportCapabilityDto,
  ];

  @override
  final String wireName = r'PrivacyRightsExportCapabilityDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyRightsExportCapabilityDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'capability_id';
    yield serializers.serialize(
      object.capabilityId,
      specifiedType: const FullType(String),
    );
    yield r'case_id';
    yield serializers.serialize(
      object.caseId,
      specifiedType: const FullType(String),
    );
    yield r'token';
    yield serializers.serialize(
      object.token,
      specifiedType: const FullType(String),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'delivery';
    yield serializers.serialize(
      object.delivery,
      specifiedType: const FullType(
        PrivacyRightsExportCapabilityDtoDeliveryEnum,
      ),
    );
    yield r'notice_key';
    yield serializers.serialize(
      object.noticeKey,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyRightsExportCapabilityDto object, {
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
    required PrivacyRightsExportCapabilityDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'capability_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.capabilityId = valueDes;
          break;
        case r'case_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.caseId = valueDes;
          break;
        case r'token':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.token = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
          break;
        case r'delivery':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrivacyRightsExportCapabilityDtoDeliveryEnum,
                    ),
                  )
                  as PrivacyRightsExportCapabilityDtoDeliveryEnum;
          result.delivery = valueDes;
          break;
        case r'notice_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.noticeKey = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyRightsExportCapabilityDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyRightsExportCapabilityDtoBuilder();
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

class PrivacyRightsExportCapabilityDtoDeliveryEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'MANUAL_THROUGH_SCHOOL')
  static const PrivacyRightsExportCapabilityDtoDeliveryEnum
  MANUAL_THROUGH_SCHOOL =
      _$privacyRightsExportCapabilityDtoDeliveryEnum_MANUAL_THROUGH_SCHOOL;

  static Serializer<PrivacyRightsExportCapabilityDtoDeliveryEnum>
  get serializer => _$privacyRightsExportCapabilityDtoDeliveryEnumSerializer;

  const PrivacyRightsExportCapabilityDtoDeliveryEnum._(String name)
    : super(name);

  static BuiltSet<PrivacyRightsExportCapabilityDtoDeliveryEnum> get values =>
      _$privacyRightsExportCapabilityDtoDeliveryEnumValues;
  static PrivacyRightsExportCapabilityDtoDeliveryEnum valueOf(String name) =>
      _$privacyRightsExportCapabilityDtoDeliveryEnumValueOf(name);
}
