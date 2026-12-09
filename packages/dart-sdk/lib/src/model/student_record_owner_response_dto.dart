//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'student_record_owner_response_dto.g.dart';

/// StudentRecordOwnerResponseDto
///
/// Properties:
/// * [firstName]
/// * [lastName]
/// * [admissionNumber]
@BuiltValue()
abstract class StudentRecordOwnerResponseDto
    implements
        Built<
          StudentRecordOwnerResponseDto,
          StudentRecordOwnerResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'first_name')
  String get firstName;

  @BuiltValueField(wireName: r'last_name')
  String get lastName;

  @BuiltValueField(wireName: r'admission_number')
  String get admissionNumber;

  StudentRecordOwnerResponseDto._();

  factory StudentRecordOwnerResponseDto([
    void updates(StudentRecordOwnerResponseDtoBuilder b),
  ]) = _$StudentRecordOwnerResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StudentRecordOwnerResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentRecordOwnerResponseDto> get serializer =>
      _$StudentRecordOwnerResponseDtoSerializer();
}

class _$StudentRecordOwnerResponseDtoSerializer
    implements PrimitiveSerializer<StudentRecordOwnerResponseDto> {
  @override
  final Iterable<Type> types = const [
    StudentRecordOwnerResponseDto,
    _$StudentRecordOwnerResponseDto,
  ];

  @override
  final String wireName = r'StudentRecordOwnerResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentRecordOwnerResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    yield r'admission_number';
    yield serializers.serialize(
      object.admissionNumber,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StudentRecordOwnerResponseDto object, {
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
    required StudentRecordOwnerResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
        case r'admission_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.admissionNumber = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StudentRecordOwnerResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentRecordOwnerResponseDtoBuilder();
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
