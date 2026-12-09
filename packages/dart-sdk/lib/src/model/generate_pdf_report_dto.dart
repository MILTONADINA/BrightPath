//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'generate_pdf_report_dto.g.dart';

/// GeneratePdfReportDto
///
/// Properties:
/// * [termId] - Term ID
/// * [classId] - Class ID (optional filter)
/// * [courseId] - Course/subject ID (optional filter)
@BuiltValue()
abstract class GeneratePdfReportDto
    implements Built<GeneratePdfReportDto, GeneratePdfReportDtoBuilder> {
  /// Term ID
  @BuiltValueField(wireName: r'term_id')
  String get termId;

  /// Class ID (optional filter)
  @BuiltValueField(wireName: r'class_id')
  String? get classId;

  /// Course/subject ID (optional filter)
  @BuiltValueField(wireName: r'course_id')
  String? get courseId;

  GeneratePdfReportDto._();

  factory GeneratePdfReportDto([void updates(GeneratePdfReportDtoBuilder b)]) =
      _$GeneratePdfReportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GeneratePdfReportDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GeneratePdfReportDto> get serializer =>
      _$GeneratePdfReportDtoSerializer();
}

class _$GeneratePdfReportDtoSerializer
    implements PrimitiveSerializer<GeneratePdfReportDto> {
  @override
  final Iterable<Type> types = const [
    GeneratePdfReportDto,
    _$GeneratePdfReportDto,
  ];

  @override
  final String wireName = r'GeneratePdfReportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GeneratePdfReportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'term_id';
    yield serializers.serialize(
      object.termId,
      specifiedType: const FullType(String),
    );
    if (object.classId != null) {
      yield r'class_id';
      yield serializers.serialize(
        object.classId,
        specifiedType: const FullType(String),
      );
    }
    if (object.courseId != null) {
      yield r'course_id';
      yield serializers.serialize(
        object.courseId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    GeneratePdfReportDto object, {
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
    required GeneratePdfReportDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'term_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.termId = valueDes;
          break;
        case r'class_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classId = valueDes;
          break;
        case r'course_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.courseId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GeneratePdfReportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GeneratePdfReportDtoBuilder();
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
