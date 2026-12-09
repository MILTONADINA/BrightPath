//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_engagement_item_dto.g.dart';

/// TertiaryEngagementItemDto
///
/// Properties:
/// * [id]
/// * [cohortKey]
/// * [cohortSize]
/// * [sourceComplete]
/// * [published] - False when suppressed; then indicator and interpretation are null
/// * [indicator]
/// * [interpretation]
/// * [suppression]
/// * [humanReview]
/// * [contestationState]
@BuiltValue()
abstract class TertiaryEngagementItemDto
    implements
        Built<TertiaryEngagementItemDto, TertiaryEngagementItemDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'cohort_key')
  String get cohortKey;

  @BuiltValueField(wireName: r'cohort_size')
  num get cohortSize;

  @BuiltValueField(wireName: r'source_complete')
  bool get sourceComplete;

  /// False when suppressed; then indicator and interpretation are null
  @BuiltValueField(wireName: r'published')
  bool get published;

  @BuiltValueField(wireName: r'indicator')
  BuiltMap<String, JsonObject?>? get indicator;

  @BuiltValueField(wireName: r'interpretation')
  String? get interpretation;

  @BuiltValueField(wireName: r'suppression')
  String? get suppression;

  @BuiltValueField(wireName: r'human_review')
  bool get humanReview;

  @BuiltValueField(wireName: r'contestation_state')
  String get contestationState;

  TertiaryEngagementItemDto._();

  factory TertiaryEngagementItemDto([
    void updates(TertiaryEngagementItemDtoBuilder b),
  ]) = _$TertiaryEngagementItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryEngagementItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryEngagementItemDto> get serializer =>
      _$TertiaryEngagementItemDtoSerializer();
}

class _$TertiaryEngagementItemDtoSerializer
    implements PrimitiveSerializer<TertiaryEngagementItemDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryEngagementItemDto,
    _$TertiaryEngagementItemDto,
  ];

  @override
  final String wireName = r'TertiaryEngagementItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryEngagementItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'cohort_key';
    yield serializers.serialize(
      object.cohortKey,
      specifiedType: const FullType(String),
    );
    yield r'cohort_size';
    yield serializers.serialize(
      object.cohortSize,
      specifiedType: const FullType(num),
    );
    yield r'source_complete';
    yield serializers.serialize(
      object.sourceComplete,
      specifiedType: const FullType(bool),
    );
    yield r'published';
    yield serializers.serialize(
      object.published,
      specifiedType: const FullType(bool),
    );
    yield r'indicator';
    yield object.indicator == null
        ? null
        : serializers.serialize(
            object.indicator,
            specifiedType: const FullType.nullable(BuiltMap, [
              FullType(String),
              FullType.nullable(JsonObject),
            ]),
          );
    yield r'interpretation';
    yield object.interpretation == null
        ? null
        : serializers.serialize(
            object.interpretation,
            specifiedType: const FullType.nullable(String),
          );
    yield r'suppression';
    yield object.suppression == null
        ? null
        : serializers.serialize(
            object.suppression,
            specifiedType: const FullType.nullable(String),
          );
    yield r'human_review';
    yield serializers.serialize(
      object.humanReview,
      specifiedType: const FullType(bool),
    );
    yield r'contestation_state';
    yield serializers.serialize(
      object.contestationState,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryEngagementItemDto object, {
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
    required TertiaryEngagementItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'cohort_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohortKey = valueDes;
          break;
        case r'cohort_size':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.cohortSize = valueDes;
          break;
        case r'source_complete':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.sourceComplete = valueDes;
          break;
        case r'published':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.published = valueDes;
          break;
        case r'indicator':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>?;
          if (valueDes == null) continue;
          result.indicator.replace(valueDes);
          break;
        case r'interpretation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.interpretation = valueDes;
          break;
        case r'suppression':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.suppression = valueDes;
          break;
        case r'human_review':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.humanReview = valueDes;
          break;
        case r'contestation_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contestationState = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryEngagementItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryEngagementItemDtoBuilder();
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
