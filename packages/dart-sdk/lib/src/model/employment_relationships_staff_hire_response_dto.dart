//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/employment_relationships_staff_hire_access_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_relationships_staff_hire_response_dto.g.dart';

/// EmploymentRelationshipsStaffHireResponseDto
///
/// Properties:
/// * [id]
/// * [access]
@BuiltValue()
abstract class EmploymentRelationshipsStaffHireResponseDto
    implements
        Built<
          EmploymentRelationshipsStaffHireResponseDto,
          EmploymentRelationshipsStaffHireResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'access')
  EmploymentRelationshipsStaffHireAccessDto get access;

  EmploymentRelationshipsStaffHireResponseDto._();

  factory EmploymentRelationshipsStaffHireResponseDto([
    void updates(EmploymentRelationshipsStaffHireResponseDtoBuilder b),
  ]) = _$EmploymentRelationshipsStaffHireResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentRelationshipsStaffHireResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentRelationshipsStaffHireResponseDto>
  get serializer => _$EmploymentRelationshipsStaffHireResponseDtoSerializer();
}

class _$EmploymentRelationshipsStaffHireResponseDtoSerializer
    implements
        PrimitiveSerializer<EmploymentRelationshipsStaffHireResponseDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentRelationshipsStaffHireResponseDto,
    _$EmploymentRelationshipsStaffHireResponseDto,
  ];

  @override
  final String wireName = r'EmploymentRelationshipsStaffHireResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentRelationshipsStaffHireResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'access';
    yield serializers.serialize(
      object.access,
      specifiedType: const FullType(EmploymentRelationshipsStaffHireAccessDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentRelationshipsStaffHireResponseDto object, {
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
    required EmploymentRelationshipsStaffHireResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'access':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
              EmploymentRelationshipsStaffHireAccessDto,
            ),
          ) as EmploymentRelationshipsStaffHireAccessDto;
          result.access.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentRelationshipsStaffHireResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentRelationshipsStaffHireResponseDtoBuilder();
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
