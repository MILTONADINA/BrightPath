//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/academic_cursor_page_meta_dto.dart';
import 'package:brightpath_api/src/model/program_enrollment_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'program_enrollments_page_response_dto.g.dart';

/// ProgramEnrollmentsPageResponseDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class ProgramEnrollmentsPageResponseDto
    implements
        Built<
          ProgramEnrollmentsPageResponseDto,
          ProgramEnrollmentsPageResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<ProgramEnrollmentRowDto> get data;

  @BuiltValueField(wireName: r'meta')
  AcademicCursorPageMetaDto get meta;

  ProgramEnrollmentsPageResponseDto._();

  factory ProgramEnrollmentsPageResponseDto([
    void updates(ProgramEnrollmentsPageResponseDtoBuilder b),
  ]) = _$ProgramEnrollmentsPageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProgramEnrollmentsPageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProgramEnrollmentsPageResponseDto> get serializer =>
      _$ProgramEnrollmentsPageResponseDtoSerializer();
}

class _$ProgramEnrollmentsPageResponseDtoSerializer
    implements PrimitiveSerializer<ProgramEnrollmentsPageResponseDto> {
  @override
  final Iterable<Type> types = const [
    ProgramEnrollmentsPageResponseDto,
    _$ProgramEnrollmentsPageResponseDto,
  ];

  @override
  final String wireName = r'ProgramEnrollmentsPageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProgramEnrollmentsPageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(ProgramEnrollmentRowDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(AcademicCursorPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProgramEnrollmentsPageResponseDto object, {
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
    required ProgramEnrollmentsPageResponseDtoBuilder result,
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
                      FullType(ProgramEnrollmentRowDto),
                    ]),
                  )
                  as BuiltList<ProgramEnrollmentRowDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AcademicCursorPageMetaDto),
                  )
                  as AcademicCursorPageMetaDto;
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
  ProgramEnrollmentsPageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProgramEnrollmentsPageResponseDtoBuilder();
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
