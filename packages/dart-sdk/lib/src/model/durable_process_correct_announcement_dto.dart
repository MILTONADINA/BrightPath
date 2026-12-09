//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'durable_process_correct_announcement_dto.g.dart';

/// DurableProcessCorrectAnnouncementDto
///
/// Properties:
/// * [title]
/// * [content]
/// * [baseVersion]
/// * [intentId]
@BuiltValue()
abstract class DurableProcessCorrectAnnouncementDto
    implements
        Built<
          DurableProcessCorrectAnnouncementDto,
          DurableProcessCorrectAnnouncementDtoBuilder
        > {
  @BuiltValueField(wireName: r'title')
  String? get title;

  @BuiltValueField(wireName: r'content')
  String get content;

  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  DurableProcessCorrectAnnouncementDto._();

  factory DurableProcessCorrectAnnouncementDto([
    void updates(DurableProcessCorrectAnnouncementDtoBuilder b),
  ]) = _$DurableProcessCorrectAnnouncementDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DurableProcessCorrectAnnouncementDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DurableProcessCorrectAnnouncementDto> get serializer =>
      _$DurableProcessCorrectAnnouncementDtoSerializer();
}

class _$DurableProcessCorrectAnnouncementDtoSerializer
    implements PrimitiveSerializer<DurableProcessCorrectAnnouncementDto> {
  @override
  final Iterable<Type> types = const [
    DurableProcessCorrectAnnouncementDto,
    _$DurableProcessCorrectAnnouncementDto,
  ];

  @override
  final String wireName = r'DurableProcessCorrectAnnouncementDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DurableProcessCorrectAnnouncementDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.title != null) {
      yield r'title';
      yield serializers.serialize(
        object.title,
        specifiedType: const FullType(String),
      );
    }
    yield r'content';
    yield serializers.serialize(
      object.content,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DurableProcessCorrectAnnouncementDto object, {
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
    required DurableProcessCorrectAnnouncementDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.title = valueDes;
          break;
        case r'content':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.content = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
  DurableProcessCorrectAnnouncementDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DurableProcessCorrectAnnouncementDtoBuilder();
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
