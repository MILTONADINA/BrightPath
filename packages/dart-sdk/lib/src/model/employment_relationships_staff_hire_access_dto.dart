//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_relationships_staff_hire_access_dto.g.dart';

/// EmploymentRelationshipsStaffHireAccessDto
///
/// Properties:
/// * [granted]
/// * [grantsCreated]
/// * [requestedRole]
/// * [proposalPersisted] - No proposal table exists yet; the requested role is not stored
/// * [grantOperation]
@BuiltValue()
abstract class EmploymentRelationshipsStaffHireAccessDto
    implements
        Built<
          EmploymentRelationshipsStaffHireAccessDto,
          EmploymentRelationshipsStaffHireAccessDtoBuilder
        > {
  @BuiltValueField(wireName: r'granted')
  bool get granted;

  @BuiltValueField(wireName: r'grants_created')
  EmploymentRelationshipsStaffHireAccessDtoGrantsCreatedEnum get grantsCreated;
  // enum grantsCreatedEnum {  0,  };

  @BuiltValueField(wireName: r'requested_role')
  String? get requestedRole;

  /// No proposal table exists yet; the requested role is not stored
  @BuiltValueField(wireName: r'proposal_persisted')
  bool get proposalPersisted;

  @BuiltValueField(wireName: r'grant_operation')
  String get grantOperation;

  EmploymentRelationshipsStaffHireAccessDto._();

  factory EmploymentRelationshipsStaffHireAccessDto([
    void updates(EmploymentRelationshipsStaffHireAccessDtoBuilder b),
  ]) = _$EmploymentRelationshipsStaffHireAccessDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentRelationshipsStaffHireAccessDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentRelationshipsStaffHireAccessDto> get serializer =>
      _$EmploymentRelationshipsStaffHireAccessDtoSerializer();
}

class _$EmploymentRelationshipsStaffHireAccessDtoSerializer
    implements PrimitiveSerializer<EmploymentRelationshipsStaffHireAccessDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentRelationshipsStaffHireAccessDto,
    _$EmploymentRelationshipsStaffHireAccessDto,
  ];

  @override
  final String wireName = r'EmploymentRelationshipsStaffHireAccessDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentRelationshipsStaffHireAccessDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'granted';
    yield serializers.serialize(
      object.granted,
      specifiedType: const FullType(bool),
    );
    yield r'grants_created';
    yield serializers.serialize(
      object.grantsCreated,
      specifiedType: const FullType(
        EmploymentRelationshipsStaffHireAccessDtoGrantsCreatedEnum,
      ),
    );
    yield r'requested_role';
    yield object.requestedRole == null
        ? null
        : serializers.serialize(
            object.requestedRole,
            specifiedType: const FullType.nullable(String),
          );
    yield r'proposal_persisted';
    yield serializers.serialize(
      object.proposalPersisted,
      specifiedType: const FullType(bool),
    );
    yield r'grant_operation';
    yield serializers.serialize(
      object.grantOperation,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentRelationshipsStaffHireAccessDto object, {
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
    required EmploymentRelationshipsStaffHireAccessDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'granted':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.granted = valueDes;
          break;
        case r'grants_created':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EmploymentRelationshipsStaffHireAccessDtoGrantsCreatedEnum,
                    ),
                  )
                  as EmploymentRelationshipsStaffHireAccessDtoGrantsCreatedEnum;
          result.grantsCreated = valueDes;
          break;
        case r'requested_role':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.requestedRole = valueDes;
          break;
        case r'proposal_persisted':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.proposalPersisted = valueDes;
          break;
        case r'grant_operation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.grantOperation = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentRelationshipsStaffHireAccessDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentRelationshipsStaffHireAccessDtoBuilder();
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

class EmploymentRelationshipsStaffHireAccessDtoGrantsCreatedEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'0')
  static const EmploymentRelationshipsStaffHireAccessDtoGrantsCreatedEnum n0 =
      _$employmentRelationshipsStaffHireAccessDtoGrantsCreatedEnum_n0;

  static Serializer<EmploymentRelationshipsStaffHireAccessDtoGrantsCreatedEnum>
  get serializer =>
      _$employmentRelationshipsStaffHireAccessDtoGrantsCreatedEnumSerializer;

  const EmploymentRelationshipsStaffHireAccessDtoGrantsCreatedEnum._(
    String name,
  ) : super(name);

  static BuiltSet<EmploymentRelationshipsStaffHireAccessDtoGrantsCreatedEnum>
  get values =>
      _$employmentRelationshipsStaffHireAccessDtoGrantsCreatedEnumValues;
  static EmploymentRelationshipsStaffHireAccessDtoGrantsCreatedEnum valueOf(
    String name,
  ) =>
      _$employmentRelationshipsStaffHireAccessDtoGrantsCreatedEnumValueOf(name);
}
