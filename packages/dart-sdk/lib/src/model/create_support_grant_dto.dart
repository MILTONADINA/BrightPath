//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_support_grant_dto.g.dart';

/// CreateSupportGrantDto
///
/// Properties:
/// * [intentId] - Client idempotency key
/// * [studentId]
/// * [granteeId] - The one user the grant is for
/// * [purpose] - Only the support_plan_delivery purpose exists for this grant
/// * [expiresAt] - Grant expiry (after now)
@BuiltValue()
abstract class CreateSupportGrantDto
    implements Built<CreateSupportGrantDto, CreateSupportGrantDtoBuilder> {
  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// The one user the grant is for
  @BuiltValueField(wireName: r'grantee_id')
  String get granteeId;

  /// Only the support_plan_delivery purpose exists for this grant
  @BuiltValueField(wireName: r'purpose')
  CreateSupportGrantDtoPurposeEnum get purpose;
  // enum purposeEnum {  support_plan_delivery,  };

  /// Grant expiry (after now)
  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  CreateSupportGrantDto._();

  factory CreateSupportGrantDto([
    void updates(CreateSupportGrantDtoBuilder b),
  ]) = _$CreateSupportGrantDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateSupportGrantDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateSupportGrantDto> get serializer =>
      _$CreateSupportGrantDtoSerializer();
}

class _$CreateSupportGrantDtoSerializer
    implements PrimitiveSerializer<CreateSupportGrantDto> {
  @override
  final Iterable<Type> types = const [
    CreateSupportGrantDto,
    _$CreateSupportGrantDto,
  ];

  @override
  final String wireName = r'CreateSupportGrantDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateSupportGrantDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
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
      specifiedType: const FullType(CreateSupportGrantDtoPurposeEnum),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateSupportGrantDto object, {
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
    required CreateSupportGrantDtoBuilder result,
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
                      CreateSupportGrantDtoPurposeEnum,
                    ),
                  )
                  as CreateSupportGrantDtoPurposeEnum;
          result.purpose = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateSupportGrantDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateSupportGrantDtoBuilder();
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

class CreateSupportGrantDtoPurposeEnum extends EnumClass {
  /// Only the support_plan_delivery purpose exists for this grant
  @BuiltValueEnumConst(wireName: r'support_plan_delivery')
  static const CreateSupportGrantDtoPurposeEnum supportPlanDelivery =
      _$createSupportGrantDtoPurposeEnum_supportPlanDelivery;

  static Serializer<CreateSupportGrantDtoPurposeEnum> get serializer =>
      _$createSupportGrantDtoPurposeEnumSerializer;

  const CreateSupportGrantDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<CreateSupportGrantDtoPurposeEnum> get values =>
      _$createSupportGrantDtoPurposeEnumValues;
  static CreateSupportGrantDtoPurposeEnum valueOf(String name) =>
      _$createSupportGrantDtoPurposeEnumValueOf(name);
}
