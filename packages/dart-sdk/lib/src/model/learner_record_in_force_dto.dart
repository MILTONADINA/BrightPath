//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/learner_record_content_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_record_in_force_dto.g.dart';

/// LearnerRecordInForceDto
///
/// Properties:
/// * [version]
/// * [content]
@BuiltValue()
abstract class LearnerRecordInForceDto
    implements Built<LearnerRecordInForceDto, LearnerRecordInForceDtoBuilder> {
  @BuiltValueField(wireName: r'version')
  int get version;

  @BuiltValueField(wireName: r'content')
  LearnerRecordContentDto? get content;

  LearnerRecordInForceDto._();

  factory LearnerRecordInForceDto(
          [void updates(LearnerRecordInForceDtoBuilder b)]) =
      _$LearnerRecordInForceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerRecordInForceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerRecordInForceDto> get serializer =>
      _$LearnerRecordInForceDtoSerializer();
}

class _$LearnerRecordInForceDtoSerializer
    implements PrimitiveSerializer<LearnerRecordInForceDto> {
  @override
  final Iterable<Type> types = const [
    LearnerRecordInForceDto,
    _$LearnerRecordInForceDto
  ];

  @override
  final String wireName = r'LearnerRecordInForceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerRecordInForceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
    if (object.content != null) {
      yield r'content';
      yield serializers.serialize(
        object.content,
        specifiedType: const FullType(LearnerRecordContentDto),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerRecordInForceDto object, {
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
    required LearnerRecordInForceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.version = valueDes;
          break;
        case r'content':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LearnerRecordContentDto),
          ) as LearnerRecordContentDto;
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
  LearnerRecordInForceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerRecordInForceDtoBuilder();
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
