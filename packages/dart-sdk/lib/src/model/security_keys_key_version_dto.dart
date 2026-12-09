//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_keys_key_version_dto.g.dart';

/// SecurityKeysKeyVersionDto
///
/// Properties:
/// * [purpose]
/// * [keyId]
/// * [state]
/// * [fingerprintPrefix] - 12-hex fingerprint prefix; never material
/// * [createdAt]
/// * [rotatedAt]
/// * [retireAfter]
/// * [keyVersionAgeDays] - Days since this version was created
@BuiltValue()
abstract class SecurityKeysKeyVersionDto
    implements
        Built<SecurityKeysKeyVersionDto, SecurityKeysKeyVersionDtoBuilder> {
  @BuiltValueField(wireName: r'purpose')
  SecurityKeysKeyVersionDtoPurposeEnum get purpose;
  // enum purposeEnum {  FIELD_ENCRYPTION,  BFF_SESSION_CUSTODY,  PASSKEY_MATERIAL,  CURSOR_SIGNING,  TOKEN_SIGNING,  AUDIT_CHECKPOINT,  BLIND_INDEX,  };

  @BuiltValueField(wireName: r'key_id')
  String get keyId;

  @BuiltValueField(wireName: r'state')
  SecurityKeysKeyVersionDtoStateEnum get state;
  // enum stateEnum {  ACTIVE,  DECRYPT_ONLY,  RETIRED,  };

  /// 12-hex fingerprint prefix; never material
  @BuiltValueField(wireName: r'fingerprint_prefix')
  String get fingerprintPrefix;

  @BuiltValueField(wireName: r'created_at')
  String get createdAt;

  @BuiltValueField(wireName: r'rotated_at')
  String? get rotatedAt;

  @BuiltValueField(wireName: r'retire_after')
  String? get retireAfter;

  /// Days since this version was created
  @BuiltValueField(wireName: r'key_version_age_days')
  num get keyVersionAgeDays;

  SecurityKeysKeyVersionDto._();

  factory SecurityKeysKeyVersionDto([
    void updates(SecurityKeysKeyVersionDtoBuilder b),
  ]) = _$SecurityKeysKeyVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityKeysKeyVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityKeysKeyVersionDto> get serializer =>
      _$SecurityKeysKeyVersionDtoSerializer();
}

class _$SecurityKeysKeyVersionDtoSerializer
    implements PrimitiveSerializer<SecurityKeysKeyVersionDto> {
  @override
  final Iterable<Type> types = const [
    SecurityKeysKeyVersionDto,
    _$SecurityKeysKeyVersionDto,
  ];

  @override
  final String wireName = r'SecurityKeysKeyVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityKeysKeyVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(SecurityKeysKeyVersionDtoPurposeEnum),
    );
    yield r'key_id';
    yield serializers.serialize(
      object.keyId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(SecurityKeysKeyVersionDtoStateEnum),
    );
    yield r'fingerprint_prefix';
    yield serializers.serialize(
      object.fingerprintPrefix,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(String),
    );
    yield r'rotated_at';
    yield object.rotatedAt == null
        ? null
        : serializers.serialize(
            object.rotatedAt,
            specifiedType: const FullType.nullable(String),
          );
    yield r'retire_after';
    yield object.retireAfter == null
        ? null
        : serializers.serialize(
            object.retireAfter,
            specifiedType: const FullType.nullable(String),
          );
    yield r'key_version_age_days';
    yield serializers.serialize(
      object.keyVersionAgeDays,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityKeysKeyVersionDto object, {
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
    required SecurityKeysKeyVersionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SecurityKeysKeyVersionDtoPurposeEnum,
                    ),
                  )
                  as SecurityKeysKeyVersionDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'key_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.keyId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SecurityKeysKeyVersionDtoStateEnum,
                    ),
                  )
                  as SecurityKeysKeyVersionDtoStateEnum;
          result.state = valueDes;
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
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.createdAt = valueDes;
          break;
        case r'rotated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.rotatedAt = valueDes;
          break;
        case r'retire_after':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.retireAfter = valueDes;
          break;
        case r'key_version_age_days':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.keyVersionAgeDays = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityKeysKeyVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityKeysKeyVersionDtoBuilder();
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

class SecurityKeysKeyVersionDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'FIELD_ENCRYPTION')
  static const SecurityKeysKeyVersionDtoPurposeEnum FIELD_ENCRYPTION =
      _$securityKeysKeyVersionDtoPurposeEnum_FIELD_ENCRYPTION;
  @BuiltValueEnumConst(wireName: r'BFF_SESSION_CUSTODY')
  static const SecurityKeysKeyVersionDtoPurposeEnum BFF_SESSION_CUSTODY =
      _$securityKeysKeyVersionDtoPurposeEnum_BFF_SESSION_CUSTODY;
  @BuiltValueEnumConst(wireName: r'PASSKEY_MATERIAL')
  static const SecurityKeysKeyVersionDtoPurposeEnum PASSKEY_MATERIAL =
      _$securityKeysKeyVersionDtoPurposeEnum_PASSKEY_MATERIAL;
  @BuiltValueEnumConst(wireName: r'CURSOR_SIGNING')
  static const SecurityKeysKeyVersionDtoPurposeEnum CURSOR_SIGNING =
      _$securityKeysKeyVersionDtoPurposeEnum_CURSOR_SIGNING;
  @BuiltValueEnumConst(wireName: r'TOKEN_SIGNING')
  static const SecurityKeysKeyVersionDtoPurposeEnum TOKEN_SIGNING =
      _$securityKeysKeyVersionDtoPurposeEnum_TOKEN_SIGNING;
  @BuiltValueEnumConst(wireName: r'AUDIT_CHECKPOINT')
  static const SecurityKeysKeyVersionDtoPurposeEnum AUDIT_CHECKPOINT =
      _$securityKeysKeyVersionDtoPurposeEnum_AUDIT_CHECKPOINT;
  @BuiltValueEnumConst(wireName: r'BLIND_INDEX')
  static const SecurityKeysKeyVersionDtoPurposeEnum BLIND_INDEX =
      _$securityKeysKeyVersionDtoPurposeEnum_BLIND_INDEX;

  static Serializer<SecurityKeysKeyVersionDtoPurposeEnum> get serializer =>
      _$securityKeysKeyVersionDtoPurposeEnumSerializer;

  const SecurityKeysKeyVersionDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<SecurityKeysKeyVersionDtoPurposeEnum> get values =>
      _$securityKeysKeyVersionDtoPurposeEnumValues;
  static SecurityKeysKeyVersionDtoPurposeEnum valueOf(String name) =>
      _$securityKeysKeyVersionDtoPurposeEnumValueOf(name);
}

class SecurityKeysKeyVersionDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ACTIVE')
  static const SecurityKeysKeyVersionDtoStateEnum ACTIVE =
      _$securityKeysKeyVersionDtoStateEnum_ACTIVE;
  @BuiltValueEnumConst(wireName: r'DECRYPT_ONLY')
  static const SecurityKeysKeyVersionDtoStateEnum DECRYPT_ONLY =
      _$securityKeysKeyVersionDtoStateEnum_DECRYPT_ONLY;
  @BuiltValueEnumConst(wireName: r'RETIRED')
  static const SecurityKeysKeyVersionDtoStateEnum RETIRED =
      _$securityKeysKeyVersionDtoStateEnum_RETIRED;

  static Serializer<SecurityKeysKeyVersionDtoStateEnum> get serializer =>
      _$securityKeysKeyVersionDtoStateEnumSerializer;

  const SecurityKeysKeyVersionDtoStateEnum._(String name) : super(name);

  static BuiltSet<SecurityKeysKeyVersionDtoStateEnum> get values =>
      _$securityKeysKeyVersionDtoStateEnumValues;
  static SecurityKeysKeyVersionDtoStateEnum valueOf(String name) =>
      _$securityKeysKeyVersionDtoStateEnumValueOf(name);
}
