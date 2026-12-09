//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'support_grant_row_response_dto.g.dart';

/// SupportGrantRowResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [studentId]
/// * [granteeId]
/// * [purpose]
/// * [intentId]
/// * [expiresAt]
/// * [revokedAt]
/// * [grantedBy]
/// * [grantedAt]
@BuiltValue()
abstract class SupportGrantRowResponseDto
    implements
        Built<SupportGrantRowResponseDto, SupportGrantRowResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'grantee_id')
  String get granteeId;

  @BuiltValueField(wireName: r'purpose')
  SupportGrantRowResponseDtoPurposeEnum get purpose;
  // enum purposeEnum {  support_plan_delivery,  };

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  @BuiltValueField(wireName: r'revoked_at')
  DateTime? get revokedAt;

  @BuiltValueField(wireName: r'granted_by')
  String get grantedBy;

  @BuiltValueField(wireName: r'granted_at')
  DateTime get grantedAt;

  SupportGrantRowResponseDto._();

  factory SupportGrantRowResponseDto([
    void updates(SupportGrantRowResponseDtoBuilder b),
  ]) = _$SupportGrantRowResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SupportGrantRowResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SupportGrantRowResponseDto> get serializer =>
      _$SupportGrantRowResponseDtoSerializer();
}

class _$SupportGrantRowResponseDtoSerializer
    implements PrimitiveSerializer<SupportGrantRowResponseDto> {
  @override
  final Iterable<Type> types = const [
    SupportGrantRowResponseDto,
    _$SupportGrantRowResponseDto,
  ];

  @override
  final String wireName = r'SupportGrantRowResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SupportGrantRowResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'grantee_id';
    yield serializers.serialize(
      object.granteeId,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(SupportGrantRowResponseDtoPurposeEnum),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'revoked_at';
    yield object.revokedAt == null
        ? null
        : serializers.serialize(
            object.revokedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'granted_by';
    yield serializers.serialize(
      object.grantedBy,
      specifiedType: const FullType(String),
    );
    yield r'granted_at';
    yield serializers.serialize(
      object.grantedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SupportGrantRowResponseDto object, {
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
    required SupportGrantRowResponseDtoBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'grantee_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.granteeId = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SupportGrantRowResponseDtoPurposeEnum,
                    ),
                  )
                  as SupportGrantRowResponseDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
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
        case r'revoked_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.revokedAt = valueDes;
          break;
        case r'granted_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.grantedBy = valueDes;
          break;
        case r'granted_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.grantedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SupportGrantRowResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SupportGrantRowResponseDtoBuilder();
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

class SupportGrantRowResponseDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'support_plan_delivery')
  static const SupportGrantRowResponseDtoPurposeEnum supportPlanDelivery =
      _$supportGrantRowResponseDtoPurposeEnum_supportPlanDelivery;

  static Serializer<SupportGrantRowResponseDtoPurposeEnum> get serializer =>
      _$supportGrantRowResponseDtoPurposeEnumSerializer;

  const SupportGrantRowResponseDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<SupportGrantRowResponseDtoPurposeEnum> get values =>
      _$supportGrantRowResponseDtoPurposeEnumValues;
  static SupportGrantRowResponseDtoPurposeEnum valueOf(String name) =>
      _$supportGrantRowResponseDtoPurposeEnumValueOf(name);
}
