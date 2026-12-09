//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_ops_incident_actor_dto.g.dart';

/// SecurityOpsIncidentActorDto
///
/// Properties:
/// * [intentId]
/// * [principalId] - Principal in the same school
/// * [role]
/// * [action]
@BuiltValue()
abstract class SecurityOpsIncidentActorDto
    implements
        Built<SecurityOpsIncidentActorDto, SecurityOpsIncidentActorDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Principal in the same school
  @BuiltValueField(wireName: r'principal_id')
  String get principalId;

  @BuiltValueField(wireName: r'role')
  SecurityOpsIncidentActorDtoRoleEnum get role;
  // enum roleEnum {  handler,  reviewer,  };

  @BuiltValueField(wireName: r'action')
  SecurityOpsIncidentActorDtoActionEnum get action;
  // enum actionEnum {  add,  end,  };

  SecurityOpsIncidentActorDto._();

  factory SecurityOpsIncidentActorDto([
    void updates(SecurityOpsIncidentActorDtoBuilder b),
  ]) = _$SecurityOpsIncidentActorDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityOpsIncidentActorDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityOpsIncidentActorDto> get serializer =>
      _$SecurityOpsIncidentActorDtoSerializer();
}

class _$SecurityOpsIncidentActorDtoSerializer
    implements PrimitiveSerializer<SecurityOpsIncidentActorDto> {
  @override
  final Iterable<Type> types = const [
    SecurityOpsIncidentActorDto,
    _$SecurityOpsIncidentActorDto,
  ];

  @override
  final String wireName = r'SecurityOpsIncidentActorDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityOpsIncidentActorDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'principal_id';
    yield serializers.serialize(
      object.principalId,
      specifiedType: const FullType(String),
    );
    yield r'role';
    yield serializers.serialize(
      object.role,
      specifiedType: const FullType(SecurityOpsIncidentActorDtoRoleEnum),
    );
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(SecurityOpsIncidentActorDtoActionEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityOpsIncidentActorDto object, {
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
    required SecurityOpsIncidentActorDtoBuilder result,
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
        case r'principal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.principalId = valueDes;
          break;
        case r'role':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SecurityOpsIncidentActorDtoRoleEnum,
                    ),
                  )
                  as SecurityOpsIncidentActorDtoRoleEnum;
          result.role = valueDes;
          break;
        case r'action':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SecurityOpsIncidentActorDtoActionEnum,
                    ),
                  )
                  as SecurityOpsIncidentActorDtoActionEnum;
          result.action = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityOpsIncidentActorDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityOpsIncidentActorDtoBuilder();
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

class SecurityOpsIncidentActorDtoRoleEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'handler')
  static const SecurityOpsIncidentActorDtoRoleEnum handler =
      _$securityOpsIncidentActorDtoRoleEnum_handler;
  @BuiltValueEnumConst(wireName: r'reviewer')
  static const SecurityOpsIncidentActorDtoRoleEnum reviewer =
      _$securityOpsIncidentActorDtoRoleEnum_reviewer;

  static Serializer<SecurityOpsIncidentActorDtoRoleEnum> get serializer =>
      _$securityOpsIncidentActorDtoRoleEnumSerializer;

  const SecurityOpsIncidentActorDtoRoleEnum._(String name) : super(name);

  static BuiltSet<SecurityOpsIncidentActorDtoRoleEnum> get values =>
      _$securityOpsIncidentActorDtoRoleEnumValues;
  static SecurityOpsIncidentActorDtoRoleEnum valueOf(String name) =>
      _$securityOpsIncidentActorDtoRoleEnumValueOf(name);
}

class SecurityOpsIncidentActorDtoActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'add')
  static const SecurityOpsIncidentActorDtoActionEnum add =
      _$securityOpsIncidentActorDtoActionEnum_add;
  @BuiltValueEnumConst(wireName: r'end')
  static const SecurityOpsIncidentActorDtoActionEnum end =
      _$securityOpsIncidentActorDtoActionEnum_end;

  static Serializer<SecurityOpsIncidentActorDtoActionEnum> get serializer =>
      _$securityOpsIncidentActorDtoActionEnumSerializer;

  const SecurityOpsIncidentActorDtoActionEnum._(String name) : super(name);

  static BuiltSet<SecurityOpsIncidentActorDtoActionEnum> get values =>
      _$securityOpsIncidentActorDtoActionEnumValues;
  static SecurityOpsIncidentActorDtoActionEnum valueOf(String name) =>
      _$securityOpsIncidentActorDtoActionEnumValueOf(name);
}
