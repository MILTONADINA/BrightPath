//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ux_journeys_support_handoff_page_meta_dto.g.dart';

/// UxJourneysSupportHandoffPageMetaDto
///
/// Properties:
/// * [limit]
/// * [hasMore]
/// * [nextCursor]
/// * [complete]
@BuiltValue()
abstract class UxJourneysSupportHandoffPageMetaDto
    implements
        Built<
          UxJourneysSupportHandoffPageMetaDto,
          UxJourneysSupportHandoffPageMetaDtoBuilder
        > {
  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'has_more')
  bool get hasMore;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'complete')
  bool get complete;

  UxJourneysSupportHandoffPageMetaDto._();

  factory UxJourneysSupportHandoffPageMetaDto([
    void updates(UxJourneysSupportHandoffPageMetaDtoBuilder b),
  ]) = _$UxJourneysSupportHandoffPageMetaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UxJourneysSupportHandoffPageMetaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UxJourneysSupportHandoffPageMetaDto> get serializer =>
      _$UxJourneysSupportHandoffPageMetaDtoSerializer();
}

class _$UxJourneysSupportHandoffPageMetaDtoSerializer
    implements PrimitiveSerializer<UxJourneysSupportHandoffPageMetaDto> {
  @override
  final Iterable<Type> types = const [
    UxJourneysSupportHandoffPageMetaDto,
    _$UxJourneysSupportHandoffPageMetaDto,
  ];

  @override
  final String wireName = r'UxJourneysSupportHandoffPageMetaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UxJourneysSupportHandoffPageMetaDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(num),
    );
    yield r'has_more';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'complete';
    yield serializers.serialize(
      object.complete,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UxJourneysSupportHandoffPageMetaDto object, {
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
    required UxJourneysSupportHandoffPageMetaDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'limit':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.limit = valueDes;
          break;
        case r'has_more':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.hasMore = valueDes;
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'complete':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.complete = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UxJourneysSupportHandoffPageMetaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UxJourneysSupportHandoffPageMetaDtoBuilder();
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
