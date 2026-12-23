//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/exam_result_content_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'exam_result_view_dto.g.dart';

/// ExamResultViewDto
///
/// Properties:
/// * [id]
/// * [recordKey]
/// * [version]
/// * [draftedBy]
/// * [draftedAt]
/// * [publishedBy]
/// * [publishedAt]
/// * [content]
@BuiltValue()
abstract class ExamResultViewDto
    implements Built<ExamResultViewDto, ExamResultViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'recordKey')
  String get recordKey;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'draftedBy')
  String get draftedBy;

  @BuiltValueField(wireName: r'draftedAt')
  DateTime get draftedAt;

  @BuiltValueField(wireName: r'publishedBy')
  String? get publishedBy;

  @BuiltValueField(wireName: r'publishedAt')
  DateTime? get publishedAt;

  @BuiltValueField(wireName: r'content')
  ExamResultContentDto get content;

  ExamResultViewDto._();

  factory ExamResultViewDto([void updates(ExamResultViewDtoBuilder b)]) =
      _$ExamResultViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ExamResultViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ExamResultViewDto> get serializer =>
      _$ExamResultViewDtoSerializer();
}

class _$ExamResultViewDtoSerializer
    implements PrimitiveSerializer<ExamResultViewDto> {
  @override
  final Iterable<Type> types = const [ExamResultViewDto, _$ExamResultViewDto];

  @override
  final String wireName = r'ExamResultViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ExamResultViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'recordKey';
    yield serializers.serialize(
      object.recordKey,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'draftedBy';
    yield serializers.serialize(
      object.draftedBy,
      specifiedType: const FullType(String),
    );
    yield r'draftedAt';
    yield serializers.serialize(
      object.draftedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'publishedBy';
    yield object.publishedBy == null
        ? null
        : serializers.serialize(
            object.publishedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'publishedAt';
    yield object.publishedAt == null
        ? null
        : serializers.serialize(
            object.publishedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'content';
    yield serializers.serialize(
      object.content,
      specifiedType: const FullType(ExamResultContentDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ExamResultViewDto object, {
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
    required ExamResultViewDtoBuilder result,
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
        case r'recordKey':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.recordKey = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'draftedBy':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.draftedBy = valueDes;
          break;
        case r'draftedAt':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.draftedAt = valueDes;
          break;
        case r'publishedBy':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.publishedBy = valueDes;
          break;
        case r'publishedAt':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.publishedAt = valueDes;
          break;
        case r'content':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(ExamResultContentDto),
          ) as ExamResultContentDto;
          result.content.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ExamResultViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ExamResultViewDtoBuilder();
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
