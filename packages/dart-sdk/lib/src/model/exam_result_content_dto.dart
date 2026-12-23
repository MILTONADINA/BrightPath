//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'exam_result_content_dto.g.dart';

/// ExamResultContentDto
///
/// Properties:
/// * [action]
/// * [studentId]
/// * [subjectId]
/// * [year]
/// * [meanScore]
/// * [grade]
/// * [points]
/// * [stream]
@BuiltValue()
abstract class ExamResultContentDto
    implements Built<ExamResultContentDto, ExamResultContentDtoBuilder> {
  @BuiltValueField(wireName: r'action')
  ExamResultContentDtoActionEnum get action;
  // enum actionEnum {  RECORD,  WITHDRAW,  };

  @BuiltValueField(wireName: r'studentId')
  String get studentId;

  @BuiltValueField(wireName: r'subjectId')
  String get subjectId;

  @BuiltValueField(wireName: r'year')
  num get year;

  @BuiltValueField(wireName: r'meanScore')
  num? get meanScore;

  @BuiltValueField(wireName: r'grade')
  String? get grade;

  @BuiltValueField(wireName: r'points')
  num? get points;

  @BuiltValueField(wireName: r'stream')
  String? get stream;

  ExamResultContentDto._();

  factory ExamResultContentDto([void updates(ExamResultContentDtoBuilder b)]) =
      _$ExamResultContentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ExamResultContentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ExamResultContentDto> get serializer =>
      _$ExamResultContentDtoSerializer();
}

class _$ExamResultContentDtoSerializer
    implements PrimitiveSerializer<ExamResultContentDto> {
  @override
  final Iterable<Type> types = const [
    ExamResultContentDto,
    _$ExamResultContentDto
  ];

  @override
  final String wireName = r'ExamResultContentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ExamResultContentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(ExamResultContentDtoActionEnum),
    );
    yield r'studentId';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'subjectId';
    yield serializers.serialize(
      object.subjectId,
      specifiedType: const FullType(String),
    );
    yield r'year';
    yield serializers.serialize(
      object.year,
      specifiedType: const FullType(num),
    );
    yield r'meanScore';
    yield object.meanScore == null
        ? null
        : serializers.serialize(
            object.meanScore,
            specifiedType: const FullType.nullable(num),
          );
    yield r'grade';
    yield object.grade == null
        ? null
        : serializers.serialize(
            object.grade,
            specifiedType: const FullType.nullable(String),
          );
    yield r'points';
    yield object.points == null
        ? null
        : serializers.serialize(
            object.points,
            specifiedType: const FullType.nullable(num),
          );
    yield r'stream';
    yield object.stream == null
        ? null
        : serializers.serialize(
            object.stream,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ExamResultContentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required ExamResultContentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'action':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(ExamResultContentDtoActionEnum),
          ) as ExamResultContentDtoActionEnum;
          result.action = valueDes;
          break;
        case r'studentId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.studentId = valueDes;
          break;
        case r'subjectId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.subjectId = valueDes;
          break;
        case r'year':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.year = valueDes;
          break;
        case r'meanScore':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.meanScore = valueDes;
          break;
        case r'grade':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.grade = valueDes;
          break;
        case r'points':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.points = valueDes;
          break;
        case r'stream':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.stream = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ExamResultContentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ExamResultContentDtoBuilder();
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

class ExamResultContentDtoActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'RECORD')
  static const ExamResultContentDtoActionEnum RECORD =
      _$examResultContentDtoActionEnum_RECORD;
  @BuiltValueEnumConst(wireName: r'WITHDRAW')
  static const ExamResultContentDtoActionEnum WITHDRAW =
      _$examResultContentDtoActionEnum_WITHDRAW;

  static Serializer<ExamResultContentDtoActionEnum> get serializer =>
      _$examResultContentDtoActionEnumSerializer;

  const ExamResultContentDtoActionEnum._(String name) : super(name);

  static BuiltSet<ExamResultContentDtoActionEnum> get values =>
      _$examResultContentDtoActionEnumValues;
  static ExamResultContentDtoActionEnum valueOf(String name) =>
      _$examResultContentDtoActionEnumValueOf(name);
}
