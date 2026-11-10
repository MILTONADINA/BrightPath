//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_membership_batch_row_dto.g.dart';

/// CreateMembershipBatchRowDto
///
/// Properties:
/// * [intentId] - Client-generated UUID for this membership. Resend the same value to resume a batch without a duplicate membership.
/// * [studentId] - Existing learner of the caller school
/// * [classSectionId] - Class section of the caller school
/// * [academicYearId] - Academic period (academic year) of the membership
@BuiltValue()
abstract class CreateMembershipBatchRowDto
    implements
        Built<CreateMembershipBatchRowDto, CreateMembershipBatchRowDtoBuilder> {
  /// Client-generated UUID for this membership. Resend the same value to resume a batch without a duplicate membership.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Existing learner of the caller school
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Class section of the caller school
  @BuiltValueField(wireName: r'class_section_id')
  String get classSectionId;

  /// Academic period (academic year) of the membership
  @BuiltValueField(wireName: r'academic_year_id')
  String get academicYearId;

  CreateMembershipBatchRowDto._();

  factory CreateMembershipBatchRowDto([
    void updates(CreateMembershipBatchRowDtoBuilder b),
  ]) = _$CreateMembershipBatchRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateMembershipBatchRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateMembershipBatchRowDto> get serializer =>
      _$CreateMembershipBatchRowDtoSerializer();
}

class _$CreateMembershipBatchRowDtoSerializer
    implements PrimitiveSerializer<CreateMembershipBatchRowDto> {
  @override
  final Iterable<Type> types = const [
    CreateMembershipBatchRowDto,
    _$CreateMembershipBatchRowDto,
  ];

  @override
  final String wireName = r'CreateMembershipBatchRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateMembershipBatchRowDto object, {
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
    yield r'class_section_id';
    yield serializers.serialize(
      object.classSectionId,
      specifiedType: const FullType(String),
    );
    yield r'academic_year_id';
    yield serializers.serialize(
      object.academicYearId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateMembershipBatchRowDto object, {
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
    required CreateMembershipBatchRowDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'student_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.studentId = valueDes;
          break;
        case r'class_section_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.classSectionId = valueDes;
          break;
        case r'academic_year_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.academicYearId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateMembershipBatchRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateMembershipBatchRowDtoBuilder();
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
