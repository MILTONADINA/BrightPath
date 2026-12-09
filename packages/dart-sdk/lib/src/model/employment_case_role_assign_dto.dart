//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_case_role_assign_dto.g.dart';

/// EmploymentCaseRoleAssignDto
///
/// Properties:
/// * [principalId] - User id of the principal who will hold the case role
/// * [role]
/// * [reason] - Why this person is assigned; stored only, never logged
/// * [intentId] - Client-generated intent id; a replay returns the same assignment
@BuiltValue()
abstract class EmploymentCaseRoleAssignDto
    implements
        Built<EmploymentCaseRoleAssignDto, EmploymentCaseRoleAssignDtoBuilder> {
  /// User id of the principal who will hold the case role
  @BuiltValueField(wireName: r'principal_id')
  String get principalId;

  @BuiltValueField(wireName: r'role')
  EmploymentCaseRoleAssignDtoRoleEnum get role;
  // enum roleEnum {  investigator,  finding_officer,  decision_maker,  appeal_reviewer,  };

  /// Why this person is assigned; stored only, never logged
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Client-generated intent id; a replay returns the same assignment
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  EmploymentCaseRoleAssignDto._();

  factory EmploymentCaseRoleAssignDto([
    void updates(EmploymentCaseRoleAssignDtoBuilder b),
  ]) = _$EmploymentCaseRoleAssignDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentCaseRoleAssignDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentCaseRoleAssignDto> get serializer =>
      _$EmploymentCaseRoleAssignDtoSerializer();
}

class _$EmploymentCaseRoleAssignDtoSerializer
    implements PrimitiveSerializer<EmploymentCaseRoleAssignDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentCaseRoleAssignDto,
    _$EmploymentCaseRoleAssignDto,
  ];

  @override
  final String wireName = r'EmploymentCaseRoleAssignDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentCaseRoleAssignDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'principal_id';
    yield serializers.serialize(
      object.principalId,
      specifiedType: const FullType(String),
    );
    yield r'role';
    yield serializers.serialize(
      object.role,
      specifiedType: const FullType(EmploymentCaseRoleAssignDtoRoleEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentCaseRoleAssignDto object, {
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
    required EmploymentCaseRoleAssignDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
                      EmploymentCaseRoleAssignDtoRoleEnum,
                    ),
                  )
                  as EmploymentCaseRoleAssignDtoRoleEnum;
          result.role = valueDes;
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
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentCaseRoleAssignDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentCaseRoleAssignDtoBuilder();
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

class EmploymentCaseRoleAssignDtoRoleEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'investigator')
  static const EmploymentCaseRoleAssignDtoRoleEnum investigator =
      _$employmentCaseRoleAssignDtoRoleEnum_investigator;
  @BuiltValueEnumConst(wireName: r'finding_officer')
  static const EmploymentCaseRoleAssignDtoRoleEnum findingOfficer =
      _$employmentCaseRoleAssignDtoRoleEnum_findingOfficer;
  @BuiltValueEnumConst(wireName: r'decision_maker')
  static const EmploymentCaseRoleAssignDtoRoleEnum decisionMaker =
      _$employmentCaseRoleAssignDtoRoleEnum_decisionMaker;
  @BuiltValueEnumConst(wireName: r'appeal_reviewer')
  static const EmploymentCaseRoleAssignDtoRoleEnum appealReviewer =
      _$employmentCaseRoleAssignDtoRoleEnum_appealReviewer;

  static Serializer<EmploymentCaseRoleAssignDtoRoleEnum> get serializer =>
      _$employmentCaseRoleAssignDtoRoleEnumSerializer;

  const EmploymentCaseRoleAssignDtoRoleEnum._(String name) : super(name);

  static BuiltSet<EmploymentCaseRoleAssignDtoRoleEnum> get values =>
      _$employmentCaseRoleAssignDtoRoleEnumValues;
  static EmploymentCaseRoleAssignDtoRoleEnum valueOf(String name) =>
      _$employmentCaseRoleAssignDtoRoleEnumValueOf(name);
}
