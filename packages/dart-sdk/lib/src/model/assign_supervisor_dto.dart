//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assign_supervisor_dto.g.dart';

/// AssignSupervisorDto
///
/// Properties:
/// * [intentId] - Idempotency key
/// * [supervisorId] - Staff member proposed as supervisor
/// * [role] - Role being assigned
/// * [proposalVersion] - Proposal version the approval examined (must be current)
/// * [reason] - Reason recorded with the assignment
@BuiltValue()
abstract class AssignSupervisorDto
    implements Built<AssignSupervisorDto, AssignSupervisorDtoBuilder> {
  /// Idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Staff member proposed as supervisor
  @BuiltValueField(wireName: r'supervisor_id')
  String get supervisorId;

  /// Role being assigned
  @BuiltValueField(wireName: r'role')
  AssignSupervisorDtoRoleEnum get role;
  // enum roleEnum {  supervisor,  co_supervisor,  };

  /// Proposal version the approval examined (must be current)
  @BuiltValueField(wireName: r'proposal_version')
  num get proposalVersion;

  /// Reason recorded with the assignment
  @BuiltValueField(wireName: r'reason')
  String get reason;

  AssignSupervisorDto._();

  factory AssignSupervisorDto([void updates(AssignSupervisorDtoBuilder b)]) =
      _$AssignSupervisorDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssignSupervisorDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssignSupervisorDto> get serializer =>
      _$AssignSupervisorDtoSerializer();
}

class _$AssignSupervisorDtoSerializer
    implements PrimitiveSerializer<AssignSupervisorDto> {
  @override
  final Iterable<Type> types = const [
    AssignSupervisorDto,
    _$AssignSupervisorDto,
  ];

  @override
  final String wireName = r'AssignSupervisorDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssignSupervisorDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'supervisor_id';
    yield serializers.serialize(
      object.supervisorId,
      specifiedType: const FullType(String),
    );
    yield r'role';
    yield serializers.serialize(
      object.role,
      specifiedType: const FullType(AssignSupervisorDtoRoleEnum),
    );
    yield r'proposal_version';
    yield serializers.serialize(
      object.proposalVersion,
      specifiedType: const FullType(num),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssignSupervisorDto object, {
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
    required AssignSupervisorDtoBuilder result,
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
        case r'supervisor_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.supervisorId = valueDes;
          break;
        case r'role':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AssignSupervisorDtoRoleEnum),
                  )
                  as AssignSupervisorDtoRoleEnum;
          result.role = valueDes;
          break;
        case r'proposal_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.proposalVersion = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
  AssignSupervisorDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssignSupervisorDtoBuilder();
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

class AssignSupervisorDtoRoleEnum extends EnumClass {
  /// Role being assigned
  @BuiltValueEnumConst(wireName: r'supervisor')
  static const AssignSupervisorDtoRoleEnum supervisor =
      _$assignSupervisorDtoRoleEnum_supervisor;

  /// Role being assigned
  @BuiltValueEnumConst(wireName: r'co_supervisor')
  static const AssignSupervisorDtoRoleEnum coSupervisor =
      _$assignSupervisorDtoRoleEnum_coSupervisor;

  static Serializer<AssignSupervisorDtoRoleEnum> get serializer =>
      _$assignSupervisorDtoRoleEnumSerializer;

  const AssignSupervisorDtoRoleEnum._(String name) : super(name);

  static BuiltSet<AssignSupervisorDtoRoleEnum> get values =>
      _$assignSupervisorDtoRoleEnumValues;
  static AssignSupervisorDtoRoleEnum valueOf(String name) =>
      _$assignSupervisorDtoRoleEnumValueOf(name);
}
