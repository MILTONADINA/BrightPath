//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'counseling_session_student_ref_dto.g.dart';

/// CounselingSessionStudentRefDto
///
/// Properties:
/// * [firstName]
/// * [lastName]
/// * [admissionNumber]
@BuiltValue()
abstract class CounselingSessionStudentRefDto
    implements
        Built<
          CounselingSessionStudentRefDto,
          CounselingSessionStudentRefDtoBuilder
        > {
  @BuiltValueField(wireName: r'first_name')
  String get firstName;

  @BuiltValueField(wireName: r'last_name')
  String get lastName;

  @BuiltValueField(wireName: r'admission_number')
  String get admissionNumber;

  CounselingSessionStudentRefDto._();

  factory CounselingSessionStudentRefDto([
    void updates(CounselingSessionStudentRefDtoBuilder b),
  ]) = _$CounselingSessionStudentRefDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CounselingSessionStudentRefDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CounselingSessionStudentRefDto> get serializer =>
      _$CounselingSessionStudentRefDtoSerializer();
}

class _$CounselingSessionStudentRefDtoSerializer
    implements PrimitiveSerializer<CounselingSessionStudentRefDto> {
  @override
  final Iterable<Type> types = const [
    CounselingSessionStudentRefDto,
    _$CounselingSessionStudentRefDto,
  ];

  @override
  final String wireName = r'CounselingSessionStudentRefDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CounselingSessionStudentRefDto object, {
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
    CounselingSessionStudentRefDto object, {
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
    required CounselingSessionStudentRefDtoBuilder result,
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
  CounselingSessionStudentRefDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CounselingSessionStudentRefDtoBuilder();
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
