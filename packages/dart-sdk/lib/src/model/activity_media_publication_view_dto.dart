//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'activity_media_publication_view_dto.g.dart';

/// ActivityMediaPublicationViewDto
///
/// Properties:
/// * [mediaPublicationId]
/// * [state] - PUBLISHED, or the current state when the intent is replayed
@BuiltValue()
abstract class ActivityMediaPublicationViewDto
    implements
        Built<
          ActivityMediaPublicationViewDto,
          ActivityMediaPublicationViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'media_publication_id')
  String get mediaPublicationId;

  /// PUBLISHED, or the current state when the intent is replayed
  @BuiltValueField(wireName: r'state')
  String get state;

  ActivityMediaPublicationViewDto._();

  factory ActivityMediaPublicationViewDto([
    void updates(ActivityMediaPublicationViewDtoBuilder b),
  ]) = _$ActivityMediaPublicationViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ActivityMediaPublicationViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ActivityMediaPublicationViewDto> get serializer =>
      _$ActivityMediaPublicationViewDtoSerializer();
}

class _$ActivityMediaPublicationViewDtoSerializer
    implements PrimitiveSerializer<ActivityMediaPublicationViewDto> {
  @override
  final Iterable<Type> types = const [
    ActivityMediaPublicationViewDto,
    _$ActivityMediaPublicationViewDto,
  ];

  @override
  final String wireName = r'ActivityMediaPublicationViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ActivityMediaPublicationViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'media_publication_id';
    yield serializers.serialize(
      object.mediaPublicationId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ActivityMediaPublicationViewDto object, {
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
    required ActivityMediaPublicationViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'media_publication_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.mediaPublicationId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ActivityMediaPublicationViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ActivityMediaPublicationViewDtoBuilder();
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
