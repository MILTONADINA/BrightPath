//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_keys_rotation_dto.g.dart';

/// SecurityKeysRotationDto
///
/// Properties:
/// * [id]
/// * [purpose]
/// * [requestedKeyId]
/// * [status]
/// * [requestedAt]
/// * [approvedAt]
@BuiltValue()
abstract class SecurityKeysRotationDto
    implements Built<SecurityKeysRotationDto, SecurityKeysRotationDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'purpose')
  SecurityKeysRotationDtoPurposeEnum get purpose;
  // enum purposeEnum {  FIELD_ENCRYPTION,  BFF_SESSION_CUSTODY,  PASSKEY_MATERIAL,  CURSOR_SIGNING,  TOKEN_SIGNING,  AUDIT_CHECKPOINT,  BLIND_INDEX,  };

  @BuiltValueField(wireName: r'requested_key_id')
  String get requestedKeyId;

  @BuiltValueField(wireName: r'status')
  SecurityKeysRotationDtoStatusEnum get status;
  // enum statusEnum {  PENDING_APPROVAL,  APPLIED,  EXPIRED,  };

  @BuiltValueField(wireName: r'requested_at')
  String get requestedAt;

  @BuiltValueField(wireName: r'approved_at')
  String? get approvedAt;

  SecurityKeysRotationDto._();

  factory SecurityKeysRotationDto([
    void updates(SecurityKeysRotationDtoBuilder b),
  ]) = _$SecurityKeysRotationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityKeysRotationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityKeysRotationDto> get serializer =>
      _$SecurityKeysRotationDtoSerializer();
}

class _$SecurityKeysRotationDtoSerializer
    implements PrimitiveSerializer<SecurityKeysRotationDto> {
  @override
  final Iterable<Type> types = const [
    SecurityKeysRotationDto,
    _$SecurityKeysRotationDto,
  ];

  @override
  final String wireName = r'SecurityKeysRotationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityKeysRotationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(SecurityKeysRotationDtoPurposeEnum),
    );
    yield r'requested_key_id';
    yield serializers.serialize(
      object.requestedKeyId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(SecurityKeysRotationDtoStatusEnum),
    );
    yield r'requested_at';
    yield serializers.serialize(
      object.requestedAt,
      specifiedType: const FullType(String),
    );
    yield r'approved_at';
    yield object.approvedAt == null
        ? null
        : serializers.serialize(
            object.approvedAt,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityKeysRotationDto object, {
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
    required SecurityKeysRotationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SecurityKeysRotationDtoPurposeEnum,
                    ),
                  )
                  as SecurityKeysRotationDtoPurposeEnum;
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SecurityKeysRotationDtoStatusEnum,
                    ),
                  )
                  as SecurityKeysRotationDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'requested_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requestedAt = valueDes;
          break;
        case r'approved_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.approvedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityKeysRotationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityKeysRotationDtoBuilder();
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

class SecurityKeysRotationDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'FIELD_ENCRYPTION')
  static const SecurityKeysRotationDtoPurposeEnum FIELD_ENCRYPTION =
      _$securityKeysRotationDtoPurposeEnum_FIELD_ENCRYPTION;
  @BuiltValueEnumConst(wireName: r'BFF_SESSION_CUSTODY')
  static const SecurityKeysRotationDtoPurposeEnum BFF_SESSION_CUSTODY =
      _$securityKeysRotationDtoPurposeEnum_BFF_SESSION_CUSTODY;
  @BuiltValueEnumConst(wireName: r'PASSKEY_MATERIAL')
  static const SecurityKeysRotationDtoPurposeEnum PASSKEY_MATERIAL =
      _$securityKeysRotationDtoPurposeEnum_PASSKEY_MATERIAL;
  @BuiltValueEnumConst(wireName: r'CURSOR_SIGNING')
  static const SecurityKeysRotationDtoPurposeEnum CURSOR_SIGNING =
      _$securityKeysRotationDtoPurposeEnum_CURSOR_SIGNING;
  @BuiltValueEnumConst(wireName: r'TOKEN_SIGNING')
  static const SecurityKeysRotationDtoPurposeEnum TOKEN_SIGNING =
      _$securityKeysRotationDtoPurposeEnum_TOKEN_SIGNING;
  @BuiltValueEnumConst(wireName: r'AUDIT_CHECKPOINT')
  static const SecurityKeysRotationDtoPurposeEnum AUDIT_CHECKPOINT =
      _$securityKeysRotationDtoPurposeEnum_AUDIT_CHECKPOINT;
  @BuiltValueEnumConst(wireName: r'BLIND_INDEX')
  static const SecurityKeysRotationDtoPurposeEnum BLIND_INDEX =
      _$securityKeysRotationDtoPurposeEnum_BLIND_INDEX;

  static Serializer<SecurityKeysRotationDtoPurposeEnum> get serializer =>
      _$securityKeysRotationDtoPurposeEnumSerializer;

  const SecurityKeysRotationDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<SecurityKeysRotationDtoPurposeEnum> get values =>
      _$securityKeysRotationDtoPurposeEnumValues;
  static SecurityKeysRotationDtoPurposeEnum valueOf(String name) =>
      _$securityKeysRotationDtoPurposeEnumValueOf(name);
}

class SecurityKeysRotationDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PENDING_APPROVAL')
  static const SecurityKeysRotationDtoStatusEnum PENDING_APPROVAL =
      _$securityKeysRotationDtoStatusEnum_PENDING_APPROVAL;
  @BuiltValueEnumConst(wireName: r'APPLIED')
  static const SecurityKeysRotationDtoStatusEnum APPLIED =
      _$securityKeysRotationDtoStatusEnum_APPLIED;
  @BuiltValueEnumConst(wireName: r'EXPIRED')
  static const SecurityKeysRotationDtoStatusEnum EXPIRED =
      _$securityKeysRotationDtoStatusEnum_EXPIRED;

  static Serializer<SecurityKeysRotationDtoStatusEnum> get serializer =>
      _$securityKeysRotationDtoStatusEnumSerializer;

  const SecurityKeysRotationDtoStatusEnum._(String name) : super(name);

  static BuiltSet<SecurityKeysRotationDtoStatusEnum> get values =>
      _$securityKeysRotationDtoStatusEnumValues;
  static SecurityKeysRotationDtoStatusEnum valueOf(String name) =>
      _$securityKeysRotationDtoStatusEnumValueOf(name);
}
