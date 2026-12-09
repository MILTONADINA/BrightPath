//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'student_list_guardian_ref_dto.g.dart';

/// StudentListGuardianRefDto
///
/// Properties:
/// * [id]
/// * [firstName]
/// * [lastName]
/// * [phonePrimary]
@BuiltValue()
abstract class StudentListGuardianRefDto
    implements
        Built<StudentListGuardianRefDto, StudentListGuardianRefDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'first_name')
  String get firstName;

  @BuiltValueField(wireName: r'last_name')
  String get lastName;

  @BuiltValueField(wireName: r'phone_primary')
  String get phonePrimary;

  StudentListGuardianRefDto._();

  factory StudentListGuardianRefDto([
    void updates(StudentListGuardianRefDtoBuilder b),
  ]) = _$StudentListGuardianRefDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StudentListGuardianRefDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentListGuardianRefDto> get serializer =>
      _$StudentListGuardianRefDtoSerializer();
}

class _$StudentListGuardianRefDtoSerializer
    implements PrimitiveSerializer<StudentListGuardianRefDto> {
  @override
  final Iterable<Type> types = const [
    StudentListGuardianRefDto,
    _$StudentListGuardianRefDto,
  ];

  @override
  final String wireName = r'StudentListGuardianRefDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentListGuardianRefDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'first_name';
    yield serializers.serialize(
      object.firstName,
      specifiedType: const FullType(String),
    );
    yield r'last_name';
    yield serializers.serialize(
      object.lastName,
      specifiedType: const FullType(String),
    );
    yield r'phone_primary';
    yield serializers.serialize(
      object.phonePrimary,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StudentListGuardianRefDto object, {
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
    required StudentListGuardianRefDtoBuilder result,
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
        case r'first_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.firstName = valueDes;
          break;
        case r'last_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.lastName = valueDes;
          break;
        case r'phone_primary':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.phonePrimary = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StudentListGuardianRefDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentListGuardianRefDtoBuilder();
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
