//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'publish_cohort_section_link_dto.g.dart';

/// PublishCohortSectionLinkDto
///
/// Properties:
/// * [intentId] - Client intent
@BuiltValue()
abstract class PublishCohortSectionLinkDto
    implements
        Built<PublishCohortSectionLinkDto, PublishCohortSectionLinkDtoBuilder> {
  /// Client intent
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  PublishCohortSectionLinkDto._();

  factory PublishCohortSectionLinkDto(
          [void updates(PublishCohortSectionLinkDtoBuilder b)]) =
      _$PublishCohortSectionLinkDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublishCohortSectionLinkDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublishCohortSectionLinkDto> get serializer =>
      _$PublishCohortSectionLinkDtoSerializer();
}

class _$PublishCohortSectionLinkDtoSerializer
    implements PrimitiveSerializer<PublishCohortSectionLinkDto> {
  @override
  final Iterable<Type> types = const [
    PublishCohortSectionLinkDto,
    _$PublishCohortSectionLinkDto
  ];

  @override
  final String wireName = r'PublishCohortSectionLinkDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublishCohortSectionLinkDto object, {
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
    PublishCohortSectionLinkDto object, {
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
    required PublishCohortSectionLinkDtoBuilder result,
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
  PublishCohortSectionLinkDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublishCohortSectionLinkDtoBuilder();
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
