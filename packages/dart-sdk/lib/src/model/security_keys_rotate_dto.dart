//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_keys_rotate_dto.g.dart';

/// SecurityKeysRotateDto
///
/// Properties:
/// * [intentId] - Durable intent id (idempotency contract)
/// * [purpose]
/// * [requestedKeyId] - Key id of the new version already placed in the approved store
/// * [fingerprintPrefix] - 12-hex fingerprint prefix of the new version
@BuiltValue()
abstract class SecurityKeysRotateDto
    implements Built<SecurityKeysRotateDto, SecurityKeysRotateDtoBuilder> {
  /// Durable intent id (idempotency contract)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'purpose')
  SecurityKeysRotateDtoPurposeEnum get purpose;
  // enum purposeEnum {  FIELD_ENCRYPTION,  BFF_SESSION_CUSTODY,  PASSKEY_MATERIAL,  CURSOR_SIGNING,  TOKEN_SIGNING,  AUDIT_CHECKPOINT,  BLIND_INDEX,  };

  /// Key id of the new version already placed in the approved store
  @BuiltValueField(wireName: r'requested_key_id')
  String get requestedKeyId;

  /// 12-hex fingerprint prefix of the new version
  @BuiltValueField(wireName: r'fingerprint_prefix')
  String get fingerprintPrefix;

  SecurityKeysRotateDto._();

  factory SecurityKeysRotateDto([
    void updates(SecurityKeysRotateDtoBuilder b),
  ]) = _$SecurityKeysRotateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityKeysRotateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityKeysRotateDto> get serializer =>
      _$SecurityKeysRotateDtoSerializer();
}

class _$SecurityKeysRotateDtoSerializer
    implements PrimitiveSerializer<SecurityKeysRotateDto> {
  @override
  final Iterable<Type> types = const [
    SecurityKeysRotateDto,
    _$SecurityKeysRotateDto,
  ];

  @override
  final String wireName = r'SecurityKeysRotateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityKeysRotateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(SecurityKeysRotateDtoPurposeEnum),
    );
    yield r'requested_key_id';
    yield serializers.serialize(
      object.requestedKeyId,
      specifiedType: const FullType(String),
    );
    yield r'fingerprint_prefix';
    yield serializers.serialize(
      object.fingerprintPrefix,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityKeysRotateDto object, {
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
    required SecurityKeysRotateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SecurityKeysRotateDtoPurposeEnum,
                    ),
                  )
                  as SecurityKeysRotateDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'requested_key_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requestedKeyId = valueDes;
          break;
        case r'fingerprint_prefix':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fingerprintPrefix = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityKeysRotateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityKeysRotateDtoBuilder();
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

class SecurityKeysRotateDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'FIELD_ENCRYPTION')
  static const SecurityKeysRotateDtoPurposeEnum FIELD_ENCRYPTION =
      _$securityKeysRotateDtoPurposeEnum_FIELD_ENCRYPTION;
  @BuiltValueEnumConst(wireName: r'BFF_SESSION_CUSTODY')
  static const SecurityKeysRotateDtoPurposeEnum BFF_SESSION_CUSTODY =
      _$securityKeysRotateDtoPurposeEnum_BFF_SESSION_CUSTODY;
  @BuiltValueEnumConst(wireName: r'PASSKEY_MATERIAL')
  static const SecurityKeysRotateDtoPurposeEnum PASSKEY_MATERIAL =
      _$securityKeysRotateDtoPurposeEnum_PASSKEY_MATERIAL;
  @BuiltValueEnumConst(wireName: r'CURSOR_SIGNING')
  static const SecurityKeysRotateDtoPurposeEnum CURSOR_SIGNING =
      _$securityKeysRotateDtoPurposeEnum_CURSOR_SIGNING;
  @BuiltValueEnumConst(wireName: r'TOKEN_SIGNING')
  static const SecurityKeysRotateDtoPurposeEnum TOKEN_SIGNING =
      _$securityKeysRotateDtoPurposeEnum_TOKEN_SIGNING;
  @BuiltValueEnumConst(wireName: r'AUDIT_CHECKPOINT')
  static const SecurityKeysRotateDtoPurposeEnum AUDIT_CHECKPOINT =
      _$securityKeysRotateDtoPurposeEnum_AUDIT_CHECKPOINT;
  @BuiltValueEnumConst(wireName: r'BLIND_INDEX')
  static const SecurityKeysRotateDtoPurposeEnum BLIND_INDEX =
      _$securityKeysRotateDtoPurposeEnum_BLIND_INDEX;

  static Serializer<SecurityKeysRotateDtoPurposeEnum> get serializer =>
      _$securityKeysRotateDtoPurposeEnumSerializer;

  const SecurityKeysRotateDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<SecurityKeysRotateDtoPurposeEnum> get values =>
      _$securityKeysRotateDtoPurposeEnumValues;
  static SecurityKeysRotateDtoPurposeEnum valueOf(String name) =>
      _$securityKeysRotateDtoPurposeEnumValueOf(name);
}
