//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_case_role_result_dto.g.dart';

/// EmploymentCaseRoleResultDto
///
/// Properties:
/// * [id]
/// * [complaintId]
/// * [principalId]
/// * [role]
/// * [createdAt]
/// * [revokedAt]
@BuiltValue()
abstract class EmploymentCaseRoleResultDto
    implements
        Built<EmploymentCaseRoleResultDto, EmploymentCaseRoleResultDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'complaint_id')
  String get complaintId;

  @BuiltValueField(wireName: r'principal_id')
  String get principalId;

  @BuiltValueField(wireName: r'role')
  EmploymentCaseRoleResultDtoRoleEnum get role;
  // enum roleEnum {  investigator,  finding_officer,  decision_maker,  appeal_reviewer,  };

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'revoked_at')
  DateTime? get revokedAt;

  EmploymentCaseRoleResultDto._();

  factory EmploymentCaseRoleResultDto([
    void updates(EmploymentCaseRoleResultDtoBuilder b),
  ]) = _$EmploymentCaseRoleResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentCaseRoleResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentCaseRoleResultDto> get serializer =>
      _$EmploymentCaseRoleResultDtoSerializer();
}

class _$EmploymentCaseRoleResultDtoSerializer
    implements PrimitiveSerializer<EmploymentCaseRoleResultDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentCaseRoleResultDto,
    _$EmploymentCaseRoleResultDto,
  ];

  @override
  final String wireName = r'EmploymentCaseRoleResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentCaseRoleResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'complaint_id';
    yield serializers.serialize(
      object.complaintId,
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
      specifiedType: const FullType(EmploymentCaseRoleResultDtoRoleEnum),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'revoked_at';
    yield object.revokedAt == null
        ? null
        : serializers.serialize(
            object.revokedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentCaseRoleResultDto object, {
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
    required EmploymentCaseRoleResultDtoBuilder result,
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
        case r'complaint_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.complaintId = valueDes;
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
                      EmploymentCaseRoleResultDtoRoleEnum,
                    ),
                  )
                  as EmploymentCaseRoleResultDtoRoleEnum;
          result.role = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentCaseRoleResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentCaseRoleResultDtoBuilder();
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

class EmploymentCaseRoleResultDtoRoleEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'investigator')
  static const EmploymentCaseRoleResultDtoRoleEnum investigator =
      _$employmentCaseRoleResultDtoRoleEnum_investigator;
  @BuiltValueEnumConst(wireName: r'finding_officer')
  static const EmploymentCaseRoleResultDtoRoleEnum findingOfficer =
      _$employmentCaseRoleResultDtoRoleEnum_findingOfficer;
  @BuiltValueEnumConst(wireName: r'decision_maker')
  static const EmploymentCaseRoleResultDtoRoleEnum decisionMaker =
      _$employmentCaseRoleResultDtoRoleEnum_decisionMaker;
  @BuiltValueEnumConst(wireName: r'appeal_reviewer')
  static const EmploymentCaseRoleResultDtoRoleEnum appealReviewer =
      _$employmentCaseRoleResultDtoRoleEnum_appealReviewer;

  static Serializer<EmploymentCaseRoleResultDtoRoleEnum> get serializer =>
      _$employmentCaseRoleResultDtoRoleEnumSerializer;

  const EmploymentCaseRoleResultDtoRoleEnum._(String name) : super(name);

  static BuiltSet<EmploymentCaseRoleResultDtoRoleEnum> get values =>
      _$employmentCaseRoleResultDtoRoleEnumValues;
  static EmploymentCaseRoleResultDtoRoleEnum valueOf(String name) =>
      _$employmentCaseRoleResultDtoRoleEnumValueOf(name);
}
