//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'publish_decision_vocabulary_dto.g.dart';

/// PublishDecisionVocabularyDto
///
/// Properties:
/// * [programmeId]
/// * [version]
/// * [labels]
@BuiltValue()
abstract class PublishDecisionVocabularyDto
    implements
        Built<PublishDecisionVocabularyDto,
            PublishDecisionVocabularyDtoBuilder> {
  @BuiltValueField(wireName: r'programme_id')
  String get programmeId;

  @BuiltValueField(wireName: r'version')
  String get version;

  @BuiltValueField(wireName: r'labels')
  BuiltList<String> get labels;

  PublishDecisionVocabularyDto._();

  factory PublishDecisionVocabularyDto(
          [void updates(PublishDecisionVocabularyDtoBuilder b)]) =
      _$PublishDecisionVocabularyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublishDecisionVocabularyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublishDecisionVocabularyDto> get serializer =>
      _$PublishDecisionVocabularyDtoSerializer();
}

class _$PublishDecisionVocabularyDtoSerializer
    implements PrimitiveSerializer<PublishDecisionVocabularyDto> {
  @override
  final Iterable<Type> types = const [
    PublishDecisionVocabularyDto,
    _$PublishDecisionVocabularyDto
  ];

  @override
  final String wireName = r'PublishDecisionVocabularyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublishDecisionVocabularyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'programme_id';
    yield serializers.serialize(
      object.programmeId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(String),
    );
    yield r'labels';
    yield serializers.serialize(
      object.labels,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PublishDecisionVocabularyDto object, {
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
    required PublishDecisionVocabularyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'programme_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.programmeId = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.version = valueDes;
          break;
        case r'labels':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.labels.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PublishDecisionVocabularyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublishDecisionVocabularyDtoBuilder();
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
