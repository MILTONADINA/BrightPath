//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/ux_journeys_support_handoff_page_meta_dto.dart';
import 'package:brightpath_api/src/model/ux_journeys_support_handoff_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ux_journeys_support_handoff_page_dto.g.dart';

/// UxJourneysSupportHandoffPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class UxJourneysSupportHandoffPageDto
    implements
        Built<
          UxJourneysSupportHandoffPageDto,
          UxJourneysSupportHandoffPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<UxJourneysSupportHandoffDto> get data;

  @BuiltValueField(wireName: r'meta')
  UxJourneysSupportHandoffPageMetaDto get meta;

  UxJourneysSupportHandoffPageDto._();

  factory UxJourneysSupportHandoffPageDto([
    void updates(UxJourneysSupportHandoffPageDtoBuilder b),
  ]) = _$UxJourneysSupportHandoffPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UxJourneysSupportHandoffPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UxJourneysSupportHandoffPageDto> get serializer =>
      _$UxJourneysSupportHandoffPageDtoSerializer();
}

class _$UxJourneysSupportHandoffPageDtoSerializer
    implements PrimitiveSerializer<UxJourneysSupportHandoffPageDto> {
  @override
  final Iterable<Type> types = const [
    UxJourneysSupportHandoffPageDto,
    _$UxJourneysSupportHandoffPageDto,
  ];

  @override
  final String wireName = r'UxJourneysSupportHandoffPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UxJourneysSupportHandoffPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(UxJourneysSupportHandoffDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(UxJourneysSupportHandoffPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UxJourneysSupportHandoffPageDto object, {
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
    required UxJourneysSupportHandoffPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(UxJourneysSupportHandoffDto),
                    ]),
                  )
                  as BuiltList<UxJourneysSupportHandoffDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UxJourneysSupportHandoffPageMetaDto,
                    ),
                  )
                  as UxJourneysSupportHandoffPageMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UxJourneysSupportHandoffPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UxJourneysSupportHandoffPageDtoBuilder();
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
