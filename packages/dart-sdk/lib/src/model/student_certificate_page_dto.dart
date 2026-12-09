//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/student_certificate_response_dto.dart';
import 'package:brightpath_api/src/model/student_record_page_meta_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'student_certificate_page_dto.g.dart';

/// StudentCertificatePageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class StudentCertificatePageDto
    implements
        Built<StudentCertificatePageDto, StudentCertificatePageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<StudentCertificateResponseDto> get data;

  @BuiltValueField(wireName: r'meta')
  StudentRecordPageMetaDto get meta;

  StudentCertificatePageDto._();

  factory StudentCertificatePageDto([
    void updates(StudentCertificatePageDtoBuilder b),
  ]) = _$StudentCertificatePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StudentCertificatePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentCertificatePageDto> get serializer =>
      _$StudentCertificatePageDtoSerializer();
}

class _$StudentCertificatePageDtoSerializer
    implements PrimitiveSerializer<StudentCertificatePageDto> {
  @override
  final Iterable<Type> types = const [
    StudentCertificatePageDto,
    _$StudentCertificatePageDto,
  ];

  @override
  final String wireName = r'StudentCertificatePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentCertificatePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(StudentCertificateResponseDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(StudentRecordPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StudentCertificatePageDto object, {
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
    required StudentCertificatePageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(StudentCertificateResponseDto),
                    ]),
                  )
                  as BuiltList<StudentCertificateResponseDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(StudentRecordPageMetaDto),
                  )
                  as StudentRecordPageMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StudentCertificatePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentCertificatePageDtoBuilder();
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
