//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_update_announcement_dto.g.dart';

/// CommUpdateAnnouncementDto
///
/// Properties:
/// * [title] - Updated title
/// * [content] - Updated content
/// * [isActive] - Whether the announcement is active
@BuiltValue()
abstract class CommUpdateAnnouncementDto implements Built<CommUpdateAnnouncementDto, CommUpdateAnnouncementDtoBuilder> {
  /// Updated title
  @BuiltValueField(wireName: r'title')
  String? get title;

  /// Updated content
  @BuiltValueField(wireName: r'content')
  String? get content;

  /// Whether the announcement is active
  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  CommUpdateAnnouncementDto._();

  factory CommUpdateAnnouncementDto([void updates(CommUpdateAnnouncementDtoBuilder b)]) = _$CommUpdateAnnouncementDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommUpdateAnnouncementDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommUpdateAnnouncementDto> get serializer => _$CommUpdateAnnouncementDtoSerializer();
}

class _$CommUpdateAnnouncementDtoSerializer implements PrimitiveSerializer<CommUpdateAnnouncementDto> {
  @override
  final Iterable<Type> types = const [CommUpdateAnnouncementDto, _$CommUpdateAnnouncementDto];

  @override
  final String wireName = r'CommUpdateAnnouncementDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommUpdateAnnouncementDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.title != null) {
      yield r'title';
      yield serializers.serialize(
        object.title,
        specifiedType: const FullType(String),
      );
    }
    if (object.content != null) {
      yield r'content';
      yield serializers.serialize(
        object.content,
        specifiedType: const FullType(String),
      );
    }
    if (object.isActive != null) {
      yield r'is_active';
      yield serializers.serialize(
        object.isActive,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CommUpdateAnnouncementDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object, specifiedType: specifiedType).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CommUpdateAnnouncementDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'title':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.title = valueDes;
          break;
        case r'content':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.content = valueDes;
          break;
        case r'is_active':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.isActive = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommUpdateAnnouncementDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommUpdateAnnouncementDtoBuilder();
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

