//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'publish_learner_record_dto.g.dart';

/// PublishLearnerRecordDto
///
/// Properties:
/// * [intentId]
@BuiltValue()
abstract class PublishLearnerRecordDto
    implements Built<PublishLearnerRecordDto, PublishLearnerRecordDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  PublishLearnerRecordDto._();

  factory PublishLearnerRecordDto(
          [void updates(PublishLearnerRecordDtoBuilder b)]) =
      _$PublishLearnerRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublishLearnerRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublishLearnerRecordDto> get serializer =>
      _$PublishLearnerRecordDtoSerializer();
}

class _$PublishLearnerRecordDtoSerializer
    implements PrimitiveSerializer<PublishLearnerRecordDto> {
  @override
  final Iterable<Type> types = const [
    PublishLearnerRecordDto,
    _$PublishLearnerRecordDto
  ];

  @override
  final String wireName = r'PublishLearnerRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublishLearnerRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PublishLearnerRecordDto object, {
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
    required PublishLearnerRecordDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PublishLearnerRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublishLearnerRecordDtoBuilder();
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
