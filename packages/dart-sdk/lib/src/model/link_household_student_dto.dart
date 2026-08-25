//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'link_household_student_dto.g.dart';

/// LinkHouseholdStudentDto
///
/// Properties:
/// * [studentId] - Student to link to the household
@BuiltValue()
abstract class LinkHouseholdStudentDto
    implements Built<LinkHouseholdStudentDto, LinkHouseholdStudentDtoBuilder> {
  /// Student to link to the household
  @BuiltValueField(wireName: r'studentId')
  String get studentId;

  LinkHouseholdStudentDto._();

  factory LinkHouseholdStudentDto([
    void updates(LinkHouseholdStudentDtoBuilder b),
  ]) = _$LinkHouseholdStudentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LinkHouseholdStudentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LinkHouseholdStudentDto> get serializer =>
      _$LinkHouseholdStudentDtoSerializer();
}

class _$LinkHouseholdStudentDtoSerializer
    implements PrimitiveSerializer<LinkHouseholdStudentDto> {
  @override
  final Iterable<Type> types = const [
    LinkHouseholdStudentDto,
    _$LinkHouseholdStudentDto,
  ];

  @override
  final String wireName = r'LinkHouseholdStudentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LinkHouseholdStudentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'studentId';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LinkHouseholdStudentDto object, {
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
    required LinkHouseholdStudentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'studentId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LinkHouseholdStudentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LinkHouseholdStudentDtoBuilder();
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
